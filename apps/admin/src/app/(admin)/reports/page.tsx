'use client';

import { REPORT_STATUS_LABEL, formatDateTime, type Report, type ReportStatus } from '@fandspa/shared';
import Link from 'next/link';
import { useState } from 'react';

import { useLoad } from '@/components/use-load';
import { api } from '@/lib/api';

const TABS: (ReportStatus | 'all')[] = ['pending', 'accepted', 'rejected', 'all'];

function ReportCard({ r, onChanged }: { r: Report; onChanged: () => void }) {
  const [note, setNote] = useState(r.adminNote ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(status: ReportStatus) {
    setBusy(true);
    setError(null);
    try {
      await api.updateReport(r.id, status, note.trim() || null);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="row">
        <span className={`badge ${r.status}`}>{REPORT_STATUS_LABEL[r.status]}</span>
        <b>[{r.field}]</b>
        {r.facilityName ? (
          <Link href={`/facilities/${encodeURIComponent(r.facilityId)}`} target="_blank">
            {r.facilityName} ↗
          </Link>
        ) : (
          <span className="muted">(삭제된 시설)</span>
        )}
        <span className="spacer" />
        <span className="muted">{formatDateTime(r.createdAt)}</span>
      </div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{r.content}</p>
      {r.photoUrl && (
        <a href={r.photoUrl} target="_blank" rel="noreferrer">
          <img src={r.photoUrl} alt="제보 사진" style={{ maxWidth: 240, maxHeight: 180, borderRadius: 6 }} />
        </a>
      )}
      <div className="row" style={{ marginTop: 10, alignItems: 'flex-end' }}>
        <label className="field" style={{ flex: 1, minWidth: 260 }}>
          처리 메모 (이용자에게 보이지 않음)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 전화로 확인 후 요금 수정함" />
        </label>
        <button className="primary" disabled={busy} onClick={() => update('accepted')}>
          반영함
        </button>
        <button disabled={busy} onClick={() => update('rejected')}>
          반려
        </button>
        {r.status !== 'pending' && (
          <button className="link" disabled={busy} onClick={() => update('pending')}>
            대기로 되돌리기
          </button>
        )}
      </div>
      {r.handledAt && <p className="muted">처리: {formatDateTime(r.handledAt)}</p>}
      {error && <div className="notice error">{error}</div>}
    </div>
  );
}

export default function ReportsPage() {
  const { data, error, reload } = useLoad(() => api.listReports());
  const [tab, setTab] = useState<ReportStatus | 'all'>('pending');
  const list = (data ?? []).filter((r) => tab === 'all' || r.status === tab);
  const count = (t: ReportStatus | 'all') => (data ?? []).filter((r) => t === 'all' || r.status === t).length;

  return (
    <>
      <h1>정보 수정 제보</h1>
      <p className="muted">
        이용자가 보낸 제보입니다. 내용을 확인해 시설 정보를 고친 뒤(시설 이름을 누르면 새 탭에서 열림) &apos;반영함&apos;을
        누르세요.
      </p>
      <div className="row" style={{ marginBottom: 12 }}>
        {TABS.map((t) => (
          <button key={t} className={tab === t ? 'primary' : ''} onClick={() => setTab(t)}>
            {t === 'all' ? '전체' : REPORT_STATUS_LABEL[t]} ({count(t)})
          </button>
        ))}
      </div>
      {error && <div className="notice error">{error}</div>}
      {data && list.length === 0 && <p className="muted">제보가 없습니다</p>}
      {list.map((r) => (
        <ReportCard key={`${r.id}-${r.status}`} r={r} onChanged={reload} />
      ))}
    </>
  );
}
