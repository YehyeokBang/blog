import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectIssues, put } from "./til-snapshot.mjs";
import { kst, localTarget, restore, rewrite, scan } from "./til-markdown.mjs";
import { download } from "./til-images.mjs";

test("한국 자정과 원본의 잘못된 상대경로를 처리한다", () => {
  assert.equal(kst("2025-04-03T14:59:59Z"), "2025-04-03");
  assert.equal(kst("2025-04-03T15:00:00Z"), "2025-04-04");
  assert.equal(kst("2025-04-03"), "2025-04-03");
  assert.equal(localTarget("Database/a.md", "Database/SQLDefinition&BasicSyntax.md"), "Database/SQLDefinition&BasicSyntax.md");
  assert.throws(() => localTarget("a.md", "../outside.md"));
});

test("PR 댓글을 제외하고 같은 시각의 답글을 ID순으로 보존하며 누락을 거부한다", () => {
  const issue = { url: "a", html_url: "issue", number: 1, comments: 2 };
  const replies = [2, 1].map(id => ({ id, issue_url: "a", html_url: "reply" + id, created_at: "2025-04-04T01:00:00Z" }));
  const result = collectIssues([issue, { url: "b", pull_request: {} }], [...replies, { issue_url: "b" }]);
  assert.deepEqual(result[0].replies.map(item => item.id), [1, 2]);
  assert.throws(() => collectIssues([issue], replies.slice(1)));
  assert.throws(() => collectIssues([issue], [replies[0], replies[0]]));
});

test("코드 속 이미지를 건너뛰고 실제 캡처와 경로를 역변환한다", async () => {
  const titleLine = "# 제목\n";
  const raw = titleLine + '\n~~~html\n<img src="example">\n~~~\n\n<img width="10" alt="예시" src="a.png" />\n\n![두 번째](b/a.png)\n';
  assert.equal(scan(raw).length, 2);
  const { output, changes } = rewrite({ raw, titleLine }, new Map(), url => "/" + url + ".webp");
  assert.equal(restore(output, changes), raw);
  assert.throws(() => restore("수정" + output, changes));
  await assert.rejects(download("https://example.org/unreviewed.png"));
});

test("재실행은 같은 결과만 허용하고 작성자가 수정한 글을 보존한다", t => {
  const dir = mkdtempSync(join(tmpdir(), "til-test-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, "question.md");
  put(file, "질문");
  put(file, "질문");
  assert.throws(() => put(file, "다른 본문"));
  assert.equal(readFileSync(file, "utf8"), "질문");
});

test("한글 경로와 두 번째 목차 항목의 목적지를 구분한다", () => {
  assert.equal(localTarget("HTTP/a.md", "HTTP/README.md"), "HTTP/모든 개발자를 위한 HTTP 웹 기본 지식/README.md");
  const slug = "til-paging-with-limit-and-offset";
  const raw = "[첫](#인덱스가-없는-경우)\n\n[둘](#인덱스가-없는-경우)";
  const post = { source: "paging.md", slug, raw, ids: new Set(["인덱스가-없는-경우", "인덱스가-없는-경우-1"]) };
  const { output, changes } = rewrite(post, new Map([[post.source, post]]));
  assert.ok(output.endsWith("(#인덱스가-없는-경우-1)"));
  assert.equal(restore(output, changes), raw);
});
