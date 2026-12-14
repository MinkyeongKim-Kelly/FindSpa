// 시설 데이터를 어디서 가져올지 한 곳에서 정한다.
// - Supabase 주소와 공개 키가 있으면: DB에서 읽음 (서버 모드)
// - 없으면: 샘플 데이터 30곳을 씀 (오프라인 모드)
// 키는 apps/mobile/.env 에 넣는다 (.env.example 참고). .env 는 GitHub에 올라가지 않는다.

import {
  SAMPLE_FACILITIES,
  SAMPLE_NOTICES,
  SAMPLE_STATIONS,
  fetchFacilities,
  fetchNotices,
  fetchStations,
  publishedNotices,
  type Facility,
  type Notice,
  type Station,
  type SupabaseConfig,
} from '@fandspa/shared';

export type DataMode = 'sample' | 'supabase';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY?.trim();

/** 서버 주소·공개 키. 키가 없으면 null (샘플 모드) */
export const config: SupabaseConfig | null = url && key ? { url, key } : null;

export const DATA_MODE: DataMode = config ? 'supabase' : 'sample';

export async function loadFacilities(): Promise<Facility[]> {
  return config ? fetchFacilities(config) : SAMPLE_FACILITIES;
}

export async function loadStations(): Promise<Station[]> {
  return config ? fetchStations(config) : SAMPLE_STATIONS;
}

/** 게시된 공지 (최근 순). 공지는 공개 데이터라 로그인 없이 읽는다 */
export async function loadNotices(): Promise<Notice[]> {
  return publishedNotices(config ? await fetchNotices(config) : SAMPLE_NOTICES);
}
