// Supabase 모드: 키가 있을 때. 로그인한 관리자 계정으로 DB에 바로 읽고 쓴다.
// 실제 권한 검사는 DB 접근 규칙(RLS)과 save_facility 함수가 한다 (supabase/001, 003).

import {
  FACILITY_SELECT,
  PHOTO_BUCKET,
  REPORT_SELECT,
  facilityToSavePayload,
  noticePublishedAt,
  photoFilesToDelete,
  rowToFacility,
  rowToInquiry,
  rowToNotice,
  rowToReport,
  storagePathFromUrl,
  THUMBNAIL_SIZE,
  thumbnailPath,
  withThumbnails,
  type FacilityRow,
  type InquiryRow,
  type NoticeRow,
  type ReportRow,
} from '@fandspa/shared';
import { createClient, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';

import type { AdminApi } from './api-types';
import { resizeImage } from './image';

/** DB 오류를 관리자가 이해할 수 있는 문장으로 */
function fail(error: PostgrestError | Error | null): never {
  const msg = error?.message ?? '알 수 없는 오류';
  if ('code' in (error ?? {}) && (error as PostgrestError).code === '42501') {
    throw new Error('권한이 없습니다. 관리자 계정으로 로그인했는지 확인하세요.');
  }
  if (/function .*save_facility|Could not find the function/i.test(msg)) {
    throw new Error('DB에 관리자 기능이 설치되지 않았습니다. Supabase SQL Editor 에서 supabase/003_admin.sql 을 실행하세요.');
  }
  if (/Bucket not found/i.test(msg)) {
    throw new Error('사진 저장소가 없습니다. Supabase SQL Editor 에서 supabase/003_admin.sql 을 실행하세요.');
  }
  throw new Error(msg);
}

export function createSupabaseApi(url: string, key: string): AdminApi {
  // 브라우저에서 처음 쓸 때 만든다 (서버에서 화면을 미리 그릴 때는 만들지 않음)
  let client: SupabaseClient | null = null;
  const sb = () => (client ??= createClient(url, key));

  return {
    mode: 'supabase',

    async getUser() {
      const { data } = await sb().auth.getSession();
      const email = data.session?.user.email;
      return data.session ? { email: email ?? '(이메일 없음)' } : null;
    },
    onAuthChange(cb) {
      const { data } = sb().auth.onAuthStateChange(() => cb());
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await sb().auth.signInWithPassword({ email, password });
      if (error) {
        if (/Invalid login credentials/i.test(error.message)) throw new Error('이메일 또는 비밀번호가 맞지 않습니다');
        if (/Email not confirmed/i.test(error.message)) throw new Error('가입 확인 메일의 링크를 먼저 눌러 주세요');
        fail(error);
      }
    },
    async signUp(email, password) {
      // 가입 확인 메일의 링크를 누르면 이 관리자 사이트의 로그인 화면으로 돌아오게 한다
      // (Supabase > Authentication > URL Configuration 의 Redirect URLs 에 이 주소가 있어야 함)
      const { data, error } = await sb().auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${location.origin}/login` },
      });
      if (error) fail(error);
      return data.session
        ? '가입되었습니다. 이제 관리자로 지정해야 합니다 (화면 안내 참고).'
        : '가입 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인하세요.';
    },
    async signOut() {
      await sb().auth.signOut();
    },
    async isAdmin() {
      const { data, error } = await sb().rpc('is_admin');
      if (error) fail(error);
      return data === true;
    },
    async accessToken() {
      const { data } = await sb().auth.getSession();
      return data.session?.access_token ?? null;
    },

    async listFacilities() {
      const { data, error } = await sb().from('facilities').select(FACILITY_SELECT).order('name');
      if (error) fail(error);
      return (data as unknown as FacilityRow[]).map(rowToFacility);
    },
    async getFacility(id) {
      const { data, error } = await sb().from('facilities').select(FACILITY_SELECT).eq('id', id).maybeSingle();
      if (error) fail(error);
      return data ? rowToFacility(data as unknown as FacilityRow) : null;
    },
    async saveFacility(f, uploaded = []) {
      // 저장 전 사진 목록 (빠진 사진 파일을 지우기 위해)
      let before: string[] = [];
      if (f.id) {
        const { data } = await sb().from('photos').select('url').eq('facility_id', f.id);
        before = (data ?? []).map((p) => p.url as string);
      }
      const { data, error } = await sb().rpc('save_facility', { payload: facilityToSavePayload(f) });
      if (error) fail(error);
      // 저장소 정리는 실패해도 시설 저장은 이미 끝났으므로 무시 (남은 파일은 용량만 차지)
      const stale = photoFilesToDelete(before, f.photos.map((p) => p.url), uploaded);
      if (stale.length) await sb().storage.from(PHOTO_BUCKET).remove(stale).catch(() => {});
      return data as string;
    },
    async discardUploads(urls) {
      const paths = photoFilesToDelete(urls, []);
      if (paths.length) await sb().storage.from(PHOTO_BUCKET).remove(paths).catch(() => {});
    },
    async updateStatus(id, patch) {
      const row: Record<string, string> = {};
      if (patch.reviewStatus) row.review_status = patch.reviewStatus;
      if (patch.operatingStatus) row.operating_status = patch.operatingStatus;
      const { error } = await sb().from('facilities').update(row).eq('id', id);
      if (error) fail(error);
    },
    async deleteFacility(id) {
      const { data: photos } = await sb().from('photos').select('url').eq('facility_id', id);
      const { error } = await sb().from('facilities').delete().eq('id', id);
      if (error) fail(error);
      // 우리 저장소에 올린 사진 파일도 정리 (실패해도 시설 삭제는 이미 끝났으므로 무시)
      const paths = withThumbnails((photos ?? []).map((p) => storagePathFromUrl(p.url)).filter((p): p is string => !!p));
      if (paths.length) await sb().storage.from(PHOTO_BUCKET).remove(paths);
    },
    async uploadPhoto(file) {
      const blob = await resizeImage(file, 1600);
      const month = new Date().toISOString().slice(0, 7);
      const path = `${month}/${crypto.randomUUID()}.jpg`;
      const { error } = await sb().storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
      if (error) fail(error);
      // 앱 목록용 작은 사진도 함께 올린다. 실패해도 앱이 원본으로 대신하므로 사진 올리기는 성공으로 둔다
      try {
        const thumb = await resizeImage(file, THUMBNAIL_SIZE, 0.75);
        const res = await sb().storage.from(PHOTO_BUCKET).upload(thumbnailPath(path)!, thumb, { contentType: 'image/jpeg' });
        if (res.error) console.warn('작은 사진 올리기 실패', res.error.message);
      } catch (e) {
        console.warn('작은 사진 올리기 실패', e);
      }
      return sb().storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
    },

    async listReports() {
      const { data, error } = await sb().from('reports').select(REPORT_SELECT).order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as unknown as ReportRow[]).map(rowToReport);
    },
    async updateReport(id, status, adminNote) {
      const { error } = await sb()
        .from('reports')
        .update({ status, admin_note: adminNote, handled_at: status === 'pending' ? null : new Date().toISOString() })
        .eq('id', id);
      if (error) fail(error);
    },
    async listNotices() {
      const { data, error } = await sb().from('notices').select('*').order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as NoticeRow[]).map(rowToNotice);
    },
    async saveNotice(n) {
      let prevPublishedAt: string | null = null;
      if (n.id) {
        const { data } = await sb().from('notices').select('published_at').eq('id', n.id).maybeSingle();
        prevPublishedAt = data?.published_at ?? null;
      }
      const row = {
        title: n.title,
        body: n.body,
        is_published: n.isPublished,
        published_at: noticePublishedAt(n.isPublished, prevPublishedAt),
      };
      const { error } = n.id
        ? await sb().from('notices').update(row).eq('id', n.id)
        : await sb().from('notices').insert(row);
      if (error) fail(error);
    },
    async deleteNotice(id) {
      const { error } = await sb().from('notices').delete().eq('id', id);
      if (error) fail(error);
    },
    async listInquiries() {
      const { data, error } = await sb().from('inquiries').select('*').order('created_at', { ascending: false });
      if (error) fail(error);
      return (data as InquiryRow[]).map(rowToInquiry);
    },
    async answerInquiry(id, answer) {
      const { error } = await sb()
        .from('inquiries')
        .update({ answer, answered_at: new Date().toISOString() })
        .eq('id', id);
      if (error) fail(error);
    },
  };
}
