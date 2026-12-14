'use client';

import { emptyFacility } from '@fandspa/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import FacilityForm from '@/components/FacilityForm';

export default function NewFacilityPage() {
  const router = useRouter();
  const [initial] = useState(emptyFacility);
  return (
    <>
      <p className="small">
        <Link href="/facilities">← 시설 목록</Link>
      </p>
      <h1>새 시설 등록</h1>
      <p className="muted">
        새 시설은 &apos;초안&apos;으로 저장됩니다. 내용을 확인한 뒤 &apos;검수 완료&apos; → &apos;노출&apos; 순서로 바꾸면 앱에 보입니다.
      </p>
      <FacilityForm initial={initial} onSaved={() => router.replace('/facilities')} />
    </>
  );
}
