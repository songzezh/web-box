/**
 * @file User-triggered example inputs for T-35 HTML Entity Encode / Decode.
 * Never loaded automatically on mount — only populated when explicitly clicked.
 */
import type { HtmlEntityDirection } from "../../utils/htmlEntity/index.ts";

export interface HtmlEntitySampleItem {
  id: string;
  direction: HtmlEntityDirection;
  labelKey: "sample.encodeLabel" | "sample.decodeLabel";
  descKey: "sample.encodeDesc" | "sample.decodeDesc";
  content: string;
}

export const HTML_ENTITY_SAMPLES: readonly HtmlEntitySampleItem[] = [
  {
    id: "encode-html-mixed",
    direction: "encode",
    labelKey: "sample.encodeLabel",
    descKey: "sample.encodeDesc",
    content: `<a title="Tom & 'Jerry'">你好 🚀 © 2026</a>`,
  },
  {
    id: "decode-mixed-entities",
    direction: "decode",
    labelKey: "sample.decodeLabel",
    descKey: "sample.decodeDesc",
    content: `&lt;div data-note=&quot;R&amp;D&quot;&gt;&copy; &#20013;&#x6587; &#x1F680; &amp;lt;script&amp;gt;&lt;/div&gt;`,
  },
];
