// 검색 — 기능정의서 F-04: 시설명·지역명·역 이름, 자동완성, 최근 검색어

import {
  applyFilter,
  CATEGORY_LABEL,
  distanceMeters,
  pickStock,
  stockPhotoUrl,
  type Category,
  type PhotoTag,
  getSuggestions,
  matchesKeyword,
  sortFacilities,
  type LatLng,
  type Suggestion,
} from '@fandspa/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image } from 'expo-image';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityList } from '@/components/facility-list';
import { FilterSortBar, QuickFilters } from '@/components/list-toolbar';
import { Chip, EmptyState, Icon, MAX_FONT_SCALE, PressableScale, Row, SectionHeader, T, type IconName } from '@/components/ui';
import { Gutter, Radius, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

/** 역으로 검색할 때 보여줄 반경 */
const STATION_RADIUS_M = 3000;

interface Submitted {
  label: string;
  /** 역 검색이면 역 위치 기준으로 거리 계산 */
  station?: LatLng;
}

const SUGGESTION_ICON: Record<Suggestion['type'], { icon: IconName; label: string }> = {
  facility: { icon: 'business-outline', label: '시설' },
  station: { icon: 'train-outline', label: '역' },
  region: { icon: 'location-outline', label: '지역' },
};

const EXAMPLES: { q: string; icon: IconName }[] = [
  { q: '강남역', icon: 'train-outline' },
  { q: '서울역', icon: 'train-outline' },
  { q: '마포구', icon: 'location-outline' },
  { q: '송파구', icon: 'location-outline' },
];

/** 테마 사진 타일: 누르면 그 종류로 걸러진 홈 목록으로 (사진은 예시 사진) */
const THEMES: { key: Category; tag: PhotoTag; n: number; caption: string }[] = [
  { key: 'jjimjilbang', tag: 'lounge', n: 0, caption: '뜨끈한 찜질과 수면실' },
  { key: 'hot_spring', tag: 'exterior', n: 4, caption: '노천탕과 온천수' },
  { key: 'spa', tag: 'bath', n: 5, caption: '넓은 탕과 휴식 공간' },
  { key: 'private_bath', tag: 'bath', n: 2, caption: '우리끼리 조용히' },
];

export default function SearchScreen() {
  const c = useColors();
  const store = useAppStore();
  const { facilities, stations, filter, sort, recentSearches } = store;
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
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
        <View
          style={[
            styles.inputBox,
            focused
              ? { backgroundColor: c.surface, borderColor: c.text }
              : { backgroundColor: c.backgroundElement, borderColor: 'transparent' },
          ]}>
          <Icon name="search" size={19} color={c.text} />
          <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => submitText(text)}
          placeholder="찜질방, 지역, 역 이름 검색"
          placeholderTextColor={c.textSecondary}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel="검색어 입력"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[styles.input, { color: c.text }]}
        />
          {text.length > 0 && (
            <Pressable onPress={clear} accessibilityRole="button" accessibilityLabel="검색어 지우기" hitSlop={8}>
              <Icon name="close-circle" size={18} color={c.textSecondary} />
            </Pressable>
          )}
        </View>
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
              <View
                style={[styles.badge, { backgroundColor: c.backgroundElement }]}
                accessible
                accessibilityLabel={SUGGESTION_ICON[item.type].label}>
                <Icon name={SUGGESTION_ICON[item.type].icon} size={18} color={c.text} />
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
            <EmptyState
              icon="search-outline"
              title="일치하는 시설·역·지역이 없어요"
              message="키보드의 검색 버튼을 누르면 주소까지 찾아봐요."
            />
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
              <SectionHeader
                title={`'${submitted.label}' 검색 결과`}
                subtitle={submitted.station ? `역에서 반경 ${STATION_RADIUS_M / 1000}km 안` : undefined}
                style={styles.hPad}
              />
              <QuickFilters />
              <FilterSortBar resultCount={results.length} />
            </View>
          }
        />
      ) : (
        <ScrollView contentContainerStyle={styles.idle} keyboardShouldPersistTaps="handled">
          {recentSearches.length > 0 && (
            <View style={styles.block}>
              <View style={styles.recentHeader}>
                <T variant="heading">최근 검색어</T>
                <Pressable onPress={store.clearRecentSearches} accessibilityRole="button" hitSlop={8}>
                  <T variant="small" secondary>
                    전체 삭제
                  </T>
                </Pressable>
              </View>
              <Row>
                {recentSearches.map((q) => (
                  <View key={q} style={[styles.recentChip, { backgroundColor: c.backgroundElement }]}>
                    <Pressable onPress={() => submitText(q)} accessibilityRole="button">
                      <T variant="small" style={styles.medium}>
                        {q}
                      </T>
                    </Pressable>
                    <Pressable
                      onPress={() => store.removeRecentSearch(q)}
                      accessibilityRole="button"
                      accessibilityLabel={`${q} 삭제`}
                      hitSlop={8}>
                      <Icon name="close" size={14} color={c.textSecondary} />
                    </Pressable>
                  </View>
                ))}
              </Row>
            </View>
          )}

          <View style={styles.block}>
            <SectionHeader title="테마로 찾기" subtitle="사진은 분위기를 보여 주는 예시 사진이에요" />
            <View style={styles.themeGrid}>
              {THEMES.map((t) => {
                const count = facilities.filter((f) => f.categories.includes(t.key)).length;
                return (
                  <PressableScale
                    key={t.key}
                    onPress={() => {
                      store.setFilter({ ...filter, categories: [t.key] });
                      router.navigate('/');
                    }}
                    accessibilityLabel={`${CATEGORY_LABEL[t.key]} ${count}곳 보기`}
                    containerStyle={styles.themeCell}
                    style={[styles.theme, { backgroundColor: c.backgroundElement }]}>
                    <Image
                      source={{ uri: stockPhotoUrl(pickStock(t.tag, t.n).id, 600) }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={250}
                      accessible={false}
                    />
                    <View style={styles.themeScrim} />
                    <View style={styles.themeText}>
                      <T variant="subheading" color="#FFFFFF">
                        {CATEGORY_LABEL[t.key]}
                      </T>
                      <T variant="caption" color="rgba(255,255,255,0.9)">
                        {t.caption} · {count}곳
                      </T>
                    </View>
                  </PressableScale>
                );
              })}
            </View>
          </View>

          <View style={styles.block}>
            <SectionHeader title="역·지역으로 찾기" />
            <Row>
              {EXAMPLES.map((e) => (
                <Chip key={e.q} label={e.q} icon={e.icon} onPress={() => submitText(e.q)} />
              ))}
            </Row>
          </View>
        </ScrollView>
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
    paddingHorizontal: Gutter,
    paddingVertical: Spacing.two,
  },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    minHeight: 52,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  input: { flex: 1, fontSize: 16, fontFamily: 'Pretendard-Regular', paddingVertical: Spacing.three, outlineWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Gutter,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
  badge: { width: 38, height: 38, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  medium: { fontWeight: '500' },
  idle: { paddingHorizontal: Gutter, paddingBottom: Spacing.six, gap: Spacing.six, paddingTop: Spacing.three },
  block: { gap: Spacing.three },
  hPad: { paddingHorizontal: Gutter },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  themeCell: { width: '47%', flexGrow: 1 },
  theme: { width: '100%', aspectRatio: 1.1, borderRadius: Radius.large, overflow: 'hidden', justifyContent: 'flex-end' },
  themeScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  themeText: { padding: Spacing.three, gap: 1 },
  resultHeader: { gap: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.three },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three + 2,
    height: 36,
    borderRadius: Radius.pill,
  },
});
