'use client';

import { formatDateTime, type Inquiry } from '@fandspa/shared';
import { useState } from 'react';

import { useLoad } from '@/components/use-load';
import { api } from '@/lib/api';

function InquiryCard({ q, onChanged }: { q: Inquiry; onChanged: () => void }) {
  const [answer, setAnswer] = useState(q.answer ?? '');
  const [open, setOpen] = useState(!q.answer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!answer.trim()) {
      setError('답변을 입력하세요');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.answerInquiry(q.id, answer.trim());
      onChanged();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="row">
        <span className={`badge ${q.answer ? 'accepted' : 'pending'}`}>{q.answer ? '답변 완료' : '답변 대기'}</span>
        <b>{q.title}</b>
        <span className="spacer" />
        <span className="muted">{formatDateTime(q.createdAt)}</span>
      </div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{q.body}</p>
      {q.answer && !open && (
        <div className="notice ok">
          <div style={{ whiteSpace: 'pre-wrap' }}>{q.answer}</div>
          <div className="row small" style={{ marginTop: 6 }}>
            <span className="muted">{formatDateTime(q.answeredAt)}</span>
            <button className="link small" onClick={() => setOpen(true)}>
              답변 고치기
            </button>
          </div>
        </div>
      )}
      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <textarea value={answer} placeholder="답변 내용 (이용자 앱에 보입니다)" onChange={(e) => setAnswer(e.target.value)} />
          <div className="row">
            <button className="primary" disabled={busy} onClick={submit}>
              {q.answer ? '답변 고쳐서 저장' : '답변 보내기'}
            </button>
            {q.answer && (
              <button disabled={busy} onClick={() => setOpen(false)}>
                취소
              </button>
            )}
          </div>
        </div>
      )}
      {error && <div className="notice error">{error}</div>}
    </div>
  );
}

export default function InquiriesPage() {
  const { data, error, reload } = useLoad(() => api.listInquiries());
  const [onlyOpen, setOnlyOpen] = useState(true);
  const list = (data ?? []).filter((q) => !onlyOpen || !q.answer);
  const waiting = (data ?? []).filter((q) => !q.answer).length;

  return (
    <>
      <h1>1:1 문의</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className={onlyOpen ? 'primary' : ''} onClick={() => setOnlyOpen(true)}>
          답변 대기 ({waiting})
        </button>
        <button className={!onlyOpen ? 'primary' : ''} onClick={() => setOnlyOpen(false)}>
          전체 ({data?.length ?? 0})
        </button>
      </div>
      {error && <div className="notice error">{error}</div>}
      {data && list.length === 0 && <p className="muted">{onlyOpen ? '답변을 기다리는 문의가 없습니다' : '문의가 없습니다'}</p>}
      {list.map((q) => (
        <InquiryCard key={`${q.id}-${q.answeredAt ?? ''}`} q={q} onChanged={reload} />
      ))}
    </>
  );
}
