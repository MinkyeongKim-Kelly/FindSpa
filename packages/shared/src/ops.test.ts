import { describe, expect, it } from 'vitest';

import { decodeCsvBytes } from './csv';
import { parseNaverGeocode } from './geocode';
import {
  SAMPLE_NOTICES,
  countNewNotices,
  noticePublishedAt,
  publishedNotices,
  rowToReport,
  validateInquiryDraft,
  validateReportDraft,
} from './ops';

describe('parseNaverGeocode', () => {
  it('위도=y, 경도=x 로 읽고 한국 밖·이상한 값은 버린다', () => {
    const json = {
      status: 'OK',
      addresses: [
        { roadAddress: '서울특별시 중구 세종대로 110', jibunAddress: '서울특별시 중구 태평로1가 31', x: '126.9783882', y: '37.5666103' },
        { roadAddress: '어딘가', x: '0', y: '0' },
        { roadAddress: '숫자 아님', x: 'abc', y: '37.5' },
      ],
    };
    expect(parseNaverGeocode(json)).toEqual([
      { roadAddress: '서울특별시 중구 세종대로 110', jibunAddress: '서울특별시 중구 태평로1가 31', lat: 37.5666103, lng: 126.9783882 },
    ]);
  });

  it('결과 없음·오류 응답은 빈 배열', () => {
    expect(parseNaverGeocode({ status: 'OK', addresses: [] })).toEqual([]);
    expect(parseNaverGeocode({ error: { errorCode: '200' } })).toEqual([]);
    expect(parseNaverGeocode(null)).toEqual([]);
  });
});

describe('decodeCsvBytes', () => {
  it('UTF-8 파일은 그대로 읽는다', () => {
    expect(decodeCsvBytes(new TextEncoder().encode('시설명,주소'))).toBe('시설명,주소');
  });

  it('엑셀 기본 저장(CP949/EUC-KR) 파일도 읽는다', () => {
    // "시설명" 을 EUC-KR 로 저장한 바이트
    const euckr = new Uint8Array([0xbd, 0xc3, 0xbc, 0xb3, 0xb8, 0xed]);
    expect(decodeCsvBytes(euckr)).toBe('시설명');
  });
});

describe('noticePublishedAt', () => {
  const now = new Date('2026-12-14T00:00:00Z');
  it('처음 게시하면 지금 시각, 이미 있으면 유지', () => {
    expect(noticePublishedAt(true, null, now)).toBe('2026-12-14T00:00:00.000Z');
    expect(noticePublishedAt(true, '2026-01-01T00:00:00Z', now)).toBe('2026-01-01T00:00:00Z');
    expect(noticePublishedAt(false, null, now)).toBeNull();
  });
});

describe('rowToReport', () => {
  it('시설이 지워진 제보는 시설 이름이 null', () => {
    const r = rowToReport({
      id: 'r1', user_id: null, facility_id: 'f1', field: '요금', content: '올랐어요', photo_url: null,
      status: 'pending', admin_note: null, created_at: '2026-12-01T00:00:00Z', handled_at: null, facilities: null,
    });
    expect(r.facilityName).toBeNull();
    expect(r.status).toBe('pending');
  });
});

describe('공지 (앱)', () => {
  it('게시된 공지만 최근 순으로', () => {
    expect(publishedNotices(SAMPLE_NOTICES).map((n) => n.id)).toEqual(['n2', 'n1']);
  });

  it('마지막으로 본 시각 뒤에 게시된 공지만 새 공지', () => {
    expect(countNewNotices(SAMPLE_NOTICES, null)).toBe(2);
    expect(countNewNotices(SAMPLE_NOTICES, '2026-12-05T00:00:00.000Z')).toBe(1);
    expect(countNewNotices(SAMPLE_NOTICES, '2026-12-10T00:00:00.000Z')).toBe(0);
  });
});

describe('제보·문의 입력 검사', () => {
  it('정보 수정 제안', () => {
    const ok = { facilityId: 's01', field: '요금', content: '성인 요금이 올랐어요' };
    expect(validateReportDraft(ok)).toBeNull();
    expect(validateReportDraft({ ...ok, field: '' })).toContain('골라');
    expect(validateReportDraft({ ...ok, content: '  짧음 ' })).toContain('5자');
    expect(validateReportDraft({ ...ok, content: 'x'.repeat(1001) })).toContain('1000자');
  });

  it('1:1 문의', () => {
    const ok = { title: '찜이 사라졌어요', body: '휴대폰을 바꿨어요' };
    expect(validateInquiryDraft(ok)).toBeNull();
    expect(validateInquiryDraft({ ...ok, title: ' ' })).toContain('제목');
    expect(validateInquiryDraft({ ...ok, body: '네' })).toContain('5자');
  });
});
