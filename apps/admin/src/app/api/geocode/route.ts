// 주소 → 좌표 변환 (네이버 Geocoding). Client Secret 은 이 서버 코드에서만 쓴다.
// 호출: GET /api/geocode?query=서울 중구 세종대로 110
// Supabase 모드에서는 관리자 로그인 토큰이 있어야 쓸 수 있다 (남이 네이버 사용량을 쓰지 못하게).

import { NAVER_GEOCODE_URL, parseNaverGeocode } from '@fandspa/shared';
import type { NextRequest } from 'next/server';

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** 토큰 주인이 관리자인지 DB의 is_admin() 으로 확인 */
async function isAdminToken(token: string): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = process.env.NEXT_PUBLIC_SUPABASE_KEY?.trim();
  if (!url || !key) return true; // 샘플 모드 (내 PC에서만 쓰는 경우)
  const res = await fetch(`${url}/rest/v1/rpc/is_admin`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
  });
  return res.ok && (await res.json()) === true;
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('query')?.trim();
  if (!query) return json({ error: '주소를 입력하세요' }, 400);

  const supabaseOn = !!(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && process.env.NEXT_PUBLIC_SUPABASE_KEY?.trim());
  if (supabaseOn) {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    if (!token || !(await isAdminToken(token))) return json({ error: '관리자 로그인이 필요합니다' }, 401);
  }

  const id = process.env.NAVER_MAP_CLIENT_ID?.trim();
  const secret = process.env.NAVER_MAP_CLIENT_SECRET?.trim();
  if (!id || !secret) {
    return json(
      { error: '네이버 키가 설정되지 않았습니다. apps/admin/.env.local 에 NAVER_MAP_CLIENT_ID, NAVER_MAP_CLIENT_SECRET 을 넣거나 위도·경도를 직접 입력하세요.' },
      503,
    );
  }

  const res = await fetch(`${NAVER_GEOCODE_URL}?query=${encodeURIComponent(query)}`, {
    headers: { 'x-ncp-apigw-api-key-id': id, 'x-ncp-apigw-api-key': secret, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    const hint =
      res.status === 401 || res.status === 403
        ? '네이버 키가 맞지 않거나 Geocoding 사용 설정이 꺼져 있습니다 (docs/키-발급-가이드.md 3장)'
        : `네이버 응답 오류 (${res.status})`;
    return json({ error: hint }, 502);
  }
  return json({ candidates: parseNaverGeocode(await res.json()) });
}
