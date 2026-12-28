import sharp from '../frontend/node_modules/sharp/lib/index.js';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { digest, work, put, json } from './til-snapshot.mjs';

// Reviewed image destinations in the pinned tree and issue #1. No Markdown-supplied host discovery.
const approved = [
  'https://upload.wikimedia.org/wikipedia/commons/d/dd/JvmSpec7.png',
  'https://media.geeksforgeeks.org/wp-content/uploads/20250122170114749572/integrity_constraints.webp',
  'https://dev.mysql.com/doc/refman/8.4/en/images/innodb-architecture-8-0.png',
  'https://dev-yyh.github.io/assets/img/posts/DB/1/1.webp',
  'https://github.com/user-attachments/assets/dbbf501b-7f2f-40b0-b657-889693f01f47',
  'https://github.com/user-attachments/assets/4b840cb5-a91a-4e77-983a-722850be4de3',
];

export async function download(url, request = fetch) {
  assert(approved.includes(url), '미승인 이미지 ' + url);
  let target = url;
  for (let hop = 0; hop <= 2; hop++) {
    const response = await request(target, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
    if (response.status >= 300 && response.status < 400) {
      const next = new URL(response.headers.get('location'), target);
      assert(next.origin === 'https://github-production-user-asset-6210df.s3.amazonaws.com'
        || next.origin === 'https://private-user-images.githubusercontent.com'
        || next.origin === 'https://user-images.githubusercontent.com'
        || next.origin === 'https://github.com' && next.pathname.startsWith('/user-attachments/assets/'),
      '미승인 리디렉션 ' + next.origin);
      target = next.href;
      continue;
    }
    const type = response.headers.get('content-type')?.split(';')[0];
    assert(response.ok && ['image/png', 'image/jpeg', 'image/webp'].includes(type), url + ' ' + response.status + ' ' + type);
    const data = Buffer.from(await response.arrayBuffer());
    assert.equal('image/' + (await sharp(data).metadata()).format, type);
    return data;
  }
  throw Error('리디렉션 초과');
}

export async function encode(input) {
  const original = await sharp(input).autoOrient().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const bytes = await sharp(input).autoOrient().webp({ lossless: true }).toBuffer();
  const decoded = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(original.info.width, decoded.info.width);
  assert.equal(original.info.height, decoded.info.height);
  // Fully transparent pixels may have arbitrary invisible RGB in the source.
  for (let i = 0; i < decoded.data.length; i += 4) {
    if (!original.data[i + 3]) original.data.fill(0, i, i + 3);
  }
  assert(original.data.equals(decoded.data), 'WebP 픽셀 차이');
  return { bytes, width: decoded.info.width, height: decoded.info.height };
}

if (import.meta.main) {
  const fetchAll = await Promise.allSettled(approved.map(async url => {
    const file = path.join(work, 'attachments', digest(url));
    const bytes = existsSync(file) ? readFileSync(file) : await download(url);
    put(file,bytes);
    const { width, height } = await encode(bytes);
    return [url, { hash: digest(bytes), width, height }];
  }));
  for (const item of fetchAll) console.log(item.status, item.reason?.message ?? item.value[1]);
  assert(fetchAll.every(item => item.status === 'fulfilled'), '첨부 보존 실패');
  put(path.join(work,'attachments.json'), json(Object.fromEntries(fetchAll.map(item => item.value))));
}
