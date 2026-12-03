import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";

const plain = (node) => node.value ?? node.children?.map(plain).join("") ?? "";
const links = (node) => [
  ...(node.type === "link" ? [{ label: plain(node), url: node.url }] : []),
  ...(node.children ?? []).flatMap(links),
];

/** Parse rows as units: blank attributes mean unknown, never false or unsupported. */
export function parseDesignSystemReadme(markdown) {
  const ast = unified().use(remarkParse).use(remarkGfm).parse(markdown);
  const rows = [],
    excluded = [];
  for (const node of ast.children) {
    if (node.type === "table") {
      const headers = node.children[0].children.map(plain);
      if (!headers.includes("Components") || !headers.includes("Designers Kit"))
        throw Error("Unexpected design table headers");
      for (const row of node.children.slice(1)) {
        const cells = row.children;
        const primary = links(cells[0]);
        if (cells.length !== 5 || primary.length !== 1)
          throw Error("Unexpected design table row");
        const flag = (cell) => {
          const value = plain(cell).trim();
          if (value && value !== "👍")
            throw Error("Unknown attribute marker: " + value);
          return value ? "supported" : "not-specified";
        };
        const relatedLinks = links(cells[4]);
        rows.push({
          row: rows.length + 1,
          line: row.position.start.line,
          name: primary[0].label,
          nameContext: plain(cells[0]),
          primaryUrl: primary[0].url,
          components: flag(cells[1]),
          voiceAndTone: flag(cells[2]),
          designerResources: flag(cells[3]),
          relatedLinks,
          sourceAccess: plain(cells[4]).includes(":closed_lock_with_key:")
            ? "restricted"
            : relatedLinks.length
              ? "linked"
              : "not-specified",
          sourceCell: plain(cells[4]),
        });
      }
    } else {
      excluded.push(
        ...links(node).map((link) => ({
          ...link,
          reason: "README contribution/navigation link",
        })),
      );
      const images = (current) => {
        if (current.type === "image")
          excluded.push({
            url: current.url,
            label: current.alt,
            reason: "Cover or badge image",
          });
        for (const child of current.children ?? []) images(child);
      };
      images(node);
    }
  }
  return { rows, excluded };
}
