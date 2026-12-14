// 회원 기능(D 단계)에서 쓰는 계산과 DB 호출.
// - 로그인 전 휴대폰에 저장한 찜을 로그인 후 서버 찜과 합치기
// - 찜 추가·삭제, 정보 수정 제안·1:1 문의 보내기·내 목록 읽기
// 로그인 자체(카카오·구글)는 키가 필요해서 아직 없다. 로그인하면 받는 access token 과 사용자 id 만 넘기면 된다.
// 권한 검사는 DB 접근 규칙(RLS)이 한다: 본인 찜·제보·문의만 쓰고 읽을 수 있음 (supabase/001_schema.sql)

import type { SupabaseConfig } from './db';
import {
  REPORT_SELECT,
  rowToInquiry,
  rowToReport,
  validateInquiryDraft,
  validateReportDraft,
  type Inquiry,
  type InquiryDraft,
  type InquiryRow,
  type Report,
  type ReportDraft,
  type ReportRow,
} from './ops';

/** 로그인한 사람 정보 (Supabase Auth 세션에서 꺼냄) */
export interface MemberSession {
  userId: string;
  accessToken: string;
}

// ── 찜 합치기 ────────────────────────────────────────────────

export interface FavoriteMerge {
  /** 합친 결과 (휴대폰 순서 먼저 = 최근에 찜한 것 먼저, 그다음 서버에만 있던 것) */
  merged: string[];
  /** 서버에 새로 올려야 하는 시설 id */
  toUpload: string[];
}

/**
 * 로그인 직후 휴대폰 찜과 서버 찜을 합친다. 어느 쪽 찜도 지우지 않는다.
 * validIds 를 주면 서버에 없는 시설(샘플 id, 삭제된 시설)은 올리지 않고 결과에서도 뺀다.
 */
export function mergeFavorites(local: string[], server: string[], validIds?: ReadonlySet<string>): FavoriteMerge {
  const ok = (id: string) => !validIds || validIds.has(id);
  const serverSet = new Set(server);
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const id of [...local, ...server]) {
    if (seen.has(id) || !ok(id)) continue;
    seen.add(id);
    merged.push(id);
  }
  return { merged, toUpload: merged.filter((id) => !serverSet.has(id)) };
}

/** 찜 목록이 바뀌었을 때 서버에 보낼 추가·삭제 */
export function diffFavorites(prev: string[], next: string[]): { add: string[]; remove: string[] } {
  const p = new Set(prev);
  const n = new Set(next);
  return { add: next.filter((id) => !p.has(id)), remove: prev.filter((id) => !n.has(id)) };
}

// ── DB 호출 (Supabase REST + 로그인 토큰) ─────────────────────

async function memberRequest<T>(
  cfg: SupabaseConfig,
  session: MemberSession,
  path: string,
  init: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; prefer?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    apikey: cfg.key,
    Authorization: `Bearer ${session.accessToken}`,
    Accept: 'application/json',
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.prefer) headers.Prefer = init.prefer;
  const res = await fetch(`${cfg.url.replace(/\/$/, '')}/rest/v1/${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 200)}`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** 내 찜 (최근 순) */
export async function fetchMyFavorites(cfg: SupabaseConfig, s: MemberSession): Promise<string[]> {
  const rows = await memberRequest<{ facility_id: string }[]>(
    cfg,
    s,
    `favorites?select=facility_id&user_id=eq.${encodeURIComponent(s.userId)}&order=created_at.desc`,
  );
  return rows.map((r) => r.facility_id);
}

/** 찜 추가. 이미 있으면 그냥 넘어간다 */
export async function addFavorites(cfg: SupabaseConfig, s: MemberSession, facilityIds: string[]): Promise<void> {
  if (facilityIds.length === 0) return;
  await memberRequest(cfg, s, 'favorites', {
    method: 'POST',
    body: facilityIds.map((id) => ({ user_id: s.userId, facility_id: id })),
    prefer: 'resolution=ignore-duplicates,return=minimal',
  });
}

export async function removeFavorites(cfg: SupabaseConfig, s: MemberSession, facilityIds: string[]): Promise<void> {
  if (facilityIds.length === 0) return;
  const list = facilityIds.map((id) => `"${id}"`).join(',');
  await memberRequest(
    cfg,
    s,
    `favorites?user_id=eq.${encodeURIComponent(s.userId)}&facility_id=in.(${encodeURIComponent(list)})`,
    { method: 'DELETE', prefer: 'return=minimal' },
  );
}

/** 정보 수정 제안 보내기. 입력이 잘못되면 보내지 않고 이유를 예외로 알린다 */
export async function insertReport(cfg: SupabaseConfig, s: MemberSession, d: ReportDraft): Promise<void> {
  const problem = validateReportDraft(d);
  if (problem) throw new Error(problem);
  await memberRequest(cfg, s, 'reports', {
    method: 'POST',
    body: { user_id: s.userId, facility_id: d.facilityId, field: d.field, content: d.content.trim() },
    prefer: 'return=minimal',
  });
}

export async function fetchMyReports(cfg: SupabaseConfig, s: MemberSession): Promise<Report[]> {
  const rows = await memberRequest<ReportRow[]>(
    cfg,
    s,
    `reports?select=${encodeURIComponent(REPORT_SELECT)}&user_id=eq.${encodeURIComponent(s.userId)}&order=created_at.desc`,
  );
  return rows.map(rowToReport);
}

export async function insertInquiry(cfg: SupabaseConfig, s: MemberSession, d: InquiryDraft): Promise<void> {
  const problem = validateInquiryDraft(d);
  if (problem) throw new Error(problem);
  await memberRequest(cfg, s, 'inquiries', {
    method: 'POST',
    body: { user_id: s.userId, title: d.title.trim(), body: d.body.trim() },
    prefer: 'return=minimal',
  });
}

export async function fetchMyInquiries(cfg: SupabaseConfig, s: MemberSession): Promise<Inquiry[]> {
  const rows = await memberRequest<InquiryRow[]>(
    cfg,
    s,
    `inquiries?select=*&user_id=eq.${encodeURIComponent(s.userId)}&order=created_at.desc`,
  );
  return rows.map(rowToInquiry);
}
