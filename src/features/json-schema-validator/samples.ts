/**
 * @file User-triggered example pairs for T-28 JSON Schema Validator.
 * Never auto-loaded on page initialization; only loaded when the user selects a preset.
 *
 * 仅由用户主动触发加载的典型示例集合（严禁初始化自动填充）。
 */

export interface JsonSchemaSample {
  id: "user-profile" | "nested-order-refs" | "failure-demo";
  schema: string;
  data: string;
}

export const JSON_SCHEMA_SAMPLES: readonly JsonSchemaSample[] = [
  {
    id: "user-profile",
    schema: JSON.stringify(
      {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        title: "UserProfile",
        type: "object",
        required: ["id", "username", "email", "role", "createdAt"],
        additionalProperties: false,
        properties: {
          id: { type: "string", format: "uuid" },
          username: {
            type: "string",
            minLength: 3,
            maxLength: 24,
            pattern: "^[a-zA-Z0-9_]+$",
          },
          email: { type: "string", format: "email" },
          age: { type: "integer", minimum: 18, maximum: 120 },
          role: { type: "string", enum: ["admin", "editor", "viewer"] },
          website: { type: "string", format: "uri" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      null,
      2,
    ),
    data: JSON.stringify(
      {
        id: "550e8400-e29b-41d4-a716-446655440000",
        username: "alice_dev",
        email: "alice@example.com",
        age: 29,
        role: "editor",
        website: "https://example.com/alice",
        createdAt: "2026-10-25T09:30:00Z",
      },
      null,
      2,
    ),
  },
  {
    id: "nested-order-refs",
    schema: JSON.stringify(
      {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        title: "OrderPayload",
        type: "object",
        required: ["orderId", "currency", "items"],
        properties: {
          orderId: { type: "string", pattern: "^ORD-[0-9]{6}$" },
          currency: { type: "string", enum: ["CNY", "USD", "EUR"] },
          couponCode: { type: "string", minLength: 4 },
          items: {
            type: "array",
            minItems: 1,
            items: { $ref: "#/$defs/lineItem" },
          },
        },
        if: {
          properties: { currency: { const: "USD" } },
          required: ["currency"],
        },
        then: {
          properties: {
            taxRegion: { type: "string", minLength: 2 },
          },
          required: ["taxRegion"],
        },
        $defs: {
          lineItem: {
            type: "object",
            required: ["sku", "qty", "unitPrice"],
            additionalProperties: false,
            properties: {
              sku: { type: "string", minLength: 2 },
              qty: { type: "integer", minimum: 1 },
              unitPrice: { type: "number", exclusiveMinimum: 0 },
            },
          },
        },
      },
      null,
      2,
    ),
    data: JSON.stringify(
      {
        orderId: "ORD-102488",
        currency: "USD",
        taxRegion: "US-CA",
        items: [
          { sku: "KB-01", qty: 2, unitPrice: 89.5 },
          { sku: "MS-09", qty: 1, unitPrice: 49.99 },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: "failure-demo",
    schema: JSON.stringify(
      {
        $schema: "https://json-schema.org/draft/2020-12/schema",
        title: "ServiceConfig",
        type: "object",
        required: ["serviceName", "host", "port", "contactEmail", "nodes"],
        additionalProperties: false,
        properties: {
          serviceName: { type: "string", minLength: 3 },
          host: { type: "string", format: "ipv4" },
          port: { type: "integer", minimum: 1024, maximum: 65535 },
          contactEmail: { type: "string", format: "email" },
          nodes: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              required: ["id", "weight"],
              properties: {
                id: { type: "string", minLength: 1 },
                weight: { type: "integer", minimum: 1, maximum: 100 },
              },
            },
          },
        },
      },
      null,
      2,
    ),
    data: JSON.stringify(
      {
        serviceName: "ab",
        host: "999.10.0.1",
        port: 80,
        contactEmail: "not-an-email",
        extraFlag: true,
        nodes: [
          { id: "node-1", weight: 50 },
          { id: "node-2", weight: 0 },
          { weight: 20 },
        ],
      },
      null,
      2,
    ),
  },
];
