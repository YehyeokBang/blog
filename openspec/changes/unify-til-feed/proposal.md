## Why

처음 온 독자가 글을 열기 전에도 방예혁이 어떤 문제를 만났고 무엇을 궁금해했는지 알 수 있게 한다. 지금은 블로그의 경험담, TIL의 학습·독서 기록, GitHub Issues의 질문과 후속 실험이 흩어져 있다. 특히 2025년 5월 22일의 [도메인 결합 질문](https://github.com/YehyeokBang/TIL/issues/4)과 [나흘 뒤 발행한 글](https://blog.yehyeok.xyz/posts/domain-coupling-complex-requirements)은 각각 보존할 가치가 있다.

## What Changes

- 홈을 원래 날짜순 통합 피드로 바꾼다. 기존 헤더의 아티클을 피드로 바꾸고, 별도 제목 없이 유형 필터·정렬·검색을 한 줄에 둔다.
- 유형은 중립색 텍스트로 구분한다. 제목·짧은 설명과 명시한 썸네일만으로 글을 고르게 한다. 모든 항목은 한 번에 기존 Markdown 상세 화면으로 이동한다.
- **BREAKING** 피드의 태그 링크·태그 바를 유형 필터로 교체하고 모바일 썸네일을 우측으로 옮긴다. 기존 태그 데이터와 공유된 필터 URL은 유지한다.
- TIL 전체와 이슈·댓글·이미지를 대조하고 공개 가능한 기록을 Markdown으로 옮긴다. 원본 보존과 공개를 구분한다. 이후 새 기록은 블로그에서 작성한다.
- 기존 URL과 댓글·좋아요 연결을 보존한다. 운영 확인과 소유자 승인 후에만 TIL에 이전 안내를 남기고 읽기 전용으로 전환한다.

## Capabilities

### New Capabilities

- `til-migration` — 원본 목록, 발행 단위, 날짜·본문·첨부 보존, 검증, 전환과 복구.

### Modified Capabilities

- `blog-rendering` — 정적 피드, 유형별 탐색, 상세 진입과 복귀, 갱신 일관성.
- `backend-post-manifest-sync` — 공개 대상 대조 기준을 실제 객체 배열 계약에 맞춘다. 기존 생성기·소비자 형식과 DB 스키마는 유지한다.

## Impact

- 콘텐츠, 이미지, 일회성 이관 도구, frontend의 Markdown 스키마·목록·정적 갱신·내비게이션, manifest 및 운영 검증에 영향을 준다. 기존 SEO, 반응, 댓글, AI 요약 계약을 회귀 검증한다.
- [설계 및 레드팀 검토](design.md) · [작업표](tasks.md). 구현과 로컬 이관, 초안 PR까지 승인됐다. 운영 전환과 TIL 보관은 별도 승인 대상이다.
