/**
 * @file User-triggered sample payloads for T-14 CSV/JSON Converter.
 * Never auto-populated on mount; only loaded when the user clicks "Load Example".
 */

export const CSV_TO_JSON_SAMPLE = [
  "id,name,department,note,active,score",
  '00101,张伟,"研发部, 前端组","擅长 ""React"" 与 TypeScript",true,98.5',
  '00102,Alice Chen,Product,"Line 1\nLine 2 (multiline)",false,87',
  "00103,佐藤健,Design,UI / UX,true,92",
].join("\n");

export const JSON_TO_CSV_SAMPLE = JSON.stringify(
  [
    {
      id: "00101",
      user: { name: "张伟", role: "前端工程师" },
      address: { city: "上海", district: "浦东新区" },
      tags: ["React", "TypeScript"],
      note: '负责 "Web Box", 数据工具',
      active: true,
    },
    {
      id: "00102",
      user: { name: "Alice Chen", role: "Product Manager" },
      address: { city: "Singapore" },
      tags: ["Roadmap", "UX"],
      active: false,
    },
  ],
  null,
  2,
);
