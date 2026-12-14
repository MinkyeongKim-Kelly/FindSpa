'use client';

import {
  CSV_COLUMNS,
  applyCsvGeocode,
  csvTemplate,
  decodeCsvBytes,
  importFacilitiesCsv,
  type CsvImportResult,
} from '@fandspa/shared';
import Link from 'next/link';
import { useState } from 'react';

import { api } from '@/lib/api';
import { GeocodeError, geocodeAddress } from '@/lib/geocode-client';

type SaveResult = { ok: true } | { ok: false; message: string };

const normName = (s: string) => s.replace(/\s+/g, '');

function downloadTemplate() {
  const blob = new Blob([csvTemplate()], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fandspa-시설-등록-양식.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function ImportPage() {
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [existing, setExisting] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Record<number, SaveResult>>({});
  const [running, setRunning] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function readFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSaved({});
    setFileName(file.name);
    try {
      const text = decodeCsvBytes(new Uint8Array(await file.arrayBuffer()));
      setResult(importFacilitiesCsv(text));
      // 이미 있는 시설과 이름이 같으면 중복일 수 있어 알려 준다
      const all = await api.listFacilities();
      setExisting(new Set(all.map((f) => normName(f.name))));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const rows = result?.rows ?? [];
  // 좌표를 아직 못 채운 줄은 등록하지 않는다
  const valid = rows.filter((r) => r.facility && !r.needsCoords);
  const pending = valid.filter((r) => !saved[r.line]?.ok);
  const needCoords = rows.filter((r) => r.needsCoords);

  /** 위도·경도가 빈 줄을 주소로 하나씩 찾아 채운다 */
  async function fillCoords() {
    if (!result) return;
    setGeocoding(true);
    setError(null);
    let next = result.rows;
    try {
      for (const r of needCoords) {
        const candidates = await geocodeAddress(r.facility!.address);
        next = next.map((x) => (x.line === r.line ? applyCsvGeocode(x, candidates) : x));
        setResult({ ...result, rows: next });
      }
    } catch (e) {
      // 키가 없거나 권한 문제면 나머지 줄도 같은 오류라 멈춘다
      setError(
        e instanceof GeocodeError && e.fatal
          ? e.message
          : `좌표 찾기 중 오류: ${(e as Error).message}`,
      );
    } finally {
      setGeocoding(false);
    }
  }

  async function registerAll() {
    if (!confirm(`정상인 ${pending.length}곳을 '초안' 상태로 등록할까요?`)) return;
    setRunning(true);
    for (const r of pending) {
      try {
        await api.saveFacility(r.facility!);
        setSaved((s) => ({ ...s, [r.line]: { ok: true } }));
      } catch (e) {
        setSaved((s) => ({ ...s, [r.line]: { ok: false, message: (e as Error).message } }));
      }
    }
    setRunning(false);
  }

  const doneCount = Object.values(saved).filter((s) => s.ok).length;

  return (
    <>
      <h1>CSV 대량 등록</h1>

      <div className="card">
        <h2>1. 양식 내려받기</h2>
        <p className="small">
          엑셀에서 양식을 열어 한 줄에 시설 하나씩 채운 뒤 <b>CSV</b> 로 저장하세요. (&quot;CSV UTF-8&quot; 과 일반 &quot;CSV&quot; 모두
          됩니다.) 여러 값은 <code>/</code> 로 구분합니다 (예: 찜질방/스파). 등록된 시설은 모두 <b>초안</b>으로 들어가므로, 사진을
          넣고 검수한 뒤 노출하세요.
        </p>
        <div className="row">
          <button onClick={downloadTemplate}>양식 파일 내려받기</button>
          <details>
            <summary className="small" style={{ cursor: 'pointer' }}>
              칸 설명 보기
            </summary>
            <table style={{ marginTop: 8 }}>
              <thead>
                <tr>
                  <th>칸</th>
                  <th>예시</th>
                  <th>설명</th>
                </tr>
              </thead>
              <tbody>
                {CSV_COLUMNS.map((c) => (
                  <tr key={c.header}>
                    <td>
                      {c.header}
                      {c.required && <span style={{ color: 'var(--danger)' }}> *</span>}
                    </td>
                    <td className="small">{c.example}</td>
                    <td className="small muted">{c.help}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      </div>

      <div className="card">
        <h2>2. 파일 올려서 미리 보기</h2>
        <label className="btn">
          CSV 파일 고르기
          <input
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              readFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {fileName && <span className="muted"> {fileName}</span>}
      </div>

      {error && <div className="notice error">{error}</div>}
      {result?.fileErrors.map((m) => (
        <div key={m} className="notice error">
          {m}
        </div>
      ))}

      {rows.length > 0 && (
        <div className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>3. 확인 후 등록</h2>
            <span className="muted">
              전체 {rows.length}줄 · 정상 {valid.length}
              {needCoords.length > 0 && ` · 좌표 찾기 필요 ${needCoords.length}`} · 오류{' '}
              {rows.length - valid.length - needCoords.length}
              {doneCount > 0 && ` · 등록 완료 ${doneCount}`}
            </span>
            <span className="spacer" />
            {needCoords.length > 0 && (
              <button disabled={geocoding || running} onClick={fillCoords}>
                {geocoding ? '좌표 찾는 중…' : `주소로 좌표 채우기 (${needCoords.length}줄)`}
              </button>
            )}
            <button className="primary" disabled={running || geocoding || pending.length === 0} onClick={registerAll}>
              {running ? '등록 중…' : `정상 ${pending.length}곳 초안으로 등록`}
            </button>
          </div>
          {rows.length > valid.length + needCoords.length && (
            <p className="small muted">오류가 있는 줄은 등록되지 않습니다. 엑셀에서 고친 뒤 파일을 다시 올리세요.</p>
          )}
          {doneCount > 0 && !running && (
            <div className="notice ok">
              {doneCount}곳을 초안으로 등록했습니다. <Link href="/facilities">시설 목록</Link>에서 &apos;초안&apos;으로 걸러 확인하세요.
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>줄</th>
                <th>시설명</th>
                <th>결과</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const s = saved[r.line];
                const dup = r.facility && existing.has(normName(r.name));
                return (
                  <tr key={r.line} className={r.errors.length || (s && !s.ok) ? 'err' : ''}>
                    <td>{r.line}</td>
                    <td>{r.name}</td>
                    <td className="small">
                      {r.errors.length > 0 ? (
                        <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--danger)' }}>
                          {r.errors.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      ) : s?.ok ? (
                        <span className="badge accepted">등록됨</span>
                      ) : s ? (
                        <span style={{ color: 'var(--danger)' }}>등록 실패: {s.message}</span>
                      ) : r.needsCoords ? (
                        <span className="badge pending">좌표 찾기 필요 (위도·경도 비어 있음)</span>
                      ) : (
                        <>
                          <span className="badge">등록 가능</span>
                          {dup && <span className="badge pending" style={{ marginLeft: 6 }}>같은 이름의 시설이 이미 있음</span>}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
