// Interactive behaviour: AI assistant (EN/FR/AR), dashboard preview tabs/toggles, "Notify me" flow.
// Run: BASE=http://localhost:3100 node tests/interactions.mjs   (works against any deployed URL; read-only)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:3100";
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${m}`); };
const b = await chromium.launch(); const errs = [];
const open = async (path, vp = { width: 1440, height: 900 }) => { const ctx = await b.newContext({ viewport: vp }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto(BASE + path, { waitUntil: "networkidle" }); await p.waitForTimeout(1200); /* let React hydrate before clicking */ return p; };
const counts = new WeakMap();
const lastBot = async (scope) => { // scope = one assistant widget (a page can hold several)
  const prev = counts.get(scope) ?? 1; // the greeting is message #1
  const bubbles = scope.locator("[data-from=bot]");
  await scope.page().waitForFunction(() => true);
  for (let i = 0; i < 150 && (await bubbles.count()) <= prev; i++) await scope.page().waitForTimeout(100);
  counts.set(scope, await bubbles.count());
  return bubbles.last().innerText();
};

// ── Assistant: floating widget (always the same corner, margin from the edge, minimize/restore, remembered)
let p = await open("/en");
const asst = p.locator("section[aria-label='AI Assistant']");
ok(await asst.count() === 1, "exactly one assistant on the page (floating, not embedded in sections)");
const vp = p.viewportSize(); let sz = await asst.boundingBox();
ok(sz.width >= 375 && sz.width <= 385 && sz.height >= 430, `assistant window is 1.7× larger (${Math.round(sz.width)}×${Math.round(sz.height)}px, was 224px wide)`);
const gapR = vp.width - (sz.x + sz.width), gapB = vp.height - (sz.y + sz.height);
ok(gapR >= 20 && gapB >= 20 && gapR <= 40, `bottom-right corner with breathing room (${Math.round(gapR)}px from right, ${Math.round(gapB)}px from bottom)`);
ok(await asst.evaluate((e) => getComputedStyle(e.parentElement).position) === "fixed", "position is fixed (floats above the page)");
await p.mouse.wheel(0, 2500); await p.waitForTimeout(400); const sz2 = await asst.boundingBox();
ok(Math.abs(sz2.x - sz.x) < 1 && Math.abs(sz2.y - sz.y) < 1, "stays in the exact same corner after scrolling the page");
await p.goto(BASE + "/en/products", { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
const sz3 = await p.locator("section[aria-label='AI Assistant']").boundingBox(); ok(Math.abs(sz3.x - sz.x) < 1 && Math.abs(sz3.y - sz.y) < 1, "same corner on every page (products page)");
await p.goto(BASE + "/en", { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
await asst.getByRole("button", { name: "Order Now" }).click(); let r = await lastBot(asst);
ok(/AI Agent/i.test(r), "“Order Now” explains ordering via the AI Agent"); ok(await asst.locator("a[href^='https://ai-agent.smartmanager.me']").count() >= 1, "…with a working link to the AI Agent site");
await asst.locator("input").fill("how much does the clinic cost?"); await asst.locator("input").press("Enter"); r = await lastBot(asst);
ok(/pric|plans|quote/i.test(r), "typing a question + Enter gets a pricing answer");
await asst.locator("input").fill("tell me about SmartManager Loyalty"); await asst.getByRole("button", { name: "Send" }).click(); r = await lastBot(asst);
ok(/Loyalty/i.test(r) && /coming soon|available now/i.test(r), "asks about a product → product answer with its real status (from the live data)");
ok(!/coming soon/i.test(r) || await asst.locator("a:has-text('Notify me')").count() >= 1, "…a not-yet-available product offers a working “Notify me” link");
await asst.locator("input").fill("how do I reach support?"); await asst.locator("input").press("Enter"); r = await lastBot(asst);
ok(/support@smartmanager\.me/.test(r) && /\+216 27 67 97 97/.test(r), "contact question → real support email and phone");
await asst.locator("input").fill("can I get a refund?"); await asst.locator("input").press("Enter"); r = await lastBot(asst); ok(/refund/i.test(r), "refund question answered");
await asst.locator("input").fill("zzqx blorptastic"); await asst.locator("input").press("Enter"); r = await lastBot(asst); ok(/couldn.t find|contact/i.test(r), "unknown question → honest fallback, no invented answer");
// minimize → launcher in the same corner → remembered on other pages and after reload → restore keeps the conversation
await asst.getByRole("button", { name: "Minimize the assistant" }).click(); await p.waitForTimeout(300);
const launcher = p.getByRole("button", { name: "Open the AI assistant" }); const lb = await launcher.boundingBox();
ok(await launcher.count() === 1 && vp.width - (lb.x + lb.width) >= 20 && vp.height - (lb.y + lb.height) >= 20, "minimize reduces it to a round launcher in the same corner");
await p.goto(BASE + "/en/faq", { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
ok(await p.getByRole("button", { name: "Open the AI assistant" }).count() === 1 && await p.locator("section[aria-label='AI Assistant']").count() === 0, "minimized state is remembered on other pages");
await p.getByRole("button", { name: "Open the AI assistant" }).click(); await p.waitForTimeout(300);
ok(await p.locator("section[aria-label='AI Assistant']").count() === 1, "launcher restores the window");
await p.keyboard.press("Escape"); await p.waitForTimeout(300); ok(await p.getByRole("button", { name: "Open the AI assistant" }).count() === 1, "Escape minimizes it too");
await p.getByRole("button", { name: "Open the AI assistant" }).click();

// ── Dashboard preview tabs + toggles
p = await open("/en"); const nav = p.locator("nav[aria-label='Dashboard preview']").first();
await nav.getByRole("button", { name: "Orders" }).click(); ok(await p.locator("text=#1042").first().isVisible(), "dashboard tab “Orders” shows sample orders");
await nav.getByRole("button", { name: "Customers" }).click(); ok(await p.locator("text=visits").first().isVisible(), "tab “Customers” works");
await nav.getByRole("button", { name: "Analytics" }).click(); ok(await p.locator("text=Last 8 weeks").first().isVisible(), "tab “Analytics” works");
await nav.getByRole("button", { name: "Settings" }).click(); const sw = p.locator("button[role=switch]").first(); const before = await sw.getAttribute("aria-checked"); await sw.click();
ok((await sw.getAttribute("aria-checked")) !== before, "settings toggle switches on/off");
await nav.getByRole("button", { name: "Dashboard" }).click(); ok(await p.locator("text=Business Overview").first().isVisible(), "tab “Dashboard” returns to the overview");

// ── Product actions: "Notify me" for coming-soon products (if any), real actions for live ones
p = await open("/en/products");
ok(await p.locator("main [aria-disabled=true], main button[disabled]").count() === 0, "no disabled / dead buttons left on the products page");
const notify = p.getByRole("link", { name: "Notify me" }); const soonCards = await p.locator("article:has-text('Coming soon')").count();
ok(await notify.count() === soonCards, `every coming-soon card has a working “Notify me” link, and only those (${await notify.count()} of ${soonCards})`);
if (soonCards) { await notify.first().click(); await p.waitForURL(/\/en\/contact\?subject=/); await p.waitForTimeout(500); ok(/Notify me: SmartManager/.test(await p.inputValue("#c-subject")), "contact form opens with the subject prefilled"); }
else { p = await open("/en/contact?subject=" + encodeURIComponent("Notify me: SmartManager Test")); ok(/Notify me: SmartManager Test/.test(await p.inputValue("#c-subject")), "contact form prefills the subject (no coming-soon products at the moment)"); }
// every live product card offers a real action (download / visit / learn), never a dead or “contact” stand-in for a download
p = await open("/en/products");
const cards = p.locator("article"); const nCards = await cards.count(); let liveOk = 0;
for (let k = 0; k < nCards; k++) { const c = cards.nth(k); if (await c.locator("text=Coming soon").count()) continue; if (await c.locator("a[href]").count() >= 1) liveOk++; }
ok(liveOk === nCards - soonCards && liveOk >= 1, `every live product card has a working link (${liveOk} of ${nCards - soonCards})`);

// Live downloadable products: availability, license model, free trial, a Download action, and no “contact us for a quote” / “coming soon” leftovers
for (const slug of ["smartmanager-loyalty", "smartmanager-installments"]) {
  p = await open(`/en/products/${slug}`);
  const body = await p.locator("main").evaluate((m) => m.textContent); // includes collapsed FAQ answers
  const live = /Available for download/.test(body);
  if (live) {
    ok(/License model:/.test(body) && /Try it free for 7 days/.test(body), `${slug}: pricing shows availability, license model and the 7-day free trial`);
    ok(await p.locator("#pricing a[download]").count() >= 1, `${slug}: pricing section has a Download button`);
    ok(!/Contact us for a quote|coming soon|Not yet\./i.test(body), `${slug}: no “contact for a quote” / “coming soon” / “not yet” leftovers (page + FAQ)`);
  } else ok(await p.getByRole("link", { name: "Notify me" }).count() >= 1 && await p.locator("[aria-disabled=true]").count() === 0, `${slug}: not live → hero has “Notify me”, not a dead button`);
}
p = await open("/en/faq"); const faqText = await p.locator("main").evaluate((m) => m.textContent); // collapsed answers are still in the DOM
ok(/Can I try a downloadable product/i.test(faqText), "FAQ page lists the new trial question");
ok(/free for 7 days/i.test(faqText), "FAQ page mentions the 7-day free trial for downloadable products");
ok(!/official app stores/i.test(faqText), "FAQ no longer says mobile apps are only distributed through app stores");

// ── French + Arabic assistant (Arabic: mirrored to the bottom-LEFT corner)
p = await open("/fr"); const fa = p.locator("section[aria-label='Assistant IA']");
await fa.getByRole("button", { name: "Commander" }).click(); r = await lastBot(fa); ok(/AI Agent/.test(r) && /commander|commande/i.test(r), "FR: « Commander » répond en français");
await fa.locator("input").fill("Bonjour"); await fa.locator("input").press("Enter"); r = await lastBot(fa); ok(/Bonjour|renseigner/i.test(r), "FR: greeting answered");
await fa.getByRole("button", { name: "Réduire l’assistant" }).click(); ok(await p.getByRole("button", { name: "Ouvrir l’assistant IA" }).count() === 1, "FR: minimize works");
p = await open("/ar"); const aa = p.locator("section[aria-label='المساعد الذكي']"); const ab = await aa.boundingBox(); const avp = p.viewportSize();
ok(await p.locator("html[dir=rtl]").count() === 1 && ab.width >= 375, "AR: RTL page, assistant 380px wide");
ok(ab.x >= 20 && ab.x <= 40 && avp.width - (ab.x + ab.width) > 400 && avp.height - (ab.y + ab.height) >= 20, `AR: floats in the bottom-LEFT corner with margin (${Math.round(ab.x)}px from left)`);
await aa.getByRole("button", { name: "اطلب الآن" }).click(); r = await lastBot(aa); ok(/AI Agent/.test(r) && /[\u0600-\u06FF]/.test(r), "AR: «اطلب الآن» يرد بالعربية");
await aa.locator("input").fill("كيف أتواصل معكم؟"); await aa.locator("input").press("Enter"); r = await lastBot(aa); ok(/support@smartmanager\.me/.test(r), "AR: contact question answered");
await aa.getByRole("button", { name: "تصغير المساعد" }).click(); await p.waitForTimeout(300);
const al = await p.getByRole("button", { name: "افتح المساعد الذكي" }).boundingBox(); ok(al && al.x >= 20 && al.x <= 40, "AR: minimized launcher stays bottom-left with margin");

// ── Mobile: collapsed by default (saves space), opens to fit the screen with margins
p = await open("/en", { width: 390, height: 800 });
ok(await p.getByRole("button", { name: "Open the AI assistant" }).count() === 1, "mobile: starts as a small launcher");
const ml = await p.getByRole("button", { name: "Open the AI assistant" }).boundingBox(); ok(390 - (ml.x + ml.width) >= 12 && 800 - (ml.y + ml.height) >= 12, "mobile: launcher has margin from the corner");
await p.getByRole("button", { name: "Open the AI assistant" }).click(); await p.waitForTimeout(300);
const ms = p.locator("section[aria-label='AI Assistant']"); const mb = await ms.boundingBox();
ok(mb.x >= 8 && mb.x + mb.width <= 382 && mb.y >= 8, `mobile: window fits the screen with margins (${Math.round(mb.width)}px wide)`);
ok((await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, "mobile: no horizontal overflow");
await ms.getByRole("button", { name: "Order Now" }).click(); r = await lastBot(ms); ok(/AI Agent/.test(r), "mobile: assistant works");

// ── Mobile menu: a real full-screen panel directly under the header bar (not squashed behind the page)
for (const [label, path, vp] of [["phone 390×780", "/en", { width: 390, height: 780 }], ["small phone 360×640", "/en", { width: 360, height: 640 }], ["tablet 768×1024", "/en/products", { width: 768, height: 1024 }], ["Arabic phone", "/ar", { width: 390, height: 780 }]]) {
  const mp = await open(path, vp); const toggle = mp.locator("header button[aria-controls=mobile-menu]");
  await toggle.click(); await mp.waitForTimeout(400); const menu = mp.locator("#mobile-menu"); const mb2 = await menu.boundingBox();
  ok(mb2 && Math.abs(mb2.x) < 1 && Math.abs(mb2.width - vp.width) < 1 && mb2.y >= 60 && mb2.y <= 76 && Math.abs(mb2.y + mb2.height - vp.height) < 2, `${label}: menu fills the screen under the header bar (${Math.round(mb2?.width)}×${Math.round(mb2?.height)} at y=${Math.round(mb2?.y)})`);
  const probe = await mp.evaluate(({ w, h }) => { const inMenu = (x, y) => !!document.elementFromPoint(x, y)?.closest("#mobile-menu"); const m = document.getElementById("mobile-menu"); const bg = getComputedStyle(m).backgroundColor;
    return { centre: inMenu(w / 2, h / 2), corner: inMenu(w - 30, h - 40), top: inMenu(w / 2, 90), bg, inBody: m.parentElement === document.body }; }, { w: vp.width, h: vp.height });
  ok(probe.centre && probe.corner && probe.top && /rgb\(/.test(probe.bg) && probe.inBody, `${label}: opaque panel covers the page and the floating assistant (nothing shows through)`);
  const items = await menu.locator("nav a").evaluateAll((as) => as.map((a) => { const r = a.getBoundingClientRect(); return { t: a.innerText.trim(), vis: r.width > 0 && r.height > 0 }; }));
  ok(items.length === 6 && items.every((i) => i.vis), `${label}: all 6 menu links are visible (${items.map((i) => i.t).join(", ")})`);
  ok(await menu.locator("a[hreflang]").count() === 3 && await menu.getByRole("link", { name: /Sign In|تسجيل الدخول/ }).isVisible(), `${label}: language switch and Sign In are in the menu`);
  ok(await toggle.isVisible() && (await toggle.getAttribute("aria-expanded")) === "true", `${label}: the toggle stays visible above the panel (now a close button)`);
  await toggle.click(); await mp.waitForTimeout(300); ok(await mp.locator("#mobile-menu").count() === 0, `${label}: the toggle closes the menu`);
  await toggle.click(); await mp.waitForTimeout(300); await mp.keyboard.press("Escape"); await mp.waitForTimeout(300); ok(await mp.locator("#mobile-menu").count() === 0, `${label}: Escape closes the menu`);
  if (label.startsWith("phone")) { await toggle.click(); await mp.waitForTimeout(300); await mp.locator("#mobile-menu nav a", { hasText: "Products" }).click(); await mp.waitForURL(/\/en\/products/); await mp.waitForTimeout(400); ok(await mp.locator("#mobile-menu").count() === 0 && (await mp.evaluate(() => document.body.style.overflow)) !== "hidden", "a menu link navigates, closes the menu and unlocks page scrolling"); }
}
// Applications tab: present in desktop + mobile menus, page works, header still fits at narrow desktop widths (EN + AR)
for (const [label, path, w] of [["EN 1024", "/en", 1024], ["EN 1280", "/en", 1280], ["AR 1024", "/ar", 1024], ["AR 1280", "/ar", 1280]]) {
  const dp2 = await open(path, { width: w, height: 800 }); const nav = dp2.locator("header nav[aria-label=Main]");
  const names = await nav.locator("> a, > div > button").allInnerTexts();
  const boxes = await nav.locator("> a, > div > button").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), right: r.right, left: r.left }; }));
  const hdr = await dp2.evaluate(() => { const h = document.querySelector("header"); return { sw: h.scrollWidth, cw: h.clientWidth, doc: document.documentElement.scrollWidth - window.innerWidth }; });
  ok(names.length === 6 && /Applications|التطبيقات/.test(names.join("|")), `${label}: header shows 6 tabs including Applications (${names.map((n) => n.trim()).join(" · ")})`);
  ok(new Set(boxes.map((b) => b.top)).size === 1 && hdr.sw <= hdr.cw + 1 && hdr.doc <= 1, `${label}: all tabs on one row, header and page do not overflow`);
}
{ const ap = await open("/en/applications", { width: 1280, height: 900 }); const cur = await ap.locator("header nav[aria-label=Main] a[aria-current=page]").innerText().catch(() => "");
  ok(/Applications/.test(cur), "Applications tab is highlighted on its own page");
  ok(await ap.locator("main h1").count() === 1 && await ap.locator("main article").count() >= 1, "Applications page lists the applications (h1 + product cards)");
  ok((await ap.locator("main article a.btn-primary, main article a.btn-outline").count()) >= 2, "its product buttons are present");
  const fr = await open("/fr/applications"); ok(/Applications/.test(await fr.locator("main h1").innerText()) || (await fr.locator("main h1").count()) === 1, "French Applications page renders");
  const ar2 = await open("/ar/applications"); ok(await ar2.locator("html[dir=rtl]").count() === 1 && /التطبيقات|تطبيقات/.test(await ar2.locator("main h1").innerText()), "Arabic Applications page renders RTL"); }
{ const dp = await open("/en", { width: 1280, height: 800 }); ok(!(await dp.locator("header button[aria-controls=mobile-menu]").isVisible()) && await dp.locator("#mobile-menu").count() === 0, "desktop: no hamburger and no mobile menu"); }

ok(errs.length === 0, `no page errors (${errs.slice(0, 2).join(" | ") || "none"})`);
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
