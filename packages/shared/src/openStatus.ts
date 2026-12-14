// 영업 상태 계산 (기능정의서 F-10). 항상 한국 시간(KST, UTC+9) 기준.

import { WEEKDAY_LABEL } from './labels';
import type { DayHours, Facility } from './types';

export type OpenState =
  | 'open' // 영업 중
  | 'entry_closed' // 영업 중이지만 입장 마감
  | 'closed' // 오늘 영업 종료 또는 오픈 전
  | 'day_off' // 오늘 정기 휴무
  | 'temporarily_closed' // 임시 휴무
  | 'permanently_closed'; // 폐업

export interface OpenStatus {
  state: OpenState;
  /** 짧은 상태 이름 (예: 영업 중) */
  label: string;
  /** 보조 설명 (예: 22:00 마감, 내일 05:30 오픈) */
  detail?: string;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MIN = 24 * 60;

interface KstNow {
  day: number; // 0=일
  minutes: number; // 0~1439
  date: string; // YYYY-MM-DD
}

export function toKst(now: Date): KstNow {
  const k = new Date(now.getTime() + KST_OFFSET_MS);
  return {
    day: k.getUTCDay(),
    minutes: k.getUTCHours() * 60 + k.getUTCMinutes(),
    date: k.toISOString().slice(0, 10),
  };
}

export function parseTime(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

/** 자정을 넘기는 영업인지 (close 가 open 보다 같거나 이르면 다음 날까지) */
function isOvernight(h: DayHours): boolean {
  return parseTime(h.close) <= parseTime(h.open);
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isInClosure(f: Facility, date: string): boolean {
  return f.closures.some((c) => c.start <= date && date <= c.end);
}

/** 현재 진행 중인 영업 구간의 남은 시간(분). 영업 중이 아니면 null */
function minutesUntilClose(f: Facility, now: KstNow): number | null {
  const yesterday = f.weeklyHours[(now.day + 6) % 7];
  if (yesterday && isOvernight(yesterday)) {
    const close = parseTime(yesterday.close);
    if (now.minutes < close) return close - now.minutes;
  }

  const today = f.weeklyHours[now.day];
  if (!today) return null;
  const open = parseTime(today.open);
  const close = parseTime(today.close);
  if (now.minutes < open) return null;
  if (isOvernight(today)) return close + DAY_MIN - now.minutes;
  if (now.minutes < close) return close - now.minutes;
  return null;
}

/** 다음 오픈 시각 안내 문구 (예: "05:30 오픈", "내일 05:30 오픈", "수요일 10:00 오픈") */
function nextOpeningText(f: Facility, now: KstNow): string | undefined {
  for (let offset = 0; offset < 8; offset++) {
    const day = (now.day + offset) % 7;
    const date = addDays(now.date, offset);
    const h = f.weeklyHours[day];
    if (!h || isInClosure(f, date)) continue;
    if (offset === 0 && parseTime(h.open) <= now.minutes) continue;
    if (offset === 0) return `${h.open} 오픈`;
    if (offset === 1) return `내일 ${h.open} 오픈`;
    return `${WEEKDAY_LABEL[day]}요일 ${h.open} 오픈`;
  }
  return undefined;
}

function closeTimeText(f: Facility, now: KstNow): string | undefined {
  const yesterday = f.weeklyHours[(now.day + 6) % 7];
  if (yesterday && isOvernight(yesterday) && now.minutes < parseTime(yesterday.close)) {
    return `${yesterday.close} 마감`;
  }
  const today = f.weeklyHours[now.day];
  if (!today) return undefined;
  return isOvernight(today) && today.close !== '00:00'
    ? `새벽 ${today.close} 마감`
    : `${today.close === '00:00' ? '24:00' : today.close} 마감`;
}

export function getOpenStatus(f: Facility, nowDate: Date = new Date()): OpenStatus {
  const now = toKst(nowDate);

  if (f.operatingStatus === 'closed_permanently') {
    return { state: 'permanently_closed', label: '폐업' };
  }

  const closure = f.closures.find((c) => c.start <= now.date && now.date <= c.end);
  if (f.operatingStatus === 'temporarily_closed' || closure) {
    return {
      state: 'temporarily_closed',
      label: '임시 휴무',
      detail: closure ? `${closure.end.slice(5).replace('-', '/')}까지${closure.reason ? ` · ${closure.reason}` : ''}` : undefined,
    };
  }

  if (f.is24h) {
    return { state: 'open', label: '영업 중', detail: '24시간' };
  }

  const remaining = minutesUntilClose(f, now);
  if (remaining !== null) {
    const closeText = closeTimeText(f, now);
    if (f.lastEntryMinutes && remaining <= f.lastEntryMinutes) {
      return { state: 'entry_closed', label: '입장 마감', detail: closeText };
    }
    return { state: 'open', label: '영업 중', detail: closeText };
  }

  if (!f.weeklyHours[now.day]) {
    return { state: 'day_off', label: '오늘 휴무', detail: nextOpeningText(f, now) };
  }
  return { state: 'closed', label: '영업 종료', detail: nextOpeningText(f, now) };
}

/** "지금 갈 수 있는가" — 영업 중 필터 기준 (입장 마감은 제외) */
export function isOpenNow(f: Facility, now: Date = new Date()): boolean {
  return getOpenStatus(f, now).state === 'open';
}

/** 지도 핀을 흐리게 표시할지 */
export function isDimmed(state: OpenState): boolean {
  return state !== 'open' && state !== 'entry_closed';
}
