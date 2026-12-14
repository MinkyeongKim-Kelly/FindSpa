// 이용자가 보내는 정보 수정 제안·1:1 문의.
// - 샘플 모드: 서버로 보내지 않고 이 휴대폰에만 저장 (화면 흐름 확인용)
// - 서버 모드 + 로그인: 서버로 보내고 서버에서 내 목록을 읽음 (@fandspa/shared/member)
// - 서버 모드인데 로그인 전: DB 규칙상 로그인한 사람만 쓸 수 있어서 안내만 표시
//   (로그인은 D 단계. session.ts 가 세션을 돌려주기 시작하면 자동으로 서버 전송으로 바뀐다)

import {
  fetchMyInquiries,
  fetchMyReports,
  insertInquiry,
  insertReport,
  type Inquiry,
  type InquiryDraft,
  type Report,
  type ReportDraft,
} from '@fandspa/shared';

import { loadValue, saveValue } from '@/store/persist';

import { getMemberSession } from './session';
import { DATA_MODE, config } from './source';

/** 서버로 보낼 수 있으면 서버 설정과 로그인 정보 */
function server() {
  const session = getMemberSession();
  return config && session ? { config, session } : null;
}

/** 지금 제보·문의를 보낼 수 있는지. 안 되면 이유 */
export function postingBlockedReason(): string | null {
  if (DATA_MODE === 'sample' || server()) return null;
  return '로그인 기능이 붙으면 쓸 수 있어요. 조금만 기다려 주세요.';
}

const newId = () => `local-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function submitReport(d: ReportDraft, facilityName: string): Promise<void> {
  const reason = postingBlockedReason();
  if (reason) throw new Error(reason);
  const s = server();
  if (s) return insertReport(s.config, s.session, d);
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
  const s = server();
  if (s) return fetchMyReports(s.config, s.session);
  return loadValue<Report[]>('myReports', []);
}

export async function submitInquiry(d: InquiryDraft): Promise<void> {
  const reason = postingBlockedReason();
  if (reason) throw new Error(reason);
  const s = server();
  if (s) return insertInquiry(s.config, s.session, d);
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
  const s = server();
  if (s) return fetchMyInquiries(s.config, s.session);
  return loadValue<Inquiry[]>('myInquiries', []);
}
