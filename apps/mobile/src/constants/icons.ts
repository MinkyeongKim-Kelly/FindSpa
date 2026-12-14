// 앱 전체 아이콘 약속: Ionicons 한 세트만 쓴다 (선 아이콘 = 기본, 꽉 찬 아이콘 = 선택됨).
// 같은 뜻에는 늘 같은 아이콘을 쓰도록 여기 모아 둔다.

import type { Category } from '@fandspa/shared';

import type { IconName } from '@/components/ui';

export const CATEGORY_ICON: Record<Category, IconName> = {
  jjimjilbang: 'flame-outline',
  spa: 'sparkles-outline',
  hot_spring: 'water-outline',
  bathhouse: 'storefront-outline',
  hotel_spa: 'business-outline',
  private_bath: 'people-outline',
};
