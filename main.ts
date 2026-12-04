// Entry program for the make.fun daily X-boost bounty (Node 22+, standard
// library only, no network). The entry itself is the four quote posts on X
// listed in POSTS.json: all from one public account, each one quoting a
// different @makefunai post and carrying the entrant's play code. This
// program only checks that list is well formed and hands a copy of it to
// the output directory, where the bounty house picks it up.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// With MAKEFUN_OUTPUT_DIR unset it writes to ./output next to this file.
// MAKEFUN_BOT_DIR, when set, overrides where POSTS.json is read from;
// otherwise it is read from this file's own directory.

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? HERE;
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? join(HERE, 'output');

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Read and check POSTS.json: an object {"posts": [...]} with 1 to 4
// entries, each a plain https://x.com/<handle>/status/<digits> address
// (twitter.com is the same site under its old name), no repeats.
let raw: string;
try {
  raw = readFileSync(join(BOT_DIR, 'POSTS.json'), 'utf8');
} catch (err) {
  fail(`cannot read POSTS.json in ${BOT_DIR}: ${(err as Error).message}`);
}

let parsed: unknown;
try {
  parsed = JSON.parse(raw!);
} catch (err) {
  fail(`POSTS.json is not valid JSON: ${(err as Error).message}`);
}

const posts = (parsed as { posts?: unknown }).posts;
if (!Array.isArray(posts)) {
  fail('POSTS.json must be an object with a "posts" array');
}
if (posts.length < 1 || posts.length > 4) {
  fail(`expected 1 to 4 posts, found ${posts.length}`);
}

const seen = new Set<string>();
for (const entry of posts) {
  if (typeof entry !== 'string') {
    fail(`every post must be a URL string, found ${JSON.stringify(entry)}`);
  }
  let url: URL;
  try {
    url = new URL(entry);
  } catch {
    fail(`not a valid URL: ${entry}`);
  }
  if (url.protocol !== 'https:') {
    fail(`post URL must use https: ${entry}`);
  }
  if (url.hostname !== 'x.com' && url.hostname !== 'twitter.com') {
    fail(`post URL must be on x.com or twitter.com: ${entry}`);
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length !== 3 || parts[1] !== 'status' || !/^[0-9]+$/.test(parts[2]!)) {
    fail(`post URL must look like https://x.com/<handle>/status/<id>: ${entry}`);
  }
  const canonical = `https://x.com/${parts[0]}/status/${parts[2]}`;
  if (seen.has(canonical)) {
    fail(`duplicate post in list: ${entry}`);
  }
  seen.add(canonical);
}

// The list checks out: copy it to the output directory.
mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(join(BOT_DIR, 'POSTS.json'), join(OUTPUT_DIR, 'POSTS.json'));
} catch (err) {
  fail(`could not write POSTS.json to ${OUTPUT_DIR}: ${(err as Error).message}`);
}

console.log(`main.ts: copied ${posts.length} post(s) from POSTS.json to ${join(OUTPUT_DIR, 'POSTS.json')}`);
