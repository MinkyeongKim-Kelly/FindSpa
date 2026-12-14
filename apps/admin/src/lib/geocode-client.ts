// 브라우저에서 우리 서버 라우트(/api/geocode)를 불러 주소 → 좌표 후보를 받는다.
// 네이버 키는 서버에만 있으므로 브라우저는 네이버에 직접 요청하지 않는다.

import type { GeocodeCandidate } from '@fandspa/shared';

import { api } from './api';

export class GeocodeError extends Error {
  /** 키가 없거나 권한이 없어 다시 시도해도 소용없는 오류 */
  constructor(
    message: string,
    readonly fatal: boolean,
  ) {
    super(message);
  }
}

export async function geocodeAddress(address: string): Promise<GeocodeCandidate[]> {
  const token = await api.accessToken();
  const res = await fetch(`/api/geocode?query=${encodeURIComponent(address)}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; candidates?: GeocodeCandidate[] };
  if (!res.ok) {
    throw new GeocodeError(body.error ?? `좌표 변환 오류 (${res.status})`, [401, 502, 503].includes(res.status));
  }
  return body.candidates ?? [];
}
