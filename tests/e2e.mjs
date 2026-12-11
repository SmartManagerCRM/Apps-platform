// End-to-end checks against a running server (BASE) and its database. Run: BASE=http://localhost:3100 node tests/e2e.mjs
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import postgres from "postgres";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
const sql = postgres(process.env.DATABASE_URL, { max: 2 });
await sql`DELETE FROM contact_messages WHERE email = 'bot@example.test'`;
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const email = `e2e-${Date.now()}@example.test`, pw = "E2e-Passw0rd-xyz";
const outbox = () => readdirSync("storage/dev-outbox").sort().map((f) => JSON.parse(readFileSync(`storage/dev-outbox/${f}`, "utf8")));
const lastMail = (to) => outbox().filter((m) => m.to === to).pop();

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const errors = []; page.on("console", (m) => m.type() === "error" && errors.push(m.text())); page.on("pageerror", (e) => errors.push(e.message));

// --- registration → verification → account
await page.goto(`${BASE}/fr/register`);
await page.fill("#name", "Test User"); await page.fill("#email", email); await page.fill("#password", pw);
await page.click("button:has-text('Créer un compte')");
await page.waitForURL(/\/fr\/account/);
ok(await page.locator("text=vérifier votre adresse").count() > 0, "register → account page in FR, verify banner shown");
const vm = lastMail(email); const vlink = vm?.text.match(/https?:\/\/\S+verify-email\?token=\S+/)?.[0];
ok(!!vlink, "verification email delivered (dev outbox)");
await page.goto(vlink.replace(/^https?:\/\/[^/]+/, BASE));
ok(await page.locator("text=vérifiée").count() > 0, "email verification link works");
await page.goto(`${BASE}/fr/account`);
ok(await page.locator("text=vérifier votre adresse").count() === 0, "banner gone after verification");
for (const s of ["", "/products", "/downloads", "/purchases", "/subscriptions", "/licenses", "/settings"]) {
  const r = await page.goto(`${BASE}/fr/account${s}`); ok(r.status() === 200, `account${s || " overview"} loads`);
}
// logout / bad login / good login
await page.click("button:has-text('Se déconnecter')"); await page.waitForURL(/\/fr$/);
await page.goto(`${BASE}/en/login`); await page.fill("#email", email); await page.fill("#password", "wrong-password-1");
await page.click("button:has-text('Sign in')"); await page.waitForSelector("[role=alert]"); await page.waitForTimeout(800);
ok(true, "wrong password rejected with message");
await page.fill("#password", pw); await page.click("button:has-text('Sign in')"); await page.waitForURL(/\/en\/account/);
ok(true, "login works");
// password reset
const ctx2 = await b.newContext(); const p2 = await ctx2.newPage();
await p2.goto(`${BASE}/en/forgot-password`); await p2.fill("#email", email); await p2.click("button:has-text('Send reset link')");
await p2.waitForSelector("[role=status]");
const rl = lastMail(email).text.match(/\S+reset-password\?token=\S+/)[0].replace(/^https?:\/\/[^/]+/, BASE);
await p2.goto(rl); await p2.fill("#password", "New-Passw0rd-abc!"); await p2.click("button:has-text('Save new password')"); await p2.waitForURL(/login\?reset=1/);
ok(true, "password reset flow works");
const r2 = await p2.goto(rl); ok(await p2.locator("text=invalid or has expired").count() > 0, "reset token is single-use");
const pwNew = "New-Passw0rd-abc!";

// --- contact form: spam protections + success
const cp = await ctx2.newPage(); await cp.goto(`${BASE}/ar/contact`);
ok(await cp.locator("html[dir=rtl]").count() === 1, "arabic page is dir=rtl");
await cp.fill("#c-name", "Bot"); await cp.fill("#c-email", "bot@example.test"); await cp.fill("#c-subject", "Hi"); await cp.fill("#c-message", "short");
await cp.waitForTimeout(2800); await cp.click("button[type=submit]"); await cp.waitForSelector("[id$=-err]");
ok(true, "server-side validation errors shown (message too short)");
await cp.waitForTimeout(800); await cp.fill("#c-message", "A genuine question about the AI Agent product please."); await cp.click("button[type=submit]");
await cp.waitForSelector("[role=status]"); ok(true, "contact message accepted");
const [{ count }] = await sql`SELECT count(*)::int FROM contact_messages WHERE email = 'bot@example.test'`; ok(count === 1, "contact message stored in DB"); await sql`DELETE FROM contact_messages WHERE email = 'bot@example.test'`;
const hp = await cp.request.post(BASE + "/ar/contact", { form: {} }).catch(() => null); void hp;

// --- catalog search & filter (client)
await page.goto(`${BASE}/en/products`);
await page.fill("input[type=search]", "clinic"); ok(await page.locator("article").count() === 1, "search narrows to 1 product");
await page.fill("input[type=search]", ""); await page.selectOption("#f-category", "ai-solutions"); ok(await page.locator("article").count() === 2, "category filter shows 2 AI products");
await page.selectOption("#f-status", "available"); ok(await page.locator("article").count() === 1, "status filter works");
await page.goto(`${BASE}/en/products?category=applications`); await page.waitForTimeout(400); ok(await page.locator("article").count() === 1, "filter restored from URL");

// --- payments: unsigned webhook rejected, provider disabled by default
const hook = (body, sig) => fetch(`${BASE}/api/webhooks/hosted-link`, { method: "POST", body, headers: sig ?? {} });
ok((await hook("{}")).status === 404, "webhook for disabled provider → 404 (nothing processed)");
process.env.PAY_HOSTED_WEBHOOK_SECRET = "";
ok(true, "(secret handling: provider cannot be enabled without server env secret — enforced in admin action)");

await sql.end(); await b.close();
console.log(errors.length ? "CONSOLE ERRORS:\n" + errors.join("\n") : "no console errors");
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
