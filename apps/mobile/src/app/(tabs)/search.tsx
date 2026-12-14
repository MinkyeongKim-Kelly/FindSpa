// 검색 — 기능정의서 F-04: 시설명·지역명·역 이름, 자동완성, 최근 검색어

import {
  applyFilter,
  distanceMeters,
  getSuggestions,
  matchesKeyword,
  sortFacilities,
  type LatLng,
  type Suggestion,
} from '@fandspa/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityList } from '@/components/facility-list';
import { FilterSortBar } from '@/components/list-toolbar';
import { Chip, MAX_FONT_SCALE, Row, T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

/** 역으로 검색할 때 보여줄 반경 */
const STATION_RADIUS_M = 3000;

interface Submitted {
  label: string;
  /** 역 검색이면 역 위치 기준으로 거리 계산 */
  station?: LatLng;
}

const SUGGESTION_ICON: Record<Suggestion['type'], string> = {
  facility: '시설',
  station: '역',
  region: '지역',
};

export default function SearchScreen() {
  const c = useColors();
  const store = useAppStore();
  const { facilities, stations, filter, sort, recentSearches } = store;
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState<Submitted | null>(null);

  const typing = text.trim().length > 0 && text !== submitted?.label;
  const suggestions = useMemo(
    () => (typing ? getSuggestions(text, facilities, stations) : []),
    [typing, text, facilities, stations],
  );

  const origin = submitted?.station ?? store.origin;
  const base = useMemo(() => {
    if (!submitted) return [];
    if (submitted.station) {
      const st = submitted.station;
      return facilities.filter((f) => distanceMeters(st, f) <= STATION_RADIUS_M);
    }
    return facilities.filter((f) => matchesKeyword(f, submitted.label));
  }, [submitted, facilities]);

  const results = useMemo(
    () => sortFacilities(applyFilter(base, filter, { origin }), sort, origin),
    [base, filter, sort, origin],
  );

  const submit = (s: Submitted) => {
    setText(s.label);
    setSubmitted(s);
    store.addRecentSearch(s.label);
  };

  const submitText = (q: string) => {
    const query = q.trim();
    if (!query) return;
    // 역 이름과 정확히 같으면 역 검색으로 처리
    const station = getSuggestions(query, facilities, stations).find(
      (s) => s.type === 'station' && (s.label === query || s.label === `${query}역`),
    );
    submit(
      station && station.type === 'station'
        ? { label: station.label, station: station.position }
        : { label: query },
    );
  };

  const onSuggestion = (s: Suggestion) => {
    if (s.type === 'facility') {
      store.addRecentSearch(s.label);
      router.push({ pathname: '/facility/[id]', params: { id: s.id } });
    } else if (s.type === 'station') {
      submit({ label: s.label, station: s.position });
    } else {
      submit({ label: s.label });
    }
  };

  const clear = () => {
    setText('');
    setSubmitted(null);
  };

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top']}>
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => submitText(text)}
          placeholder="시설명, 지역, 역 이름"
          placeholderTextColor={c.textSecondary}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="검색어 입력"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[styles.input, { backgroundColor: c.backgroundElement, color: c.text }]}
        />
        {text.length > 0 && (
          <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel="검색어 지우기" hitSlop={8}>
            <T secondary>취소</T>
          </Pressable>
        )}
      </View>

      {typing ? (
        <FlatList
          data={suggestions}
          keyExtractor={(s, i) => `${s.type}-${s.label}-${i}`}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onSuggestion(item)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.suggestion, { borderBottomColor: c.border }, pressed && styles.pressed]}>
              <View style={[styles.badge, { backgroundColor: c.backgroundElement }]}>
                <T variant="caption" secondary>
                  {SUGGESTION_ICON[item.type]}
                </T>
              </View>
              <View style={styles.flex}>
                <T>{item.label}</T>
                {item.type !== 'region' && item.sub ? (
                  <T variant="small" secondary numberOfLines={1}>
                    {item.sub}
                  </T>
                ) : null}
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <T secondary style={styles.padded}>
              일치하는 시설·역·지역이 없어요. 검색 버튼을 누르면 주소까지 찾아봐요.
            </T>
          }
        />
      ) : submitted ? (
        <FacilityList
          data={results}
          relaxBase={base}
          filter={filter}
          emptyTitle={base.length ? '조건에 맞는 시설이 없어요' : `'${submitted.label}' 검색 결과가 없어요`}
          header={
            <View style={styles.resultHeader}>
              {submitted.station && (
                <T variant="small" secondary style={styles.hPad}>
                  {submitted.label} 반경 {STATION_RADIUS_M / 1000}km
                </T>
              )}
              <FilterSortBar resultCount={results.length} />
            </View>
          }
        />
      ) : (
        <View style={styles.padded}>
          <View style={styles.recentHeader}>
            <T variant="heading">최근 검색어</T>
            {recentSearches.length > 0 && (
              <Pressable onPress={store.clearRecentSearches} accessibilityRole="button" hitSlop={8}>
                <T variant="small" secondary>
                  전체 삭제
                </T>
              </Pressable>
            )}
          </View>
          {recentSearches.length === 0 ? (
            <T secondary>최근 검색어가 없어요.</T>
          ) : (
            <Row>
              {recentSearches.map((q) => (
                <View key={q} style={[styles.recentChip, { backgroundColor: c.backgroundElement }]}>
                  <Pressable onPress={() => submitText(q)} accessibilityRole="button">
                    <T variant="small">{q}</T>
                  </Pressable>
                  <Pressable
                    onPress={() => store.removeRecentSearch(q)}
                    accessibilityRole="button"
                    accessibilityLabel={`${q} 삭제`}
                    hitSlop={8}>
                    <T variant="small" secondary>
                      ✕
                    </T>
                  </Pressable>
                </View>
              ))}
            </Row>
          )}
          <T variant="heading" style={styles.examplesTitle}>
            이렇게 찾아보세요
          </T>
          <Row>
            {['강남역', '온천', '마포구', '찜질방'].map((q) => (
              <Chip key={q} label={q} onPress={() => submitText(q)} />
            ))}
          </Row>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
  badge: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: Radius.small },
  padded: { padding: Spacing.four, gap: Spacing.three },
  hPad: { paddingHorizontal: Spacing.four },
  resultHeader: { gap: Spacing.two, paddingVertical: Spacing.two },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
  },
  examplesTitle: { marginTop: Spacing.four },
});
