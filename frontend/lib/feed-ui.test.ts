import assert from "node:assert/strict";
import test from "node:test";
import { defaultFilters, selectFeedPosts } from "./feed-ui.ts";

const article = {
  slug: "spring", title: "Spring MVC", date: "2024-01-02", readingTime: 2,
  kind: "article", tags: ["Java"], description: "Controller의 역할",
} as const;
const posts = [
  { ...article, tags: ["Java"] },
  { slug: "z-question", title: "왜?", date: "2024-01-01", readingTime: 1, kind: "question", tags: ["JavaScript"] },
  { slug: "a-question", title: "JVM", date: "2024-01-01", readingTime: 1, kind: "question", tags: ["Java"] },
] as const;

function select(overrides = {}) {
  const input = posts.map((post) => ({ ...post, tags: [...post.tags] }));
  return selectFeedPosts(input, { ...defaultFilters, ...overrides }).map((post) => post.slug);
}

test("유형·검색·정렬을 조합하고 날짜 동률은 양쪽 모두 slug 오름차순으로 정렬한다", () => {
  assert.deepEqual(select({ kind: "question", query: " Java ", oldestFirst: true }), ["a-question", "z-question"]);
  assert.deepEqual(select({ oldestFirst: true }), ["a-question", "z-question", "spring"]);
  assert.deepEqual(select(), ["spring", "a-question", "z-question"]);
});

test("검색은 제목·설명·태그의 부분 일치, URL 태그는 대소문자까지 정확히 일치한다", () => {
  assert.deepEqual(select({ query: " jVm " }), ["a-question"]);
  assert.deepEqual(select({ query: "CONTROLLER" }), ["spring"]);
  assert.deepEqual(select({ query: "java" }), ["spring", "a-question", "z-question"]);
  assert.deepEqual(select({ tag: "Java" }), ["spring", "a-question"]);
  assert.deepEqual(select({ tag: "java" }), []);
  assert.deepEqual(select({ kind: "reading" }), []);
});
