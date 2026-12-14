# 예시 사진·글꼴 출처

샘플 시설(실제 시설이 아님)에 쓰는 **예시 사진**과 앱 글꼴의 출처입니다.

## 사진을 쓰는 원칙

- 모두 [Unsplash](https://unsplash.com) 의 무료 사진입니다. [Unsplash 라이선스](https://unsplash.com/license)에 따라 상업적 이용·수정이 가능하고 출처 표시는 의무가 아니지만, 아래에 모두 기록합니다.
- 유료(Unsplash+) 사진, 사람이 나오는 사진, 실제 상호·간판·특정 명소가 드러나는 사진은 고르지 않았습니다.
- 사진 주소는 Unsplash 이용 규칙대로 `images.unsplash.com` 을 그대로 불러 씁니다 (내려받아 다시 올리지 않음).
- **실제 그 시설의 사진이 아닙니다.** 앱은 사진 위에 "예시 사진"이라고 표시하고, 화면 읽기에도 "예시 사진 (실제 시설 사진 아님)"으로 읽어 줍니다. 시설 이름·주소에도 샘플임이 드러나게 유지합니다 (주소 끝 "(샘플)").
- 실제 시설을 등록할 때는 관리자 웹에서 그 시설의 사진으로 바꿉니다.
- Pexels 사진은 쓰지 않았습니다 (필요한 분류를 Unsplash 로 모두 채움).

## 어디서 정하나

- 사진 목록: `packages/shared/src/stock-photos.ts` (STOCK_PHOTOS)
- 시설마다 외관 1·탕 1·휴게 2·식당 1, 모두 5장을 고릅니다 (`sampleStockPhotos`). 서버에 남아 있는 예전 자리표시 주소(`placeholder:태그`)도 같은 목록의 사진으로 바꿔 보여 줍니다 (`placeholderToStock`).

## 사진 목록 (42장)

| 분류 | 사진 | 작가 | 내용 |
|---|---|---|---|
| 외관 | [photo-1790700908403-2f702c2d3354](https://unsplash.com/photos/bTdbGHoPjUM) | T | barrel sauna on lawn |
| 외관 | [photo-1792942375784-7f76fee3e50d](https://unsplash.com/photos/Lpqh0oPCaBY) | Aida Sam | wooden cabin plunge pool |
| 외관 | [photo-1617372607364-f55cb6fa0502](https://unsplash.com/photos/a-0Qsar9rBg) | Glib Albovsky | wooden house snow |
| 외관 | [photo-1559141956-f80d440ecd4a](https://unsplash.com/photos/8OKDv6bxuqE) | Lisa Therese | wooden house near water |
| 외관 | [photo-1766485108563-4fa16ba48140](https://unsplash.com/photos/XInQQX8gTe0) | Vivu Vietnam | outdoor hot spring pavilion |
| 외관 | [photo-1757937176646-d943553b5f09](https://unsplash.com/photos/ZanQz-7MqCM) | Auroom Wellness | sauna cabins field |
| 외관 | [photo-1759302354886-f2c37dd3dd8c](https://unsplash.com/photos/4PiWO7RH8E4) | Auroom Wellness | barrel sauna chimney |
| 외관 | [photo-1764942711945-32b66ef549cd](https://unsplash.com/photos/eIks43C87zA) | Auroom Wellness | cabin snowy forest |
| 외관 | [photo-1568729937315-2ef5ee9cf4f2](https://unsplash.com/photos/PYkX4ruvXXs) | Romanas | cabin smoke chimney |
| 외관 | [photo-1604609165678-096d20fab1ad](https://unsplash.com/photos/ibqEcam6ns4) | Atle Mo | wooden house rock water |
| 탕 | [photo-1764057145833-8baa3efbe58f](https://unsplash.com/photos/a1j-oEhGdb8) | waa towaw | wooden hot spring bath |
| 탕 | [photo-1707327085506-c4f31c951a1a](https://unsplash.com/photos/0YieykdAwI0) | hyun kim | wooden floor hot tub |
| 탕 | [photo-1773423386572-4ad451dc6c26](https://unsplash.com/photos/xa2Q7-KkRjY) | Clay Banks | wooden room tiled hot tub |
| 탕 | [photo-1783094724116-ff5f8362a581](https://unsplash.com/photos/yyDKLnY2M6s) | Kris Tian | wooden hot tub forest |
| 탕 | [photo-1784704161960-26770b684595](https://unsplash.com/photos/wv1_sjfz_Es) | Maverick Frame | modern indoor pool |
| 탕 | [photo-1776763019081-dd0b07a19846](https://unsplash.com/photos/ekBaPA2eN2Q) | Antonio Araujo | indoor pool window |
| 탕 | [photo-1676302144341-10563603f99a](https://unsplash.com/photos/ls2i2Mh0M4Q) | Patrick Robert Doyle | indoor pool trees |
| 탕 | [photo-1633618309980-ad765f2cea20](https://unsplash.com/photos/Ux3IhJoO-2w) | judith girard-marczak | indoor pool bench |
| 탕 | [photo-1603077864615-538e955d1ad1](https://unsplash.com/photos/CsqHFS6ZXfM) | Frames For Your Heart | stone water feature pool |
| 탕 | [photo-1582490841511-81e1363fb48c](https://unsplash.com/photos/WfJUFG3opyo) | Cloris Ying | wooden round table window |
| 휴게공간·찜질실 | [photo-1660735698223-23a4edefa264](https://unsplash.com/photos/IsDUT74YEp4) | HUUM | sauna heater stones |
| 휴게공간·찜질실 | [photo-1786799966417-bead801334e7](https://unsplash.com/photos/Y8nh7e2ihmE) | Clay Banks | towel sauna bench |
| 휴게공간·찜질실 | [photo-1717356495389-6ab1e5ff9d84](https://unsplash.com/photos/DeYbNYGucjk) | JosephAli Music | wooden room bench light |
| 휴게공간·찜질실 | [photo-1757940661240-f2e8d2ff93bf](https://unsplash.com/photos/IXHVsu6n5vA) | Auroom Wellness | modern sauna ambient |
| 휴게공간·찜질실 | [photo-1757940556610-a114be4733bf](https://unsplash.com/photos/Yr27GeesjZU) | Auroom Wellness | modern sauna stones |
| 휴게공간·찜질실 | [photo-1712659604528-b179a3634560](https://unsplash.com/photos/Cu0CbpD87-s) | HUUM | wooden room round table |
| 휴게공간·찜질실 | [photo-1678988227223-45112511eca2](https://unsplash.com/photos/oqDNoKPf4YM) | Lukas Kubica | sauna black bucket |
| 휴게공간·찜질실 | [photo-1786800093023-33e6b7b6e847](https://unsplash.com/photos/RSb-2Epj5wY) | Clay Banks | sauna bench striped towel |
| 휴게공간·찜질실 | [photo-1786799901347-e45b3e2d64ea](https://unsplash.com/photos/xrjx6nX3Mp4) | Clay Banks | sauna forest view |
| 휴게공간·찜질실 | [photo-1774876549464-8be169a4669c](https://unsplash.com/photos/gtDmbgovfIY) | HUUM | sauna stone heater benches |
| 휴게공간·찜질실 | [photo-1773924093206-9a433a14bb44](https://unsplash.com/photos/FkB2CUuqU_c) | Virginia Marinova | lounge chairs sunlit spa |
| 휴게공간·찜질실 | [photo-1776763018829-ad685e621871](https://unsplash.com/photos/T4fuKGw1ijM) | Antonio Araujo | lounge chairs indoor pool |
| 휴게공간·찜질실 | [photo-1672983665896-e02f28d14173](https://unsplash.com/photos/j-zvIdjxhR8) | Birk Enwald | room chairs plants |
| 휴게공간·찜질실 | [photo-1529290130-4ca3753253ae](https://unsplash.com/photos/a8iCZvtrHpQ) | Li Yang | gray sofas pool |
| 휴게공간·찜질실 | [photo-1633839323577-fe4bd3079fab](https://unsplash.com/photos/RAPatsLTaJ0) | Finn | wooden floors white curtains |
| 식당 | [photo-1761303506087-9788d0a98e87](https://unsplash.com/photos/kCkv2HTm3Y8) | Cecelia Chang | korean food table |
| 식당 | [photo-1498654896293-37aacf113fd9](https://unsplash.com/photos/4f4YZfDMLeU) | Jakub Kapusnak | dishes bowls |
| 식당 | [photo-1590301157890-4810ed352733](https://unsplash.com/photos/diDja86YL_M) | Vicky Ng | cooked food bowls |
| 식당 | [photo-1609501676725-7186f017a4b7](https://unsplash.com/photos/8hCcjf2BxTk) | Vicky Ng | ladle soup |
| 식당 | [photo-1569718212165-3a8278d5f624](https://unsplash.com/photos/rAyCBQTH7ws) | Michele Blackwell | ramen egg |
| 식당 | [photo-1635363638580-c2809d049eee](https://unsplash.com/photos/w_2vlvTgk7E) | Marcin Skalij | bowl spoon |
| 식당 | [photo-1771339140258-17f090ef6007](https://unsplash.com/photos/SqhKjeIQwag) | wang binghua | table dishes drinks |

## 글꼴

- **Pretendard** v1.3.9 — 길형진(orioncactus), [SIL Open Font License 1.1](https://github.com/orioncactus/pretendard/blob/main/LICENSE). npm 패키지 `pretendard` 의 OTF 파일(Regular·Medium·SemiBold·Bold·ExtraBold)을 앱에 넣어 씁니다. OFL 은 앱에 함께 넣어 배포하는 것을 허용합니다 (글꼴 파일만 따로 파는 것은 금지).

## 아이콘

- **Ionicons** (`@expo/vector-icons`, MIT 라이선스) 한 세트만 씁니다. 하단 탭도 같은 세트로 그립니다.
