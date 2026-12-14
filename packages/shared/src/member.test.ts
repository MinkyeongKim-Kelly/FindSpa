import type { PGlite } from '@electric-sql/pglite';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  addFavorites,
  diffFavorites,
  fetchMyFavorites,
  insertInquiry,
  insertReport,
  mergeFavorites,
  removeFavorites,
  type MemberSession,
} from './member';
import { createTestDb } from './test-db';

describe('찜 합치기', () => {
  it('휴대폰 찜을 먼저, 서버에만 있던 찜을 뒤에 두고 겹치면 하나만', () => {
    const r = mergeFavorites(['a', 'b', 'c'], ['c', 'd', 'a']);
    expect(r.merged).toEqual(['a', 'b', 'c', 'd']);
    expect(r.toUpload).toEqual(['b']);
  });

  it('어느 쪽이 비어 있어도 된다', () => {
    expect(mergeFavorites([], ['x'])).toEqual({ merged: ['x'], toUpload: [] });
    expect(mergeFavorites(['x'], [])).toEqual({ merged: ['x'], toUpload: ['x'] });
  });

  it('서버에 없는 시설(샘플 id·삭제된 시설)은 올리지도 남기지도 않는다', () => {
    const valid = new Set(['u1', 'u2']);
    const r = mergeFavorites(['s01', 'u1'], ['u2', 'gone'], valid);
    expect(r.merged).toEqual(['u1', 'u2']);
    expect(r.toUpload).toEqual(['u1']);
  });

  it('바뀐 찜 목록에서 추가·삭제를 고른다', () => {
    expect(diffFavorites(['a', 'b'], ['c', 'a'])).toEqual({ add: ['c'], remove: ['b'] });
    expect(diffFavorites(['a'], ['a'])).toEqual({ add: [], remove: [] });
  });
});

describe('회원 DB 호출 (fetch 흉내)', () => {
  const cfg = { url: 'https://abc.supabase.co/', key: 'pk' };
  const s: MemberSession = { userId: 'user-1', accessToken: 'tok' };
  afterEach(() => vi.unstubAllGlobals());

  const mockFetch = (body: unknown = null, status = 200) => {
    const fn = vi.fn(
      async () => new Response(body === null ? null : JSON.stringify(body), { status: body === null ? 204 : status }),
    );
    vi.stubGlobal('fetch', fn);
    return () => fn.mock.calls[0] as unknown as [string, RequestInit];
  };

  it('로그인 토큰과 공개 키를 함께 보낸다', async () => {
    const call = mockFetch([{ facility_id: 'f1' }, { facility_id: 'f2' }]);
    expect(await fetchMyFavorites(cfg, s)).toEqual(['f1', 'f2']);
    const [url, init] = call();
    expect(url).toBe('https://abc.supabase.co/rest/v1/favorites?select=facility_id&user_id=eq.user-1&order=created_at.desc');
    const h = init.headers as Record<string, string>;
    expect(h.apikey).toBe('pk');
    expect(h.Authorization).toBe('Bearer tok');
  });

  it('찜 추가는 여러 개를 한 번에, 이미 있으면 무시', async () => {
    const call = mockFetch();
    await addFavorites(cfg, s, ['f1', 'f2']);
    const [, init] = call();
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Prefer).toContain('ignore-duplicates');
    expect(JSON.parse(init.body as string)).toEqual([
      { user_id: 'user-1', facility_id: 'f1' },
      { user_id: 'user-1', facility_id: 'f2' },
    ]);
  });

  it('빈 목록이면 서버를 부르지 않는다', async () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    await addFavorites(cfg, s, []);
    await removeFavorites(cfg, s, []);
    expect(fn).not.toHaveBeenCalled();
  });

  it('찜 삭제는 내 찜 중 고른 것만', async () => {
    const call = mockFetch();
    await removeFavorites(cfg, s, ['f1', 'f2']);
    const [url, init] = call();
    expect(init.method).toBe('DELETE');
    expect(decodeURIComponent(url)).toContain('user_id=eq.user-1&facility_id=in.("f1","f2")');
  });

  it('제안·문의는 입력이 잘못되면 보내지 않는다', async () => {
    const fn = vi.fn();
    vi.stubGlobal('fetch', fn);
    await expect(insertReport(cfg, s, { facilityId: 'f1', field: '요금', content: '짧' })).rejects.toThrow('5자');
    await expect(insertInquiry(cfg, s, { title: '', body: '내용입니다' })).rejects.toThrow('제목');
    expect(fn).not.toHaveBeenCalled();
  });

  it('제안은 내 id 를 넣고 앞뒤 공백을 지워 보낸다', async () => {
    const call = mockFetch();
    await insertReport(cfg, s, { facilityId: 'f1', field: '요금', content: '  성인 요금이 올랐어요  ' });
    expect(JSON.parse(call()[1].body as string)).toEqual({
      user_id: 'user-1',
      facility_id: 'f1',
      field: '요금',
      content: '성인 요금이 올랐어요',
    });
  });

  it('서버 거절(로그인 만료 등)은 예외로 알린다', async () => {
    mockFetch({ message: 'JWT expired' }, 401);
    await expect(fetchMyFavorites(cfg, s)).rejects.toThrow('401');
  });
});

// 앱이 기대하는 DB 접근 규칙(RLS)이 실제로 그렇게 동작하는지, PC 안 Postgres 로 확인
describe('DB 접근 규칙: 회원 데이터는 본인 것만', () => {
  const A = '00000000-0000-0000-0000-0000000000a1';
  const B = '00000000-0000-0000-0000-0000000000b2';
  let db: PGlite;
  let f1: string;
  let f2: string;

  const as = async (uid: string | null) => {
    await db.exec(`reset role; select set_config('test.uid', '${uid ?? ''}', false);`);
    await db.exec(uid ? 'set role authenticated' : 'set role anon');
  };

  beforeAll(async () => {
    // 테이블 권한(grant)은 003 이 준다. 테스트에서 따로 권한을 주지 않아야 실제 Supabase 와 같다
    db = await createTestDb();
    await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`);
    const ids = await db.query<{ id: string }>(`select id from facilities where slug in ('s01','s02') order by slug`);
    [f1, f2] = ids.rows.map((r) => r.id);
  }, 30_000);
  afterAll(async () => db?.close());

  it('로그인 안 한 사람도 공개 정보는 읽을 수 있고, 초안 시설은 안 보인다', async () => {
    await as(null);
    const visible = await db.query<{ slug: string }>(`select slug from facilities`);
    expect(visible.rows).toHaveLength(29);
    expect(visible.rows.some((r) => r.slug === 's15')).toBe(false);
    for (const t of ['business_hours', 'closures', 'prices', 'photos', 'stations', 'notices']) {
      await expect(db.query(`select 1 from ${t} limit 1`), t).resolves.toBeDefined();
    }
    await expect(db.query(`select 1 from favorites`)).rejects.toThrow(/permission denied/);
    await expect(db.query(`insert into notices (title, body) values ('x', 'y')`)).rejects.toThrow(/permission denied/);
  });

  it('관리자는 역을 추가할 수 있다 (번호 자동 생성 권한)', async () => {
    await db.exec(`reset role; insert into admins (user_id) values ('${A}')`);
    await as(A);
    await db.query(`insert into stations (name, line, lat, lng) values ('점검역', '1호선', 37.5, 127.0)`);
    await db.exec(`reset role; delete from admins; delete from stations where name = '점검역'`);
  });

  it('본인 찜은 넣고 읽을 수 있고, 찜 수가 늘어난다', async () => {
    await as(A);
    await db.query(`insert into favorites (user_id, facility_id) values ($1, $2), ($1, $3)`, [A, f1, f2]);
    const mine = await db.query(`select facility_id from favorites`);
    expect(mine.rows).toHaveLength(2);
    await as(null);
    const count = await db.query<{ favorite_count: number }>(`select favorite_count from facilities where id = $1`, [f1]);
    expect(count.rows[0].favorite_count).toBe(1);
  });

  it('남의 이름으로 찜을 넣을 수 없고, 남의 찜은 안 보인다', async () => {
    await as(B);
    await expect(db.query(`insert into favorites (user_id, facility_id) values ($1, $2)`, [A, f2])).rejects.toThrow(
      /row-level security/,
    );
    expect((await db.query(`select * from favorites`)).rows).toHaveLength(0);
    // 남의 찜 지우기는 조용히 0건
    await db.query(`delete from favorites where user_id = $1`, [A]);
    await as(A);
    expect((await db.query(`select * from favorites`)).rows).toHaveLength(2);
  });

  it('로그인 안 한 사람은 제안·문의를 보낼 수 없다', async () => {
    await as(null);
    await expect(
      db.query(`insert into reports (user_id, facility_id, field, content) values (null, $1, '요금', '내용입니다')`, [f1]),
    ).rejects.toThrow();
    await expect(db.query(`insert into inquiries (user_id, title, body) values ($1, 't', '내용입니다')`, [A])).rejects.toThrow();
  });

  it('제안·문의는 본인 것만 보인다', async () => {
    await as(A);
    await db.query(`insert into reports (user_id, facility_id, field, content) values ($1, $2, '요금', 'A의 제안')`, [A, f1]);
    await db.query(`insert into inquiries (user_id, title, body) values ($1, 'A 문의', 'A의 문의 내용')`, [A]);
    await as(B);
    await db.query(`insert into inquiries (user_id, title, body) values ($1, 'B 문의', 'B의 문의 내용')`, [B]);
    expect((await db.query(`select * from reports`)).rows).toHaveLength(0);
    const inq = await db.query<{ title: string }>(`select title from inquiries`);
    expect(inq.rows.map((r) => r.title)).toEqual(['B 문의']);
    // 남의 이름으로 문의 쓰기 불가
    await expect(db.query(`insert into inquiries (user_id, title, body) values ($1, '가짜', '가짜 문의 내용')`, [A])).rejects.toThrow(
      /row-level security/,
    );
  });

  it('이용자는 답변을 직접 쓸 수 없다 (문의 수정 불가)', async () => {
    await as(A);
    const r = await db.query(`update inquiries set answer = '셀프 답변' returning id`);
    expect(r.rows).toHaveLength(0);
  });
});
