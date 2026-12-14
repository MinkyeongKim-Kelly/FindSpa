import { publishWarnings, type Facility } from '@fandspa/shared';

/** '노출'로 바꾸기 전에 부족한 항목을 알려 주고 그래도 진행할지 묻는다 */
export function confirmPublish(f: Facility): boolean {
  const warnings = publishWarnings(f);
  if (warnings.length === 0) return true;
  return confirm(
    `"${f.name || '이 시설'}" 을(를) 노출하기 전에 확인하세요:\n\n- ${warnings.join('\n- ')}\n\n그래도 노출할까요?`,
  );
}
