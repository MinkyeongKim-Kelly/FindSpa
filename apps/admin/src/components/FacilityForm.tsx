'use client';

// 시설 등록·수정 폼. 새 시설과 기존 시설 수정에 함께 쓴다.
// 저장 전 검사는 공통 로직(packages/shared/src/admin.ts)의 validateFacility 로 한다.

import {
  AMENITY_LABEL,
  BATH_TYPE_LABEL,
  CATEGORIES,
  OPERATING_STATUS_LABEL,
  PHOTO_TAGS,
  PLACEHOLDER_PREFIX,
  POLICY_LABEL,
  PRICE_AUDIENCE_LABEL,
  PRICE_SLOT_LABEL,
  REVIEW_STATUS_LABEL,
  SAUNA_ROOM_LABEL,
  WEEKDAY_LABEL,
  validateFacility,
  type Closure,
  type DayHours,
  type Facility,
  type FieldIssue,
  type GeocodeCandidate,
  type Photo,
  type PolicyValue,
  type PriceItem,
} from '@fandspa/shared';
import { useEffect, useMemo, useRef, useState } from 'react';

import { api } from '@/lib/api';
import { confirmPublish } from '@/lib/confirm';

/** 월~일 순서로 보여 준다 (데이터는 0=일요일) */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function move<T>(list: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

// ---------- 작은 입력 부품 ----------

function NumInput({
  value,
  onChange,
  step,
  bad,
  placeholder,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  step?: string;
  bad?: boolean;
  placeholder?: string;
}) {
  return (
    <input
      type="number"
      step={step ?? '1'}
      className={bad ? 'bad' : undefined}
      placeholder={placeholder}
      value={value == null || Number.isNaN(value) ? '' : value}
      onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
    />
  );
}

function TriSelect({ value, onChange }: { value: boolean | null | undefined; onChange: (v: boolean | null) => void }) {
  return (
    <select
      value={value == null ? '' : value ? 'y' : 'n'}
      onChange={(e) => onChange(e.target.value === '' ? null : e.target.value === 'y')}
    >
      <option value="">모름</option>
      <option value="y">예</option>
      <option value="n">아니오</option>
    </select>
  );
}

function PolicySelect({ value, onChange }: { value: PolicyValue; onChange: (v: PolicyValue) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as PolicyValue)}>
      {(Object.keys(POLICY_LABEL) as PolicyValue[]).map((k) => (
        <option key={k} value={k}>
          {POLICY_LABEL[k]}
        </option>
      ))}
    </select>
  );
}

function Checks<K extends string>({
  labels,
  value,
  onChange,
}: {
  labels: Record<K, string>;
  value: K[];
  onChange: (v: K[]) => void;
}) {
  return (
    <div>
      {(Object.keys(labels) as K[]).map((k) => (
        <label key={k} className="check">
          <input type="checkbox" checked={value.includes(k)} onChange={() => onChange(toggle(value, k))} />
          {labels[k]}
        </label>
      ))}
    </div>
  );
}

export function PhotoView({ photo }: { photo: Photo }) {
  if (photo.url.startsWith(PLACEHOLDER_PREFIX)) {
    const tag = PHOTO_TAGS.find((t) => t.key === photo.tag)?.label ?? '';
    return <div className="img" style={{ background: '#9aa5b1' }}>샘플 자리표시 · {tag}</div>;
  }
  return <img className="img" src={photo.url} alt="" />;
}

// ---------- 폼 ----------

export default function FacilityForm({
  initial,
  onSaved,
}: {
  initial: Facility;
  onSaved: (id: string) => void;
}) {
  const [f, setF] = useState<Facility>(initial);
  // 저장을 한 번 눌러 본 뒤부터는 고칠 때마다 다시 검사해서 빨간 표시를 바로 지운다
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [geo, setGeo] = useState<{ busy: boolean; error?: string; candidates?: GeocodeCandidate[] }>({ busy: false });
  const [uploading, setUploading] = useState(0);
  const [photoUrl, setPhotoUrl] = useState('');
  // 이번 편집 중 올린 사진. 저장하면 쓰이지 않는 파일만 지우고, 저장 없이 나가면 모두 지운다
  const uploadedRef = useRef<string[]>([]);
  const savedRef = useRef(false);
  useEffect(
    () => () => {
      if (!savedRef.current && uploadedRef.current.length) api.discardUploads(uploadedRef.current);
    },
    [],
  );

  const issues: FieldIssue[] = useMemo(() => (tried ? validateFacility(f) : []), [tried, f]);
  const dirty = useMemo(() => JSON.stringify(f) !== JSON.stringify(initial), [f, initial]);

  // 저장하지 않고 창을 닫으려 하면 경고
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof Facility>(key: K, value: Facility[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const bad = (field: string) => issues.some((i) => i.field === field || i.field.startsWith(`${field}.`));

  // ---- 주소 → 좌표 ----
  async function findCoords() {
    setGeo({ busy: true });
    try {
      const token = await api.accessToken();
      const res = await fetch(`/api/geocode?query=${encodeURIComponent(f.address)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const body = (await res.json()) as { error?: string; candidates?: GeocodeCandidate[] };
      if (!res.ok) throw new Error(body.error ?? `오류 ${res.status}`);
      const candidates = body.candidates ?? [];
      if (candidates.length === 0) throw new Error('주소를 찾지 못했습니다. 도로명 주소로 다시 입력해 보세요.');
      if (candidates.length === 1) {
        setF((prev) => ({ ...prev, lat: candidates[0].lat, lng: candidates[0].lng }));
        setGeo({ busy: false });
      } else setGeo({ busy: false, candidates });
    } catch (e) {
      setGeo({ busy: false, error: (e as Error).message });
    }
  }

  // ---- 영업시간 ----
  const setDay = (day: number, h: DayHours | null) =>
    set(
      'weeklyHours',
      f.weeklyHours.map((x, i) => (i === day ? h : x)),
    );
  const copyMonday = (days: number[]) => {
    const mon = f.weeklyHours[1];
    set(
      'weeklyHours',
      f.weeklyHours.map((x, i) => (days.includes(i) ? (mon ? { ...mon } : null) : x)),
    );
  };

  // ---- 요금표 ----
  const setPrice = (i: number, patch: Partial<PriceItem>) =>
    set(
      'prices',
      f.prices.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    );

  // ---- 휴무 ----
  const setClosure = (i: number, patch: Partial<Closure>) =>
    set(
      'closures',
      f.closures.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    );

  // ---- 사진 ----
  const addPhotos = (urls: string[]) =>
    setF((prev) => {
      const hasMain = prev.photos.some((p) => p.isMain);
      const added = urls.map((url, i) => ({ url, tag: 'etc' as const, isMain: !hasMain && i === 0 }));
      return { ...prev, photos: [...prev.photos, ...added] };
    });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setSaveError(null);
    setUploading(files.length);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) throw new Error(`${file.name}: 사진 파일이 아닙니다`);
        const url = await api.uploadPhoto(file);
        uploadedRef.current.push(url);
        addPhotos([url]);
        setUploading((n) => n - 1);
      }
    } catch (e) {
      setSaveError(`사진 올리기 실패: ${(e as Error).message}`);
    } finally {
      setUploading(0);
    }
  }

  const setPhoto = (i: number, patch: Partial<Photo>) =>
    set(
      'photos',
      f.photos.map((p, j) => (j === i ? { ...p, ...patch } : patch.isMain ? { ...p, isMain: false } : p)),
    );

  // ---- 저장 ----
  async function save() {
    setSaveError(null);
    const found = validateFacility(f);
    setTried(true);
    if (found.length) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (f.reviewStatus === 'published' && initial.reviewStatus !== 'published' && !confirmPublish(f)) return;
    setSaving(true);
    try {
      const id = await api.saveFacility(f, uploadedRef.current);
      savedRef.current = true;
      onSaved(id);
    } catch (e) {
      setSaveError((e as Error).message);
      setSaving(false);
    }
  }

  const coordOk = f.lat !== 0 && f.lng !== 0;

  return (
    <>
      {issues.length > 0 && (
        <div className="notice error">
          저장하기 전에 고칠 곳이 있습니다
          <ul>
            {issues.map((i, n) => (
              <li key={n}>{i.message}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="card">
        <h2>기본 정보</h2>
        <div className="grid2">
          <label className="field">
            <span className="req">시설명</span>
            <input className={bad('name') ? 'bad' : ''} value={f.name} onChange={(e) => set('name', e.target.value)} />
          </label>
          <label className="field">
            전화번호
            <input value={f.phone ?? ''} placeholder="02-000-0000" onChange={(e) => set('phone', e.target.value)} />
          </label>
          <label className="field">
            홈페이지
            <input value={f.website ?? ''} placeholder="https://" onChange={(e) => set('website', e.target.value)} />
          </label>
        </div>
        <label className="field" style={{ marginTop: 12 }}>
          한줄 소개
          <input value={f.summary ?? ''} onChange={(e) => set('summary', e.target.value)} />
        </label>
        <div style={{ marginTop: 12 }}>
          <div className="muted" style={{ marginBottom: 4 }}>
            카테고리 <span style={{ color: 'var(--danger)' }}>*</span>
          </div>
          <div className={bad('categories') ? 'notice error' : ''} style={bad('categories') ? { padding: 6 } : undefined}>
            {CATEGORIES.map((c) => (
              <label key={c.key} className="check">
                <input
                  type="checkbox"
                  checked={f.categories.includes(c.key)}
                  onChange={() => set('categories', toggle(f.categories, c.key))}
                />
                <span style={{ color: c.color }}>●</span> {c.label}
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>위치</h2>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field" style={{ flex: 1, minWidth: 300 }}>
            <span className="req">주소</span>
            <input
              className={bad('address') ? 'bad' : ''}
              value={f.address}
              placeholder="도로명 주소 (예: 서울 중구 세종대로 110)"
              onChange={(e) => set('address', e.target.value)}
            />
          </label>
          <button type="button" onClick={findCoords} disabled={!f.address.trim() || geo.busy}>
            {geo.busy ? '찾는 중…' : '주소로 좌표 찾기'}
          </button>
        </div>
        {geo.error && (
          <div className="notice warn" style={{ marginTop: 10 }}>
            {geo.error}
          </div>
        )}
        {geo.candidates && (
          <div className="notice warn" style={{ marginTop: 10 }}>
            후보가 여러 개입니다. 맞는 주소를 고르세요.
            <ul>
              {geo.candidates.map((c, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setF((prev) => ({ ...prev, lat: c.lat, lng: c.lng }));
                      setGeo({ busy: false });
                    }}
                  >
                    {c.roadAddress || c.jibunAddress}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid2" style={{ marginTop: 12 }}>
          <label className="field">
            <span className="req">위도</span>
            <NumInput step="any" bad={bad('lat')} value={f.lat || null} onChange={(v) => set('lat', v ?? 0)} placeholder="37.5666" />
          </label>
          <label className="field">
            <span className="req">경도</span>
            <NumInput step="any" bad={bad('lat')} value={f.lng || null} onChange={(v) => set('lng', v ?? 0)} placeholder="126.9784" />
          </label>
          <div className="field" style={{ justifyContent: 'flex-end' }}>
            {coordOk && (
              <a
                href={`https://map.kakao.com/link/map/${encodeURIComponent(f.name || '위치')},${f.lat},${f.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                지도에서 위치 확인 ↗
              </a>
            )}
          </div>
          <label className="field">
            가까운 역
            <input value={f.nearestStation ?? ''} placeholder="서울역" onChange={(e) => set('nearestStation', e.target.value)} />
          </label>
          <label className="field">
            역에서 도보 (분)
            <NumInput bad={bad('stationWalkMin')} value={f.stationWalkMin} onChange={(v) => set('stationWalkMin', v)} />
          </label>
          <label className="field">
            주차
            <TriSelect value={f.parkingAvailable} onChange={(v) => set('parkingAvailable', v)} />
          </label>
          <label className="field">
            무료 주차
            <TriSelect value={f.parkingFree} onChange={(v) => set('parkingFree', v)} />
          </label>
        </div>
      </section>

      <section className="card">
        <h2>영업시간</h2>
        <label className="check">
          <input type="checkbox" checked={f.is24h} onChange={(e) => set('is24h', e.target.checked)} />
          24시간 영업
        </label>
        {!f.is24h && (
          <>
            <p className="muted">마감이 시작보다 이르면 다음 날 새벽까지 영업으로 봅니다 (예: 06:00 ~ 02:00).</p>
            <table style={{ width: 'auto' }}>
              <tbody>
                {DAY_ORDER.map((day) => {
                  const h = f.weeklyHours[day];
                  return (
                    <tr key={day} className={bad(`weeklyHours.${day}`) ? 'err' : ''}>
                      <td style={{ width: 40 }}>
                        <b style={{ color: day === 0 ? 'var(--danger)' : day === 6 ? 'var(--primary)' : undefined }}>
                          {WEEKDAY_LABEL[day]}
                        </b>
                      </td>
                      <td>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={h === null}
                            onChange={(e) => setDay(day, e.target.checked ? null : { open: '06:00', close: '22:00' })}
                          />
                          정기 휴무
                        </label>
                      </td>
                      <td>
                        {h && (
                          <span className="row">
                            <input type="time" value={h.open} onChange={(e) => setDay(day, { ...h, open: e.target.value })} />
                            ~
                            <input type="time" value={h.close} onChange={(e) => setDay(day, { ...h, close: e.target.value })} />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="row" style={{ marginTop: 8 }}>
              <button type="button" className="small" onClick={() => copyMonday([2, 3, 4, 5])}>
                월요일 시간을 화~금에 복사
              </button>
              <button type="button" className="small" onClick={() => copyMonday([0, 2, 3, 4, 5, 6])}>
                월요일 시간을 모든 요일에 복사
              </button>
            </div>
          </>
        )}
        <div className="grid2" style={{ marginTop: 12 }}>
          <label className="field">
            입장 마감 (마감 몇 분 전)
            <NumInput bad={bad('lastEntryMinutes')} value={f.lastEntryMinutes} onChange={(v) => set('lastEntryMinutes', v)} />
          </label>
          <label className="field">
            휴무 안내 문구
            <input value={f.holidayNote ?? ''} placeholder="매주 월요일 휴무" onChange={(e) => set('holidayNote', e.target.value)} />
          </label>
        </div>

        <h2 style={{ marginTop: 18 }}>임시 휴무</h2>
        {f.closures.map((c, i) => (
          <div key={i} className="row" style={{ marginBottom: 6 }}>
            <input type="date" className={bad(`closures.${i}`) ? 'bad' : ''} value={c.start} onChange={(e) => setClosure(i, { start: e.target.value })} />
            ~
            <input type="date" className={bad(`closures.${i}`) ? 'bad' : ''} value={c.end} onChange={(e) => setClosure(i, { end: e.target.value })} />
            <input placeholder="사유 (예: 내부 공사)" value={c.reason ?? ''} onChange={(e) => setClosure(i, { reason: e.target.value })} />
            <button type="button" className="small danger" onClick={() => set('closures', f.closures.filter((_, j) => j !== i))}>
              삭제
            </button>
          </div>
        ))}
        <button type="button" className="small" onClick={() => set('closures', [...f.closures, { start: today(), end: today(), reason: '' }])}>
          + 임시 휴무 추가
        </button>
      </section>

      <section className="card">
        <h2>요금</h2>
        <label className="field" style={{ maxWidth: 260 }}>
          <span className="req">성인 기본 요금 (원) — 필터·정렬 기준</span>
          <NumInput bad={bad('baseAdultPrice')} value={f.baseAdultPrice} onChange={(v) => set('baseAdultPrice', v ?? Number.NaN)} />
        </label>
        <table style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th>대상</th>
              <th>시간대</th>
              <th>표시 이름</th>
              <th>금액 (원)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {f.prices.map((p, i) => (
              <tr key={i} className={bad(`prices.${i}`) ? 'err' : ''}>
                <td>
                  <select value={p.audience} onChange={(e) => setPrice(i, { audience: e.target.value as PriceItem['audience'] })}>
                    {(Object.keys(PRICE_AUDIENCE_LABEL) as PriceItem['audience'][]).map((k) => (
                      <option key={k} value={k}>
                        {PRICE_AUDIENCE_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <select value={p.slot} onChange={(e) => setPrice(i, { slot: e.target.value as PriceItem['slot'] })}>
                    {(Object.keys(PRICE_SLOT_LABEL) as PriceItem['slot'][]).map((k) => (
                      <option key={k} value={k}>
                        {PRICE_SLOT_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input value={p.label} placeholder="성인 주간" onChange={(e) => setPrice(i, { label: e.target.value })} />
                </td>
                <td>
                  <NumInput value={p.amount} onChange={(v) => setPrice(i, { amount: v ?? Number.NaN })} />
                </td>
                <td className="row">
                  <button type="button" className="small" onClick={() => set('prices', move(f.prices, i, -1))}>
                    ↑
                  </button>
                  <button type="button" className="small" onClick={() => set('prices', move(f.prices, i, 1))}>
                    ↓
                  </button>
                  <button type="button" className="small danger" onClick={() => set('prices', f.prices.filter((_, j) => j !== i))}>
                    삭제
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          type="button"
          className="small"
          style={{ marginTop: 8 }}
          onClick={() =>
            set('prices', [
              ...f.prices,
              f.prices.length === 0 && f.baseAdultPrice > 0
                ? { audience: 'adult', slot: 'all', label: '성인', amount: f.baseAdultPrice }
                : { audience: 'adult', slot: 'all', label: '', amount: 0 },
            ])
          }
        >
          + 요금 줄 추가
        </button>
      </section>

      <section className="card">
        <h2>탕·시설</h2>
        <div className="muted">탕 종류</div>
        <Checks labels={BATH_TYPE_LABEL} value={f.bathTypes} onChange={(v) => set('bathTypes', v)} />
        <div className="muted" style={{ marginTop: 10 }}>
          찜질방 종류
        </div>
        <Checks labels={SAUNA_ROOM_LABEL} value={f.saunaRooms} onChange={(v) => set('saunaRooms', v)} />
        <div className="muted" style={{ marginTop: 10 }}>
          편의시설
        </div>
        <Checks labels={AMENITY_LABEL} value={f.amenities} onChange={(v) => set('amenities', v)} />
        <div className="row" style={{ marginTop: 10 }}>
          <label className="check">
            <input type="checkbox" checked={f.springWater} onChange={(e) => set('springWater', e.target.checked)} />
            온천수
          </label>
          <label className="check">
            <input type="checkbox" checked={f.hasPrivateBath} onChange={(e) => set('hasPrivateBath', e.target.checked)} />
            개별탕·가족탕 있음
          </label>
          <label className="field">
            수질
            <input value={f.waterType ?? ''} placeholder="알칼리성 단순천" onChange={(e) => set('waterType', e.target.value)} />
          </label>
        </div>
      </section>

      <section className="card">
        <h2>이용 정책</h2>
        <div className="grid2">
          <label className="field">
            문신
            <PolicySelect value={f.tattooPolicy} onChange={(v) => set('tattooPolicy', v)} />
          </label>
          <label className="field">
            반려동물
            <PolicySelect value={f.petPolicy} onChange={(v) => set('petPolicy', v)} />
          </label>
          <label className="field">
            숙박(수면)
            <PolicySelect value={f.overnightPolicy} onChange={(v) => set('overnightPolicy', v)} />
          </label>
          <label className="field">
            남녀 구분
            <TriSelect value={f.genderSeparated} onChange={(v) => set('genderSeparated', v)} />
          </label>
          <label className="field">
            혼탕
            <TriSelect value={f.mixedBath} onChange={(v) => set('mixedBath', v)} />
          </label>
          <label className="field">
            연령 제한
            <input value={f.ageLimit ?? ''} placeholder="만 7세 이상" onChange={(e) => set('ageLimit', e.target.value)} />
          </label>
        </div>
      </section>

      <section className="card">
        <h2>사진</h2>
        <p className="muted">
          테두리가 파란 사진이 대표 사진입니다. 큰 사진은 올릴 때 자동으로 줄어듭니다. 사진 출처·저작권을 꼭 확인하세요.
        </p>
        <div className="photos">
          {f.photos.map((p, i) => (
            <div key={i} className={`photo${p.isMain ? ' is-main' : ''}${bad(`photos.${i}`) ? ' bad' : ''}`}>
              <PhotoView photo={p} />
              <div className="body">
                <label className="check">
                  <input type="radio" name="main-photo" checked={p.isMain} onChange={() => setPhoto(i, { isMain: true })} />
                  대표 사진
                </label>
                <select value={p.tag} onChange={(e) => setPhoto(i, { tag: e.target.value as Photo['tag'] })}>
                  {PHOTO_TAGS.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <div className="row" style={{ gap: 4 }}>
                  <button type="button" className="small" onClick={() => set('photos', move(f.photos, i, -1))}>
                    ←
                  </button>
                  <button type="button" className="small" onClick={() => set('photos', move(f.photos, i, 1))}>
                    →
                  </button>
                  <span className="spacer" />
                  <button type="button" className="small danger" onClick={() => set('photos', f.photos.filter((_, j) => j !== i))}>
                    삭제
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <label className="btn">
            {uploading ? `올리는 중… (${uploading}장 남음)` : '사진 파일 올리기'}
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              disabled={uploading > 0}
              onChange={(e) => {
                upload(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <span className="muted">또는</span>
          <input placeholder="사진 주소(URL) 붙여넣기" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} style={{ minWidth: 280 }} />
          <button
            type="button"
            disabled={!/^https?:\/\//.test(photoUrl.trim())}
            onClick={() => {
              addPhotos([photoUrl.trim()]);
              setPhotoUrl('');
            }}
          >
            추가
          </button>
        </div>
      </section>

      <section className="card">
        <h2>관리</h2>
        <div className="grid2">
          <label className="field">
            검수 상태
            <select value={f.reviewStatus} onChange={(e) => set('reviewStatus', e.target.value as Facility['reviewStatus'])}>
              {(Object.keys(REVIEW_STATUS_LABEL) as Facility['reviewStatus'][]).map((k) => (
                <option key={k} value={k}>
                  {REVIEW_STATUS_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            운영 상태
            <select value={f.operatingStatus} onChange={(e) => set('operatingStatus', e.target.value as Facility['operatingStatus'])}>
              {(Object.keys(OPERATING_STATUS_LABEL) as Facility['operatingStatus'][]).map((k) => (
                <option key={k} value={k}>
                  {OPERATING_STATUS_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            데이터 출처
            <input value={f.dataSource} onChange={(e) => set('dataSource', e.target.value)} />
          </label>
          <label className="field">
            요금 확인일
            <input type="date" value={f.pricesCheckedAt ?? ''} onChange={(e) => set('pricesCheckedAt', e.target.value || null)} />
          </label>
          <label className="field">
            영업시간 확인일
            <input type="date" value={f.hoursCheckedAt ?? ''} onChange={(e) => set('hoursCheckedAt', e.target.value || null)} />
          </label>
          <label className="field">
            마지막 확인일
            <input type="date" value={f.lastVerifiedAt ?? ''} onChange={(e) => set('lastVerifiedAt', e.target.value || null)} />
          </label>
        </div>
        <button
          type="button"
          className="small"
          style={{ marginTop: 10 }}
          onClick={() => setF((prev) => ({ ...prev, pricesCheckedAt: today(), hoursCheckedAt: today(), lastVerifiedAt: today() }))}
        >
          오늘 요금·영업시간을 확인했음
        </button>
      </section>

      <div className="savebar">
        <button className="primary" onClick={save} disabled={saving || uploading > 0}>
          {saving ? '저장 중…' : '저장'}
        </button>
        {dirty && !saving && <span className="muted">저장하지 않은 변경이 있습니다</span>}
        {saveError && <span style={{ color: 'var(--danger)' }}>{saveError}</span>}
      </div>
    </>
  );
}
