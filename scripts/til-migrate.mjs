import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { work, sha, digest, put, json } from './til-snapshot.mjs';
import { encode } from './til-images.mjs';
import { scan, headings, kst, localTarget, rewrite, restore } from './til-markdown.mjs';

const local = name => readFileSync(path.join(work,name));
const tree = JSON.parse(local('tree.json'));
const issues = JSON.parse(local('issues.json'));
const attachments = JSON.parse(local('attachments.json'));
const mapping = readFileSync(new URL('./til-map.tsv', import.meta.url),'utf8').trim().split('\n').map(row => row.split('\t'));
const posts = new Map();
const files = new Map();
const journal = { sha, sources: {}, images: [], comments: [] };
const original = name => {
  const bytes = local('source/' + name);
  assert.equal(digest(bytes),tree[name].hash,name);
  return bytes;
};

function record(file, value) {
  assert(!files.has(file),'출력 충돌 ' + file);
  files.set(file,value);
}

for (const [source, slug, status] of mapping) {
  assert(/^til-[a-z0-9]+(-[a-z0-9]+)*$/.test(slug));
  assert(['index','publish','book','course','third-party','quotation'].includes(status));
  assert(!posts.has(source),source);
  let title, raw, titleLine, time;
  const kind = source.startsWith('Book/') ? 'reading' : source.startsWith('#') ? 'question' : 'study';
  if (kind === 'question') {
    const issue = issues.find(item => '#' + item.number === source);
    assert.equal(issue.user.login,'YehyeokBang');
    time = issue.created_at;
    title = issue.title;
    raw = issue.body;
    assert.equal(digest(raw),issue.hash);
    for (const comment of issue.replies) {
      assert.equal(comment.user.login,issue.user.login);
      assert.equal(digest(comment.body),comment.hash);
      const prefix = '\n\n---\n\n### 후속 기록 · [' + comment.user.login + ' · ' + comment.created_at + '](' + comment.html_url + ')\n\n';
      journal.comments.push({ slug, id:comment.id, prefix, offset:raw.length, hash:comment.hash });
      raw += prefix + comment.body;
    }
    assert.equal(issue.comments,issue.replies.length);
  } else {
    raw = original(source).toString('utf8');
    time = tree[source].author;
    titleLine = raw.match(/^#{1,2} (.+?)\r?\n/)[0];
    title = titleLine.trim().replace(/^#+ /,'');
  }
  const body = raw.slice(titleLine?.length ?? 0);
  const titleId = [...headings(titleLine ?? '',slug)][0];
  posts.set(source,{ source, slug, status, kind, title, raw, time, titleLine, titleId, ids:headings(body,slug) });
}

const expected = [...Object.keys(tree).filter(f=>f.endsWith('.md')), ...issues.map(item=>'#'+item.number)];
assert.deepEqual([...posts.keys()].sort(),expected.sort());
const bySlug = new Map();
for (const post of posts.values()) {
  assert(!bySlug.has(post.slug), '중복 slug ' + post.slug);
  bySlug.set(post.slug, post);
}
const slugs = [...bySlug.keys()];

const used = new Set();

for (const post of posts.values()) {
  const { source, slug, status, kind, title, time } = post;
  const root = status === 'publish' ? 'candidate' : status === 'index' ? 'index' : 'held';
  const replacements = new Map();
  for (const node of scan(post.raw)) {
    if (node.type === 'link') continue;
    const remote = node.url.startsWith('https://');
    const key = remote ? node.url : localTarget(source,node.url);
    assert(remote ? Object.hasOwn(attachments,key) : /\.(png|jpe?g)$/i.test(key) && Object.hasOwn(tree,key),key);
    const input = remote ? local('attachments/' + digest(key)) : original(key);
    if (remote) assert.equal(digest(input),attachments[key].hash);
    used.add(key);
    if (!replacements.has(key)) {
      const {bytes,width,height} = await encode(input);
      const url = '/images/posts/' + slug + '/' + digest(key).slice(0,16) + '.webp';
      const dest = root + '/frontend/public' + url;
      record(dest,bytes);
      replacements.set(key, {url, dest, width, height, hash:digest(bytes), sourceHash:digest(input)});
    }
    journal.images.push({source, key, alt:node.alt, ...replacements.get(key)});
  }
  const result = rewrite(post, posts, url => replacements.get(url.startsWith('https://') ? url : localTarget(source,url)).url);
  const date = kst(time);
  const header = ['---','title: ' + JSON.stringify(title),'date: "' + date + '"','kind: ' + kind,'---',''].join('\n');
  const dest = root + '/content/posts/' + slug + '.md';
  const text = header + result.output;
  assert.equal(restore(text.slice(header.length),result.changes),post.raw);
  const actualImages = scan(result.output).filter(node => node.type === 'image').map(node => [node.url,node.alt]);
  assert.deepEqual(actualImages,journal.images.filter(image=>image.source === source).map(image=>[image.url,image.alt]),source);
  assert.deepEqual(headings(result.output,slug),post.ids);
  record(dest,text);

  journal.sources[source] = {slug, status, dest, time, date, kind, hash:digest(post.raw), outputHash:digest(text), changes:result.changes};
}

for(const [name,item] of Object.entries(tree)) {
  if(name.endsWith('.md')) continue;
  if(name === 'LICENSE') journal.license = { hash:item.hash, status:'index' };
  else assert(used.has(name),'미참조 ' + name);
}
assert.deepEqual([...used].filter(key => key.startsWith('https://')).sort(),Object.keys(attachments).sort());
for (const [dest,text] of files) {
  if (!dest.endsWith('.md')) continue;
  for (const node of scan(text.slice(text.indexOf('\n---\n')+5))) {
    if (node.type !== 'link' || !node.url.startsWith('/posts/')) continue;
    const [slug,fragment] = node.url.slice(7).split('#');
    const target = bySlug.get(slug);
    assert(target && (!dest.startsWith('candidate/') || target.status==='publish'),node.url);
    assert(!fragment || target.ids.has(decodeURIComponent(fragment)),node.url);
  }
}
record('journal.json', json(journal));
const history = execFileSync('git',['log','--all','--format=','--name-only','--','content/posts']).toString().split('\n');
const known = new Set(history);
for (const slug of slugs) {
  const file = 'content/posts/' + slug + '.md';
  if (!existsSync(file)) assert(!known.has(file),'과거 slug 충돌 ' + slug);
  else assert.equal(digest(readFileSync(file)),journal.sources[bySlug.get(slug).source].outputHash,'대상 변경 ' + file);
}
const mode = process.argv[2] ?? 'preview';
assert(['preview','apply','verify'].includes(mode));
const targets = new Map();
for (const [file,value] of files) {
  targets.set(path.join(work,file), value);
  if (mode !== 'preview' && file.startsWith('candidate/')) targets.set(file.slice('candidate/'.length),value);
}
for (const [file,value] of targets) {
  put(file,value,true);
  if (mode === 'verify') assert(existsSync(file),file);
}
for (const [file,value] of targets) put(file,value);
console.log(work, mode, digest(json(journal)), '이미지',journal.images.length,'원본',used.size);
for(const status of new Set(mapping.map(row=>row[2]))) console.log(status, mapping.filter(row=>row[2]===status).length);
