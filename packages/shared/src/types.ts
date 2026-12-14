// 시설 데이터 타입. DB 스키마(supabase/001_schema.sql)와 1:1로 대응한다.

export type Category =
  | 'jjimjilbang'
  | 'spa'
  | 'hot_spring'
  | 'bathhouse'
  | 'hotel_spa'
  | 'private_bath';

export type PolicyValue = 'allowed' | 'not_allowed' | 'unknown';
export type ReviewStatus = 'draft' | 'reviewed' | 'published';
export type OperatingStatus = 'open' | 'temporarily_closed' | 'closed_permanently';

export type BathType = 'hot' | 'cold' | 'outdoor' | 'foot' | 'sauna';
export type SaunaRoom = 'bulhanjeungmak' | 'salt' | 'ice' | 'charcoal' | 'jade' | 'yellow_clay';
export type Amenity =
  | 'sleeping_room'
  | 'restaurant'
  | 'massage'
  | 'kids'
  | 'fitness'
  | 'locker'
  | 'wifi'
  | 'charcoal_kiln';

export type PhotoTag = 'exterior' | 'bath' | 'lounge' | 'restaurant' | 'etc';

/** "HH:MM" 형식 */
export type TimeString = string;
/** "YYYY-MM-DD" 형식 */
export type DateString = string;

export interface DayHours {
  open: TimeString;
  /** open 보다 같거나 이르면 다음 날 새벽까지 영업 (예: 06:00~02:00) */
  close: TimeString;
}

export interface Closure {
  start: DateString;
  end: DateString;
  reason?: string | null;
}

export interface PriceItem {
  audience: 'adult' | 'child' | 'senior' | 'extra';
  slot: 'all' | 'day' | 'night' | 'weekend';
  label: string;
  amount: number;
}

export interface Photo {
  url: string;
  tag: PhotoTag;
  isMain: boolean;
}

export interface Facility {
  id: string;
  name: string;
  categories: Category[];
  summary?: string | null;
  phone?: string | null;
  website?: string | null;

  address: string;
  lat: number;
  lng: number;
  nearestStation?: string | null;
  stationWalkMin?: number | null;
  parkingAvailable?: boolean | null;
  parkingFree?: boolean | null;

  is24h: boolean;
  /** 길이 7 배열, 0=일요일 ~ 6=토요일. null 이면 그 요일은 정기 휴무 */
  weeklyHours: (DayHours | null)[];
  lastEntryMinutes?: number | null;
  holidayNote?: string | null;
  closures: Closure[];

  baseAdultPrice: number;
  prices: PriceItem[];

  bathTypes: BathType[];
  springWater: boolean;
  waterType?: string | null;
  saunaRooms: SaunaRoom[];
  hasPrivateBath: boolean;
  amenities: Amenity[];

  tattooPolicy: PolicyValue;
  petPolicy: PolicyValue;
  overnightPolicy: PolicyValue;
  genderSeparated?: boolean | null;
  mixedBath?: boolean | null;
  ageLimit?: string | null;

  photos: Photo[];

  dataSource: string;
  pricesCheckedAt?: DateString | null;
  hoursCheckedAt?: DateString | null;
  lastVerifiedAt?: DateString | null;
  reviewStatus: ReviewStatus;
  operatingStatus: OperatingStatus;
  favoriteCount: number;
}

export interface Station {
  name: string;
  line?: string | null;
  lat: number;
  lng: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}
