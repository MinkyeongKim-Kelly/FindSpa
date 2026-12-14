'use client';

import { REVIEW_STATUS_LABEL } from '@fandspa/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

import FacilityForm from '@/components/FacilityForm';
import { useLoad } from '@/components/use-load';
import { api } from '@/lib/api';

export default function EditFacilityPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const facilityId = decodeURIComponent(id);
  const { data, error, loading } = useLoad(() => api.getFacility(facilityId));

  return (
    <>
      <p className="small">
        <Link href="/facilities">← 시설 목록</Link>
      </p>
      {error && <div className="notice error">{error}</div>}
      {loading && <p className="muted">불러오는 중…</p>}
      {!loading && !error && !data && <div className="notice error">시설을 찾을 수 없습니다. 이미 삭제되었을 수 있습니다.</div>}
      {data && (
        <>
          <h1>
            {data.name} <span className={`badge ${data.reviewStatus}`}>{REVIEW_STATUS_LABEL[data.reviewStatus]}</span>
          </h1>
          <FacilityForm key={data.id} initial={data} onSaved={() => router.replace('/facilities')} />
        </>
      )}
    </>
  );
}
