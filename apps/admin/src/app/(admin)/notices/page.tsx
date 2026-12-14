'use client';

import { formatDateTime, type Notice } from '@fandspa/shared';
import { useState } from 'react';

import { useLoad } from '@/components/use-load';
import { api } from '@/lib/api';
import type { NoticeInput } from '@/lib/api-types';
import { useUnsavedGuard } from '@/lib/unsaved';

const BLANK: NoticeInput = { id: null, title: '', body: '', isPublished: false };

export default function NoticesPage() {
  const { data, error, reload } = useLoad(() => api.listNotices());
  const [editing, setEditing] = useState<NoticeInput | null>(null);
  // 편집을 시작할 때의 값. 바뀐 게 있으면 다른 메뉴로 갈 때 확인
  const [original, setOriginal] = useState<NoticeInput | null>(null);
  useUnsavedGuard(!!editing && JSON.stringify(editing) !== JSON.stringify(original));

  function startEdit(n: NoticeInput | null) {
    setEditing(n);
    setOriginal(n);
  }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      reload();
      return true;
    } catch (e) {
      setActionError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!editing) return;
    if (!editing.title.trim() || !editing.body.trim()) {
      setActionError('제목과 내용을 모두 입력하세요');
      return;
    }
    const n = { ...editing, title: editing.title.trim(), body: editing.body.trim() };
    if (await run(() => api.saveNotice(n))) startEdit(null);
  }

  const edit = (n: Notice) => startEdit({ id: n.id, title: n.title, body: n.body, isPublished: n.isPublished });

  return (
    <>
      <div className="row" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>공지</h1>
        <span className="spacer" />
        {!editing && (
          <button className="primary" onClick={() => startEdit({ ...BLANK })}>
            + 새 공지
          </button>
        )}
      </div>

      {actionError && <div className="notice error">{actionError}</div>}

      {editing && (
        <div className="card">
          <h2>{editing.id ? '공지 수정' : '새 공지'}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label className="field">
              제목
              <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </label>
            <label className="field">
              내용
              <textarea
                style={{ minHeight: 180 }}
                value={editing.body}
                onChange={(e) => setEditing({ ...editing, body: e.target.value })}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={editing.isPublished}
                onChange={(e) => setEditing({ ...editing, isPublished: e.target.checked })}
              />
              앱에 게시 (끄면 임시 저장)
            </label>
            <div className="row">
              <button className="primary" disabled={busy} onClick={save}>
                저장
              </button>
              <button disabled={busy} onClick={() => startEdit(null)}>
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <div className="notice error">{error}</div>}
      {data && data.length === 0 && <p className="muted">공지가 없습니다</p>}
      {data && data.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>제목</th>
              <th>상태</th>
              <th>게시일</th>
              <th>작성일</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.map((n) => (
              <tr key={n.id}>
                <td>
                  <b>{n.title}</b>
                  <div className="muted" style={{ whiteSpace: 'pre-wrap', maxHeight: 60, overflow: 'hidden' }}>
                    {n.body}
                  </div>
                </td>
                <td>
                  <span className={`badge ${n.isPublished ? 'published' : 'draft'}`}>{n.isPublished ? '게시 중' : '임시 저장'}</span>
                </td>
                <td className="small">{formatDateTime(n.publishedAt)}</td>
                <td className="small">{formatDateTime(n.createdAt)}</td>
                <td>
                  <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                    <button className="small" disabled={busy} onClick={() => edit(n)}>
                      수정
                    </button>
                    <button
                      className="small"
                      disabled={busy}
                      onClick={() => run(() => api.saveNotice({ id: n.id, title: n.title, body: n.body, isPublished: !n.isPublished }))}
                    >
                      {n.isPublished ? '게시 중단' : '게시'}
                    </button>
                    <button
                      className="small danger"
                      disabled={busy}
                      onClick={() => confirm(`"${n.title}" 공지를 삭제할까요?`) && run(() => api.deleteNotice(n.id))}
                    >
                      삭제
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
