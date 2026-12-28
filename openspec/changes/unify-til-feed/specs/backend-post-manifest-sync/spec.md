## MODIFIED Requirements

### Requirement: Deterministic build-time post manifest
시스템은 `content/posts`의 공개 대상 일반 Markdown 파일을 slug 오름차순으로 정렬하고 UTF-8 JSON 객체 배열을 backend JAR classpath `posts.json`으로 패키징해야 한다(MUST). 각 객체는 기존 `slug`, `contentHash`, `content` 계약을 유지해야 한다(MUST).

#### Scenario: 유효한 Markdown 목록 생성
- **WHEN** CI 또는 backend build 준비 단계가 실행된다
- **THEN** `content/posts/*.md`의 basename에서 확장자를 뺀 slug, frontmatter 포함 UTF-8 Markdown 원문 content, 그 원문의 SHA-256 소문자 hex contentHash를 담은 객체 배열이 `backend/src/main/resources/posts.json`에 생성된다
- **AND** backend image의 JAR classpath에서 해당 resource를 읽을 수 있다
- **AND** 입력이 같으면 결과 바이트가 같고 다른 글 추가만으로 기존 글의 contentHash가 바뀌지 않는다

#### Scenario: 비정상 manifest 입력
- **WHEN** slug가 비어 있거나 중복되거나 소문자 영숫자와 구분용 단일 하이픈 규칙을 위반하거나 manifest 생성·parse에 실패한다
- **THEN** build 또는 backend startup은 실패한다
- **AND** 기존 SQLite post row의 active 상태는 변경하지 않는다

#### Scenario: 빈 manifest
- **WHEN** 생성된 manifest가 빈 배열이다
- **THEN** backend startup은 실패한다
