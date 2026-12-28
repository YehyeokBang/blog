import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

export const sha = '81123956498c5b18bbad1c3806dcc07c594189b4';
export const work = path.join(homedir(), '.local/share/blog-til', sha);
export const repo = 'YehyeokBang/TIL';
export const digest = data => createHash('sha256').update(data).digest('hex');
export const json = data => JSON.stringify(data, null, 2) + '\n';

export function put(file, data, check = false) {
  if (existsSync(file)) {
    assert.equal(digest(readFileSync(file)), digest(data), '충돌 또는 편집된 대상 ' + file);
  } else if (!check) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, data, { flag: 'wx' });
  }
}

const git = (...args) => execFileSync('git', ['-C', '../TIL', ...args], { maxBuffer: 32 * 1024 * 1024 });
const api = endpoint => JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', 'repos/' + repo + '/' + endpoint])).flat();

export function collectIssues(issues, comments) {
  const seen = new Set();
  const prs = new Set(issues.filter(issue => issue.pull_request).map(issue => issue.url));
  const issueComments = comments.filter(comment => !prs.has(comment.issue_url));
  const posts = issues.filter(issue => !issue.pull_request).sort((a,b) => a.number - b.number);
  for (const issue of posts) {
    const replies = issueComments.filter(reply => reply.issue_url === issue.url)
      .sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id - b.id);
    assert.equal(replies.length, issue.comments, '댓글 누락 ' + issue.number);
    for (const item of [issue, ...replies]) {
      assert(!seen.has(item.html_url), '중복 ' + item.html_url);
      seen.add(item.html_url);
      item.hash = digest(item.body ?? '');
    }
    issue.replies = replies;
  }
  assert.equal(seen.size, issueComments.length + posts.length, '소속 이슈 없는 댓글');
  return posts;
}

if (import.meta.main) {
  mkdirSync(work, { recursive: true, mode: 0o700 });
  assert.equal(git('rev-parse','HEAD').toString().trim(), sha);
  assert.equal(execFileSync('gh', ['api', 'repos/' + repo + '/commits/HEAD','--jq','.sha']).toString().trim(), sha);
  const tree = {};
  for (const line of git('ls-tree','-rz',sha).toString().split('\0').filter(Boolean)) {
    const [, blob, name] = line.match(/^100644 blob (\w+)\t(.+)$/);
    const bytes = git('cat-file','blob',blob);
    put(path.join(work,'source',name), bytes);
    const history = git('log','--follow','--format=%H %aI',sha,'--',name).toString().trim().split('\n');
    tree[name] = { blob, hash: digest(bytes), history, author: history.at(-1).split(' ')[1] };
  }
  put(path.join(work,'tree.json'),json(tree));
  const issues = collectIssues(api('issues?state=all&per_page=100'), api('issues/comments?per_page=100'));
  put(path.join(work,'issues.json'),json(issues));
  console.log(work, Object.keys(tree).length, issues.length);
}
