'use client';

// 저장하지 않은 변경이 있을 때 화면을 떠나려 하면 확인을 받는다.
// - 창 닫기·새로고침: 브라우저 기본 경고 (beforeunload)
// - 왼쪽 메뉴·"← 목록" 같은 화면 안 링크: 확인 창 (링크 클릭을 가로챔)

import { useEffect } from 'react';

export const UNSAVED_MESSAGE = '저장하지 않은 변경이 있습니다. 이 화면을 떠나면 변경 내용이 사라집니다.\n그래도 이동할까요?';

/** 새 탭으로 열거나 다른 사이트로 가는 링크는 이 화면을 떠나지 않으므로 묻지 않는다 */
function leavesThisPage(e: MouseEvent): boolean {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return false;
  return url.pathname !== location.pathname || url.search !== location.search;
}

export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // 캡처 단계에서 먼저 받아, 취소하면 Next.js 링크 처리까지 가지 않게 막는다
    const onClick = (e: MouseEvent) => {
      if (leavesThisPage(e) && !confirm(UNSAVED_MESSAGE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
}
