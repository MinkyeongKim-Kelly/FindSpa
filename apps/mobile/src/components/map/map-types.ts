// 지도 부품이 지켜야 하는 약속.
// 지금은 배경 지도 없는 임시 지도(simple-map.tsx)가 이 약속대로 동작한다.
// 네이버 지도를 붙일 때(PLAN.md C1)는 같은 props 를 받는 naver-map.tsx 를 만들고
// map/index.ts 의 내보내기만 바꾸면 된다. 핀 묶기·색상·재검색 판단은 @fandspa/shared/map 이 한다.

import type { LatLng, MapMarker } from '@fandspa/shared';

export interface MapCamera {
  center: LatLng;
  zoom: number;
}

export interface MapCanvasProps {
  camera: MapCamera;
  /** 이미 묶어 둔 표시 목록 (clusterFacilities 결과) */
  markers: MapMarker[];
  selectedId: string | null;
  /** 이용자가 지도를 움직이거나 확대·축소를 끝냈을 때 */
  onCameraChange: (camera: MapCamera) => void;
  /** 화면 크기(px)가 정해지거나 바뀌었을 때. 영역 계산에 씀 */
  onSize: (size: { width: number; height: number }) => void;
  onPressPin: (facilityId: string) => void;
  onPressCluster: (clusterId: string) => void;
  /** 빈 곳을 누르면 미리보기 카드를 닫는다 */
  onPressMap: () => void;
  /** 현재 위치 점 (위치 권한이 있을 때만) */
  userLocation: LatLng | null;
}
