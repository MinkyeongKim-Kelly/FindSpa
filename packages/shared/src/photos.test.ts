import { describe, expect, it } from 'vitest';

import { photoFilesToDelete, storagePathFromUrl } from './admin';

const BASE = 'https://abcd.supabase.co/storage/v1/object/public/facility-photos/';

describe('storagePathFromUrl', () => {
  it('우리 저장소 사진만 경로를 꺼낸다', () => {
    expect(storagePathFromUrl(`${BASE}2026-12/a%20b.jpg?t=1`)).toBe('2026-12/a b.jpg');
    expect(storagePathFromUrl('https://example.com/x.jpg')).toBeNull();
    expect(storagePathFromUrl('placeholder:bath')).toBeNull();
    expect(storagePathFromUrl('https://abcd.supabase.co/storage/v1/object/public/other/x.jpg')).toBeNull();
  });
});

describe('photoFilesToDelete', () => {
  it('뺀 사진과, 올렸다가 저장 전에 뺀 사진을 지운다. 외부 주소는 건드리지 않는다', () => {
    const before = [`${BASE}a.jpg`, `${BASE}b.jpg`, 'https://example.com/ext.jpg'];
    const after = [`${BASE}b.jpg`, `${BASE}c.jpg`];
    const uploaded = [`${BASE}c.jpg`, `${BASE}d.jpg`];
    expect(photoFilesToDelete(before, after, uploaded)).toEqual(['a.jpg', 'd.jpg']);
  });

  it('바뀐 게 없으면 빈 배열', () => {
    expect(photoFilesToDelete([`${BASE}a.jpg`], [`${BASE}a.jpg`])).toEqual([]);
  });
});
