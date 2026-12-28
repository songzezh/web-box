/**
 * @file Built-in SQL samples for T-30 SQL Formatter.
 * Strictly user-triggered via the "Load Example" menu — never auto-loaded on mount.
 */
import type { SqlDialect } from "../../utils/sqlTool/index.ts";

export interface SqlSampleItem {
  id: string;
  labelKey: "sampleCteJoin" | "sampleCommentsLiterals" | "samplePostgresJson";
  dialect: SqlDialect;
  sql: string;
}

export const SQL_TOOL_SAMPLES: readonly SqlSampleItem[] = [
  {
    id: "cte-join",
    labelKey: "sampleCteJoin",
    dialect: "ansi",
    sql: `-- Monthly revenue summary by active customer tier
with active_orders as (select o.id, o.customer_id, o.total_amount, o.created_at from orders o where o.status = 'completed' and o.total_amount >= 100) select c.id, c.name, case when sum(a.total_amount) >= 10000 then 'platinum' when sum(a.total_amount) >= 3000 then 'gold' else 'standard' end as tier, count(a.id) as order_count, sum(a.total_amount) as revenue from customers c left join active_orders a on a.customer_id = c.id where c.deleted_at is null and c.region in ('APAC', 'EMEA') group by c.id, c.name having count(a.id) > 0 order by revenue desc limit 20 offset 0;

update customers set updated_at = current_timestamp, tier_synced = true where id = :customer_id;`,
  },
  {
    id: "comments-literals",
    labelKey: "sampleCommentsLiterals",
    dialect: "mysql",
    sql: `# MySQL hash comment: keywords inside strings and backticks must stay untouched
select \`order\`, \`group\`, 'select from where -- not a comment' as literal_text, 'it\\'s safe \\\\ escaped' as escaped_str, 900719925474099312345 as big_id /* inline block comment */ from \`user_events\` where \`status\` != 'archived' and payload_type = ? order by \`order\` asc limit 50;`,
  },
  {
    id: "postgres-json",
    labelKey: "samplePostgresJson",
    dialect: "postgresql",
    sql: `/* Outer comment /* nested PostgreSQL comment */ end */
select id, profile->>'display_name' as display_name, meta#>>'{preferences,theme}' as theme, created_at::date as signup_day, $$select * from raw_literal where x = 1$$ as template_sql from users where tags @> '["beta"]'::jsonb and tenant_id = $1 and region = :region order by id desc limit 10;`,
  },
];
