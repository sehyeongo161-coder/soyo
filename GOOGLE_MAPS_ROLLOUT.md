# SOYO Google Maps 전환 상태

현재 구현은 로컬 검증용입니다. Cloud 할당량, 결제 계정 전체 사용량과 키 제한은 확인되지 않았습니다. 운영 배포와 API 활성화, 결제 변경, 실제 Google 지도·검색 호출을 실행하지 않습니다.

## 구현
- 국내는 NAVER, 해외는 Google Maps JavaScript API 어댑터를 선택합니다.
- 기존 PhaseScreens.js 판별식을 model.js로 공통화했습니다.
- 해외 지도 객체는 일차/선택 변경 시 유지하며 번호 마커, 장소명, 직선 동선, 전체 보기, 위치 선택, 크기 변경을 갱신합니다.
- 저장 좌표 → 여행명에 포함된 도시 → 국가/권역 → 기본 중심 순으로 선택합니다. Geocoding/Routes/Street View 요청은 없습니다.
- 키 없음, 검증 표시 없음, 인증/스크립트/타일 로딩 실패는 기존 기본 지도와 Google Maps 외부 링크를 제공합니다.
- 검색 UI, 도별 시군 데이터, 새 여행 생성 로직을 변경하지 않습니다.
- Google 검색 사용량을 네이버와 분리하고 100/일·3000/월 상한을 추가했습니다. NAVER 500/일·10000/월 기본값은 유지합니다.
- 서버리스 메모리 카운터는 인스턴스별 보조 제한입니다. 여러 인스턴스·재시작·프로젝트 간 전역 상한을 보장하지 않습니다.

## Cloud 확인이 필요한 사항
1. 실제 GOOGLE_MAPS_API_KEY가 속한 프로젝트와 연결된 결제 계정을 식별합니다. 콘솔에서 일시적으로 보인 프로젝트를 SOYO 프로젝트라고 단정하지 않습니다.
2. Maps JavaScript API / Dynamic Maps의 적용 가능한 일일 quota 이름과 단위를 실제 콘솔에서 확인해 200으로 설정하고 다시 읽어 확인합니다.
3. Places API (New)의 Text Search 일일 quota가 제공되는지 확인합니다. SKU 이름 Text Search Pro와 quota 이름은 다를 수 있습니다. 일일 quota가 없고 분당 quota만 있다면 100/일이라고 보고하지 않습니다. 그 경우 Google 호출은 비활성으로 유지하고 원자적·지속 저장 전역 카운터를 갖춘 별도 서버 제한을 먼저 설계합니다.
4. 실제 활성 API와 SKU, 동일 결제 계정의 모든 프로젝트 월별 사용량, 구독/지역별 무료 한도를 확인합니다.
5. 공개 지도 키는 Maps JavaScript API만 허용하고 HTTP referrer를 https://soyo-phi.vercel.app/* 및 https://sehyeongo161-coder.github.io/soyo/* 로 제한합니다. 개발/프리뷰 주소는 별도 키로 분리합니다. 기존 서버 비밀키를 공개 변수에 복사하지 않습니다.
6. 서버 GOOGLE_MAPS_API_KEY는 Places API (New)만 허용합니다. 서버 IP 제한은 Vercel 실제 고정 송신 IP 사용 가능 여부에 맞춰 검토하며 브라우저 referrer 제한을 서버 키에 적용하지 않습니다.
7. 확인 증거에 quota 이름/단위/적용값/프로젝트/확인 시각을 기록한 뒤 검증 표시를 설정합니다. 환경변수 true 자체는 실제 Cloud 검증 증거가 아닙니다.
8. Maps 공개 변수 두 개는 GitHub Actions repository variables와 Vercel production에 설정합니다. 서버 변수는 Vercel에만 설정합니다. GitHub Pages는 정적 호스팅이므로 서버 검색 API를 제공하지 않습니다.
9. 마지막 코드 검증 후 커밋/푸시하고 Pages·Vercel 각각의 실행 결과와 공개 웹 번들을 확인합니다.

## 환경변수
- 공개 EXPO_PUBLIC_GOOGLE_MAPS_JS_KEY — 지도 전용 키
- 공개 EXPO_PUBLIC_GOOGLE_MAPS_QUOTA_VERIFIED — 기본 false
- 서버 GOOGLE_MAPS_API_KEY — 기존 Places 비밀키
- 서버 GOOGLE_QUOTA_VERIFIED — 기본 false
- 서버 GOOGLE_SEARCH_DAILY_LIMIT — 기본 100, 최댓값 100
- 서버 GOOGLE_SEARCH_MONTHLY_LIMIT — 기본 3000, 최댓값 3000

## 공식 자료
- [Maps 할당량과 과금](https://developers.google.com/maps/documentation/javascript/usage-and-billing)
- [Places 할당량과 과금](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing)
- [현재 가격표](https://developers.google.com/maps/billing-and-pricing/pricing)

공식 일반 글로벌 가격표상 Dynamic Maps는 월 10000회, Text Search Pro는 월 5000회 무료 사용량을 표시합니다. SOYO 결제 계정의 실제 무료 잔여량이나 무과금 여부를 보장하는 수치는 아닙니다. 예산 알림은 요청 차단 기능이 아닙니다.


## 검증 결과
- npm test 24개 통과. 실제 Google API 대신 모의 응답만 사용했습니다.
- 타이베이101 → 용산사 예시로 번호와 순서, 클릭 선택, 좌표 선택, 전체 동선, 크기 변경, 일차 갱신 시 Map 생성 1회를 검사했습니다.
- NAVER 기존 어댑터, 여행 데이터 및 순서 저장, 검색 회귀 테스트를 통과했습니다.
- npm run lint에 신규 지도 파일을 명시해 검사했고 npm run typecheck도 통과했습니다.
- 웹 제공자 SSR에서 국내 NAVER / 해외 Google 선택과 키 없는 OSM fallback 및 외부 링크를 검증했습니다.
- 첫 Expo 웹 빌드 통과 후 React 참조 수정이 포함된 최종 빌드를 추가 수행합니다.
- 실제 Google SDK, Places 유료 호출, API 활성화, 결제 변경, 키 생성은 수행하지 않았습니다.
- 로컬 서버 환경파일의 기존 GOOGLE_MAPS_API_KEY는 값이 설정돼 있음을 확인했습니다. 값을 로그로 출력하지 않았고 클라이언트나 Git에 옮기지 않았습니다.
- 공개 지도용 키는 새로 만들지 않았습니다.
- Cloud 콘솔 접속은 시도했으나 프로젝트 소유 관계와 quota·billing 사용량을 검증하지 못했습니다. 검증 전에는 운영 배포하지 않는다는 사용자 요구에 따라 Pages/Vercel 푸시와 신규 배포는 보류합니다.

## 콘솔 추가 관찰
브라우저 탭 제목에서 arctic-defender-518413-m4 프로젝트 이름이 Soyo임을 확인했습니다. 실제 quota 표와 결제 계정 사용량은 브라우저 응답 시간 초과로 읽지 못했습니다. 기존 서버 키가 그 프로젝트에 속하는지도 아직 확인하지 않았습니다.

최종 Expo 웹 빌드도 통과했습니다. 기존 GOOGLE_MAPS_API_KEY가 클라이언트 JS 번들에 포함되지 않았고, 커밋 대상에 Google 키 문자열이 없음을 검사했습니다. 현재 빌드는 공개 지도 키와 검증 표시가 없어 Google SDK를 로드하지 않고 기본 지도를 제공합니다.
