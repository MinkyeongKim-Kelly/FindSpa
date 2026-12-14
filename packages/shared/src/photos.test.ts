import { describe, expect, it } from 'vitest';

import { photoFilesToDelete, storagePathFromUrl, thumbnailPath, thumbnailUrl, withThumbnails } from './admin';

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
  it('뺀 사진과, 올렸다가 저장 전에 뺀 사진을 작은 사진까지 지운다. 외부 주소는 건드리지 않는다', () => {
    const before = [`${BASE}a.jpg`, `${BASE}b.jpg`, 'https://example.com/ext.jpg'];
    const after = [`${BASE}b.jpg`, `${BASE}c.jpg`];
    const uploaded = [`${BASE}c.jpg`, `${BASE}d.jpg`];
    expect(photoFilesToDelete(before, after, uploaded)).toEqual(['a.jpg', 'a.thumb.jpg', 'd.jpg', 'd.thumb.jpg']);
  });

  it('바뀐 게 없으면 빈 배열', () => {
    expect(photoFilesToDelete([`${BASE}a.jpg`], [`${BASE}a.jpg`])).toEqual([]);
  });
});

describe('작은 사진 (썸네일)', () => {
  it('원본 경로에 .thumb 를 붙인다', () => {
    expect(thumbnailPath('2026-12/abc.jpg')).toBe('2026-12/abc.thumb.jpg');
    expect(thumbnailPath('2026-12/abc.JPEG')).toBe('2026-12/abc.thumb.jpg');
    expect(thumbnailPath('2026-12/abc.thumb.jpg')).toBeNull();
    expect(thumbnailPath('2026-12/abc.png')).toBeNull();
  });

  it('우리 저장소 사진 주소만 바꾸고, 뒤의 ?t= 같은 값은 유지한다', () => {
    expect(thumbnailUrl(`${BASE}2026-12/abc.jpg?t=1`)).toBe(`${BASE}2026-12/abc.thumb.jpg?t=1`);
    expect(thumbnailUrl(`${BASE}2026-12/abc.jpg`)).toBe(`${BASE}2026-12/abc.thumb.jpg`);
    expect(thumbnailUrl('https://example.com/x.jpg')).toBeNull();
    expect(thumbnailUrl('placeholder:bath')).toBeNull();
  });

  it('지울 목록에 작은 사진을 짝지어 넣고 겹치지 않게', () => {
    expect(withThumbnails(['a.jpg', 'a.thumb.jpg', 'b.png'])).toEqual(['a.jpg', 'a.thumb.jpg', 'b.png']);
  });
});
