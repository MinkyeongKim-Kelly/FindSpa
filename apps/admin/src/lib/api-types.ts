// 관리자 화면이 쓰는 데이터 기능 목록.
// 샘플 모드(sample-api.ts)와 Supabase 모드(supabase-api.ts)가 같은 모양으로 구현한다.
// 화면 코드는 어느 모드인지 몰라도 된다.

import type { Facility, Inquiry, Notice, OperatingStatus, Report, ReportStatus, ReviewStatus } from '@fandspa/shared';

export type DataMode = 'sample' | 'supabase';

export interface AdminUser {
  email: string;
}

export interface StatusPatch {
  reviewStatus?: ReviewStatus;
  operatingStatus?: OperatingStatus;
}

export interface NoticeInput {
  id: string | null;
  title: string;
  body: string;
  isPublished: boolean;
}

export interface AdminApi {
  mode: DataMode;

  // ---- 로그인 ----
  getUser(): Promise<AdminUser | null>;
  /** 로그인 상태가 바뀔 때 알림. 해제 함수를 돌려준다 */
  onAuthChange(cb: () => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** 가입 후 안내 문구를 돌려준다 (예: 메일 확인 필요) */
  signUp(email: string, password: string): Promise<string>;
  signOut(): Promise<void>;
  isAdmin(): Promise<boolean>;
  /** 서버 라우트(좌표 변환)에 보낼 로그인 토큰. 샘플 모드는 null */
  accessToken(): Promise<string | null>;

  // ---- 시설 ----
  listFacilities(): Promise<Facility[]>;
  getFacility(id: string): Promise<Facility | null>;
  /**
   * 등록·수정. 저장된 시설 id 를 돌려준다.
   * uploaded: 이번 편집 중 새로 올린 사진 주소. 저장 후 쓰이지 않는 사진 파일은 저장소에서 지운다
   */
  saveFacility(f: Facility, uploaded?: string[]): Promise<string>;
  /** 저장하지 않고 나갈 때, 이번 편집 중 올린 사진 파일을 지운다 */
  discardUploads(urls: string[]): Promise<void>;
  updateStatus(id: string, patch: StatusPatch): Promise<void>;
  deleteFacility(id: string): Promise<void>;
  /** 사진 파일을 올리고 주소(URL)를 돌려준다 */
  uploadPhoto(file: Blob): Promise<string>;

  // ---- 제보·공지·문의 ----
  listReports(): Promise<Report[]>;
  updateReport(id: string, status: ReportStatus, adminNote: string | null): Promise<void>;
  listNotices(): Promise<Notice[]>;
  saveNotice(n: NoticeInput): Promise<void>;
  deleteNotice(id: string): Promise<void>;
  listInquiries(): Promise<Inquiry[]>;
  answerInquiry(id: string, answer: string): Promise<void>;
}
