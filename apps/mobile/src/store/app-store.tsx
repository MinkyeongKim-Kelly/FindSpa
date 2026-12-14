// 앱 전체에서 함께 쓰는 상태: 시설 목록, 기준 위치, 필터·정렬, 찜, 최근 본 시설, 최근 검색어

import {
  EMPTY_FILTER,
  countNewNotices,
  SEOUL_CITY_HALL,
  type Facility,
  type FilterState,
  type LatLng,
  type Notice,
  type SortKey,
  type Station,
} from '@fandspa/shared';
import * as Location from 'expo-location';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { loadFacilities, loadNotices, loadStations } from '@/data/source';

import { loadValue, saveValue } from './persist';

const MAX_RECENT_VIEWS = 30;
const MAX_RECENT_SEARCHES = 10;

export type LocationStatus = 'unknown' | 'granted' | 'denied';

interface AppState {
  ready: boolean;
  /** 시설 데이터를 처음 받는 중 (스켈레톤 표시용) */
  loading: boolean;
  /** 서버에서 시설을 못 불러왔을 때 안내 문구. 정상이면 null */
  loadError: string | null;
  reloadData: () => Promise<void>;
  facilities: Facility[];
  stations: Station[];
  getFacility: (id: string) => Facility | undefined;

  /** 거리 계산 기준. 위치 권한이 없으면 서울 시청 */
  origin: LatLng;
  usingDeviceLocation: boolean;
  locationStatus: LocationStatus;
  refreshLocation: () => Promise<void>;

  filter: FilterState;
  setFilter: (f: FilterState) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;

  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;

  recentViews: string[];
  addRecentView: (id: string) => void;
  clearRecentViews: () => void;

  /** 게시된 공지 (최근 순). 못 불러오면 빈 목록 */
  notices: Notice[];
  /** 공지 목록을 마지막으로 본 뒤 새로 올라온 공지 수 */
  newNoticeCount: number;
  markNoticesSeen: () => void;
  reloadNotices: () => Promise<void>;

  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  removeRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
}

const AppContext = createContext<AppState | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [deviceLocation, setDeviceLocation] = useState<LatLng | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('unknown');
  const [filter, setFilterState] = useState<FilterState>(EMPTY_FILTER);
  const [sort, setSortState] = useState<SortKey>('distance');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentViews, setRecentViews] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticesSeenAt, setNoticesSeenAt] = useState<string | null>(null);

  // 공지는 앱 사용에 꼭 필요하지 않아서, 못 불러와도 시설 화면은 그대로 쓴다
  const reloadNotices = useCallback(async () => {
    try {
      setNotices(await loadNotices());
    } catch (e) {
      console.warn('공지 불러오기 실패', e);
    }
  }, []);

  // 시설·역 데이터 불러오기. 서버 오류가 나도 앱이 멈추지 않게 안내 문구만 남긴다
  const reloadData = useCallback(async () => {
    try {
      const [fs, ss] = await Promise.all([loadFacilities(), loadStations()]);
      setFacilities(fs);
      setStations(ss);
      setLoadError(null);
    } catch (e) {
      console.warn('시설 데이터 불러오기 실패', e);
      setLoadError('시설 정보를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    }
  }, []);

  // 처음 켤 때 저장된 값과 시설 데이터를 불러온다
  useEffect(() => {
    (async () => {
      const [savedFilter, savedSort, favs, views, searches, seenAt] = await Promise.all([
        loadValue<FilterState>('filter', EMPTY_FILTER),
        loadValue<SortKey>('sort', 'distance'),
        loadValue<string[]>('favorites', []),
        loadValue<string[]>('recentViews', []),
        loadValue<string[]>('recentSearches', []),
        loadValue<string | null>('noticesSeenAt', null),
      ]);
      // 저장된 필터에 새 항목이 생겨도 깨지지 않도록 기본값과 합친다
      setFilterState({ ...EMPTY_FILTER, ...savedFilter });
      setSortState(savedSort);
      setFavorites(favs);
      setRecentViews(views);
      setRecentSearches(searches);
      setNoticesSeenAt(seenAt);
      // 저장된 값만 읽으면 화면을 먼저 보여 주고, 시설 데이터는 스켈레톤을 띄운 채 받는다
      setReady(true);
      await Promise.all([reloadData(), reloadNotices()]);
      setLoading(false);
    })();
  }, [reloadData, reloadNotices]);

  const refreshLocation = useCallback(async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setLocationStatus('denied');
        return;
      }
      setLocationStatus('granted');
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
      if (last) setDeviceLocation({ lat: last.coords.latitude, lng: last.coords.longitude });
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setDeviceLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      // 위치를 못 가져오면 서울 시청 기준으로 계속 사용
    }
  }, []);

  const byId = useMemo(() => new Map(facilities.map((f) => [f.id, f])), [facilities]);

  const setFilter = useCallback((f: FilterState) => {
    setFilterState(f);
    saveValue('filter', f);
  }, []);

  const setSort = useCallback((s: SortKey) => {
    setSortState(s);
    saveValue('sort', s);
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      saveValue('favorites', next);
      return next;
    });
  }, []);

  const addRecentView = useCallback((id: string) => {
    setRecentViews((prev) => {
      if (prev[0] === id) return prev;
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, MAX_RECENT_VIEWS);
      saveValue('recentViews', next);
      return next;
    });
  }, []);

  const clearRecentViews = useCallback(() => {
    setRecentViews([]);
    saveValue('recentViews', []);
  }, []);

  const addRecentSearch = useCallback((q: string) => {
    const query = q.trim();
    if (!query) return;
    setRecentSearches((prev) => {
      const next = [query, ...prev.filter((x) => x !== query)].slice(0, MAX_RECENT_SEARCHES);
      saveValue('recentSearches', next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((q: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((x) => x !== q);
      saveValue('recentSearches', next);
      return next;
    });
  }, []);

  // 본 시점은 '가장 최근 공지의 게시 시각'으로 저장한다 (서버와 같은 시간 표기끼리 비교하기 위해)
  const markNoticesSeen = useCallback(() => {
    const newest = notices[0];
    if (!newest) return;
    const at = newest.publishedAt ?? newest.createdAt;
    setNoticesSeenAt(at);
    saveValue('noticesSeenAt', at);
  }, [notices]);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    saveValue('recentSearches', []);
  }, []);

  const value: AppState = {
    ready,
    loading,
    loadError,
    reloadData,
    facilities,
    stations,
    getFacility: (id) => byId.get(id),
    origin: deviceLocation ?? SEOUL_CITY_HALL,
    usingDeviceLocation: deviceLocation !== null,
    locationStatus,
    refreshLocation,
    filter,
    setFilter,
    sort,
    setSort,
    favorites,
    isFavorite: (id) => favorites.includes(id),
    toggleFavorite,
    recentViews,
    addRecentView,
    clearRecentViews,
    notices,
    newNoticeCount: countNewNotices(notices, noticesSeenAt),
    markNoticesSeen,
    reloadNotices,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppStore(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppStore 는 AppStoreProvider 안에서만 쓸 수 있습니다');
  return ctx;
}
