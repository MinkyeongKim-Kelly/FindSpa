'use client';

import {
  CATEGORIES,
  CATEGORY_LABEL,
  OPERATING_STATUS_LABEL,
  REVIEW_STATUS_LABEL,
  type Category,
  type Facility,
  type OperatingStatus,
  type ReviewStatus,
} from '@fandspa/shared';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { useLoad } from '@/components/use-load';
import { api } from '@/lib/api';
import { confirmPublish } from '@/lib/confirm';
import { resetSampleData } from '@/lib/sample-api';

const REVIEW_KEYS = Object.keys(REVIEW_STATUS_LABEL) as ReviewStatus[];
const OPERATING_KEYS = Object.keys(OPERATING_STATUS_LABEL) as OperatingStatus[];

export default function FacilitiesPage() {
  const { data, error, reload } = useLoad(() => api.listFacilities());
  const [q, setQ] = useState('');
  const [review, setReview] = useState<ReviewStatus | ''>('');
  const [operating, setOperating] = useState<OperatingStatus | ''>('');
  const [category, setCategory] = useState<Category | ''>('');
  const [actionError, setActionError] = useState<string | null>(null);

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (data ?? []).filter(
      (f) =>
        (!review || f.reviewStatus === review) &&
        (!operating || f.operatingStatus === operating) &&
        (!category || f.categories.includes(category)) &&
        words.every((w) => `${f.name} ${f.address} ${f.nearestStation ?? ''}`.toLowerCase().includes(w)),
    );
  }, [data, q, review, operating, category]);

  const counts = useMemo(() => {
    const c: Record<ReviewStatus, number> = { draft: 0, reviewed: 0, published: 0 };
    for (const f of data ?? []) c[f.reviewStatus]++;
    return c;
  }, [data]);

  async function run(action: () => Promise<void>) {
    setActionError(null);
    try {
      await action();
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  function changeReview(f: Facility, next: ReviewStatus) {
    if (next === 'published' && !confirmPublish(f)) return;
    run(() => api.updateStatus(f.id, { reviewStatus: next }));
  }

  function changeOperating(f: Facility, next: OperatingStatus) {
    if (next === 'closed_permanently' && !confirm(`"${f.name}" 을(를) 폐업 처리할까요? 앱에서 보이지 않게 됩니다.`)) return;
    run(() => api.updateStatus(f.id, { operatingStatus: next }));
  }

  function remove(f: Facility) {
    if (!confirm(`"${f.name}" 을(를) 완전히 삭제할까요?\n되돌릴 수 없습니다. 문을 닫은 곳이면 삭제 대신 '폐업'으로 바꾸는 것을 권장합니다.`)) return;
    run(() => api.deleteFacility(f.id));
  }

  return (
    <>
      <div className="row" style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0 }}>시설</h1>
        <span className="muted">
          전체 {data?.length ?? 0}곳 · 초안 {counts.draft} · 검수 완료 {counts.reviewed} · 노출 {counts.published}
        </span>
        <span className="spacer" />
        {api.mode === 'sample' && (
          <button
            onClick={() => {
              if (confirm('이 브라우저에서 고친 내용을 모두 지우고 샘플 30곳으로 되돌릴까요?')) {
                resetSampleData();
                reload();
              }
            }}
          >
            샘플로 되돌리기
          </button>
        )}
        <Link className="btn primary" href="/facilities/new">
          + 새 시설 등록
        </Link>
      </div>

      <div className="card row">
        <input placeholder="이름·주소·역 검색" value={q} onChange={(e) => setQ(e.target.value)} style={{ minWidth: 240 }} />
        <select value={review} onChange={(e) => setReview(e.target.value as ReviewStatus | '')}>
          <option value="">검수 상태 전체</option>
          {REVIEW_KEYS.map((k) => (
            <option key={k} value={k}>
              {REVIEW_STATUS_LABEL[k]}
            </option>
          ))}
        </select>
        <select value={operating} onChange={(e) => setOperating(e.target.value as OperatingStatus | '')}>
          <option value="">운영 상태 전체</option>
          {OPERATING_KEYS.map((k) => (
            <option key={k} value={k}>
              {OPERATING_STATUS_LABEL[k]}
            </option>
          ))}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value as Category | '')}>
          <option value="">카테고리 전체</option>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        {(q || review || operating || category) && (
          <button
            className="link"
            onClick={() => {
              setQ('');
              setReview('');
              setOperating('');
              setCategory('');
            }}
          >
            조건 지우기
          </button>
        )}
      </div>

      {error && <div className="notice error">{error}</div>}
      {actionError && <div className="notice error">{actionError}</div>}
      {!data && !error && <p className="muted">불러오는 중…</p>}

      {data && (
        <table>
          <thead>
            <tr>
              <th>시설명</th>
              <th>카테고리</th>
              <th>주소</th>
              <th>검수 상태</th>
              <th>운영 상태</th>
              <th>확인일</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((f) => (
              <tr key={f.id}>
                <td>
                  <Link href={`/facilities/${encodeURIComponent(f.id)}`}>
                    <b>{f.name}</b>
                  </Link>
                </td>
                <td className="small">{f.categories.map((c) => CATEGORY_LABEL[c]).join(', ')}</td>
                <td className="small">{f.address}</td>
                <td>
                  <select
                    className={`badge ${f.reviewStatus}`}
                    value={f.reviewStatus}
                    onChange={(e) => changeReview(f, e.target.value as ReviewStatus)}
                  >
                    {REVIEW_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {REVIEW_STATUS_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    className={`badge ${f.operatingStatus}`}
                    value={f.operatingStatus}
                    onChange={(e) => changeOperating(f, e.target.value as OperatingStatus)}
                  >
                    {OPERATING_KEYS.map((k) => (
                      <option key={k} value={k}>
                        {OPERATING_STATUS_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="small">{f.lastVerifiedAt ?? <span className="muted">없음</span>}</td>
                <td>
                  <button className="small danger" onClick={() => remove(f)}>
                    삭제
                  </button>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">
                  조건에 맞는 시설이 없습니다
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </>
  );
}
