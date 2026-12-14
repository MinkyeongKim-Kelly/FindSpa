// 샘플 모드: Supabase 키가 없을 때. 샘플 시설 30곳으로 시작하고,
// 고친 내용은 이 브라우저(localStorage)에만 임시 저장된다. 로그인은 없다.

import {
  ALL_SAMPLE_FACILITIES,
  noticePublishedAt,
  type Facility,
  type Inquiry,
  type Notice,
  type Report,
} from '@fandspa/shared';

import type { AdminApi } from './api-types';
import { blobToDataUrl, resizeImage } from './image';

const KEY = {
  facilities: 'fandspa-admin:facilities',
  reports: 'fandspa-admin:reports',
  notices: 'fandspa-admin:notices',
  inquiries: 'fandspa-admin:inquiries',
};

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

/** 화면 확인용 가짜 제보·공지·문의 */
function sampleReports(): Report[] {
  const name = (id: string) => ALL_SAMPLE_FACILITIES.find((f) => f.id === id)?.name ?? null;
  return [
    { id: 'r1', userId: 'user-1', facilityId: 's03', facilityName: name('s03'), field: '요금', content: '성인 요금이 9,000원에서 10,000원으로 올랐어요.', photoUrl: null, status: 'pending', adminNote: null, createdAt: daysAgo(1), handledAt: null },
    { id: 'r2', userId: 'user-2', facilityId: 's14', facilityName: name('s14'), field: '폐업·휴업', content: '공사 끝나고 1월 중순에 다시 연다고 써 붙어 있어요.', photoUrl: null, status: 'pending', adminNote: null, createdAt: daysAgo(3), handledAt: null },
    { id: 'r3', userId: null, facilityId: 's01', facilityName: name('s01'), field: '전화번호', content: '전화번호가 바뀌었습니다.', photoUrl: null, status: 'accepted', adminNote: '전화로 확인 후 반영', createdAt: daysAgo(10), handledAt: daysAgo(9) },
  ];
}

function sampleNotices(): Notice[] {
  return [
    { id: 'n1', title: 'Fand Spa 서비스를 시작합니다', body: '수도권 찜질방·스파·온천 정보를 한곳에서 찾아보세요.', isPublished: true, publishedAt: daysAgo(14), createdAt: daysAgo(15) },
    { id: 'n2', title: '연말 영업시간 안내 (작성 중)', body: '시설마다 연말 영업시간이 다를 수 있습니다.', isPublished: false, publishedAt: null, createdAt: daysAgo(1) },
  ];
}

function sampleInquiries(): Inquiry[] {
  return [
    { id: 'q1', userId: 'user-1', title: '찜 목록이 사라졌어요', body: '휴대폰을 바꿨더니 찜한 곳이 안 보여요.', answer: null, answeredAt: null, createdAt: daysAgo(2) },
    { id: 'q2', userId: 'user-3', title: '시설 등록 요청', body: '우리 동네 목욕탕도 넣어 주세요. 인천 부평구에 있어요.', answer: '알려 주셔서 감사합니다. 확인 후 등록하겠습니다.', answeredAt: daysAgo(4), createdAt: daysAgo(5) },
  ];
}

function load<T>(key: string, init: () => T): T {
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      return JSON.parse(raw) as T;
    } catch {
      // 깨진 값이면 처음 값으로
    }
  }
  return init();
}

function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('브라우저 임시 저장 공간이 가득 찼습니다. 사진을 줄이거나 "샘플로 되돌리기"를 누르세요.');
  }
}

const facilities = () => load<Facility[]>(KEY.facilities, () => structuredClone(ALL_SAMPLE_FACILITIES));
const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** 샘플 모드에서 고친 내용을 모두 지우고 처음 상태로 */
export function resetSampleData() {
  for (const k of Object.values(KEY)) localStorage.removeItem(k);
}

export const sampleApi: AdminApi = {
  mode: 'sample',

  async getUser() {
    return { email: '샘플 모드' };
  },
  onAuthChange() {
    return () => {};
  },
  async signIn() {},
  async signUp() {
    return '샘플 모드에서는 가입이 필요 없습니다';
  },
  async signOut() {},
  async isAdmin() {
    return true;
  },
  async accessToken() {
    return null;
  },

  async listFacilities() {
    return facilities();
  },
  async getFacility(id) {
    return facilities().find((f) => f.id === id) ?? null;
  },
  async saveFacility(f) {
    const list = facilities();
    const id = f.id || newId('local');
    const saved = { ...f, id };
    const at = list.findIndex((x) => x.id === id);
    if (at >= 0) list[at] = saved;
    else list.push(saved);
    save(KEY.facilities, list);
    return id;
  },
  async updateStatus(id, patch) {
    const list = facilities().map((f) => (f.id === id ? { ...f, ...patch } : f));
    save(KEY.facilities, list);
  },
  async deleteFacility(id) {
    save(
      KEY.facilities,
      facilities().filter((f) => f.id !== id),
    );
  },
  async discardUploads() {
    // 샘플 모드 사진은 시설 데이터 안에만 있어서 따로 지울 파일이 없다
  },
  async uploadPhoto(file) {
    // 브라우저 저장 공간(약 5MB)이 작아서 작게 줄여 글자(data URL)로 저장
    return blobToDataUrl(await resizeImage(file, 640, 0.7));
  },

  async listReports() {
    return load(KEY.reports, sampleReports);
  },
  async updateReport(id, status, adminNote) {
    const list = load(KEY.reports, sampleReports).map((r) =>
      r.id === id ? { ...r, status, adminNote, handledAt: status === 'pending' ? null : new Date().toISOString() } : r,
    );
    save(KEY.reports, list);
  },
  async listNotices() {
    return load(KEY.notices, sampleNotices);
  },
  async saveNotice(n) {
    const list = load(KEY.notices, sampleNotices);
    const prev = list.find((x) => x.id === n.id);
    const next: Notice = {
      id: n.id ?? newId('n'),
      title: n.title,
      body: n.body,
      isPublished: n.isPublished,
      publishedAt: noticePublishedAt(n.isPublished, prev?.publishedAt ?? null),
      createdAt: prev?.createdAt ?? new Date().toISOString(),
    };
    save(KEY.notices, prev ? list.map((x) => (x.id === n.id ? next : x)) : [next, ...list]);
  },
  async deleteNotice(id) {
    save(
      KEY.notices,
      load(KEY.notices, sampleNotices).filter((n) => n.id !== id),
    );
  },
  async listInquiries() {
    return load(KEY.inquiries, sampleInquiries);
  },
  async answerInquiry(id, answer) {
    const list = load(KEY.inquiries, sampleInquiries).map((q) =>
      q.id === id ? { ...q, answer, answeredAt: new Date().toISOString() } : q,
    );
    save(KEY.inquiries, list);
  },
};
