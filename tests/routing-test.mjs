/**
 * CA apostille pre-check — routing engine tests
 *
 * Run:
 *   /workspace/.tools/node/bin/node products/ca-apostille-precheck/tests/routing-test.mjs
 *
 * Covers
 *   1. Exhaustive product sweep: all 5,400 enum combinations (A 240 · B 1,380 · C 3,780)
 *      with no overlap and no gap, plus the 90 route-deciding combinations.
 *   2. Golden fixtures 1–18 from the design document (with the row-423 issuer correction),
 *      plus the two fixtures added by row 425.
 *   3. Rejection cases: missing field, out-of-enum value (including `california`),
 *      forbidden field (PII / free text / payment), non-object payload.
 *   4. Output contract: quote_cta/price_display only on A+one (pilot eligible),
 *      postage/total null, no total or $89 anywhere, orthogonal flags, A-only
 *      unknown flags, determinism.
 *   5. Case code v3: 7 spec vectors, 8 rejection cases, 2,700-combination
 *      round-trip, 16,200 single-digit tamper rejections, KO/EN same code.
 *   6. Pilot boundary: A+two_or_more has no quote_cta/price_display/quote_state.
 */
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const R = require(path.join(__dirname, "..", "routing.js"));

let passed = 0;
const failures = [];
function ok(cond, name, detail) {
  if (cond) {
    passed++;
  } else {
    failures.push({ name, detail: detail == null ? "" : String(detail) });
    console.error("  ✗ " + name + (detail != null ? " — " + detail : ""));
  }
}
function eq(actual, expected, name) {
  ok(Object.is(actual, expected), name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function deep(actual, expected, name) {
  ok(JSON.stringify(actual) === JSON.stringify(expected), name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function section(title) {
  console.log("\n■ " + title);
}

const FIELDS = R.FIELDS;
const ENUMS = R.ENUMS;

function selections(overrides) {
  const base = {
    issuer: "ca_state",
    document_form: "certified_copy",
    receiving_requirement_confirmed: "yes",
    document_count: "one",
    deadline_urgency: "standard",
    extra_services_needed: "none",
    language: "ko"
  };
  return Object.assign(base, overrides || {});
}

function combos() {
  const out = [];
  const walk = (i, acc) => {
    if (i === FIELDS.length) {
      out.push(Object.assign({}, acc));
      return;
    }
    const field = FIELDS[i];
    for (const value of ENUMS[field]) {
      acc[field] = value;
      walk(i + 1, acc);
    }
  };
  walk(0, {});
  return out;
}

/* ================================================================
   1. Exhaustive sweep
   ================================================================ */
section("1. Exhaustive combinations");
{
  const all = combos();
  const expectedTotal = FIELDS.reduce((n, f) => n * ENUMS[f].length, 1);
  eq(expectedTotal, 5400, "contract defines 5,400 combinations");
  eq(all.length, 5400, "sweep enumerates 5,400 combinations");

  const counts = { eligible_candidate: 0, need_info: 0, excluded: 0 };
  const keys = new Set();
  let invalid = 0;
  for (const input of all) {
    const check = R.validate(input);
    if (!check.ok) {
      invalid++;
      continue;
    }
    const out = R.classify(input);
    counts[out.route]++;
    keys.add(R.selectionKey(input));
  }
  eq(invalid, 0, "every in-contract combination validates");
  eq(keys.size, 5400, "every combination has a unique selection key (no duplicates)");
  eq(counts.eligible_candidate, 240, "eligible_candidate count is 240");
  eq(counts.need_info, 1380, "need_info count is 1,380");
  eq(counts.excluded, 3780, "excluded count is 3,780");
  eq(counts.eligible_candidate + counts.need_info + counts.excluded, 5400, "route counts leave no gap and no overlap");

  // Route-deciding slice: issuer × document_form × receiving_requirement_confirmed
  const deciding = new Set();
  for (const input of all) {
    deciding.add([input.issuer, input.document_form, input.receiving_requirement_confirmed].join("|"));
  }
  eq(deciding.size, 90, "route is decided by 90 issuer/form/requirement combinations");
  const routeOf = new Map();
  for (const input of all) {
    const k = [input.issuer, input.document_form, input.receiving_requirement_confirmed].join("|");
    const out = R.classify(input);
    if (routeOf.has(k)) {
      ok(routeOf.get(k) === out.route, "same deciding triple keeps one route", k);
    } else {
      routeOf.set(k, out.route);
    }
  }
  const rcount = { eligible_candidate: 0, need_info: 0, excluded: 0 };
  routeOf.forEach((v) => rcount[v]++);
  eq(rcount.eligible_candidate, 4, "deciding slice: 4 eligible routes");
  eq(rcount.need_info, 23, "deciding slice: 23 need_info routes");
  eq(rcount.excluded, 63, "deciding slice: 63 excluded routes");

  // A-only unknown flags: 112 of the 240 A cases carry at least one unknown flag (row 425).
  let aWithUnknown = 0;
  let aWithout = 0;
  for (const input of all) {
    const out = R.classify(input);
    if (out.route !== "eligible_candidate") continue;
    const has = out.flags.includes("deadline_unknown") || out.flags.includes("extra_services_unknown");
    if (has) aWithUnknown++;
    else aWithout++;
  }
  eq(aWithUnknown, 112, "112 eligible candidates carry a deadline/extra-services unknown flag");
  eq(aWithout, 128, "the other 128 eligible candidates carry neither unknown flag");
}

/* ================================================================
   2. Golden fixtures
   ================================================================ */
section("2. Golden fixtures (18 + 2)");
{
  const fixtures = [
    // 1-6 eligible candidates
    { n: 1, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "eligible_candidate", flags: [] },
    { n: 2, in: { issuer: "ca_county_or_notary", document_form: "notarized_original", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "en" }, route: "eligible_candidate", flags: [] },
    { n: 3, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "two_or_more", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "eligible_candidate", flags: ["multi_document"] },
    { n: 4, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "urgent", extra_services_needed: "none", language: "ko" }, route: "eligible_candidate", flags: ["urgent"] },
    { n: 5, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "translation", language: "ko" }, route: "eligible_candidate", flags: ["extra_services"] },
    { n: 6, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "two_or_more", deadline_urgency: "urgent", extra_services_needed: "both", language: "en" }, route: "eligible_candidate", flags: ["multi_document", "urgent", "extra_services"] },
    // 7-11 need_info
    { n: 7, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "unknown", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "need_info", flags: [] },
    { n: 8, in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "no", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "need_info", flags: [] },
    { n: 9, in: { issuer: "ca_state", document_form: "unknown", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "need_info", flags: [] },
    { n: 10, in: { issuer: "unknown", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "need_info", flags: [] },
    { n: 11, in: { issuer: "unknown", document_form: "unknown", receiving_requirement_confirmed: "unknown", document_count: "one", deadline_urgency: "unknown", extra_services_needed: "unknown", language: "ko" }, route: "need_info", flags: [] },
    // 12-18 excluded
    { n: 12, in: { issuer: "federal", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "excluded", flags: [] },
    { n: 13, in: { issuer: "other_state", document_form: "notarized_original", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "en" }, route: "excluded", flags: [] },
    { n: 14, in: { issuer: "korea", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "excluded", flags: [] },
    { n: 15, in: { issuer: "ca_state", document_form: "plain_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "excluded", flags: [] },
    { n: 16, in: { issuer: "ca_state", document_form: "informational_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "excluded", flags: [] },
    { n: 17, in: { issuer: "federal", document_form: "unknown", receiving_requirement_confirmed: "unknown", document_count: "two_or_more", deadline_urgency: "urgent", extra_services_needed: "both", language: "ko" }, route: "excluded", flags: ["multi_document", "urgent", "extra_services"] },
    { n: 18, in: { issuer: "other_state", document_form: "plain_copy", receiving_requirement_confirmed: "no", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "en" }, route: "excluded", flags: [] },
    // row 423 additions
    { n: "19a", in: { issuer: "ca_county_or_notary", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "none", language: "ko" }, route: "eligible_candidate", flags: [] },
    // row 425 additions
    { n: "20a", in: { issuer: "ca_state", document_form: "certified_copy", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "unknown", extra_services_needed: "none", language: "ko" }, route: "eligible_candidate", flags: ["deadline_unknown"] },
    { n: "20b", in: { issuer: "ca_county_or_notary", document_form: "notarized_original", receiving_requirement_confirmed: "yes", document_count: "one", deadline_urgency: "standard", extra_services_needed: "unknown", language: "en" }, route: "eligible_candidate", flags: ["extra_services_unknown"] }
  ];

  for (const f of fixtures) {
    const out = R.classify(f.in);
    eq(out.route, f.route, `fixture ${f.n}: route`);
    deep(out.flags, f.flags, `fixture ${f.n}: flags`);
    const pilotEligible = f.route === "eligible_candidate" && f.in.document_count === "one";
    eq(out.quote_cta, pilotEligible, `fixture ${f.n}: quote_cta only on A+one (pilot eligible)`);
    if (pilotEligible) {
      deep(out.price_display, { service_fee: 69, sos_fee: 20, postage: null, total: null }, `fixture ${f.n}: price_display with null postage and total`);
    } else {
      eq(out.price_display, null, `fixture ${f.n}: price_display null`);
    }
    deep(out.selections, f.in, `fixture ${f.n}: selections echoed unchanged`);
    eq(out.language, f.in.language, `fixture ${f.n}: language echoed`);
    eq(out.disclaimer_version, R.DISCLAIMER_VERSION, `fixture ${f.n}: disclaimer version`);
    const serialized = JSON.stringify(out);
    ok(!/89/.test(serialized), `fixture ${f.n}: output never contains the $89 test price`);
    ok(!/total":\s*[0-9]/.test(serialized), `fixture ${f.n}: output never contains a numeric total`);
    ok(!/payment|checkout|mailing_address/.test(serialized), `fixture ${f.n}: output has no payment or mailing fields`);
  }
}

/* ================================================================
   3. Rejections
   ================================================================ */
section("3. Rejection cases");
{
  // 19. one field missing
  for (const field of FIELDS) {
    const input = selections();
    delete input[field];
    const check = R.validate(input);
    eq(check.ok, false, `missing ${field} is rejected`);
    ok(check.errors.some((e) => e.field === field && e.code === "required"), `missing ${field} reports required`, JSON.stringify(check.errors));
    let threw = false;
    try {
      R.classify(input);
    } catch (e) {
      threw = true;
    }
    ok(threw, `classify refuses a submission missing ${field}`);
  }

  // 20. out-of-enum values, including the row-423 `california` regression
  const badEnums = [
    { field: "issuer", value: "texas" },
    { field: "issuer", value: "california" },
    { field: "document_form", value: "certified" },
    { field: "receiving_requirement_confirmed", value: "maybe" },
    { field: "document_count", value: "three" },
    { field: "deadline_urgency", value: "asap" },
    { field: "extra_services_needed", value: "translation_both" },
    { field: "language", value: "es" }
  ];
  for (const b of badEnums) {
    const input = selections();
    input[b.field] = b.value;
    const check = R.validate(input);
    eq(check.ok, false, `out-of-enum ${b.field}=${b.value} is rejected`);
    ok(check.errors.some((e) => e.field === b.field && e.code === "invalid_enum"), `out-of-enum ${b.field}=${b.value} reports invalid_enum`);
  }

  // 21. forbidden fields (PII, document images, identifiers, payment, free text)
  const forbidden = [
    { key: "name", value: "홍길동" },
    { key: "email", value: "someone@example.com" },
    { key: "phone", value: "+1 555 0100" },
    { key: "address", value: "1 Main St" },
    { key: "document_image", value: "base64:..." },
    { key: "document_file", value: "certificate.pdf" },
    { key: "id_number", value: "900101-1234567" },
    { key: "resident_number", value: "900101-1234567" },
    { key: "passport_number", value: "M12345678" },
    { key: "payment", value: "card" },
    { key: "notes", value: "유산 포기각서입니다" },
    { key: "free_text", value: "아무거나" }
  ];
  for (const f of forbidden) {
    const input = selections();
    input[f.key] = f.value;
    const check = R.validate(input);
    eq(check.ok, false, `forbidden field ${f.key} is rejected`);
    ok(check.errors.some((e) => e.field === f.key && e.code === "forbidden_field"), `forbidden field ${f.key} reports forbidden_field`);
  }

  const notObject = R.validate("issuer=ca_state");
  eq(notObject.ok, false, "a non-object payload is rejected");
  eq(R.validate(null).ok, false, "null payload is rejected");
  eq(R.validate([]).ok, false, "array payload is rejected");

  // No persistence side effects: validating a bad payload must not throw.
  ok(typeof R.selectionKey(selections()) === "string", "selectionKey works for duplicate suppression");
}

/* ================================================================
   4. Output contract details
   ================================================================ */
section("4. Output contract");
{
  const a = R.classify(selections());
  deep(Object.keys(a).sort(), ["disclaimer_version", "flags", "language", "price_display", "quote_cta", "route", "selections"], "output object has exactly the contract keys");
  eq(a.route, "eligible_candidate", "default selections are an eligible candidate");
  eq(a.price_display.total, null, "eligible total stays null");
  eq(a.price_display.postage, null, "eligible postage stays null");
  eq(a.price_display.service_fee, 69, "service fee is $69");
  eq(a.price_display.sos_fee, 20, "SOS fee is $20");

  const b = R.classify(selections({ receiving_requirement_confirmed: "unknown" }));
  eq(b.price_display, null, "need_info has no price display");
  eq(b.quote_cta, false, "need_info has no quote CTA");

  const c = R.classify(selections({ issuer: "federal" }));
  eq(c.price_display, null, "excluded has no price display");
  eq(c.quote_cta, false, "excluded has no quote CTA");

  // R1 wins over unknown flags (fixture 17 behaviour)
  const mixed = R.classify(selections({ issuer: "korea", document_form: "unknown", receiving_requirement_confirmed: "unknown", deadline_urgency: "unknown", extra_services_needed: "unknown" }));
  eq(mixed.route, "excluded", "a settled exclusion reason is not downgraded to need_info");
  deep(mixed.flags, [], "excluded with unknowns carries no A-only unknown flags");

  // Determinism and duplicate suppression
  const x = R.classify(selections({ document_count: "two_or_more" }));
  const y = R.classify(selections({ document_count: "two_or_more" }));
  deep(y, x, "same selections produce the same result");
  eq(R.selectionKey(selections({ document_count: "two_or_more" })), R.selectionKey(selections({ document_count: "two_or_more" })), "same selections share a duplicate key");

  // Enum lists themselves must not have grown silently.
  eq(ENUMS.issuer.join(","), "ca_state,ca_county_or_notary,federal,other_state,korea,unknown", "issuer enum matches the contract");
  eq(ENUMS.document_form.join(","), "certified_copy,notarized_original,plain_copy,informational_copy,unknown", "document_form enum matches the contract");
  eq(ENUMS.extra_services_needed.join(","), "none,translation,notarization,both,unknown", "extra_services enum matches the contract");
}

/* ================================================================
   5. Case code v3 (rows 591-596, 616 reference implementation)
   ================================================================ */
section("5. Case code v3 — vectors, rejections, exhaustive round-trip");
{
  // Independent checksum helper so a code can be built that passes checksum
  // but must still be refused for schema/range/route reasons.
  const refChecksum = (p) => {
    let t = 0;
    for (let i = 0; i < p.length; i++) t += (i + 1) * p.charCodeAt(i);
    t %= 1296;
    const B = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    return B[Math.floor(t / 36)] + B[t % 36];
  };

  const VECTORS = [
    { s: [0, 0, 0, 0, 0, 0], code: "AP1A000000-CZ", route: "A", eligible: true },
    { s: [0, 0, 0, 1, 0, 0], code: "AP1A000100-D5", route: "A", eligible: false },
    { s: [0, 0, 0, 0, 1, 1], code: "AP1A000011-DE", route: "A", eligible: true },
    { s: [5, 0, 0, 0, 0, 0], code: "AP1B500000-DG", route: "B", eligible: false },
    { s: [0, 0, 2, 0, 0, 0], code: "AP1B002000-DB", route: "B", eligible: false },
    { s: [2, 0, 0, 0, 0, 0], code: "AP1C200000-D9", route: "C", eligible: false },
    { s: [0, 2, 0, 0, 0, 0], code: "AP1C020000-DB", route: "C", eligible: false }
  ];
  for (const v of VECTORS) {
    eq(R.encodeCaseCode(v.s), v.code, `vector ${v.code}: encode`);
    deep(R.decodeCaseCode(v.code), { route: v.route, selections: v.s, pilotQuoteEligible: v.eligible }, `vector ${v.code}: decode`);
  }

  // Same selections on KO and EN produce the same code (language excluded).
  for (const v of VECTORS) {
    const obj = {};
    R.CASE_FIELDS.forEach((f, i) => { obj[f] = ENUMS[f][v.s[i]]; });
    const ko = Object.assign({ language: "ko" }, obj);
    const en = Object.assign({ language: "en" }, obj);
    eq(R.encodeSelections(ko), v.code, `vector ${v.code}: encodeSelections KO`);
    eq(R.encodeSelections(en), v.code, `vector ${v.code}: encodeSelections EN matches KO`);
  }

  // 8 rejection cases from the spec / reference run.
  const REJECTS = [
    ["checksum tamper (AP1A000001-CZ)", "AP1A000001-CZ"],
    ["route forgery (AP1A200000-D5)", "AP1A200000-D5"],
    ["checksum 1-char tamper", "AP1A000000-CY"],
    ["schema 2", "AP2A000000-" + refChecksum("2A000000")],
    ["digit out of range (count=2)", "AP1A000200-" + refChecksum("1A000200")],
    ["digit out of range (form=5)", "AP1A050000-" + refChecksum("1A050000")],
    ["too few digits", "AP1A00000-" + refChecksum("1A00000")],
    ["empty", ""],
    ["null", null],
    ["PII suffix injected", "AP1A000000-CZ|name=Hong"]
  ];
  for (const [name, code] of REJECTS) {
    eq(R.decodeCaseCode(code), null, `reject: ${name}`);
  }
  eq(refChecksum("1A000001"), "D7", "tamper reference checksum is D7");
  eq(refChecksum("1A200000"), "D5", "route-forgery checksum is valid D5");

  // encode refuses bad input and injected fields.
  eq(R.encodeCaseCode(null), null, "encode rejects null");
  eq(R.encodeCaseCode([0, 0, 0, 0, 0]), null, "encode rejects 5 digits");
  eq(R.encodeCaseCode([0, 0, 0, 0, 0, 9]), null, "encode rejects out-of-range digit");
  eq(R.encodeSelections(Object.assign({}, selections(), { name: "Hong" })), null, "encodeSelections refuses injected PII field");

  // Exhaustive round-trip: all 2,700 six-field combinations.
  const RANGES = R.CASE_RANGES;
  let total = 0;
  const routeCount = { A: 0, B: 0, C: 0 };
  let eligibleCount = 0;
  let roundtripFail = 0;
  let routeMismatch = 0;
  let eligibleMismatch = 0;
  let langMismatch = 0;
  let mutTotal = 0;
  let mutAccepted = 0;
  const LANG = { A: "eligible_candidate", B: "need_info", C: "excluded" };
  for (let i = 0; i < RANGES[0]; i++)
    for (let f = 0; f < RANGES[1]; f++)
      for (let r = 0; r < RANGES[2]; r++)
        for (let c = 0; c < RANGES[3]; c++)
          for (let u = 0; u < RANGES[4]; u++)
            for (let e = 0; e < RANGES[5]; e++) {
              const s = [i, f, r, c, u, e];
              const code = R.encodeCaseCode(s);
              total++;
              const d = R.decodeCaseCode(code);
              if (!d || JSON.stringify(d.selections) !== JSON.stringify(s) || code.length !== 13) roundtripFail++;
              const routeChar = R.caseRouteOf(s);
              if (!d || d.route !== routeChar) routeMismatch++;
              if (d) routeCount[d.route]++;
              const expectedEligible = routeChar === "A" && c === 0;
              if (d && d.pilotQuoteEligible !== expectedEligible) eligibleMismatch++;
              if (expectedEligible) eligibleCount++;
              // Same six selections in KO and EN -> same code, same classify route.
              const obj = {};
              R.CASE_FIELDS.forEach((field, idx) => { obj[field] = ENUMS[field][s[idx]]; });
              const koCode = R.encodeSelections(Object.assign({ language: "ko" }, obj));
              const enCode = R.encodeSelections(Object.assign({ language: "en" }, obj));
              if (koCode !== code || enCode !== code) langMismatch++;
              const out = R.classify(Object.assign({ language: "ko" }, obj));
              if (out.route !== LANG[routeChar]) routeMismatch++;
              if (out.quote_cta !== expectedEligible) eligibleMismatch++;
              if ((out.price_display !== null) !== expectedEligible) eligibleMismatch++;
              if (Object.prototype.hasOwnProperty.call(out, "quote_state")) eligibleMismatch++;
              // Single-digit tamper: change one digit, keep route letter and checksum.
              for (let pos = 0; pos < 6; pos++) {
                const s2 = s.slice();
                s2[pos] = (s2[pos] + 1) % RANGES[pos];
                const mutated = "AP1" + routeChar + s2.join("") + "-" + code.slice(-2);
                mutTotal++;
                if (R.decodeCaseCode(mutated) !== null) mutAccepted++;
              }
            }
  eq(total, 2700, "2,700 six-field combinations swept");
  eq(roundtripFail, 0, "all 2,700 codes round-trip losslessly");
  eq(routeMismatch, 0, "case code route matches classify route for all 2,700");
  eq(eligibleMismatch, 0, "pilot eligibility matches A+one for all combinations (no quote_state key)");
  eq(langMismatch, 0, "KO and EN selections encode to the same code (2,700)");
  deep(routeCount, { A: 120, B: 690, C: 1890 }, "route distribution A120 / B690 / C1890");
  eq(eligibleCount, 60, "pilot-eligible A+one combinations = 60");
  eq(mutTotal, 16200, "16,200 single-digit tamper cases checked");
  eq(mutAccepted, 0, "every single-digit tamper is rejected");
}

console.log("\n================================================");
console.log(`PASSED: ${passed}   FAILED: ${failures.length}`);
if (failures.length) {
  console.error("FAILURES:\n" + failures.map((f) => `- ${f.name} — ${f.detail}`).join("\n"));
  process.exit(1);
}
console.log("ALL CHECKS PASSED");
