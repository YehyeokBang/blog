import { unified } from '../frontend/node_modules/unified/index.js';
import parse from '../frontend/node_modules/remark-parse/index.js';
import gfm from '../frontend/node_modules/remark-gfm/index.js';
import rehype from '../frontend/node_modules/remark-rehype/index.js';
import slug from '../frontend/node_modules/rehype-slug/index.js';
import { visit } from '../frontend/node_modules/unist-util-visit/index.js';
import assert from 'node:assert/strict';
import path from 'node:path';
import { digest, repo, sha } from './til-snapshot.mjs';

const markdown = unified().use(parse).use(gfm).use(rehype, {allowDangerousHtml:true}).use(slug);
const corrections = new Map([
  ['Database/Database/SQLDefinition&BasicSyntax.md','Database/SQLDefinition&BasicSyntax.md'],
  ['Database/WhatIsDatabase.md','Database/whatIsDatabase.md'],
  ['HTTP/HTTP/README.md','HTTP/모든 개발자를 위한 HTTP 웹 기본 지식/README.md'],
]);
const fragments = new Map([
  ['외래-키foreign-key','왜래-키foreign-key'],
  ['쿼리-힌트-query-hint','쿼리-힌트query-hint'],
  ['왜-이렇게-설계되어있을까-추측','왜-이렇게-설계되어-있을까-추측'],
  ['innodb의-주요-특징과-동작-원리','innodb-트랜잭션-처리-흐름과-acid-보장-방식'],
]);

export function kst(value) {
  if (/^\d{4}-\d\d-\d\d$/.test(value)) return value;
  return new Date(Date.parse(value) + 9 * 3600000).toISOString().slice(0,10);
}

export function headings(body, post) {
  const ids = new Set();
  const tree = markdown.runSync(markdown.parse(body));
  visit(tree, 'element', node => {
    if (node.properties.id) ids.add(node.properties.id);
    if (post === 'til-paging-with-limit-and-offset' && node.tagName === 'strong') {
      const label = node.children[0]?.value;
      if (/^인덱스가 (있는|없는) 경우$/.test(label)) {
        const id = label.replaceAll(' ', '-');
        ids.add(ids.has(id) ? id + '-1' : id);
      }
    }
  });
  return ids;
}

export function localTarget(source, url) {
  const relative = path.posix.join(path.posix.dirname(source),decodeURIComponent(url)).normalize('NFC');
  assert(!relative.startsWith('../') && !relative.startsWith('/'));
  return corrections.get(relative) ?? relative;
}

function rewriteLink(post, url, posts, counts) {
  if (/^https?:\/\//.test(url)) return url;
  const [file, ref] = url.split('#');
  const name = file ? localTarget(post.source,file) : post.source;
  const target = posts.get(name);
  assert(target, post.source + ' ' + url);
  let href = file ? '/posts/' + target.slug : '';
  if (target.status !== 'publish' && post.status === 'publish') {
    href = 'https://github.com/' + repo + '/blob/' + sha + '/' + name.split('/').map(encodeURIComponent).join('/');
  }
  if (!ref || file && ref === target.titleId) return href;
  let id = fragments.get(ref) ?? ref.toLowerCase();
  if (post.slug === 'til-paging-with-limit-and-offset' && /^인덱스가-(있는|없는)-경우$/.test(id)) {
    if (counts.has(id)) id += '-1';
    counts.add(id);
  }
  if (!target.ids.has(id)) {
    // This held chapter never had the advertised closing section. Retain the source link for review.
    assert(post.slug === 'til-junior-backend-10' && id === '마무리', post.source + ' ' + id);
    return url;
  }
  return href + '#' + id;
}

export function scan(body) {
  const nodes = [];
  visit(markdown.parse(body), node => {
    if (node.type === 'html') {
      const img = node.value.match(/^<img width="\d+" alt="([^"]*)" src="([^"]+)" \/>$/);
      if (img) nodes.push({...node, alt: img[1], url: img[2]});
      else assert(/^<br\s*\/?>$|^<p style="text-align: center;">[^<>]+<\/p>$/.test(node.value), '지원하지 않는 HTML ' + node.value);
    } else if (node.type === 'link' || node.type === 'image') {
      nodes.push(node);
    }
    assert(!['imageReference','linkReference','definition'].includes(node.type), '참조형 링크 검토 필요');
  });
  return nodes;
}

export function rewrite(post, posts, asset) {
  const body = post.raw;
  const changes = [];
  const counts = new Set();
  let output = '';
  let from = 0;
  if (post.titleLine) {
    assert(body.startsWith(post.titleLine));
    from = post.titleLine.length;
    changes.push({ at: 0, before: post.titleLine, after: '' });
  }
  for (const node of scan(body)) {
    if (node.type === 'link' && /^https?:\/\//.test(node.url)) continue;
    const start = node.position.start.offset;
    const end = node.position.end.offset;
    const before = body.slice(start,end);
    let after;
    if (node.type === 'html') {
      after = '![' + node.alt + '](' + asset(node.url) + ')';
    } else {
      const dest = node.type === 'image' ? asset(node.url) : rewriteLink(post, node.url, posts, counts);
      if (dest === node.url) continue;
      const offset = before.lastIndexOf('](' + node.url + ')');
      assert(offset >= 0, post.source + ' ' + before);
      after = before.slice(0,offset + 2) + dest + ')';
    }
    assert(start >= from, '겹친 치환');
    output += body.slice(from,start);
    changes.push({ at: output.length, before, after });
    output += after;
    from = end;
  }
  output += body.slice(from);
  assert.equal(digest(restore(output,changes)),digest(body), post.source);
  return { output, changes };
}

export function restore(text, changes) {
  for (const {at,before,after} of changes.toReversed()) {
    assert.equal(text.slice(at,at + after.length),after);
    text = text.slice(0,at) + before + text.slice(at + after.length);
  }
  return text;
}
