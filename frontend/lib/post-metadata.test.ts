import assert from "node:assert/strict";
import test from "node:test";
import { parsePostMetadata } from "./post-metadata.ts";

const base = { title: "테스트", date: "2024-02-29" };

test("기존 글과 짧은 질문을 읽고 잘못된 유형과 날짜를 거부한다", () => {
  assert.equal(parsePostMetadata(base, "").kind, "article");
  assert.equal(parsePostMetadata({ ...base, date: "2023-07-12T00:00:00Z" }, "").date, "2023-07-12");
  assert.equal(parsePostMetadata({ ...base, kind: "question" }, "왜?").description, "왜?");
  assert.throws(() => parsePostMetadata({ ...base, kind: "project" }, ""));
  assert.throws(() => parsePostMetadata({ ...base, date: "2025-02-29" }, ""));
});

test("설명은 첫 일반 문단에서만 뽑고 직접 작성한 설명은 유지한다", () => {
  const body = "# 제목\n\n![책](book.webp)\n\n> 인용\n\n~~~js\nconst x=1\n~~~\n\nhttps://example.com";
  assert.equal(parsePostMetadata(base, body).description, undefined);
  assert.equal(parsePostMetadata(base, body + "\n\n**처음** 만난 `버그`\n\n두번째").description, "처음 만난 버그");
  assert.equal(parsePostMetadata({ ...base, description: "직접" }, body).description, "직접");
});

test("코드 속 링크와 본문 목차를 구분한다", () => {
  const list = "- [원인](#원인)\n- [해결](#해결)";
  assert.ok(parsePostMetadata(base, list).hasManualToc);
  assert.ok(!parsePostMetadata(base, "~~~\n" + list + "\n~~~").hasManualToc);
});

test("이관 글의 HTML 예제는 보존하고 실행 가능한 HTML과 링크는 거부한다", () => {
  const data = { ...base, kind: "study" };
  assert.doesNotThrow(() => parsePostMetadata(data, "~~~html\n<img src='url'>\n~~~\n\n<br>"));
  assert.throws(() => parsePostMetadata(data, "<script>alert(1)</script>"));
  assert.throws(() => parsePostMetadata(data, "[링크](javascript:alert)"));
  assert.throws(() => parsePostMetadata(data, "[링크][ref]\n\n[ref]: javascript:alert"));
});
