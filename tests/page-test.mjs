/**
 * CA apostille pre-check — page checks (jsdom)
 *
 * Run:
 *   /workspace/.tools/node/bin/node products/ca-apostille-precheck/tests/page-test.mjs
 *
 * Checks the two local pages, not the engine (see routing-test.mjs for that):
 *   1. Structure: KO/EN lang, single h1, landmarks, skip link, legends and labels
 *   2. 7 required fields with labelled radios, no PII / payment / upload inputs
 *   3. No payment, checkout, mailing-address or total-amount wording in any file
 *   4. Submit flow: A / B / C results, flags, closed quote intake, error summary
 *   5. Privacy: no fetch / storage / analytics script on the page
 *   6. No-collection privacy notice and CTA copy (Muse row 498 replacement text)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let jsdomPkg;
try {
  jsdomPkg = require("jsdom");
} catch (e) {
  jsdomPkg = require("/workspace/.tools/node_modules/jsdom");
}
const { JSDOM, VirtualConsole } = jsdomPkg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

let passed = 0;
const failures = [];
function ok(cond, name, detail) {
  if (cond) passed++;
  else {
    failures.push({ name, detail: detail == null ? "" : String(detail) });
    console.error("  ✗ " + name + (detail != null ? " — " + detail : ""));
  }
}
function eq(actual, expected, name) {
  ok(Object.is(actual, expected), name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function section(title) {
  console.log("\n■ " + title);
}

const PAGES = [
  { file: "index.html", lang: "ko" },
  { file: "en.html", lang: "en" }
];
const FIELDS = [
  "issuer",
  "document_form",
  "receiving_requirement_confirmed",
  "document_count",
  "deadline_urgency",
  "extra_services_needed",
  "language"
];

function boot(file) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => {
    const msg = (e && e.message) || String(e);
    if (/Could not parse CSS stylesheet/i.test(msg)) return;
    errors.push("jsdomError: " + msg);
  });
  vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const dom = new JSDOM(html, {
    url: "https://precheck.test/" + file,
    runScripts: "dangerously",
    pretendToBeVisual: true,
    virtualConsole: vc
  });
  const window = dom.window;
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  /* External scripts are local files; jsdom does not fetch them, so run them
     in the window context exactly as the browser would after parsing. */
  window.eval(fs.readFileSync(path.join(ROOT, "routing.js"), "utf8"));
  window.eval(fs.readFileSync(path.join(ROOT, "app.js"), "utf8"));
  return { dom, window, document: window.document, errors };
}

function pick(doc, field, value) {
  const input = doc.querySelector(`input[name="${field}"][value="${value}"]`);
  if (!input) throw new Error(`missing radio ${field}=${value}`);
  input.checked = true;
  input.dispatchEvent(new doc.defaultView.Event("change", { bubbles: true }));
  return input;
}

function submit(doc) {
  const form = doc.getElementById("precheck-form");
  form.dispatchEvent(new doc.defaultView.Event("submit", { bubbles: true, cancelable: true }));
}

/* ================================================================
   1. Structure
   ================================================================ */
section("1. Page structure and language");
for (const p of PAGES) {
  const { document, window } = boot(p.file);
  eq(document.documentElement.lang, p.lang, `${p.file}: html lang is ${p.lang}`);
  const h1s = document.querySelectorAll("h1");
  eq(h1s.length, 1, `${p.file}: exactly one h1`);
  ok(document.querySelector("header.site-header") != null, `${p.file}: header landmark`);
  ok(document.querySelector("main#top") != null, `${p.file}: main landmark`);
  ok(document.querySelector("footer") != null, `${p.file}: footer landmark`);
  ok(document.querySelector("a.skip") != null, `${p.file}: skip link present`);
  const skipHref = document.querySelector("a.skip").getAttribute("href");
  ok(document.querySelector(skipHref) != null, `${p.file}: skip link target exists (${skipHref})`);
  ok(document.querySelector('meta[name="robots"]') != null && /noindex/.test(document.querySelector('meta[name="robots"]').content), `${p.file}: noindex while unpublished`);
  const viewport = document.querySelector('meta[name="viewport"]').content;
  ok(!/maximum-scale|user-scalable=no/.test(viewport), `${p.file}: viewport does not block zoom`);
  const alt = document.querySelectorAll('link[rel="alternate"]');
  eq(alt.length, 2, `${p.file}: hreflang alternates for both languages`);
  window.close();
}

/* ================================================================
   2. Form fields
   ================================================================ */
section("2. Form fields, labels and inputs");
for (const p of PAGES) {
  const { document, window } = boot(p.file);
  const form = document.getElementById("precheck-form");
  ok(form != null, `${p.file}: pre-check form exists`);
  const fieldsets = form.querySelectorAll("fieldset");
  eq(fieldsets.length, 7, `${p.file}: seven fieldsets`);
  for (const field of FIELDS) {
    const fs = document.getElementById("fs-" + field);
    ok(fs != null, `${p.file}: fieldset for ${field}`);
    ok(fs && fs.querySelector("legend") != null, `${p.file}: ${field} has a legend`);
    const legendText = fs ? fs.querySelector("legend").textContent : "";
    ok(/required|필수/.test(legendText), `${p.file}: ${field} legend marks required in text`);
    const radios = form.querySelectorAll(`input[name="${field}"]`);
    ok(radios.length >= 2, `${p.file}: ${field} offers choices (${radios.length})`);
    for (const r of radios) {
      ok(r.closest("label") != null, `${p.file}: ${field}=${r.value} is wrapped in a label`);
      ok(r.closest("label").textContent.trim().length > 0, `${p.file}: ${field}=${r.value} has visible text`);
    }
    const group = fs ? fs.querySelector('[role="radiogroup"]') : null;
    ok(group != null, `${p.file}: ${field} uses a radiogroup`);
  }
  const requiredRadios = form.querySelectorAll("input[required]");
  eq(requiredRadios.length, 7, `${p.file}: one required control per field`);

  const names = Array.from(form.querySelectorAll("input, select, textarea")).map((n) => n.getAttribute("name"));
  const banned = ["name", "email", "phone", "address", "document_image", "document_file", "id_number", "passport_number", "payment", "card", "notes", "url"];
  for (const b of banned) {
    ok(names.indexOf(b) === -1, `${p.file}: no input named ${b}`);
  }
  eq(form.querySelectorAll('input[type="file"]').length, 0, `${p.file}: no file upload input`);
  eq(form.querySelectorAll("textarea").length, 0, `${p.file}: no free-text area`);
  eq(form.querySelectorAll('input[type="email"]').length, 0, `${p.file}: no email field`);
  window.close();
}

/* ================================================================
   3. Forbidden wording across files
   ================================================================ */
section("3. No payment, checkout, address or total wording");
{
  const files = ["index.html", "en.html", "app.js", "routing.js", "style.css"];
  const text = files.map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  const bannedWords = [
    /checkout/i,
    /체크아웃/,
    /mailto:/i,
    /gumroad/i,
    /payhip/i,
    /stripe/i,
    /paypal/i,
    /\$89/,
    /card number/i,
    /반송 주소/,
    /return address/i
  ];
  for (const re of bannedWords) {
    ok(!re.test(text), `no banned wording ${re}`);
  }
  ok(!/type="password"/.test(text), "no password field");
  ok(!/합계\s*\$?\d/.test(text), "no numeric grand total in copy");
  ok(/총액이 아닙니다|not the total/i.test(text), "copy states $69 is not the total");
  ok(/보장하지 않습니다|not guaranteed/i.test(text), "copy states no guarantee");
  ok(/민간|private service/i.test(text), "copy states it is a private service");
}

/* ================================================================
   4. Submit flows
   ================================================================ */
section("4. Submit flows (A / B / C and errors)");
{
  // KO: eligible candidate
  {
    const { document, window } = boot("index.html");
    const values = {
      issuer: "ca_state",
      document_form: "certified_copy",
      receiving_requirement_confirmed: "yes",
      document_count: "one",
      deadline_urgency: "standard",
      extra_services_needed: "none",
      language: "ko"
    };
    for (const [f, v] of Object.entries(values)) pick(document, f, v);
    submit(document);
    const result = document.getElementById("result");
    eq(result.hidden, false, "KO A: result section becomes visible");
    const card = result.querySelector(".result-card");
    ok(card != null && card.classList.contains("a"), "KO A: result card is type A");
    ok(/적격 후보/.test(card.textContent), "KO A: tag names the eligible candidate result");
    ok(/총액/.test(card.textContent), "KO A: mentions the total caveat");
    const table = card.querySelector(".price-table");
    ok(table != null, "KO A: price table rendered");
    const tableText = table ? table.textContent : "";
    ok(/\$69/.test(tableText) && /\$20/.test(tableText), "KO A: shows $69 and $20 separated");
    ok(!/합계\s*\$?\d/.test(tableText), "KO A: no grand total in the price table");
    const quote = Array.from(card.querySelectorAll("button")).find((b) => b.disabled);
    eq(quote, undefined, "KO A: no disabled quote button is left");
    ok(!/항목별 견적 받기/.test(card.textContent), "KO A: the itemized quote button label is gone");
    ok(/견적 접수는 운영 준비가 끝나면 열립니다\. 지금은 원본을 보내지 마세요\./.test(card.textContent), "KO A: says quote intake opens later and not to mail originals");
    ok(!/담당자/.test(card.textContent), "KO A: no longer promises a reviewer comparison step");
    ok(!/연락처를 별도 단계에서 받습니다/.test(card.textContent), "KO A: promises no contact collection");
    ok(card.querySelector("dl.summary-list") != null, "KO A: shows the 7-item selection summary");
    eq(card.querySelectorAll("dl.summary-list dt").length, 7, "KO A: summary lists all seven selections");
    window.close();
  }

  // KO: flags
  {
    const { document, window } = boot("index.html");
    pick(document, "issuer", "ca_county_or_notary");
    pick(document, "document_form", "notarized_original");
    pick(document, "receiving_requirement_confirmed", "yes");
    pick(document, "document_count", "two_or_more");
    pick(document, "deadline_urgency", "urgent");
    pick(document, "extra_services_needed", "both");
    pick(document, "language", "ko");
    submit(document);
    const card = document.querySelector("#result .result-card");
    const flags = card ? card.querySelector(".flags") : null;
    ok(flags != null, "KO flags: flag block rendered");
    eq(flags ? flags.querySelectorAll("li").length : 0, 3, "KO flags: three flags listed");
    ok(/자동 합산하지 않습니다/.test(card.textContent), "KO flags: multi-document note");
    ok(/급행도 제공하지 않습니다/.test(card.textContent), "KO flags: urgent note");
    window.close();
  }

  // EN: eligible candidate — quote intake stays closed and promises no contact step
  {
    const { document, window } = boot("en.html");
    pick(document, "issuer", "ca_state");
    pick(document, "document_form", "certified_copy");
    pick(document, "receiving_requirement_confirmed", "yes");
    pick(document, "document_count", "one");
    pick(document, "deadline_urgency", "standard");
    pick(document, "extra_services_needed", "none");
    pick(document, "language", "en");
    submit(document);
    const card = document.querySelector("#result .result-card");
    ok(card != null && card.classList.contains("a"), "EN A: result card is type A");
    eq(Array.from(card.querySelectorAll("button")).filter((b) => b.disabled).length, 0, "EN A: no disabled quote button is left");
    ok(!/Request an itemized quote/.test(card.textContent), "EN A: the itemized quote button label is gone");
    ok(/Quote intake will open once operations are ready\. Please do not send original documents yet\./.test(card.textContent), "EN A: says quote intake opens later and not to mail originals");
    ok(!/reviewer will confirm/.test(card.textContent), "EN A: no longer promises a reviewer comparison step");
    ok(!/contact details are collected/.test(card.textContent), "EN A: promises no contact collection");
    window.close();
  }

  // EN: need_info
  {
    const { document, window } = boot("en.html");
    pick(document, "issuer", "unknown");
    pick(document, "document_form", "certified_copy");
    pick(document, "receiving_requirement_confirmed", "unknown");
    pick(document, "document_count", "one");
    pick(document, "deadline_urgency", "unknown");
    pick(document, "extra_services_needed", "unknown");
    pick(document, "language", "en");
    submit(document);
    const card = document.querySelector("#result .result-card");
    ok(card != null && card.classList.contains("b"), "EN B: result card is type B");
    ok(/need a few more details/i.test(card.textContent), "EN B: heading copy");
    eq(card.querySelector(".price-table"), null, "EN B: no price table");
    ok(!/\$\d/.test(card.textContent), "EN B: no cost figure at all");
    ok(!/Request an itemized quote/.test(card.textContent), "EN B: no quote CTA");
    window.close();
  }

  // EN: excluded
  {
    const { document, window } = boot("en.html");
    pick(document, "issuer", "federal");
    pick(document, "document_form", "certified_copy");
    pick(document, "receiving_requirement_confirmed", "yes");
    pick(document, "document_count", "one");
    pick(document, "deadline_urgency", "standard");
    pick(document, "extra_services_needed", "none");
    pick(document, "language", "en");
    submit(document);
    const card = document.querySelector("#result .result-card");
    ok(card != null && card.classList.contains("c"), "EN C: result card is type C");
    ok(/outside the route/i.test(card.textContent), "EN C: heading copy");
    eq(card.querySelector(".price-table"), null, "EN C: no price table");
    ok(!/\$\d/.test(card.textContent), "EN C: no cost figure at all");
    window.close();
  }

  // Missing field -> error summary, no result
  {
    const { document, window } = boot("index.html");
    pick(document, "issuer", "ca_state");
    pick(document, "document_form", "certified_copy");
    submit(document);
    const summary = document.getElementById("error-summary");
    eq(summary.hidden, false, "errors: summary becomes visible");
    eq(summary.querySelectorAll("li").length, 4, "errors: every missing item is listed (4 here, language has a default)");
    eq(document.getElementById("result").hidden, true, "errors: no result is rendered");
    ok(document.activeElement === summary.querySelector("h2"), "errors: focus moves to the summary heading");
    const marked = document.querySelectorAll("fieldset.invalid").length;
    eq(marked, 4, "errors: each missing fieldset is marked invalid");
    window.close();
  }

  // Engine rejection never renders a result
  {
    const { document, window } = boot("index.html");
    const R = window.ApostilleRouting;
    ok(R != null, "browser exposes the routing engine");
    const bad = R.validate({ issuer: "california" });
    eq(bad.ok, false, "engine rejects issuer=california in the browser too");
    window.close();
  }
}

/* ================================================================
   5. Privacy / no network
   ================================================================ */
section("5. Privacy and no network");
{
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  ok(!/\bfetch\s*\(/.test(app), "app.js makes no fetch calls");
  ok(!/XMLHttpRequest/.test(app), "app.js uses no XHR");
  ok(!/localStorage/.test(app), "app.js writes no localStorage");
  ok(!/sessionStorage/.test(app), "app.js writes no sessionStorage");
  ok(!/document\.cookie/.test(app), "app.js touches no cookies");
  ok(/precheck_started/.test(app) && /precheck_result/.test(app), "only the contracted analytics events are referenced");
  ok(!/quote_requested/.test(app), "quote_requested is not fired because the contact step is closed");
  ok(!/location\.(href|assign|replace)/.test(app), "no navigation carries values anywhere");
  for (const p of PAGES) {
    const { document, window } = boot(p.file);
    const scripts = Array.from(document.querySelectorAll("script[src]")).map((s) => s.getAttribute("src"));
    eq(scripts.length, 2, `${p.file}: loads only the two local scripts`);
    ok(scripts.indexOf("routing.js") !== -1 && scripts.indexOf("app.js") !== -1, `${p.file}: routing.js and app.js`);
    ok(scripts.every((s) => !/^https?:/i.test(s)), `${p.file}: no remote script`);
    const forms = Array.from(document.querySelectorAll("form"));
    ok(forms.every((f) => !f.getAttribute("action")), `${p.file}: forms post nowhere`);
    window.close();
  }
}

/* ================================================================
   6. No-collection notice and CTA copy (Muse row 498)
   ================================================================ */
section("6. No-collection privacy notice and submit wording");
{
  const PRIVACY_CORE = {
    ko: "이 사전검토는 입력하신 선택 항목을 서버로 보내거나 저장하지 않습니다. 판정은 브라우저 안에서만 이뤄지며, 이름·연락처·문서 이미지·식별자를 받지 않습니다. 견적·결제·원본 접수는 아직 열려 있지 않습니다.",
    en: "This pre-check does not send or store your selections. The result is computed in your browser only, and we do not collect your name, contact details, document images, or ID numbers. Quotes, payment, and original-document intake are not open yet."
  };
  const CONFIRMED = {
    ko: {
      name: "오동호",
      contact: "odongho132@gmail.com",
      phone: "+1 310-714-7575",
      tel: "tel:+13107147575",
      date: "시행일 2026-12-17",
      stale: ["[사업자명]", "[지원 연락처]", "[확정 후 기재]", "[ ]"]
    },
    en: {
      name: "Dongho Oh",
      contact: "odongho132@gmail.com",
      phone: "+1 310-714-7575",
      tel: "tel:+13107147575",
      date: "Effective 2026-12-17",
      stale: ["[Business name]", "[Support contact]", "[to be filled before publication]", "[ ]"]
    }
  };
  for (const p of PAGES) {
    const { document, window } = boot(p.file);
    const privEl = document.querySelector("#privacy");
    const priv = privEl.textContent.replace(/\s+/g, " ");
    ok(priv.indexOf(PRIVACY_CORE[p.lang]) !== -1, `${p.lang}: privacy notice states the no-collection implementation verbatim`);
    ok(!/30\s*일|30 days/i.test(priv), `${p.lang}: no retention window that implies stored records`);
    ok(!/삭제 요청|Deletion requests/i.test(priv), `${p.lang}: no deletion-request route that needs a support channel`);
    ok(!/폼·호스팅|Form and hosting providers/i.test(priv), `${p.lang}: no form or hosting provider clause`);
    ok(!/마케팅|marketing/i.test(priv), `${p.lang}: no marketing-purpose clause`);

    const c = CONFIRMED[p.lang];
    eq(privEl.querySelectorAll("span.placeholder").length, 0, `${p.lang}: privacy notice keeps no placeholder spans (confirmed values)`);
    eq(privEl.querySelectorAll(".placeholder-note").length, 0, `${p.lang}: pre-publication placeholder note removed from the notice`);
    ok(priv.indexOf(c.name) !== -1, `${p.lang}: privacy notice names the business (${c.name})`);
    ok(priv.indexOf(c.contact) !== -1, `${p.lang}: privacy notice gives the support contact (${c.contact})`);
    ok(priv.indexOf(c.phone) !== -1, `${p.lang}: privacy notice gives the support phone (${c.phone})`);
    ok(priv.indexOf(c.date) !== -1, `${p.lang}: privacy notice states the effective date (${c.date})`);

    const bodyText = document.body.textContent;
    const staleLeft = c.stale.filter((t) => bodyText.indexOf(t) !== -1);
    eq(staleLeft.join(" | "), "", `${p.lang}: no unreplaced placeholder token left on the page`);
    const foot = document.querySelector(".footer-legal").textContent.replace(/\s+/g, " ");
    ok(foot.indexOf(c.name) !== -1 && foot.indexOf(c.contact) !== -1 && foot.indexOf(c.phone) !== -1 && foot.indexOf(c.date) !== -1, `${p.lang}: footer legal line carries business name, support contact, support phone and effective date`);

    // The phone number is a working tel: link in both contact spots, and the
    // address shown to the reader is the user's confirmed number.
    const telLinks = Array.from(document.querySelectorAll('a[href^="tel:"]'));
    eq(telLinks.length, 2, `${p.lang}: exactly two tel: links (privacy note + footer)`);
    ok(telLinks.every((a) => a.getAttribute("href") === c.tel), `${p.lang}: tel: links point at ${c.tel}`);
    ok(telLinks.every((a) => a.textContent.trim() === c.phone), `${p.lang}: tel: links display ${c.phone}`);
    ok(telLinks.every((a) => privEl.contains(a) || document.querySelector(".footer-legal").contains(a)), `${p.lang}: tel: links sit inside the privacy note and footer legal line`);
    ok(!/공개 전|not published/i.test(bodyText), `${p.lang}: published page no longer calls itself unpublished`);

    const btn = document.getElementById("submit-btn");
    eq(btn.textContent.trim(), p.lang === "ko" ? "사전검토 확인 (결제 아님)" : "Check the pre-check (not a payment)", `${p.lang}: submit control says check, not submit`);
    ok(!/제출|Submit/i.test(btn.textContent), `${p.lang}: submit control carries no submit wording`);

    const faq = document.getElementById("faq").textContent.replace(/\s+/g, " ");
    ok(!/사전검토에서 먼저 알려 주세요|tell us in the pre-check first/.test(faq), `${p.lang}: urgent answer no longer asks the reader to notify us`);
    ok(/이 경로를 이용하지 마세요|do not use this route/.test(faq), `${p.lang}: urgent answer tells tight deadlines not to use this route`);
    ok(/제공하지 않습니다\. 제출 기관이 요구하면 별도로 준비하셔야 합니다\.|We do not provide translation or notarization/.test(faq), `${p.lang}: translation answer says it is not provided`);
    ok(!/항목을 분리해 안내|quoted separately/.test(faq), `${p.lang}: translation answer no longer quotes extra services`);
    ok(!/사전검토를 제출|Submitting the pre-check/i.test(faq), `${p.lang}: contract FAQ no longer uses submit wording`);

    const hints = Array.from(document.querySelectorAll(".legend-hint")).map((n) => n.textContent).join(" ");
    ok(!/별도 항목으로|quoted separately/.test(hints), `${p.lang}: field hints no longer promise a separate quote for translation or notarization`);
    window.close();
  }

  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  ok(!/담당자|A reviewer will confirm/.test(app), "app.js drops the reviewer-comparison promise from result A");
  ok(!/contactOff|\.note\b/.test(app), "app.js carries no leftover contact-step note keys");
  ok(/quoteClosed/.test(app), "app.js renders the closed quote intake as a sentence");
}

section("7. Brand name is final everywhere (no working-title marks)");
{
  const TAGLINE = { ko: "한국어 서류 길잡이", en: "Korean document guidance" };
  const WORKING = /가\s*칭|working\s*(name|title)/i;
  for (const p of PAGES) {
    const { document, window } = boot(p.file);
    eq(document.title, p.lang === "ko"
      ? "캘리포니아 서류 아포스티유 사전검토 (한국 제출) — Document Desk"
      : "California document apostille pre-check (for Korea) — Document Desk", `${p.lang}: <title> carries the bare brand name`);
    ok(!WORKING.test(document.title), `${p.lang}: <title> has no working-title mark`);

    const marks = Array.from(document.querySelectorAll(".wordmark"));
    eq(marks.length, 2, `${p.lang}: header and footer wordmarks both present`);
    for (const m of marks) {
      const label = m.querySelector("span:not(.mark)");
      const main = label.childNodes[0].textContent.trim();
      const small = label.querySelector("small").textContent.trim();
      eq(main, "Document Desk", `${p.lang}: wordmark shows exactly "Document Desk"`);
      eq(small, TAGLINE[p.lang], `${p.lang}: wordmark tagline is "${TAGLINE[p.lang]}" (no working-title mark)`);
    }
    window.close();
  }

  // Shipped runtime files only; docs/notes may quote the old mark when recording the change.
  const shipped = ["index.html", "en.html", "app.js", "routing.js", "style.css"];
  for (const f of shipped) {
    const text = fs.readFileSync(path.join(ROOT, f), "utf8");
    ok(!WORKING.test(text), `${f}: no working-title mark left`);
  }
}

console.log("\n================================================");
console.log(`PASSED: ${passed}   FAILED: ${failures.length}`);
if (failures.length) {
  console.error("FAILURES:\n" + failures.map((f) => `- ${f.name} — ${f.detail}`).join("\n"));
  process.exit(1);
}
console.log("ALL CHECKS PASSED");
