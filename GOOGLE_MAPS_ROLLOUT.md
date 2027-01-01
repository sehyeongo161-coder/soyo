# SOYO Google Maps 운영 설정

## 구현
- 국내 NAVER, 해외 Google Maps JavaScript API. 공통 isOverseasTrip()을 사용합니다.
- 저장 좌표 → 여행 도시 → 국가/권역 순으로 중심을 결정합니다.
- 해외 장소 저장과 일정 추가에서는 같은 여행·일차의 지도 중심을 우선합니다. 검색할 때만 중심 좌표를 소수점 셋째 자리로 반올림해 전달합니다. 확대 수준에 따라 1~50km 반경을 Google Places의 위치 우선순위로 사용하며 범위 밖 결과도 나올 수 있습니다.
- 지도를 보지 않았다면 해당 일차의 첫 위치, 기존 여행지 정보 순으로 참고합니다. 전체 검색은 소요의 위치·지역 조건을 뺍니다. 우선 검색 결과가 비면 전체 검색을 한 번 더 요청하며 두 요청 모두 검색 한도에 포함됩니다.
- 동일 지도 객체에서 번호 마커, 장소명, 선택, 직선 동선, 전체 보기, 일차와 크기 변경을 갱신합니다.
- 키 누락/인증 오류/SDK·타일 실패 시 기본 지도와 Google Maps 외부 링크를 제공합니다.
- Routes, Geocoding, Street View API는 호출하지 않습니다.
- 운영 브랜치의 시군 선택·새 여행 생성·국내외 검색 개선을 유지합니다.

## 실제 콘솔 확인
프로젝트: Soyo / arctic-defender-518413-m4

| API | 실제 quota 이름 | 적용값 |
|---|---|---:|
| Maps JavaScript API | Map loads per day | 200/일 |
| Places API (New) | SearchTextRequest per day | 100/일 |
| Places API (New) | GetPhotoMediaRequest per day | 100/일 (콘솔 값을 30에서 올려야 해요) |

각 변경을 저장하고 콘솔 quota 표에서 다시 읽어 확인했습니다. Maps API 활성화는 사용자가 명시적으로 승인한 후 진행했습니다.

연결 결제 계정의 당월 전체 프로젝트 비용 보고서는 확인 시점에 0이며 서비스·프로젝트별 사용 내역이 없었습니다. 보고 지연과 다른 프로젝트의 향후 사용 때문에 무료 잔여량이나 과금 0을 보장하지 않습니다. 예산 알림은 요청 차단 수단이 아닙니다.

일반 글로벌 가격표의 월 무료 사용량은 Dynamic Maps 10,000회, Text Search Pro 5,000회입니다. 프로젝트 quota와 결제 계정 무료 사용량은 별개입니다.

## 키 분리와 배포 환경변수
- 기존 SOYO Places Server: Places API (New)만 허용. 서버 전용으로 Vercel Production의 GOOGLE_MAPS_API_KEY에 유지합니다. 브라우저 referrer 제한은 서버 키에 적용하지 않습니다.
- 새 SOYO Web Maps: Maps JavaScript API만 허용. 웹사이트 제한은 아래 두 주소뿐입니다.
  - https://soyo-phi.vercel.app/*
  - https://sehyeongo161-coder.github.io/*
- GitHub Pages는 교차 출처 referrer에서 경로가 제거되므로 호스트 단위로 허용합니다. localhost와 Vercel preview 도메인은 허용하지 않습니다.
- 공개 지도 키 EXPO_PUBLIC_GOOGLE_MAPS_JS_KEY와 EXPO_PUBLIC_GOOGLE_MAPS_QUOTA_VERIFIED=true를 GitHub Actions repository variables 및 Vercel Production에 저장했습니다.
- Vercel Production 서버 설정: GOOGLE_QUOTA_VERIFIED=true, GOOGLE_SEARCH_DAILY_LIMIT=100, GOOGLE_SEARCH_MONTHLY_LIMIT=3000.
- 소스와 문서에는 실제 키 값을 기록하지 않습니다. 기존 서버 비밀키를 공개 변수로 옮기지 않습니다.

Google 검색 카운터는 NAVER와 분리됩니다. 기존 NAVER 기본값 500/일·10,000/월은 유지합니다. Vercel 메모리 카운터는 인스턴스별 보조 제한이며 재시작·다중 인스턴스 전역 한도를 보장하지 않습니다. 전역 일일 제한은 위 Cloud quota로 적용합니다. 월 3,000회 앱 제한도 인스턴스별이므로 계정 전체 월 과금 차단으로 간주하지 않습니다.

## 장소 사진 ("구글 사진")
- 국내 장소도 네이버 검색·길찾기를 유지하고, 구글 사진은 지도가 보이지 않는 별도 장소 정보 화면에 표시합니다. 국내 사진 조회에는 장소명과 위치를 사용하며 좌표가 없으면 주소나 시·군을 참고합니다.
- 국내와 해외에서 그 장소에 우리 사진이 없으면 장소 정보 창을 열고 0.4초 뒤 사진 1장을 자동으로 보여 줍니다. 우리 사진이 있거나 국내에서 집으로 분류한 곳은 "구글 사진" 버튼을 누를 때만 보여 줍니다. 사진은 앱이 켜진 동안만 메모리에 두고 저장하지 않습니다. 국내·해외가 같은 검색·사진 한도를 씁니다.
- 사진은 월 1,000회까지 무료입니다. 앱이 모든 기기의 횟수를 여행에 기록해 태평양 시간 기준 월 950장에서 요청을 막습니다. 서버의 하루 100장(GOOGLE_PHOTO_DAILY_LIMIT, 최대 100)은 안전장치입니다.
- 배포 전에 Places API (New)의 GetPhotoMediaRequest per day를 100으로 올립니다. 2026-12-31에 30으로 제한하고 Vercel Production에 GOOGLE_PHOTO_QUOTA_VERIFIED=true를 넣었습니다. 끄려면 이 값을 false로 바꾸고 재배포합니다.
- 저장한 장소에는 구글 장소 번호를 남깁니다. 번호가 있으면 id,photos 두 필드만 받는 Place Details로 조회해 Text Search(100/일) 횟수를 아낍니다. 번호가 없거나 만료되면 Text Search로 찾습니다.

## 검증
- 모의 Google SDK/응답으로 타이베이101 → 용산사 번호·순서·선택·직선 동선·전체 보기·리사이즈·일차 변경 시 지도 1회 생성을 검증했습니다.
- 기존 NAVER 어댑터·여행 데이터·순서 저장·장소 검색 회귀 테스트를 포함합니다.
- lint, typecheck, Expo 웹 빌드를 실행합니다. Cloud 설정 확인 전에는 실제 Google 유료 API 호출을 시험하지 않았습니다.
- GitHub Pages는 정적 호스팅이며 기존과 같이 서버 검색 API는 Vercel에서 제공합니다.

## 공식 자료
- [Maps 할당량과 과금](https://developers.google.com/maps/documentation/javascript/usage-and-billing)
- [Places 할당량과 과금](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing)
- [현재 가격표](https://developers.google.com/maps/billing-and-pricing/pricing)
