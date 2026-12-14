// 휴대폰에 값을 저장하고 불러오는 도구 (앱을 다시 켜도 유지)

import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'fandspa:';

export async function loadValue<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function saveValue<T>(key: string, value: T): void {
  AsyncStorage.setItem(PREFIX + key, JSON.stringify(value)).catch(() => {
    // 저장 실패는 앱 사용에 치명적이지 않으므로 무시
  });
}
