'use client';

// 저장하지 않은 변경이 있을 때 화면을 떠나려 하면 확인을 받는다.
// - 창 닫기·새로고침: 브라우저 기본 경고 (beforeunload)
// - 왼쪽 메뉴·"← 목록" 같은 화면 안 링크: 확인 창 (링크 클릭을 가로챔)
// - 브라우저 "뒤로 가기": 같은 주소의 기록을 하나 더 넣어 두고, 뒤로 가면 확인 창
//   (취소하면 기록을 다시 넣어 그대로 머묾, 확인하면 한 번 더 뒤로 가서 실제로 떠남)

import { useEffect, useRef } from 'react';

export const UNSAVED_MESSAGE = '저장하지 않은 변경이 있습니다. 이 화면을 떠나면 변경 내용이 사라집니다.\n그래도 이동할까요?';

/** 확인용으로 넣어 둔 기록 표시. Next.js 가 쓰는 기록 정보는 그대로 복사해 둔다 */
const GUARD_KEY = '__fandspaUnsavedGuard';
/** 지금 확인 중인 화면 수 (개발 모드에서 효과가 두 번 실행될 때 기록을 잘못 빼지 않게) */
let activeGuards = 0;

const onGuardEntry = () => !!(history.state as Record<string, unknown> | null)?.[GUARD_KEY];

function pushGuardEntry() {
  history.pushState({ ...(history.state ?? {}), [GUARD_KEY]: true }, '', location.href);
}

/** 새 탭으로 열거나 다른 사이트로 가는 링크는 이 화면을 떠나지 않으므로 묻지 않는다 */
function leavesThisPage(e: MouseEvent): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return false;
  return url.pathname !== location.pathname || url.search !== location.search;
}

/**
 * dirty 가 true 인 동안 화면을 떠나려 하면 확인을 받는다.
 * 저장 후 다른 화면으로 보낼 때는 router.replace 를 쓰면 확인용 기록이 남지 않는다.
 */
export function useUnsavedGuard(dirty: boolean) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const url = location.href;
    activeGuards++;
    if (!onGuardEntry()) pushGuardEntry();

    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // 캡처 단계에서 먼저 받아, 취소하면 Next.js 링크 처리까지 가지 않게 막는다
    const onClick = (e: MouseEvent) => {
      if (leavesThisPage(e) && !confirm(UNSAVED_MESSAGE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onPopState = () => {
      // 확인용 기록으로 다시 왔거나(앞으로 가기), 여러 칸을 한 번에 건너뛴 경우는 그냥 둔다
      if (onGuardEntry() || location.href !== url) return;
      if (confirm(UNSAVED_MESSAGE)) history.back();
      else pushGuardEntry();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('popstate', onPopState);
    document.addEventListener('click', onClick, true);
    return () => {
      activeGuards--;
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('click', onClick, true);
      // 저장해서 더 확인할 필요가 없는데 이 화면에 그대로 있으면, 넣어 둔 기록을 빼서
      // 다음 "뒤로 가기"가 한 번에 되게 한다. 다른 화면으로 떠나는 중이면 건드리지 않는다
      setTimeout(() => {
        if (mounted.current && activeGuards === 0 && location.href === url && onGuardEntry()) history.back();
      }, 0);
    };
  }, [dirty]);
}
