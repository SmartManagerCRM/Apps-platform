import "./env";
import postgres from "postgres";
import { readFileSync } from "node:fs";
import { join } from "node:path";

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, onnotice: () => {} });
  await sql.unsafe(readFileSync(join(__dirname, "schema.sql"), "utf8"));
  console.log("Schema applied.");
  await sql.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
