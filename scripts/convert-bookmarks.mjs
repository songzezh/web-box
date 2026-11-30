/**
 * @file Run from the repository root to validate canonical bookmark trees and generate
 * seeds/audit JSON. Zero arguments read the maintained source; three arguments replace it
 * from external HTML. This script writes generated data and is not a read-only check.
 *
 * 在仓库根目录运行，验证规范书签树并生成种子及审计 JSON。无参数读取维护源，三个参数从外部 HTML 替换维护源。脚本写入生成数据，并非只读检查。
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { basename, resolve } from "node:path";
import assert from 'node:assert/strict';
import { JSDOM } from "jsdom";
import {
  normalizeUrl,
  parseBookmarks,
} from "../src/features/resource/bookmarkParser.ts";
import { resources } from "../src/registry/index.ts";
import { sourceFromParsed, flattenSource, renderSourceHtml } from './lib/bookmark-source.mjs';

const inputs = process.argv.slice(2);
if (inputs.length !== 0 && inputs.length !== 3)
  throw new Error(
    "Usage: npm run resource:seed, or node --experimental-strip-types scripts/convert-bookmarks.mjs software.html photography.html daily.html",
  );
const sourcePath = 'src/features/resource/data/source/bookmarks.source.json';
const ids = ["software-engineering", "photography", "daily-life"];
/*
 * These source-count assertions detect missing records; changing datasets requires
 * reviewing counts and provenance together.
 * 这些来源数量断言用于发现记录缺失；更换数据集时须一并审核数量和来源。
 */
const expected = [150, 138, 120];
const output = [];
const dom = new JSDOM('');
try {
  const source = inputs.length ? { version: 1, libraries: [] } : JSON.parse(await readFile(sourcePath, 'utf8'));
  if (inputs.length) {
    for (const [i, path] of inputs.entries()) {
      const parsed = parseBookmarks(await readFile(resolve(path), 'utf8'), dom.window.DOMParser);
      const library = sourceFromParsed(ids[i], basename(path), parsed);
      assert.deepEqual(flattenSource(library), parsed, 'Source conversion must preserve record order and metadata');
      source.libraries.push(library);
    }
  }
  if (source.version !== 1 || !Array.isArray(source.libraries) || source.libraries.length !== 3) throw new Error('Invalid bookmark source version or spaces');
  for (const [i, library] of source.libraries.entries()) {
    if (library.spaceId !== ids[i] || typeof library.file !== 'string' || !library.file) throw new Error('Invalid source metadata');
    const flattened = flattenSource(library);
    const parsed = parseBookmarks(renderSourceHtml(library), dom.window.DOMParser);
    assert.deepEqual(parsed, flattened, 'Generated Netscape markup must round-trip the complete source tree');
    if (parsed.total !== expected[i] || parsed.invalid) throw new Error(`${library.file}: expected ${expected[i]}, got ${parsed.total}, invalid ${parsed.invalid}`);
    output.push({ spaceId: library.spaceId, file: library.file, ...parsed });
  }
  if (inputs.length) {
    await mkdir('src/features/resource/data/source', { recursive: true });
    await writeFile(sourcePath, JSON.stringify(source, null, 2) + '\n');
  }
} finally {
  dom.window.close();
}
await writeFile(
  "src/features/resource/data/bookmarks.json",
  JSON.stringify(output, null, 2) + "\n",
);
const seen = new Set();
/*
 * Track URL identity across files in input order to separate within-file uniqueness from
 * cross-file additions.
 * 按输入顺序跨文件跟踪 URL 标识，区分文件内唯一数与跨文件新增数。
 */
const statistics = output.map((seed) => {
  const before = seen.size;
  for (const b of seed.bookmarks) seen.add(normalizeUrl(b.url));
  return {
    space: seed.spaceId,
    sourceFile: seed.file,
    folders: seed.folders.length - 1,
    original: seed.total,
    uniqueWithinFile: new Set(seed.bookmarks.map((b) => normalizeUrl(b.url)))
      .size,
    newAcrossFiles: seen.size - before,
    duplicatesAcrossFiles: seed.total - (seen.size - before),
    invalid: seed.invalid,
  };
});
const legacyDuplicates = resources
  .filter((r) => seen.has(normalizeUrl(r.url)))
  .map((r) => r.id);
await writeFile(
  "src/features/resource/data/import-report.json",
  JSON.stringify(
    {
      files: statistics,
      original: 408,
      uniqueBookmarks: seen.size,
      duplicatesMerged: 408 - seen.size,
      legacyResources: resources.length,
      legacyDuplicates,
      builtinFonts: 2,
      finalResources:
        seen.size + resources.length - legacyDuplicates.length + 2,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  output.map((x) => ({
    space: x.spaceId,
    bookmarks: x.total,
    folders: x.folders.length,
    invalid: x.invalid,
  })),
);
