// Boost X entry validator — boost-x-daily-20261215-2000 on make.fun.
//
// The scored entry is the set of X posts listed in POSTS.json: up to four
// posts from one public account, each a direct reply to a different recent
// @makefunai post, each carrying make.fun / @makefunai and the entrant's
// play code, with every answered post liked from the same account.
//
// This program is the offline half of that entry. It reads POSTS.json,
// rejects anything that is not a canonical post URL, enforces the
// one-account / no-duplicate rules, prints a small manifest in posting
// order, and mirrors the validated file into MAKEFUN_OUTPUT_DIR when the
// harness provides one. No network, Node standard library only.

import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const CANONICAL = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;

type Post = { url: string; handle: string; id: string };

function reject(reason: string): never {
  console.error(`POSTS.json rejected: ${reason}`);
  process.exit(1);
}

function loadPosts(): Post[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(join(root, "POSTS.json"), "utf8"));
  } catch {
    reject("file is not valid JSON");
  }
  const list = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(list) || list.length === 0 || list.length > 4) {
    reject('"posts" must list between 1 and 4 post URLs');
  }
  return list.map((entry, i) => {
    if (typeof entry !== "string") reject(`posts[${i}] is not a string`);
    const m = CANONICAL.exec(entry);
    if (!m) reject(`posts[${i}] is not a canonical x.com post URL: ${entry}`);
    return { url: entry, handle: m[1], id: m[2] };
  });
}

const posts = loadPosts();

const handles = new Set(posts.map((p) => p.handle.toLowerCase()));
if (handles.size !== 1) {
  reject(`expected posts from exactly one account, found ${handles.size}`);
}

if (new Set(posts.map((p) => p.id)).size !== posts.length) {
  reject("the same post id is listed twice");
}

// X snowflake ids increase with time; numeric order is posting order.
// Compare by length first so ids past Number.MAX_SAFE_INTEGER stay exact.
const byAge = [...posts].sort((a, b) =>
  a.id.length - b.id.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
);

console.log("make.fun Boost X — entry manifest");
console.log(`bounty: boost-x-daily-20261215-2000`);
console.log(`account: @${posts[0].handle}`);
console.log(`posts: ${posts.length}`);
byAge.forEach((post, i) => console.log(`  ${i + 1}. ${post.url}`));
console.log("checks: canonical URLs, single account, unique ids — ok");
console.log("scoring: 2 x reposts + 2 x quotes + likes, summed over posts");
console.log("deadline: 2026-12-16T20:00:00Z (2026-12-17 04:00 Asia/Shanghai)");

const outDir = process.env.MAKEFUN_OUTPUT_DIR;
if (outDir) {
  mkdirSync(outDir, { recursive: true });
  copyFileSync(join(root, "POSTS.json"), join(outDir, "POSTS.json"));
}
