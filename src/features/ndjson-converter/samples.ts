/**
 * @file User-triggered sample payloads for T-32 NDJSON Converter.
 * Never auto-loaded on page initialization.
 */
import type { NdjsonOperation } from "../../utils/ndjsonTool/index.ts";

export interface NdjsonSampleItem {
  id: "ndjson-logs" | "json-array";
  labelKey: "sampleNdjsonLogs" | "sampleJsonArray";
  suggestedOperation: NdjsonOperation;
  content: string;
}

export const NDJSON_TOOL_SAMPLES: readonly NdjsonSampleItem[] = [
  {
    id: "ndjson-logs",
    labelKey: "sampleNdjsonLogs",
    suggestedOperation: "ndjson-to-json",
    content: [
      '{"eventId":9007199254740993,"level":"info","service":"auth-gateway","latencyMs":12.0,"delta":-0,"tags":["login","zh-CN"],"message":"用户登录成功 🚀"}',
      '{"eventId":9007199254740994,"level":"warn","service":"billing-api","latencyMs":184.5,"retry":true,"meta":{"region":"ap-northeast-1","attempt":2}}',
      '{"eventId":9007199254740995,"level":"error","service":"worker-pool","latencyMs":402.0,"errorCode":"TIMEOUT","payload":null}',
      '["heartbeat",1735420800,true]',
    ].join("\n"),
  },
  {
    id: "json-array",
    labelKey: "sampleJsonArray",
    suggestedOperation: "json-to-ndjson",
    content: `[
  {
    "id": 9007199254740993,
    "name": "Alpha Stream",
    "ratio": 1.0,
    "offset": -0,
    "active": true,
    "labels": ["ndjson", "lossless"]
  },
  {
    "id": 9007199254740994,
    "name": "Beta Batch — 中文与表情 ✨",
    "ratio": 0.25,
    "active": false,
    "note": "Line 1\\nLine 2"
  },
  {
    "id": 9007199254740995,
    "name": "Gamma Archive",
    "meta": {
      "version": 2,
      "source": null
    }
  }
]`,
  },
];
