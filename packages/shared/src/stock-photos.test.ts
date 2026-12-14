import { describe, expect, it } from 'vitest';

import { thumbnailUrl } from './admin';
import { ALL_SAMPLE_FACILITIES } from './sample';
import {
  isStockPhotoUrl,
  placeholderToStock,
  resizeStockUrl,
  sampleStockPhotos,
  STOCK_PHOTOS,
  stockCredit,
  stockPhotoUrl,
} from './stock-photos';

describe('예시 사진', () => {
  it('목록에 같은 사진이 두 번 들어가지 않고, 분류마다 여러 장 있다', () => {
    const ids = STOCK_PHOTOS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const tag of ['exterior', 'bath', 'lounge', 'restaurant'] as const) {
      expect(STOCK_PHOTOS.filter((p) => p.tag === tag).length).toBeGreaterThanOrEqual(5);
    }
  });

  it('샘플 시설은 모두 예시 사진 5장(첫 장이 대표 외관)을 가진다', () => {
    for (const f of ALL_SAMPLE_FACILITIES) {
      expect(f.photos).toHaveLength(5);
      expect(f.photos[0]).toMatchObject({ tag: 'exterior', isMain: true });
      expect(f.photos.every((p) => isStockPhotoUrl(p.url))).toBe(true);
      // 한 시설 안에서 같은 사진이 겹치지 않는다
      expect(new Set(f.photos.map((p) => p.url)).size).toBe(5);
    }
  });

  it('이웃한 시설은 대표 사진이 다르다', () => {
    const a = sampleStockPhotos(0)[0].url;
    const b = sampleStockPhotos(1)[0].url;
    expect(a).not.toBe(b);
  });

  it('작은 사진 주소는 폭만 줄인다', () => {
    const url = stockPhotoUrl('123-abc');
    expect(resizeStockUrl(url, 640)).toBe('https://images.unsplash.com/photo-123-abc?auto=format&fit=crop&w=640&q=70');
    expect(thumbnailUrl(url)).toContain('w=640');
    expect(resizeStockUrl('https://example.com/a.jpg', 640)).toBeNull();
  });

  it('출처를 주소로 찾는다', () => {
    const p = STOCK_PHOTOS[0];
    expect(stockCredit(stockPhotoUrl(p.id, 400))?.author).toBe(p.author);
    expect(stockCredit('https://example.com/a.jpg')).toBeNull();
  });

  it('예전 자리표시 주소는 같은 시설이면 늘 같은 예시 사진으로 바뀐다', () => {
    const a = placeholderToStock('placeholder:bath', 'uuid-1');
    expect(a && isStockPhotoUrl(a)).toBe(true);
    expect(placeholderToStock('placeholder:bath', 'uuid-1')).toBe(a);
    expect(stockCredit(a!)?.tag).toBe('bath');
    expect(placeholderToStock('https://x/y.jpg', 'uuid-1')).toBeNull();
  });
});
