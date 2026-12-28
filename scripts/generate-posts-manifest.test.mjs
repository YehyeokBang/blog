import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createPostsManifest } from "./generate-posts-manifest.mjs";

test("Markdown filename으로 정렬된 posts manifest를 만든다", async () => {
  const directory = await mkdtemp(join(tmpdir(), "posts-manifest-"));
  const postsDirectory = join(directory, "posts");
  const output = join(directory, "generated", "posts.json");
  await mkdir(postsDirectory);
  await writeFile(join(postsDirectory, "spring-jpa-osiv.md"), "# post");
  await writeFile(join(postsDirectory, "java-enum-guide.md"), "# post");
  await writeFile(join(postsDirectory, "ignored.txt"), "ignored");

  try {
    await createPostsManifest(postsDirectory, output);
    const readManifest = async () => JSON.parse(await readFile(output, "utf8"));
    const expected = ["java-enum-guide", "spring-jpa-osiv"].map(slug => ({
      slug,
      contentHash: createHash("sha256").update("# post").digest("hex"),
      content: "# post",
    }));
    assert.deepEqual(await readManifest(), expected);
    const content = '---\nkind: question\n---\n왜?\n';
    await writeFile(join(postsDirectory, "til-issue-1.md"), content);
    await createPostsManifest(postsDirectory, output);
    assert.deepEqual(await readManifest(), [...expected, {
      slug: "til-issue-1", contentHash: createHash("sha256").update(content).digest("hex"), content,
    }]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
