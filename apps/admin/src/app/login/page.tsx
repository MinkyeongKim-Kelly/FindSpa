'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { api } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [signUp, setSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // 샘플 모드이거나 이미 로그인했으면 바로 들어감
  useEffect(() => {
    if (api.mode === 'sample') {
      router.replace('/facilities');
      return;
    }
    api.getUser().then((u) => u && router.replace('/facilities'));
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (signUp) {
        if (password.length < 8) throw new Error('비밀번호는 8자 이상으로 정하세요');
        setInfo(await api.signUp(email.trim(), password));
        setSignUp(false);
      } else {
        await api.signIn(email.trim(), password);
        router.replace('/facilities');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <form className="card" style={{ width: 380 }} onSubmit={submit}>
        <h1>Fand Spa 관리자</h1>
        {error && <div className="notice error">{error}</div>}
        {info && <div className="notice ok">{info}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label className="field">
            이메일
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            비밀번호
            <input
              type="password"
              required
              autoComplete={signUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? '잠시만요…' : signUp ? '가입하기' : '로그인'}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              setSignUp(!signUp);
              setError(null);
            }}
          >
            {signUp ? '이미 계정이 있으면 로그인' : '처음이면 가입'}
          </button>
          {signUp && (
            <p className="muted" style={{ margin: 0 }}>
              가입만 해서는 관리자가 되지 않습니다. 가입 후 로그인하면 관리자로 지정하는 방법을 안내합니다.
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
