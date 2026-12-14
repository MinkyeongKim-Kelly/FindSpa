// 이용자가 보내는 정보 수정 제안·1:1 문의.
// - 샘플 모드: 서버로 보내지 않고 이 휴대폰에만 저장 (화면 흐름 확인용)
// - 서버 모드: DB 규칙상 로그인한 사람만 쓸 수 있어서, 로그인(D 단계)을 붙인 뒤 전송을 연결한다

import type { Inquiry, InquiryDraft, Report, ReportDraft } from '@fandspa/shared';

import { loadValue, saveValue } from '@/store/persist';

import { DATA_MODE } from './source';

/** 지금 제보·문의를 보낼 수 있는지. 안 되면 이유 */
export function postingBlockedReason(): string | null {
  return DATA_MODE === 'supabase' ? '로그인 기능이 붙으면 쓸 수 있어요. 조금만 기다려 주세요.' : null;
}

const newId = () => `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function submitReport(d: ReportDraft, facilityName: string): Promise<void> {
  const reason = postingBlockedReason();
  if (reason) throw new Error(reason);
  const list = await loadValue<Report[]>('myReports', []);
  const report: Report = {
    id: newId(),
    userId: null,
    facilityId: d.facilityId,
    facilityName,
    field: d.field,
    content: d.content.trim(),
    photoUrl: null,
    status: 'pending',
    adminNote: null,
    createdAt: new Date().toISOString(),
    handledAt: null,
  };
  saveValue('myReports', [report, ...list]);
}

export async function loadMyReports(): Promise<Report[]> {
  return loadValue<Report[]>('myReports', []);
}

export async function submitInquiry(d: InquiryDraft): Promise<void> {
  const reason = postingBlockedReason();
  if (reason) throw new Error(reason);
  const list = await loadValue<Inquiry[]>('myInquiries', []);
  const inquiry: Inquiry = {
    id: newId(),
    userId: 'me',
    title: d.title.trim(),
    body: d.body.trim(),
    answer: null,
    answeredAt: null,
    createdAt: new Date().toISOString(),
  };
  saveValue('myInquiries', [inquiry, ...list]);
}

export async function loadMyInquiries(): Promise<Inquiry[]> {
  return loadValue<Inquiry[]>('myInquiries', []);
}
