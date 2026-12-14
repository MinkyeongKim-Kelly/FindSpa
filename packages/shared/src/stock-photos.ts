// 샘플 시설에 쓰는 예시 사진 (Unsplash 무료 사진).
// 실제 그 시설의 사진이 아니므로 앱은 "예시 사진"이라고 표시한다. 출처 목록: docs/photo-credits.md
// Unsplash 이용 규칙대로 images.unsplash.com 주소를 그대로 불러 쓴다 (내려받아 다시 올리지 않음).

import type { Photo, PhotoTag } from './types';

export interface StockPhoto {
  tag: Exclude<PhotoTag, 'etc'>;
  /** images.unsplash.com/photo-<id> */
  id: string;
  author: string;
  /** unsplash.com/photos/<page> */
  page: string;
  note: string;
}

export const STOCK_PHOTOS: StockPhoto[] = [
  { tag: 'exterior', id: '1790700908403-2f702c2d3354', author: 'T', page: 'bTdbGHoPjUM', note: 'barrel sauna on lawn' },
  { tag: 'exterior', id: '1792942375784-7f76fee3e50d', author: 'Aida Sam', page: 'Lpqh0oPCaBY', note: 'wooden cabin plunge pool' },
  { tag: 'exterior', id: '1617372607364-f55cb6fa0502', author: 'Glib Albovsky', page: 'a-0Qsar9rBg', note: 'wooden house snow' },
  { tag: 'exterior', id: '1559141956-f80d440ecd4a', author: 'Lisa Therese', page: '8OKDv6bxuqE', note: 'wooden house near water' },
  { tag: 'exterior', id: '1766485108563-4fa16ba48140', author: 'Vivu Vietnam', page: 'XInQQX8gTe0', note: 'outdoor hot spring pavilion' },
  { tag: 'exterior', id: '1757937176646-d943553b5f09', author: 'Auroom Wellness', page: 'ZanQz-7MqCM', note: 'sauna cabins field' },
  { tag: 'exterior', id: '1759302354886-f2c37dd3dd8c', author: 'Auroom Wellness', page: '4PiWO7RH8E4', note: 'barrel sauna chimney' },
  { tag: 'exterior', id: '1764942711945-32b66ef549cd', author: 'Auroom Wellness', page: 'eIks43C87zA', note: 'cabin snowy forest' },
  { tag: 'exterior', id: '1568729937315-2ef5ee9cf4f2', author: 'Romanas', page: 'PYkX4ruvXXs', note: 'cabin smoke chimney' },
  { tag: 'exterior', id: '1604609165678-096d20fab1ad', author: 'Atle Mo', page: 'ibqEcam6ns4', note: 'wooden house rock water' },
  { tag: 'bath', id: '1764057145833-8baa3efbe58f', author: 'waa towaw', page: 'a1j-oEhGdb8', note: 'wooden hot spring bath' },
  { tag: 'bath', id: '1707327085506-c4f31c951a1a', author: 'hyun kim', page: '0YieykdAwI0', note: 'wooden floor hot tub' },
  { tag: 'bath', id: '1773423386572-4ad451dc6c26', author: 'Clay Banks', page: 'xa2Q7-KkRjY', note: 'wooden room tiled hot tub' },
  { tag: 'bath', id: '1783094724116-ff5f8362a581', author: 'Kris Tian', page: 'yyDKLnY2M6s', note: 'wooden hot tub forest' },
  { tag: 'bath', id: '1784704161960-26770b684595', author: 'Maverick Frame', page: 'wv1_sjfz_Es', note: 'modern indoor pool' },
  { tag: 'bath', id: '1776763019081-dd0b07a19846', author: 'Antonio Araujo', page: 'ekBaPA2eN2Q', note: 'indoor pool window' },
  { tag: 'bath', id: '1676302144341-10563603f99a', author: 'Patrick Robert Doyle', page: 'ls2i2Mh0M4Q', note: 'indoor pool trees' },
  { tag: 'bath', id: '1633618309980-ad765f2cea20', author: 'judith girard-marczak', page: 'Ux3IhJoO-2w', note: 'indoor pool bench' },
  { tag: 'bath', id: '1603077864615-538e955d1ad1', author: 'Frames For Your Heart', page: 'CsqHFS6ZXfM', note: 'stone water feature pool' },
  { tag: 'bath', id: '1582490841511-81e1363fb48c', author: 'Cloris Ying', page: 'WfJUFG3opyo', note: 'wooden round table window' },
  { tag: 'lounge', id: '1660735698223-23a4edefa264', author: 'HUUM', page: 'IsDUT74YEp4', note: 'sauna heater stones' },
  { tag: 'lounge', id: '1786799966417-bead801334e7', author: 'Clay Banks', page: 'Y8nh7e2ihmE', note: 'towel sauna bench' },
  { tag: 'lounge', id: '1717356495389-6ab1e5ff9d84', author: 'JosephAli Music', page: 'DeYbNYGucjk', note: 'wooden room bench light' },
  { tag: 'lounge', id: '1757940661240-f2e8d2ff93bf', author: 'Auroom Wellness', page: 'IXHVsu6n5vA', note: 'modern sauna ambient' },
  { tag: 'lounge', id: '1757940556610-a114be4733bf', author: 'Auroom Wellness', page: 'Yr27GeesjZU', note: 'modern sauna stones' },
  { tag: 'lounge', id: '1712659604528-b179a3634560', author: 'HUUM', page: 'Cu0CbpD87-s', note: 'wooden room round table' },
  { tag: 'lounge', id: '1678988227223-45112511eca2', author: 'Lukas Kubica', page: 'oqDNoKPf4YM', note: 'sauna black bucket' },
  { tag: 'lounge', id: '1786800093023-33e6b7b6e847', author: 'Clay Banks', page: 'RSb-2Epj5wY', note: 'sauna bench striped towel' },
  { tag: 'lounge', id: '1786799901347-e45b3e2d64ea', author: 'Clay Banks', page: 'xrjx6nX3Mp4', note: 'sauna forest view' },
  { tag: 'lounge', id: '1774876549464-8be169a4669c', author: 'HUUM', page: 'gtDmbgovfIY', note: 'sauna stone heater benches' },
  { tag: 'lounge', id: '1773924093206-9a433a14bb44', author: 'Virginia Marinova', page: 'FkB2CUuqU_c', note: 'lounge chairs sunlit spa' },
  { tag: 'lounge', id: '1776763018829-ad685e621871', author: 'Antonio Araujo', page: 'T4fuKGw1ijM', note: 'lounge chairs indoor pool' },
  { tag: 'lounge', id: '1672983665896-e02f28d14173', author: 'Birk Enwald', page: 'j-zvIdjxhR8', note: 'room chairs plants' },
  { tag: 'lounge', id: '1529290130-4ca3753253ae', author: 'Li Yang', page: 'a8iCZvtrHpQ', note: 'gray sofas pool' },
  { tag: 'lounge', id: '1633839323577-fe4bd3079fab', author: 'Finn', page: 'RAPatsLTaJ0', note: 'wooden floors white curtains' },
  { tag: 'restaurant', id: '1761303506087-9788d0a98e87', author: 'Cecelia Chang', page: 'kCkv2HTm3Y8', note: 'korean food table' },
  { tag: 'restaurant', id: '1498654896293-37aacf113fd9', author: 'Jakub Kapusnak', page: '4f4YZfDMLeU', note: 'dishes bowls' },
  { tag: 'restaurant', id: '1590301157890-4810ed352733', author: 'Vicky Ng', page: 'diDja86YL_M', note: 'cooked food bowls' },
  { tag: 'restaurant', id: '1609501676725-7186f017a4b7', author: 'Vicky Ng', page: '8hCcjf2BxTk', note: 'ladle soup' },
  { tag: 'restaurant', id: '1569718212165-3a8278d5f624', author: 'Michele Blackwell', page: 'rAyCBQTH7ws', note: 'ramen egg' },
  { tag: 'restaurant', id: '1635363638580-c2809d049eee', author: 'Marcin Skalij', page: 'w_2vlvTgk7E', note: 'bowl spoon' },
  { tag: 'restaurant', id: '1771339140258-17f090ef6007', author: 'wang binghua', page: 'SqhKjeIQwag', note: 'table dishes drinks' },
];

const STOCK_HOST = 'https://images.unsplash.com/photo-';
/** 원본 크기. 휴대폰 화면 폭(3배 밀도)에 맞춤 */
export const STOCK_FULL_WIDTH = 1200;
/** 목록 카드용 작은 크기 */
export const STOCK_THUMB_WIDTH = 640;

export function stockPhotoUrl(id: string, width: number = STOCK_FULL_WIDTH): string {
  return `${STOCK_HOST}${id}?auto=format&fit=crop&w=${width}&q=70`;
}

export function isStockPhotoUrl(url: string): boolean {
  return url.startsWith(STOCK_HOST);
}

/** 예시 사진 주소의 폭만 바꾼다. 예시 사진이 아니면 null */
export function resizeStockUrl(url: string, width: number): string | null {
  if (!isStockPhotoUrl(url)) return null;
  return /[?&]w=\d+/.test(url) ? url.replace(/([?&]w=)\d+/, `$1${width}`) : `${url}${url.includes('?') ? '&' : '?'}w=${width}`;
}

/** 예시 사진의 출처. 예시 사진이 아니면 null */
export function stockCredit(url: string): StockPhoto | null {
  if (!isStockPhotoUrl(url)) return null;
  const id = url.slice(STOCK_HOST.length).split(/[?#]/)[0];
  return STOCK_PHOTOS.find((p) => p.id === id) ?? null;
}

function byTag(tag: StockPhoto['tag']): StockPhoto[] {
  return STOCK_PHOTOS.filter((p) => p.tag === tag);
}

/** 문자열을 0 이상의 정수로 (같은 값이면 늘 같은 결과) */
export function stableHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 같은 분류의 예시 사진 하나를 n 번째로 고른다 */
export function pickStock(tag: PhotoTag, n: number): StockPhoto {
  const pool = byTag(tag === 'etc' ? 'lounge' : tag);
  return pool[((n % pool.length) + pool.length) % pool.length];
}

/**
 * 샘플 시설 n 번째에 붙일 예시 사진 5장 (외관·탕·휴게 2장·식당).
 * 이웃한 시설끼리 겹치지 않도록 분류마다 다른 간격으로 고른다.
 */
export function sampleStockPhotos(n: number): Photo[] {
  const picks: [PhotoTag, number][] = [
    ['exterior', n],
    ['bath', n * 3 + 1],
    ['lounge', n * 2],
    ['lounge', n * 2 + 7],
    ['restaurant', n],
  ];
  return picks.map(([tag, k], i) => ({ url: stockPhotoUrl(pickStock(tag, k).id), tag, isMain: i === 0 }));
}

/**
 * 예전 자리표시 주소(placeholder:태그)를 예시 사진 주소로 바꾼다.
 * 서버에 이미 들어간 샘플 시설도 그림 대신 사진으로 보이게 하려는 것. seed 는 시설 id.
 */
export function placeholderToStock(url: string, seed: string, prefix = 'placeholder:'): string | null {
  if (!url.startsWith(prefix)) return null;
  const tag = url.slice(prefix.length) as PhotoTag;
  return stockPhotoUrl(pickStock(tag, stableHash(`${seed}:${tag}`)).id);
}
