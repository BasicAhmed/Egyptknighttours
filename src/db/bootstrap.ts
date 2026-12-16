import { createHash } from "node:crypto";
import { client } from "./index";
import { MIGRATION } from "./migration-sql";
import { seedDatabase } from "./seed";
import { seedItineraryTemplates } from "./seed-templates";
import { syncAdminFromEnv } from "./admin-sync";
import { applyContentV2 } from "./content-v2";
import { applyContentV3 } from "./content-v3";
import { applyContentV4, CONTENT_V4 as CONTENT_VERSION } from "./content-v4";
import { CALENDAR_INDEXES } from "./calendar-indexes";

// Columns added after the first release: add them to existing databases once.
const COLUMNS = [
  { table: "bookings", name: "title_override", ddl: "text" }, { table: "bookings", name: "preferred_language", ddl: "text" }, { table: "bookings", name: "guide_id", ddl: "text" },
  { table: "bookings", name: "driver", ddl: "text" }, { table: "bookings", name: "vehicle", ddl: "text" }, { table: "bookings", name: "flight_arrival", ddl: "text" },
  { table: "bookings", name: "flight_departure", ddl: "text" }, { table: "bookings", name: "room_type", ddl: "text" }, { table: "bookings", name: "pickup_time", ddl: "text" },
  { table: "bookings", name: "occasion", ddl: "text" }, { table: "bookings", name: "emergency_contact", ddl: "text" }, { table: "bookings", name: "visa_status", ddl: "text" }, { table: "bookings", name: "guide_notes", ddl: "text" }, { table: "bookings", name: "cost_total", ddl: "real" },
  { table: "tours", name: "price_mode", ddl: "text NOT NULL DEFAULT 'MANUAL'" }, { table: "tours", name: "cost_price", ddl: "real" }, { table: "tours", name: "margin_percent", ddl: "real" },
  { table: "itineraries", name: "cost_price", ddl: "real" }, { table: "itineraries", name: "margin_percent", ddl: "real" }, { table: "itineraries", name: "intent", ddl: "text NOT NULL DEFAULT 'pdf'" },
  { table: "destinations", name: "image_url", ddl: "text" }, { table: "itineraries", name: "tour_id", ddl: "text" }, { table: "customers", name: "nationality", ddl: "text" },
  { table: "guides", name: "faqs", ddl: "text NOT NULL DEFAULT '[]'" }, { table: "guides", name: "related", ddl: "text NOT NULL DEFAULT ''" }, { table: "guides", name: "is_pillar", ddl: "integer NOT NULL DEFAULT 0" }, { table: "guides", name: "keywords", ddl: "text NOT NULL DEFAULT ''" },
  { table: "travelers", name: "nationality", ddl: "text" }, { table: "travelers", name: "dob", ddl: "text" }, { table: "travelers", name: "passport_number", ddl: "text" },
  { table: "travelers", name: "passport_expiry", ddl: "text" }, { table: "travelers", name: "notes", ddl: "text" },
  { table: "coupons", name: "kind", ddl: "text NOT NULL DEFAULT 'STANDARD'" }, { table: "coupons", name: "owner_customer_id", ddl: "text" },
  { table: "bookings", name: "guest_name", ddl: "text" },
  { table: "corporate_requests", name: "pricing_mode", ddl: "text NOT NULL DEFAULT 'ITEMIZED'" }, { table: "corporate_requests", name: "service_percent", ddl: "real" },
  { table: "itineraries", name: "currency", ddl: "text" },
  { table: "tours", name: "duration_nights", ddl: "integer" },
  { table: "customer_rewards", name: "status", ddl: "text NOT NULL DEFAULT 'ACTIVE'" },
  // Per-order meeting point and pickup details, what the guide collects on the day, and the price switch on an itinerary. All optional.
  { table: "bookings", name: "meeting_point", ddl: "text" }, { table: "bookings", name: "pickup_info", ddl: "text" },
  { table: "bookings", name: "guide_collect_amount", ddl: "real" }, { table: "bookings", name: "guide_collect_note", ddl: "text" },
  { table: "itineraries", name: "show_price", ddl: "integer" },
  // A different price per child on an itinerary, and the lines an order's total is made of (printed on its invoices).
  { table: "itineraries", name: "child_cost_price", ddl: "real" }, { table: "bookings", name: "price_lines", ddl: "text" },
  // Partner (corporate) invoice notes, printed on the invoice. Optional.
  { table: "corporate_requests", name: "invoice_notes", ddl: "text NOT NULL DEFAULT ''" },
  // Which payment methods a partner invoice shows (JSON list of ids). Empty = the methods in the request's currency.
  { table: "corporate_requests", name: "invoice_methods", ddl: "text" },
  // Partner services priced per person (× people) or for the whole service. Existing services stay "whole service".
  { table: "corporate_services", name: "price_unit", ddl: "text NOT NULL DEFAULT 'TOTAL'" },
  // Tours that run on set dates only. Existing tours: none, so they stay bookable any day.
  { table: "tours", name: "fixed_dates", ddl: "text NOT NULL DEFAULT '[]'" },
  { table: "booking_requests", name: "needs_upload", ddl: "integer NOT NULL DEFAULT 0" },
];
// Changes whenever the schema or content version changes. When it matches what is stored, a start does two tiny reads and nothing else.
export const BOOT_STATE = createHash("sha256").update(JSON.stringify([MIGRATION, COLUMNS, CALENDAR_INDEXES])).digest("hex").slice(0, 12) + `:c${CONTENT_VERSION}`;

let started: Promise<void> | null = null;
export function ensureDatabase() {
  started ??= run().catch((e) => { started = null; throw e; });
  return started;
}
async function readState() {
  try {
    const r = await client.execute("select key, value from settings where key in ('boot.state','admin.envhash')");
    return Object.fromEntries(r.rows.map((x) => [String(x.key), String(x.value)])) as Record<string, string | undefined>;
  } catch { return {} as Record<string, string | undefined>; } // settings table doesn't exist yet: first run
}
async function migrate() {
  const have = new Set((await client.execute("select name from sqlite_master where type in ('table','index')")).rows.map((r) => String(r.name)));
  for (const stmt of MIGRATION) {
    const m = /^CREATE (?:UNIQUE )?(?:TABLE|INDEX) IF NOT EXISTS [`"]?(\w+)[`"]?/i.exec(stmt);
    if (m && have.has(m[1])) continue;
    try { await client.execute(stmt); } catch (e) { if (!/already exists/i.test(String(e))) throw e; }
  }
  for (const c of COLUMNS) {
    const cols = (await client.execute(`pragma table_info(${c.table})`)).rows.map((r) => String(r.name));
    if (!cols.includes(c.name)) { try { await client.execute(`ALTER TABLE ${c.table} ADD COLUMN ${c.name} ${c.ddl}`); } catch (e) { if (!/duplicate column/i.test(String(e))) throw e; } }
  }
  await relaxCustomerEmail();
  // The calendar's index on the payment deadline kept inside an invoice's JSON (see calendar-indexes.ts). An index is only a
  // faster way to read: if it cannot be built, the calendar still works, so it is reported and the start carries on.
  for (const stmt of CALENDAR_INDEXES) { try { await client.execute(stmt); } catch (e) { console.error("Calendar index not created:", e instanceof Error ? e.message : e); } }
  const n = await client.execute("select count(*) as n from tours");
  if (Number(n.rows[0].n) === 0) await seedDatabase();
  await seedItineraryTemplates(); await applyContentV2(); await applyContentV3(); await applyContentV4();
  await client.execute({ sql: "insert into settings(key,value) values('boot.state',?) on conflict(key) do update set value=excluded.value", args: [BOOT_STATE] });
}
// customers.email used to be NOT NULL. SQLite can't drop NOT NULL in place, so the table is rebuilt once (standard SQLite
// create-copy-drop-rename, foreign keys paused), keeping every row and id so bookings, rewards and coupons stay linked.
async function relaxCustomerEmail() {
  const cols = (await client.execute("pragma table_info(customers)")).rows;
  const email = cols.find((r) => String(r.name) === "email");
  if (!email || Number(email.notnull) !== 1) return;
  const names = cols.map((r) => `\`${String(r.name)}\``).join(", ");
  const create = MIGRATION.find((x) => /CREATE TABLE IF NOT EXISTS `customers`/.test(x))!.replace("CREATE TABLE IF NOT EXISTS `customers`", "CREATE TABLE `customers_new`");
  await client.migrate([
    "DROP TABLE IF EXISTS `customers_new`", create,
    `INSERT INTO \`customers_new\` (${names}) SELECT ${names} FROM \`customers\``,
    "DROP TABLE `customers`", "ALTER TABLE `customers_new` RENAME TO `customers`",
    "CREATE UNIQUE INDEX IF NOT EXISTS `customers_email_unique` ON `customers` (`email`)",
  ]);
  console.log("customers.email is now optional (table rebuilt, all rows kept)");
}
async function run() {
  const st = await readState();
  if (st["boot.state"] !== BOOT_STATE) await migrate();
  const a = await syncAdminFromEnv(st["admin.envhash"]);
  if (a.status === "created" || a.status === "updated") console.log(`Admin account ${a.status} from ADMIN_EMAIL / ADMIN_PASSWORD`);
}
