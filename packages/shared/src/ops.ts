// 운영 기능(제보·공지·문의) 데이터. 관리자 웹과 앱(D 단계)이 같은 모양을 쓴다.
// DB 스키마: supabase/001_schema.sql 의 reports, notices, inquiries

export type ReportStatus = 'pending' | 'accepted' | 'rejected';

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  pending: '대기',
  accepted: '반영함',
  rejected: '반려',
};

/** 정보 수정 제보에서 고르는 항목 (기능정의서 F-17) */
export const REPORT_FIELDS = ['요금', '영업시간', '휴무일', '주소·위치', '전화번호', '편의시설', '사진', '폐업·휴업', '기타'];

export interface Report {
  id: string;
  userId: string | null;
  facilityId: string;
  /** 목록에 보여 줄 시설 이름 (시설이 지워졌으면 null) */
  facilityName: string | null;
  field: string;
  content: string;
  photoUrl: string | null;
  status: ReportStatus;
  adminNote: string | null;
  createdAt: string;
  handledAt: string | null;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
}

export interface Inquiry {
  id: string;
  userId: string;
  title: string;
  body: string;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
}

// ---------- DB 행 ↔ 앱 형태 ----------

export const REPORT_SELECT = '*,facilities(name)';

export interface ReportRow {
  id: string;
  user_id: string | null;
  facility_id: string;
  field: string;
  content: string;
  photo_url: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
  handled_at: string | null;
  facilities?: { name: string } | null;
}

export function rowToReport(r: ReportRow): Report {
  return {
    id: r.id,
    userId: r.user_id,
    facilityId: r.facility_id,
    facilityName: r.facilities?.name ?? null,
    field: r.field,
    content: r.content,
    photoUrl: r.photo_url,
    status: r.status as ReportStatus,
    adminNote: r.admin_note,
    createdAt: r.created_at,
    handledAt: r.handled_at,
  };
}

export interface NoticeRow {
  id: string;
  title: string;
  body: string;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
}

export function rowToNotice(r: NoticeRow): Notice {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    isPublished: r.is_published,
    publishedAt: r.published_at,
    createdAt: r.created_at,
  };
}

export interface InquiryRow {
  id: string;
  user_id: string;
  title: string;
  body: string;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
}

export function rowToInquiry(r: InquiryRow): Inquiry {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    body: r.body,
    answer: r.answer,
    answeredAt: r.answered_at,
    createdAt: r.created_at,
  };
}

/**
 * 공지 저장 시 게시일 정하기: 처음 게시할 때 지금 시각을 넣고,
 * 이미 게시일이 있으면 그대로 둔다 (게시 중단 후 다시 게시해도 처음 게시일 유지)
 */
export function noticePublishedAt(isPublished: boolean, prev: string | null, now: Date = new Date()): string | null {
  if (!isPublished) return prev;
  return prev ?? now.toISOString();
}

/** 화면 표시용 "2026-12-14 09:05" (기기 시간대 기준) */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ---------- 공지 (앱) ----------

/** 개발용 샘플 공지. 키가 없을 때 앱과 관리자 웹이 함께 쓴다 */
export const SAMPLE_NOTICES: Notice[] = [
  {
    id: 'n1',
    title: 'Fand Spa 서비스를 시작합니다',
    body: '수도권 찜질방·스파·온천·목욕탕 정보를 한곳에서 찾아보세요.\n\n영업 중인 곳만 보기, 편의시설 필터, 찜 기능을 쓸 수 있어요. 틀린 정보가 보이면 시설 화면 아래의 "정보 수정 제안"으로 알려 주세요.',
    isPublished: true,
    publishedAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-11-30T09:00:00.000Z',
  },
  {
    id: 'n2',
    title: '연말연시 영업시간 안내',
    body: '12월 31일과 1월 1일은 시설마다 영업시간이 다를 수 있어요. 방문 전에 시설에 전화로 확인해 주세요.',
    isPublished: true,
    publishedAt: '2026-12-10T00:00:00.000Z',
    createdAt: '2026-12-09T09:00:00.000Z',
  },
  {
    id: 'n3',
    title: '(작성 중) 새 기능 안내',
    body: '관리자 화면에서만 보이는 게시 전 공지입니다.',
    isPublished: false,
    publishedAt: null,
    createdAt: '2026-12-12T09:00:00.000Z',
  },
];

/** 이용자에게 보여 줄 공지: 게시된 것만, 최근 게시 순 */
export function publishedNotices(list: Notice[]): Notice[] {
  return list
    .filter((n) => n.isPublished)
    .sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt));
}

/** 마지막으로 공지 목록을 본 뒤 새로 게시된 공지 수 (처음이면 전부 새 공지) */
export function countNewNotices(list: Notice[], lastSeenAt: string | null): number {
  return publishedNotices(list).filter((n) => !lastSeenAt || (n.publishedAt ?? n.createdAt) > lastSeenAt).length;
}

// ---------- 이용자가 쓰는 제보·문의 (앱) ----------

export const REPORT_CONTENT_MAX = 1000;
export const INQUIRY_TITLE_MAX = 100;
export const INQUIRY_BODY_MAX = 2000;

export interface ReportDraft {
  facilityId: string;
  field: string;
  content: string;
}

export interface InquiryDraft {
  title: string;
  body: string;
}

/** 보내기 전에 확인. 문제가 없으면 null, 있으면 안내 문구 */
export function validateReportDraft(d: ReportDraft): string | null {
  if (!d.facilityId) return '어느 시설에 대한 제안인지 알 수 없어요';
  if (!REPORT_FIELDS.includes(d.field)) return '어떤 정보가 틀렸는지 골라 주세요';
  const text = d.content.trim();
  if (text.length < 5) return '바뀐 내용을 5자 이상 적어 주세요';
  if (text.length > REPORT_CONTENT_MAX) return `${REPORT_CONTENT_MAX}자 이하로 적어 주세요`;
  return null;
}

export function validateInquiryDraft(d: InquiryDraft): string | null {
  const title = d.title.trim();
  const body = d.body.trim();
  if (!title) return '제목을 적어 주세요';
  if (title.length > INQUIRY_TITLE_MAX) return `제목은 ${INQUIRY_TITLE_MAX}자 이하로 적어 주세요`;
  if (body.length < 5) return '문의 내용을 5자 이상 적어 주세요';
  if (body.length > INQUIRY_BODY_MAX) return `문의 내용은 ${INQUIRY_BODY_MAX}자 이하로 적어 주세요`;
  return null;
}
