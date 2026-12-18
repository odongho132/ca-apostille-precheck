/*
 * CA apostille pre-check — routing engine
 *
 * Implements the data contract in the operations design (Muse row 419) with the
 * fixture correction (row 423) and the two unknown-flags (row 425).
 *
 * Contract summary
 *   - 7 required select-only inputs, no free text.
 *   - Priority: R1 excluded (C) > R2 need_info (B) > R3 eligible_candidate (A).
 *   - Orthogonal flags never change the route.
 *   - price_display only for A, and total/postage stay null until postage is set.
 *   - No payment link, no original-document intake, no business/contact data.
 *
 * Works in the browser (window.ApostilleRouting) and in Node (require()).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ApostilleRouting = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DISCLAIMER_VERSION = "2026-12-18.1";

  var ENUMS = {
    issuer: ["ca_state", "ca_county_or_notary", "federal", "other_state", "korea", "unknown"],
    document_form: ["certified_copy", "notarized_original", "plain_copy", "informational_copy", "unknown"],
    receiving_requirement_confirmed: ["yes", "no", "unknown"],
    document_count: ["one", "two_or_more"],
    deadline_urgency: ["standard", "urgent", "unknown"],
    extra_services_needed: ["none", "translation", "notarization", "both", "unknown"],
    language: ["ko", "en"]
  };

  var FIELDS = [
    "issuer",
    "document_form",
    "receiving_requirement_confirmed",
    "document_count",
    "deadline_urgency",
    "extra_services_needed",
    "language"
  ];

  var SERVICE_FEE = 69;
  var SOS_FEE = 20;

  /* ----- Case code v3 (spec rows 591-596, JS reference row 616) -----
     Format: AP<schema 1><route A|B|C><6 selection digits>-<2-char checksum>.
     Digit order: issuer, document_form, receiving_requirement_confirmed,
     document_count, deadline_urgency, extra_services_needed. Language is left
     out so the same selections give the same code on the Korean and English
     pages. There is no free-text, name, contact, address or document-number
     field in the format. The checksum only detects typos; it is not an
     authentication or security signature. */
  var CASE_RANGES = [6, 5, 3, 2, 3, 5];
  var CASE_FIELDS = [
    "issuer",
    "document_form",
    "receiving_requirement_confirmed",
    "document_count",
    "deadline_urgency",
    "extra_services_needed"
  ];
  var BASE36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  function caseRouteOf(s) {
    var i = s[0];
    var f = s[1];
    var r = s[2];
    if ([2, 3, 4].indexOf(i) !== -1 || [2, 3].indexOf(f) !== -1) return "C";
    if (i === 5 || f === 4 || r !== 0) return "B";
    return "A";
  }

  function caseChecksum(p) {
    var t = 0;
    for (var i = 0; i < p.length; i++) t += (i + 1) * p.charCodeAt(i);
    t %= 1296;
    return BASE36[Math.floor(t / 36)] + BASE36[t % 36];
  }

  function encodeCaseCode(s) {
    if (!Array.isArray(s) || s.length !== 6) return null;
    for (var i = 0; i < 6; i++) {
      if (!Number.isInteger(s[i]) || s[i] < 0 || s[i] >= CASE_RANGES[i]) return null;
    }
    var p = "1" + caseRouteOf(s) + s.join("");
    return "AP" + p + "-" + caseChecksum(p);
  }

  function decodeCaseCode(code) {
    if (typeof code !== "string") return null;
    var m = /^AP(1)([ABC])(\d{6})-([0-9A-Z]{2})$/.exec(code);
    if (!m) return null;
    var s = m[3].split("").map(Number);
    for (var i = 0; i < 6; i++) {
      if (!Number.isInteger(s[i]) || s[i] < 0 || s[i] >= CASE_RANGES[i]) return null;
    }
    if (caseChecksum(m[1] + m[2] + m[3]) !== m[4]) return null;
    if (caseRouteOf(s) !== m[2]) return null;
    return { route: m[2], selections: s, pilotQuoteEligible: m[2] === "A" && s[3] === 0 };
  }

  function selectionIndices(input) {
    if (!isPlainObject(input)) return null;
    // Only the six coded selections (plus language, which is not coded) may be
    // present. Any injected free-text or PII field is refused outright.
    var keys = Object.keys(input);
    for (var k = 0; k < keys.length; k++) {
      if (keys[k] !== "language" && CASE_FIELDS.indexOf(keys[k]) === -1) return null;
    }
    var out = [];
    for (var i = 0; i < CASE_FIELDS.length; i++) {
      var field = CASE_FIELDS[i];
      var idx = ENUMS[field].indexOf(input[field]);
      if (idx === -1) return null;
      out.push(idx);
    }
    return out;
  }

  function encodeSelections(input) {
    var idx = selectionIndices(input);
    if (!idx) return null;
    return encodeCaseCode(idx);
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isOwn(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  /**
   * Validate a raw submission. Never stores anything: returns errors instead.
   * @returns {{ok: boolean, errors: Array<{field: string, code: string}>}}
   */
  function validate(input) {
    var errors = [];
    if (!isPlainObject(input)) {
      return { ok: false, errors: [{ field: "*", code: "invalid_payload" }] };
    }

    // Any key outside the contract is refused: this covers PII, free text and
    // invented fields, so nothing unknown can be persisted or forwarded.
    Object.keys(input).forEach(function (key) {
      if (FIELDS.indexOf(key) === -1) {
        errors.push({ field: key, code: "forbidden_field" });
      }
    });

    FIELDS.forEach(function (field) {
      if (!isOwn(input, field) || input[field] === "" || input[field] === null || input[field] === undefined) {
        errors.push({ field: field, code: "required" });
        return;
      }
      if (ENUMS[field].indexOf(input[field]) === -1) {
        errors.push({ field: field, code: "invalid_enum" });
      }
    });

    return { ok: errors.length === 0, errors: errors };
  }

  /**
   * Classify a validated submission. Throws on invalid input so callers cannot
   * accidentally route a submission that should have been rejected.
   */
  function classify(input) {
    var check = validate(input);
    if (!check.ok) {
      var err = new Error("invalid pre-check submission");
      err.errors = check.errors;
      throw err;
    }

    var issuer = input.issuer;
    var form = input.document_form;
    var confirmed = input.receiving_requirement_confirmed;

    var route;
    // R1 — excluded: a settled exclusion reason wins even when another field is unknown.
    if (issuer === "federal" || issuer === "other_state" || issuer === "korea") {
      route = "excluded";
    } else if (form === "plain_copy" || form === "informational_copy") {
      route = "excluded";
    } else if (issuer === "unknown" || form === "unknown") {
      // R2 — need_info
      route = "need_info";
    } else if (confirmed === "no" || confirmed === "unknown") {
      route = "need_info";
    } else {
      // R3 — eligible_candidate (CA issuer + certified copy / notarized original + confirmed requirement)
      route = "eligible_candidate";
    }

    // Orthogonal flags: never change the route.
    var flags = [];
    if (input.document_count === "two_or_more") flags.push("multi_document");
    if (input.deadline_urgency === "urgent") flags.push("urgent");
    if (
      input.extra_services_needed === "translation" ||
      input.extra_services_needed === "notarization" ||
      input.extra_services_needed === "both"
    ) {
      flags.push("extra_services");
    }
    // Row 425: an eligible candidate with an unknown deadline or unknown
    // extra-service need must not read as settled. B/C keep their empty/own
    // flag sets so no cost figure appears next to an unknown.
    if (route === "eligible_candidate") {
      if (input.deadline_urgency === "unknown") flags.push("deadline_unknown");
      if (input.extra_services_needed === "unknown") flags.push("extra_services_unknown");
    }

    var selections = {};
    FIELDS.forEach(function (field) {
      selections[field] = input[field];
    });

    // Pilot quote eligibility is derived, never encoded in the case code:
    // only route A with one document. A + two_or_more keeps route A but shows
    // no price display and no quote CTA, and creates no quote_state (rows 589-596).
    var pilotEligible = route === "eligible_candidate" && input.document_count === "one";

    return {
      route: route,
      flags: flags,
      language: input.language,
      selections: selections,
      quote_cta: pilotEligible,
      price_display: pilotEligible
        ? { service_fee: SERVICE_FEE, sos_fee: SOS_FEE, postage: null, total: null }
        : null,
      disclaimer_version: DISCLAIMER_VERSION
    };
  }

  /** Same selections -> same output; used by callers to avoid duplicate records. */
  function selectionKey(input) {
    return FIELDS.map(function (field) {
      return String(input[field]);
    }).join("|");
  }

  return {
    ENUMS: ENUMS,
    FIELDS: FIELDS,
    SERVICE_FEE: SERVICE_FEE,
    SOS_FEE: SOS_FEE,
    DISCLAIMER_VERSION: DISCLAIMER_VERSION,
    CASE_RANGES: CASE_RANGES,
    CASE_FIELDS: CASE_FIELDS,
    caseRouteOf: caseRouteOf,
    caseChecksum: caseChecksum,
    encodeCaseCode: encodeCaseCode,
    decodeCaseCode: decodeCaseCode,
    selectionIndices: selectionIndices,
    encodeSelections: encodeSelections,
    validate: validate,
    classify: classify,
    selectionKey: selectionKey
  };
});
