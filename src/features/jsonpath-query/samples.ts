/**
 * @file User-triggered example datasets and quick JSONPath syntax snippets for T-29.
 * Never auto-loaded on initial page render.
 *
 * 仅供用户主动点击加载的示例数据集与常用语法快捷片段。
 */
import type { JsonPathQueryKey } from "./i18n";

export interface JsonPathSample {
  id: string;
  labelKey: JsonPathQueryKey;
  expression: string;
  json: string;
}

export interface JsonPathSnippet {
  id: string;
  labelKey: JsonPathQueryKey;
  code: string;
}

export const JSONPATH_SYNTAX_SNIPPETS: readonly JsonPathSnippet[] = [
  { id: "descendant", labelKey: "snippetDescendant", code: "$..price" },
  { id: "wildcard", labelKey: "snippetWildcard", code: "[*]" },
  { id: "filter-lt", labelKey: "snippetFilterLt", code: "[?(@.price < 10)]" },
  { id: "filter-exists", labelKey: "snippetFilterExists", code: "[?(@.isbn)]" },
  {
    id: "filter-and",
    labelKey: "snippetFilterAnd",
    code: "[?(@.inStock == true && @.price <= 20)]",
  },
  { id: "slice", labelKey: "snippetSlice", code: "[0:5]" },
  { id: "reverse-slice", labelKey: "snippetReverseSlice", code: "[::-1]" },
  { id: "union", labelKey: "snippetUnion", code: "[0, -1]" },
  {
    id: "length-fn",
    labelKey: "snippetLengthFn",
    code: "[?(length(@.tags) > 1)]",
  },
];

export const JSONPATH_SAMPLES: readonly JsonPathSample[] = [
  {
    id: "bookstore",
    labelKey: "sampleBookstore",
    expression: "$.store.book[?(@.price < 15 && @.isbn)].title",
    json: JSON.stringify(
      {
        store: {
          name: "Craft & Code Books",
          book: [
            {
              category: "reference",
              author: "Nigel Rees",
              title: "Sayings of the Century",
              price: 8.95,
              inStock: true,
            },
            {
              category: "fiction",
              author: "Evelyn Waugh",
              title: "Sword of Honour",
              price: 12.99,
              isbn: "0-553-21311-3",
              inStock: true,
            },
            {
              category: "fiction",
              author: "Herman Melville",
              title: "Moby Dick",
              isbn: "0-553-21311-9",
              price: 8.99,
              inStock: false,
            },
            {
              category: "fiction",
              author: "J. R. R. Tolkien",
              title: "The Lord of the Rings",
              isbn: "0-395-19395-8",
              price: 22.99,
              inStock: true,
            },
          ],
          bicycle: {
            color: "red",
            price: 399,
          },
        },
      },
      null,
      2,
    ),
  },
  {
    id: "orders",
    labelKey: "sampleOrders",
    expression: "$.orders[0, -1]['order.id', '总金额']",
    json: JSON.stringify(
      {
        region: "APAC",
        orders: [
          {
            "order.id": "ORD-2026-001",
            customer: "林晓明",
            总金额: 128.5,
            items: ["键盘", "鼠标垫"],
          },
          {
            "order.id": "ORD-2026-002",
            customer: "Alex Chen",
            总金额: 560,
            items: ["显示器支架"],
          },
          {
            "order.id": "ORD-2026-003",
            customer: "佐藤花子",
            总金额: 42.0,
            items: ["USB-C 线", "收纳袋", "清洁布"],
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: "api-users",
    labelKey: "sampleApiUsers",
    expression:
      "$.users[?(length(@.roles) >= 2 && search(@.email, '@example\\\\.com$'))].name",
    json: JSON.stringify(
      {
        page: 1,
        users: [
          {
            id: 101,
            name: "Alice",
            email: "alice@example.com",
            roles: ["admin", "editor"],
            active: true,
          },
          {
            id: 102,
            name: "Bob",
            email: "bob@partner.org",
            roles: ["editor", "reviewer"],
            active: true,
          },
          {
            id: 103,
            name: "Carol",
            email: "carol@example.com",
            roles: ["viewer"],
            active: false,
          },
          {
            id: 104,
            name: "Dave",
            email: "dave@example.com",
            roles: ["developer", "maintainer", "reviewer"],
            active: true,
          },
        ],
      },
      null,
      2,
    ),
  },
];
