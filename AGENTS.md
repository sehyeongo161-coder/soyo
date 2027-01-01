This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## 개인 정보와 비밀 정보

`.env*`, 인증 정보, 실제 여행 기록과 사진은 출력하거나 커밋하거나 다른 AI에 넘기지 않는다.

## 변경 등급

어떤 AI 도구로 작업하든 적용한다. 읽기 전용 리뷰만 맡은 경우에는 적용하지 않는다.

작업을 시작할 때 등급을 정하고, 그 등급에 적힌 것만 한다. 애매하면 데이터를 잃거나 잘못 바꿀 수 있는지로 판단하고, 그럴 수 있으면 위쪽 등급으로 한다. 작업 중 범위가 커지면 등급을 올린다.

| 등급 | 예 | 화면 확인 | 다른 AI의 리뷰 |
|---|---|---|---|
| 작음 | 문구, 색, 간격, 문서 | 바뀐 화면 한 번 | 안 함 |
| 보통 | 기능 추가, 일반 버그 수정 | 바뀐 기능만 모바일과 PC 크기에서 | 여러 화면이 얽히거나 삭제·일괄 변경이 있을 때만 |
| 위험 | 동기화, 로그인·Firestore 규칙, 백업·복구, 사진 삭제 방식, 데이터 형식, 큰 구조 변경 | 관련 기존 흐름까지 모바일과 PC 크기에서 | 필요 |

- 앱 코드가 바뀌면 등급과 상관없이 `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`를 동시에 실행하고, 통과하면 `npm.cmd run build`를 실행한다. 문서만 바뀌면 생략한다.
- 리뷰가 필요하지만 다른 AI를 부를 방법이나 허락이 없으면 부르지 말고, 리뷰를 받지 못했다고 보고한다.
- 직접 만든 화면 검사가 실패하면 먼저 단독으로 한 번 다시 돌린다. 이번 변경과 무관한 검사 환경 문제로 확인되면 오래 쫓지 않고 보고에 적는다.

## 배포

사용자가 요청하지 않으면 merge, push, 배포, Firestore 규칙 적용은 하지 않는다. `master`나 `main`에 push하면 GitHub Pages에 바로 배포된다. `Soyo-Deploy-GitHub.cmd`는 커밋과 push까지 하므로 실행하지 않는다.
