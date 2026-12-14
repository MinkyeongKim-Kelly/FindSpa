// 길찾기·전화·공유 (기능정의서 F-11, F-12)

import type { Facility } from '@fandspa/shared';
import { Alert, Linking, Platform, Share } from 'react-native';

const APP_ID = 'com.fandspa.app';

/** 앱이 없을 때 여는 웹 길찾기 (카카오맵 웹 링크, 앱 설치 없이 동작) */
export function webDirectionsUrl(f: Facility): string {
  return `https://map.kakao.com/link/to/${encodeURIComponent(f.name)},${f.lat},${f.lng}`;
}

function directionTargets(f: Facility): { label: string; url: string }[] {
  const name = encodeURIComponent(f.name);
  return [
    {
      label: '네이버 지도',
      url: `nmap://route/public?dlat=${f.lat}&dlng=${f.lng}&dname=${name}&appname=${APP_ID}`,
    },
    { label: '카카오맵', url: `kakaomap://route?ep=${f.lat},${f.lng}&by=PUBLICTRANSIT` },
    { label: '티맵', url: `tmap://route?goalname=${name}&goalx=${f.lng}&goaly=${f.lat}` },
  ];
}

async function openOrFallback(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    // 지도 앱이 설치되어 있지 않으면 웹 길찾기로
    await Linking.openURL(fallback);
  }
}

export function openDirections(f: Facility) {
  const fallback = webDirectionsUrl(f);
  if (Platform.OS === 'web') {
    Linking.openURL(fallback);
    return;
  }
  Alert.alert('길찾기', '어떤 지도 앱으로 열까요?', [
    ...directionTargets(f).map((t) => ({
      text: t.label,
      onPress: () => openOrFallback(t.url, fallback),
    })),
    { text: '취소', style: 'cancel' as const },
  ]);
}

export function callFacility(f: Facility) {
  if (!f.phone) return;
  Linking.openURL(`tel:${f.phone.replace(/[^0-9+]/g, '')}`).catch(() => {
    Alert.alert('전화를 걸 수 없어요', f.phone ?? '');
  });
}

export function shareFacility(f: Facility) {
  // 앱 링크(딥링크)는 출시 단계에서 도메인을 정한 뒤 붙인다
  const message = [`[Fand Spa] ${f.name}`, f.address, `위치 보기: ${webDirectionsUrl(f)}`].join('\n');
  Share.share({ message, title: f.name }).catch(() => {});
}

/** 아직 키가 없어서 준비 중인 기능 안내 */
export function comingSoon(feature: string) {
  Alert.alert(feature, '서버(Supabase) 연결 후 사용할 수 있어요.');
}
