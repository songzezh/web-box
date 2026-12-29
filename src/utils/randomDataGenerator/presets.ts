/**
 * @file Built-in Schema presets & default clean initial schema for T-19 Random Data Generator.
 *
 * Presets are loaded strictly upon explicit user action; the page never auto-generates fake output on mount.
 */

import type { FieldDefinition, FieldType, SchemaPreset } from "./types.ts";

export function createDefaultField(
  id: string,
  index: number,
  type: FieldType = "text",
): FieldDefinition {
  const base: FieldDefinition = {
    id,
    name: `field_${index}`,
    type,
    nullRate: 0,
    unique: false,
  };

  switch (type) {
    case "sequence":
      return { ...base, sequenceStart: 1, sequenceStep: 1 };
    case "integer":
      return { ...base, min: 1, max: 1000 };
    case "float":
      return { ...base, min: 0, max: 1000, precision: 2 };
    case "boolean":
      return { ...base, trueRatio: 50 };
    case "enum":
      return { ...base, enumValues: "active, pending, archived" };
    case "date":
      return {
        ...base,
        dateStart: "2024-01-01",
        dateEnd: "2026-12-31",
        dateFormat: "date",
      };
    case "datetime":
      return {
        ...base,
        dateStart: "2024-01-01",
        dateEnd: "2026-12-31",
        dateFormat: "iso8601",
      };
    case "template":
      return { ...base, template: "ITEM-####-AA" };
    case "text":
      return { ...base, textUnit: "words", textMin: 3, textMax: 6 };
    case "ipv4":
      return { ...base, ipv4Mode: "rfc5737" };
    default:
      return base;
  }
}

export function createInitialFields(): FieldDefinition[] {
  return [
    {
      id: "init-1",
      name: "id",
      type: "sequence",
      sequenceStart: 1,
      sequenceStep: 1,
      nullRate: 0,
      unique: true,
    },
    {
      id: "init-2",
      name: "uuid",
      type: "uuid",
      nullRate: 0,
      unique: false,
    },
    {
      id: "init-3",
      name: "name",
      type: "fullName",
      nullRate: 0,
      unique: false,
    },
    {
      id: "init-4",
      name: "email",
      type: "email",
      nullRate: 0,
      unique: true,
    },
  ];
}

export const SCHEMA_PRESETS: readonly SchemaPreset[] = [
  {
    id: "users",
    sqlTableName: "mock_users",
    fields: [
      {
        id: "u-1",
        name: "id",
        type: "sequence",
        sequenceStart: 1001,
        sequenceStep: 1,
        nullRate: 0,
        unique: true,
      },
      {
        id: "u-2",
        name: "user_uuid",
        type: "uuid",
        nullRate: 0,
        unique: true,
      },
      {
        id: "u-3",
        name: "full_name",
        type: "fullName",
        nullRate: 0,
        unique: false,
      },
      {
        id: "u-4",
        name: "username",
        type: "username",
        nullRate: 0,
        unique: true,
      },
      {
        id: "u-5",
        name: "email",
        type: "email",
        nullRate: 0,
        unique: true,
      },
      {
        id: "u-6",
        name: "phone",
        type: "phone",
        nullRate: 10,
        unique: false,
      },
      {
        id: "u-7",
        name: "role",
        type: "enum",
        enumValues: "admin, editor, viewer, tester",
        nullRate: 0,
        unique: false,
      },
      {
        id: "u-8",
        name: "registered_at",
        type: "datetime",
        dateStart: "2024-01-01",
        dateEnd: "2026-12-31",
        dateFormat: "iso8601",
        nullRate: 0,
        unique: false,
      },
      {
        id: "u-9",
        name: "is_active",
        type: "boolean",
        trueRatio: 85,
        nullRate: 0,
        unique: false,
      },
    ],
  },
  {
    id: "orders",
    sqlTableName: "mock_orders",
    fields: [
      {
        id: "o-1",
        name: "order_no",
        type: "template",
        template: "ORD-2026-####-AAA",
        nullRate: 0,
        unique: true,
      },
      {
        id: "o-2",
        name: "amount",
        type: "float",
        min: 9.9,
        max: 4999.99,
        precision: 2,
        nullRate: 0,
        unique: false,
      },
      {
        id: "o-3",
        name: "quantity",
        type: "integer",
        min: 1,
        max: 20,
        nullRate: 0,
        unique: false,
      },
      {
        id: "o-4",
        name: "payment_status",
        type: "enum",
        enumValues: "paid, pending, refunded, cancelled",
        nullRate: 0,
        unique: false,
      },
      {
        id: "o-5",
        name: "shipping_city",
        type: "city",
        nullRate: 0,
        unique: false,
      },
      {
        id: "o-6",
        name: "ordered_at",
        type: "datetime",
        dateStart: "2025-01-01",
        dateEnd: "2026-12-31",
        dateFormat: "datetime",
        nullRate: 0,
        unique: false,
      },
    ],
  },
  {
    id: "accessLogs",
    sqlTableName: "mock_access_logs",
    fields: [
      {
        id: "l-1",
        name: "log_id",
        type: "sequence",
        sequenceStart: 1,
        sequenceStep: 1,
        nullRate: 0,
        unique: true,
      },
      {
        id: "l-2",
        name: "timestamp",
        type: "datetime",
        dateStart: "2026-01-01",
        dateEnd: "2026-12-31",
        dateFormat: "unix-ms",
        nullRate: 0,
        unique: false,
      },
      {
        id: "l-3",
        name: "client_ip",
        type: "ipv4",
        ipv4Mode: "rfc5737",
        nullRate: 0,
        unique: false,
      },
      {
        id: "l-4",
        name: "request_url",
        type: "url",
        nullRate: 0,
        unique: false,
      },
      {
        id: "l-5",
        name: "http_status",
        type: "enum",
        enumValues: "200, 201, 204, 400, 401, 404, 500",
        nullRate: 0,
        unique: false,
      },
      {
        id: "l-6",
        name: "latency_ms",
        type: "integer",
        min: 4,
        max: 1850,
        nullRate: 0,
        unique: false,
      },
    ],
  },
];
