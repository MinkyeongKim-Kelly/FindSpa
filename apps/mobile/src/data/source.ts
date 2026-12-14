// 시설 데이터를 어디서 가져올지 한 곳에서 정한다.
// 지금은 키가 없으므로 샘플 데이터(오프라인 모드)를 쓴다.
// Supabase 키가 생기면 이 파일에서 DB 조회로 바꾼다 (PLAN.md B1 단계).

import { SAMPLE_FACILITIES, SAMPLE_STATIONS, type Facility, type Station } from '@fandspa/shared';

export type DataMode = 'sample' | 'supabase';

export const DATA_MODE: DataMode = 'sample';

export async function loadFacilities(): Promise<Facility[]> {
  return SAMPLE_FACILITIES;
}

export async function loadStations(): Promise<Station[]> {
  return SAMPLE_STATIONS;
}
