import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = file => readFileSync(file, "utf8");
const exported = path => read("frontend/out/" + path);
const posts = JSON.parse(exported("content-refresh/post-index"));
const slugs = posts.map(post => post.slug);
const sorted = slugs.toSorted();
const home = exported("index.html");
const links = [...home.matchAll(/<a [^>]*href="\/posts\/([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(links, slugs, "피드 링크 순서와 갱신 목록 불일치");
const urls = [...exported("sitemap.xml").matchAll(/\/posts\/([^<]+)<\/loc>/g)];
assert.deepEqual(urls.map(match => match[1]).sort(), sorted, "sitemap 불일치");
assert.deepEqual(readdirSync("frontend/out/posts").filter(name => name.endsWith(".html"))
  .map(name => name.slice(0, -5)).sort(), sorted, "상세 경로 불일치");
assert.deepEqual(readdirSync("frontend/out/content-refresh/posts").sort(), sorted, "상세 갱신 경로 불일치");

const manifest = JSON.parse(read(process.argv[2] ?? "backend/src/main/resources/posts.json"));
assert.deepEqual(manifest.map(post => post.slug), sorted, "백엔드와 공개 글 불일치");
for (const { slug, contentHash, content } of manifest) {
  const source = read("content/posts/" + slug + ".md");
  assert.equal(contentHash, createHash("sha256").update(source).digest("hex"), slug);
  assert.ok(content === source, slug);
}
// Check the actual renderer too. The migration parser cannot see IDs added during rendering.
const fragments = new Map();
for (const post of posts) {
  const { slug, date, thumbnail } = post;
  const detail = JSON.parse(exported("content-refresh/posts/" + slug));
  assert.deepEqual(detail.metadata, post, slug);
  assert.ok(!("rawContent" in detail), slug);
  if (slug.startsWith("til-")) {
    for (const [, url] of detail.content.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^https?:/.test(url)) continue;
      const [path, hash] = decodeURIComponent(url).split("#");
      if (path.startsWith("/images/")) {
        assert.ok(existsSync("frontend/out" + path), slug + " " + url);
        continue;
      }
      assert.ok(!path || path.startsWith("/posts/"), slug + " " + url);
      const target = path.slice(7) || slug;
      assert.ok(slugs.includes(target), slug + " " + url);
      if (!hash) continue;
      if (!fragments.has(target)) {
        const body = JSON.parse(exported("content-refresh/posts/" + target)).content;
        fragments.set(target, new Set([...body.matchAll(/ id="([^"]+)"/g)].map(match => match[1])));
      }
      assert.ok(fragments.get(target).has(hash), slug + " " + url);
    }
  }
  const html = exported("posts/" + slug + ".html");
  const jsonLd = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
  assert.equal(jsonLd.datePublished, date, slug);
  assert.equal(jsonLd.headline, post.title, slug);
  assert.ok(html.includes('property="og:image" content="' + jsonLd.image + '"'), slug);
  assert.ok(jsonLd.image.endsWith(thumbnail || "/images/og-default.png"), slug);
}
console.log(slugs.length + "개 글의 피드·상세·갱신·sitemap·OG·JSON-LD·manifest 검증 완료");
