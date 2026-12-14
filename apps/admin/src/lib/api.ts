// 데이터를 어디서 가져올지 한 곳에서 정한다 (모바일 앱의 src/data/source.ts 와 같은 방식).
// - .env.local 에 Supabase 주소·공개 키가 있으면: Supabase 모드 (로그인 필요)
// - 없으면: 샘플 모드 (브라우저에만 임시 저장)

import type { AdminApi } from './api-types';
import { sampleApi } from './sample-api';
import { createSupabaseApi } from './supabase-api';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY?.trim();

export const api: AdminApi = url && key ? createSupabaseApi(url, key) : sampleApi;
