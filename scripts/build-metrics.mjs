/** Measure emitted bytes without deploying reports. / 统计产物字节，报告不进入部署目录。 */
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { gzipSync, brotliCompressSync } from "node:zlib";

const files = (await readdir("dist/assets")).filter((file) =>
  file.endsWith(".js"),
);
const chunks = await Promise.all(
  files.map(async (name) => {
    const source = await readFile(`dist/assets/${name}`);
    return {
      name,
      minified: source.length,
      gzip: gzipSync(source).length,
      brotli: brotliCompressSync(source).length,
    };
  }),
);
const html = await readFile("dist/index.html", "utf8");
// Follow static imports and modulepreloads, excluding dynamic imports. / 追踪静态导入和预加载，排除动态导入。
const initial = new Set(
  [...html.matchAll(/(?:src|href)="[^"]*\/assets\/([^"/]+\.js)"/g)].map(
    (match) => match[1],
  ),
);
for (const name of initial) {
  const source = await readFile(`dist/assets/${name}`, "utf8");
  for (const match of source.matchAll(
    /(?:\bfrom\s*|\bimport\s*)["']\.\/([^"']+\.js)["']/g,
  ))
    initial.add(match[1]);
}
const sum = (list) =>
  list.reduce(
    (total, chunk) => ({
      minified: total.minified + chunk.minified,
      gzip: total.gzip + chunk.gzip,
      brotli: total.brotli + chunk.brotli,
    }),
    { minified: 0, gzip: 0, brotli: 0 },
  );
const result = {
  chunks,
  count: chunks.length,
  oversized: chunks.filter((chunk) => chunk.minified > 500_000).length,
  largest: chunks.reduce((a, b) => (a.minified > b.minified ? a : b)),
  initial: sum(chunks.filter((chunk) => initial.has(chunk.name))),
  total: sum(chunks),
};
await mkdir(".build-analysis", { recursive: true });
await writeFile(
  `.build-analysis/${process.argv[2] || "current"}.json`,
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 2));
