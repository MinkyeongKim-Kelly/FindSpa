// 로그인한 사람 정보. 지금은 로그인 기능이 없어서 항상 null.
// D 단계에서 Supabase Auth(카카오·구글 로그인)를 붙이면 여기서 세션의 사용자 id 와 access token 을 돌려주면 된다.
// 그러면 정보 수정 제안·1:1 문의 보내기와 내 목록 읽기는 자동으로 서버를 쓴다 (user-posts.ts).

import type { MemberSession } from '@fandspa/shared';

export function getMemberSession(): MemberSession | null {
  return null;
}
