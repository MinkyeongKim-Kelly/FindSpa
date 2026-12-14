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
