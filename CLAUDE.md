@AGENTS.md

# Claude Code 작업 방식 (Claude가 메인일 때)

- 답변과 보고는 한국어로 한다. 요청받은 범위 밖의 기능, 디자인, 파일은 바꾸지 않는다.
- 리뷰나 구현을 위임받은 에이전트는 다시 에이전트를 만들지 않는다.
- `.env*`, 인증 정보, 실제 여행 기록과 사진은 출력하거나 커밋하거나 다른 AI에 넘기지 않는다.
- 현재 화면 구조는 `PHASE1.md`를 먼저 보고, `README.md`의 이전 기록보다 우선한다.

## 작업 순서
1. 요구사항과 관련 코드를 확인하고, 수정할 파일과 완료 기준을 정한다.
2. 작업 브랜치에서 진행한다. 구현은 Sonnet 서브에이전트에게 맡긴다. 아주 작은 수정은 직접 하고 4번을 생략한다.
3. `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`를 동시에 실행하고, 통과하면 `npm.cmd run build`를 실행한다. 새 테스트 파일은 `package.json`의 `test` 목록에 추가한다. 화면 변경은 모바일 크기와 PC 크기에서 모두 확인한다. 통과하면 작업 브랜치에 커밋한다.
4. Neon에게 읽기 전용 리뷰를 맡긴다. 아래 Codex 호출 조건에 해당하면 Codex 리뷰도 동시에 받는다.
5. 지적을 코드로 직접 확인해 진짜 버그만 고치고 3번을 다시 실행한다. 리뷰와 수정은 최대 2번만 반복한다.
6. 수정분을 작업 브랜치에 커밋하고 변경 내용, 검증 결과, 사용한 리뷰어, 남은 문제를 보고한다.

사용자가 요청하지 않으면 merge, push, 배포, Firestore 규칙 적용은 하지 않는다. `master`나 `main`에 push하면 GitHub Pages에 바로 배포된다. `Soyo-Deploy-GitHub.cmd`는 커밋과 push까지 하므로 실행하지 않는다.

## Neon 호출
- Antigravity CLI로 부르며 Bash에서 제한 시간을 6분으로 늘려 실행한다. `agy`는 표준 입력을 읽지 않고 명령 실행도 거부되므로, diff를 저장소 밖 임시 파일로 저장해 읽게 한다.
- `--dangerously-skip-permissions`는 쓰지 않는다.
- 실패해도 종료 코드가 0일 수 있다. 리뷰 내용이 없거나 오류 문구만 나오면 실패로 본다.
- 호출 전후 `git status`를 비교해 파일이 바뀌지 않았는지 확인한다.

```bash
d=$(mktemp -d); w=$(cygpath -m "$d"); git diff master...HEAD > "$d/review.diff"
"$HOME/.gemini/bin/agy.exe" --model gemini-4-neon-medium --mode plan --sandbox --add-dir "$w" --print-timeout 5m --print "$w/review.diff 파일의 git diff를 리뷰해줘. 터미널 명령은 실행하지 말고 파일 읽기만 해. 파일을 수정하거나 만들지 말고 .env로 시작하는 파일은 읽지 마. 바뀐 파일 이름을 먼저 적고, 실제 버그만 심각한 순서로 파일, 줄 번호, 재현 상황과 함께 적어줘. 스타일 지적은 빼고, 없으면 없다고 해."
```

## Codex 호출
ChatGPT 사용량을 아끼기 위해 다음 경우에만 부르고, 작업당 1회를 목표로 한다.
- 로그인·Firestore 규칙, 기기 간 동기화와 병합, 백업과 복구, 데이터 손실 위험이 있는 변경
- 서로 다른 방법으로 2회 고쳐도 해결되지 않은 버그
- 여러 모듈에 걸친 큰 구조 변경, 정식 배포 전 핵심 리뷰, 사용자의 요청

한글이 깨지지 않도록 PowerShell 파이프가 아니라 Bash에서 실행한다.

```bash
cat <<'PROMPT' | codex exec -m gpt-6.3-astra -c model_reasoning_effort=medium -s read-only --ephemeral --no-subagents -C "$(pwd -W)" -
(목적, 관련 파일, 제약 조건, 원하는 결과. 읽기 전용이며 .env로 시작하는 파일은 읽지 말 것)
PROMPT
```

## 한도 초과와 인수인계
- Neon이나 Codex가 한도 초과 등으로 실패하면 재시도하지 않는다. 둘 중 하나라도 리뷰했으면 그 결과로 진행하고, 둘 다 없으면 구현하지 않은 새 서브에이전트의 읽기 전용 리뷰로 대체한다. 어느 쪽이든 보고에 적는다.
- 작업이 길어지거나 중간에 멈춰야 하면 `PROGRESS.md`에 한 일, 남은 일, 다음 단계를 적고, 작업이 끝나면 삭제한다.
