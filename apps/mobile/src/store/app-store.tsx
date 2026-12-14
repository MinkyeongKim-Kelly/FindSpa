// 앱 전체에서 함께 쓰는 상태: 시설 목록, 기준 위치, 필터·정렬, 찜, 최근 본 시설, 최근 검색어

import {
  EMPTY_FILTER,
  SEOUL_CITY_HALL,
  type Facility,
  type FilterState,
  type LatLng,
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

import { loadFacilities, loadStations } from '@/data/source';

import { loadValue, saveValue } from './persist';

const MAX_RECENT_VIEWS = 30;
const MAX_RECENT_SEARCHES = 10;

export type LocationStatus = 'unknown' | 'granted' | 'denied';

interface AppState {
  ready: boolean;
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

  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  removeRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
}

const AppContext = createContext<AppState | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [deviceLocation, setDeviceLocation] = useState<LatLng | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>('unknown');
  const [filter, setFilterState] = useState<FilterState>(EMPTY_FILTER);
  const [sort, setSortState] = useState<SortKey>('distance');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recentViews, setRecentViews] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  // 처음 켤 때 저장된 값과 시설 데이터를 불러온다
  useEffect(() => {
    (async () => {
      const [fs, ss, savedFilter, savedSort, favs, views, searches] = await Promise.all([
        loadFacilities(),
        loadStations(),
        loadValue<FilterState>('filter', EMPTY_FILTER),
        loadValue<SortKey>('sort', 'distance'),
        loadValue<string[]>('favorites', []),
        loadValue<string[]>('recentViews', []),
        loadValue<string[]>('recentSearches', []),
      ]);
      setFacilities(fs);
      setStations(ss);
      // 저장된 필터에 새 항목이 생겨도 깨지지 않도록 기본값과 합친다
      setFilterState({ ...EMPTY_FILTER, ...savedFilter });
      setSortState(savedSort);
      setFavorites(favs);
      setRecentViews(views);
      setRecentSearches(searches);
      setReady(true);
    })();
  }, []);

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

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    saveValue('recentSearches', []);
  }, []);

  const value: AppState = {
    ready,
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
