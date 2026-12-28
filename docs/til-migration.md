# TIL 이관 검증 및 전환 절차

공개 후보는 기존 글 43편, 학습 30편, 질문 4편이다. 로컬 검토본은 여기에 39편을 더해 116편이다. 원본 README는 색인으로 보관한다. 이슈 댓글 5개는 해당 질문 본문에 작성 시각과 원본 링크를 붙여 이어 쓴다. 원고를 수정할 때는 먼저 이관 검증을 마치고 Git으로 변경 이력을 남긴다.

[원본별 slug와 처리 사유](../scripts/til-map.tsv)는 고정한다. `book` 23편, `course` 8편, `third-party` 7편, `quotation` 1편은 독서 발췌, 강의 자료, 외부 캡처나 인용의 재게시 및 외부 요약 범위를 확인할 때까지 로컬에 둔다. 공개 후보도 기존 요약 요청 시 원문이 외부 모델에 전달되므로 운영 전 소유자가 범위를 확인한다. 공개 전에는 독서 필터가 빈 결과를 표시한다.

## 재현

Node.js 25.6.1과 `frontend`의 `npm ci`, 같은 상위 디렉터리의 TIL clone 및 개인 계정의 GitHub CLI를 사용했다. 저장소 루트에서 실행한다. 원본 SHA는 [수집 스크립트](../scripts/til-snapshot.mjs)에 고정했다. GitHub 이슈와 첨부는 Git SHA에 포함되지 않으므로 최초 수집 사본을 보관한다.

```bash
gh auth status
node scripts/til-snapshot.mjs
node scripts/til-images.mjs
node scripts/til-migrate.mjs preview
node scripts/til-migrate.mjs verify
node --test scripts/til-migration.test.mjs
```

`~/.local/share/blog-til/<SHA>/`의 source, tree.json, issues.json, attachments와 journal.json을 함께 백업한다. 원본과 변환 기록의 해시를 확인하고 candidate와 held 양쪽을 대조한다. preview는 저장소 외부에만 생성한다. 최초 이관 시 검토한 candidate만 `node scripts/til-migrate.mjs apply`로 추가한다. verify는 원본 대조 시점의 검사용이며 후속 편집이 있으면 충돌로 중단한다. 소스가 갱신되면 별도 스냅샷에서 신규·수정·삭제 내역을 검토한다.

## 대조 결과

- Markdown 69개와 이슈 5개를 모두 매핑했다. 원격 첨부 6개를 포함한 원본 이미지 154개가 본문에 155회 등장한다. 원본과 무손실 WebP를 다시 디코딩해 크기와 가시 픽셀을 대조했다.
- 글별 변환 이력으로 제목 이동, 경로 치환, 댓글 구분을 역적용했다. 검증 두 번의 journal SHA-256은 동일했다. 이슈 1의 캡처 두 개, 이슈 4의 후속 기록 두 개, HTTP 첫 장의 이동 전 최초 기록일 2024-05-13, 독서 기록의 페이지 표기를 함께 확인했다.
- 원본의 중복 디렉터리, 파일명 대소문자, 강의 목차 경로와 중복 앵커를 보정했다. 공개 후보의 렌더링 결과에서 이관 글 내부 참조 146개를 확인했다. 보류된 주니어 백엔드 10장의 목차는 원문에 대상 절이 없는 ‘마무리’ 링크 한 건을 유지한다.
- 빌드 후 루트에서 `node scripts/generate-posts-manifest.mjs`, `node scripts/check-post-export.mjs`를 실행한다. 기존 43편의 원본 SHA-256, URL과 썸네일이 일치했다. 공개 77편의 상세·피드·갱신·사이트맵과 JAR 안의 manifest를 대조했다.
- 격리 SQLite에서 이전 JAR과 신규 JAR을 교대로 시작해 활성 글 43 → 77 → 77 → 43 → 77을 확인했다. 신규 글은 복귀 시 inactive로 남았고 기존·신규 글 ID와 테스트 댓글·좋아요를 보존했다.

## 운영 전 확인

1. TIL 원격 SHA, 이슈·댓글 수정 시각과 해시, 이미지 변경을 재대조한다. 운영 SQLite 백업의 무결성을 검사하고 `SELECT slug, active FROM post WHERE slug LIKE 'til-%';`로 비활성 항목까지 매핑과 대조한다. 충돌이 있으면 새 slug를 결정한 뒤 다시 검증한다.
2. 직전 frontend와 backend의 태그·digest를 함께 기록한다. main 병합은 자동 배포를 시작하므로 별도 승인을 받은 뒤 진행한다. 같은 revision의 두 이미지로 전환하고 피드와 상세, 댓글·반응, OG와 갱신 경로를 확인한다.
3. 복구 시 Compose의 `FRONTEND_IMAGE_TAG`와 `BACKEND_IMAGE_TAG`를 모두 직전 값으로 고정한다. 동기화 후 기존 ID와 신규 inactive 상태, 댓글·좋아요를 재확인한다. TIL 안내 및 Archive는 운영 검증과 소유자 승인 후 별도로 진행한다.
