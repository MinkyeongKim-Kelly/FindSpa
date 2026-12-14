'use client';

// 관리자 화면 입구: 로그인했는지, 관리자인지 확인한 뒤에만 화면을 보여 준다.
// (진짜 권한 검사는 DB가 한다. 여기서는 권한 없는 사람에게 빈 화면 대신 안내를 보여 주는 역할)

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { api } from '@/lib/api';
import type { AdminUser } from '@/lib/api-types';

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'not-admin'; user: AdminUser }
  | { kind: 'ok'; user: AdminUser };

/** 내 PC에서 띄운 관리자 웹인지 (배포한 사이트가 아닌지) */
const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

const MENU = [
  { href: '/facilities', label: '시설' },
  { href: '/import', label: 'CSV 대량 등록' },
  { href: '/reports', label: '정보 수정 제보' },
  { href: '/notices', label: '공지' },
  { href: '/inquiries', label: '1:1 문의' },
];

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let alive = true;
    async function check() {
      try {
        const user = await api.getUser();
        if (!alive) return;
        if (!user) {
          router.replace('/login');
          return;
        }
        const admin = await api.isAdmin();
        if (alive) setState(admin ? { kind: 'ok', user } : { kind: 'not-admin', user });
      } catch (e) {
        if (alive) setState({ kind: 'error', message: (e as Error).message });
      }
    }
    check();
    const off = api.onAuthChange(check);
    return () => {
      alive = false;
      off();
    };
  }, [router]);

  async function logout() {
    await api.signOut();
    router.replace('/login');
  }

  if (state.kind === 'loading') return <div className="center muted">확인 중…</div>;

  if (state.kind === 'error') {
    return (
      <div className="center">
        <div className="card" style={{ maxWidth: 560 }}>
          <h2>서버에 연결하지 못했습니다</h2>
          <div className="notice error">{state.message}</div>
          <p className="small">
            apps/admin/.env.local 의 Supabase 주소·키가 맞는지, Supabase 에 supabase/001_schema.sql 과 003_admin.sql
            을 실행했는지 확인하세요.
          </p>
          <button onClick={() => location.reload()}>다시 시도</button>
        </div>
      </div>
    );
  }

  if (state.kind === 'not-admin') {
    const sql = `insert into admins (user_id) select id from auth.users where email = '${state.user.email.replace(/'/g, "''")}';`;
    return (
      <div className="center">
        <div className="card" style={{ maxWidth: 620 }}>
          <h2>관리자 권한이 없는 계정입니다</h2>
          <p>
            <b>{state.user.email}</b> 으로 로그인했습니다. 이 계정을 관리자로 지정하려면 Supabase 대시보드 → SQL
            Editor 에 아래 한 줄을 붙여넣고 Run 을 누른 뒤, 이 화면을 새로고침하세요.
          </p>
          <pre className="code">{sql}</pre>
          <div className="row">
            <button onClick={() => navigator.clipboard.writeText(sql)}>SQL 복사</button>
            <button onClick={() => location.reload()}>새로고침</button>
            <button onClick={logout}>로그아웃</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="shell">
      <nav className="side">
        <div className="brand">Fand Spa 관리자</div>
        {MENU.map((m) => (
          <Link key={m.href} href={m.href} className={pathname.startsWith(m.href) ? 'on' : ''}>
            {m.label}
          </Link>
        ))}
        <div className="who">
          {state.user.email}
          {api.mode === 'supabase' && (
            <div>
              <button className="link small" style={{ color: '#9aa5b1', padding: 0 }} onClick={logout}>
                로그아웃
              </button>
            </div>
          )}
        </div>
      </nav>
      <main className="main">
        {api.mode === 'sample' && !isLocal() && (
          <div className="notice error">
            <b>인터넷에 올린 사이트가 샘플 모드입니다.</b> 배포 설정(Vercel 환경 변수)에 NEXT_PUBLIC_SUPABASE_URL 과
            NEXT_PUBLIC_SUPABASE_KEY 를 넣고 다시 배포하세요. 지금 화면에서 고친 내용은 실제 앱에 반영되지 않습니다.
          </div>
        )}
        {api.mode === 'sample' && (
          <div className="notice warn">
            <b>샘플 모드</b> — Supabase 키가 없어 샘플 시설 30곳으로 동작합니다. 고친 내용은 이 브라우저에만 임시 저장되고
            앱에는 반영되지 않습니다. (키 넣는 법: apps/admin/.env.example)
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
