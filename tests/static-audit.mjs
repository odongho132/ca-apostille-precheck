/**
 * CA apostille pre-check — static audit (Muse rows 619-622 integration packet).
 *
 * Run:
 *   node products/ca-apostille-precheck/tests/static-audit.mjs
 *
 * Scope: every script the KO and EN pages load — inline <script> blocks of
 * index.html / en.html plus the local external scripts they reference
 * (routing.js, app.js). Forbidden patterns must all be 0:
 *   1. network   fetch( / XMLHttpRequest / sendBeacon / WebSocket / EventSource
 *   2. storage   localStorage / sessionStorage / indexedDB / document.cookie
 *   3. logs      console.log|info|debug, gtag, umami.track arguments containing
 *                selections / case_code / caseCode / decode(
 *   4. clipboard navigator.clipboard.writeText outside a click handler
 * Also checks that innerHTML is never given a code or selection value.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function stripComments(src) {
  let out = "";
  let i = 0;
  let state = "code"; // code | single | double | template | line | block
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (state === "code") {
      if (c === "/" && n === "/") { state = "line"; out += "  "; i += 2; continue; }
      if (c === "/" && n === "*") { state = "block"; out += "  "; i += 2; continue; }
      if (c === "'") { state = "single"; out += c; i++; continue; }
      if (c === '"') { state = "double"; out += c; i++; continue; }
      if (c === "`") { state = "template"; out += c; i++; continue; }
      out += c; i++; continue;
    }
    if (state === "line") {
      if (c === "\n") { state = "code"; out += c; } else out += " ";
      i++; continue;
    }
    if (state === "block") {
      if (c === "*" && n === "/") { state = "code"; out += "  "; i += 2; continue; }
      out += c === "\n" ? "\n" : " "; i++; continue;
    }
    // inside a string
    if (c === "\\") { out += c + (n || ""); i += 2; continue; }
    if ((state === "single" && c === "'") || (state === "double" && c === '"') || (state === "template" && c === "`")) {
      state = "code"; out += c; i++; continue;
    }
    out += c; i++;
  }
  return out;
}

function matchClose(src, openIdx, openCh, closeCh) {
  // openIdx points at openCh. Returns index of the matching close char.
  let depth = 0;
  let i = openIdx;
  let state = "code";
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (state === "code") {
      if (c === "/" && n === "/") { state = "line"; i += 2; continue; }
      if (c === "/" && n === "*") { state = "block"; i += 2; continue; }
      if (c === "'") { state = "single"; i++; continue; }
      if (c === '"') { state = "double"; i++; continue; }
      if (c === "`") { state = "template"; i++; continue; }
      if (c === openCh) depth++;
      if (c === closeCh) {
        depth--;
        if (depth === 0) return i;
      }
      i++; continue;
    }
    if (state === "line") { if (c === "\n") state = "code"; i++; continue; }
    if (state === "block") { if (c === "*" && n === "/") { state = "code"; i += 2; continue; } i++; continue; }
    if (c === "\\") { i += 2; continue; }
    if ((state === "single" && c === "'") || (state === "double" && c === '"') || (state === "template" && c === "`")) state = "code";
    i++;
  }
  return -1;
}

function countRegex(src, re) {
  const m = src.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"));
  return m ? m.length : 0;
}

function scriptSources(html, pageFile) {
  const sources = [];
  const inline = [];
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = scriptRe.exec(html))) {
    const attrs = m[1] || "";
    const body = m[2] || "";
    const srcMatch = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs);
    if (srcMatch) {
      const src = srcMatch[1];
      if (/^https?:/i.test(src)) {
        sources.push({ remote: true, src });
      } else {
        const file = path.join(ROOT, src);
        sources.push({ remote: false, src, code: fs.readFileSync(file, "utf8") });
      }
    } else if (body.trim()) {
      inline.push({ src: pageFile + " <inline>", code: body });
    }
  }
  // Also catch script tags without a closing pair? Not expected here.
  return { scripts: sources.concat(inline), inlineCount: inline.length };
}

function clickHandlerRanges(src) {
  const ranges = [];
  const addRe = /addEventListener\s*\(\s*(["'])click\1\s*,/g;
  let m;
  while ((m = addRe.exec(src))) {
    const openParen = src.indexOf("(", m.index);
    const close = matchClose(src, openParen, "(", ")");
    if (close > openParen) ranges.push([openParen, close]);
  }
  const onclickRe = /\.onclick\s*=/g;
  while ((m = onclickRe.exec(src))) {
    const start = m.index;
    const brace = src.indexOf("{", m.index);
    const semi = src.indexOf(";", m.index);
    let end = src.length;
    if (brace !== -1 && (semi === -1 || brace < semi)) {
      const close = matchClose(src, brace, "{", "}");
      if (close !== -1) end = close;
    } else if (semi !== -1) end = semi;
    ranges.push([start, end]);
  }
  // Inline HTML onclick="" attributes handled separately by the caller if present.
  return ranges;
}

function auditPage(pageFile, label) {
  const html = fs.readFileSync(path.join(ROOT, pageFile), "utf8");
  const { scripts, inlineCount } = scriptSources(html, pageFile);
  const combined = scripts.map((s) => stripComments(s.code)).join("\n");
  const combinedRaw = scripts.map((s) => s.code).join("\n");

  const network = {
    fetch: countRegex(combined, /\bfetch\s*\(/),
    XMLHttpRequest: countRegex(combined, /\bXMLHttpRequest\b/),
    sendBeacon: countRegex(combined, /\bsendBeacon\b/),
    WebSocket: countRegex(combined, /\bWebSocket\b/),
    EventSource: countRegex(combined, /\bEventSource\b/)
  };
  const storage = {
    localStorage: countRegex(combined, /\blocalStorage\b/),
    sessionStorage: countRegex(combined, /\bsessionStorage\b/),
    indexedDB: countRegex(combined, /\bindexedDB\b/),
    "document.cookie": countRegex(combined, /\bdocument\s*\.\s*cookie\b/)
  };

  // 3. logging / analytics calls whose arguments contain sensitive tokens
  const logCalls = [];
  const logPatterns = [
    ["console.log", /console\s*\.\s*log\s*\(/g],
    ["console.info", /console\s*\.\s*info\s*\(/g],
    ["console.debug", /console\s*\.\s*debug\s*\(/g],
    ["gtag", /\bgtag\s*\(/g],
    ["umami.track", /(?:window\s*\.\s*)?umami\s*\.\s*track\s*\(/g]
  ];
  const sensitiveArg = /selections|case_code|caseCode|decode\s*\(/;
  let logViolations = 0;
  for (const [name, re] of logPatterns) {
    let m;
    const g = new RegExp(re.source, "g");
    while ((m = g.exec(combined))) {
      const open = combined.indexOf("(", m.index);
      const close = matchClose(combined, open, "(", ")");
      const argText = close > open ? combined.slice(open + 1, close) : "";
      const bad = sensitiveArg.test(argText);
      if (bad) logViolations++;
      logCalls.push({ name, arg: argText.replace(/\s+/g, " ").slice(0, 80), sensitive: bad });
    }
  }

  // 4. clipboard.writeText only inside click handlers
  const clickRanges = clickHandlerRanges(combined);
  // Inline HTML onclick attributes count as click handlers too.
  const inlineOnclick = [];
  const onclickAttrRe = /onclick\s*=\s*"([^"]*)"/gi;
  let om;
  while ((om = onclickAttrRe.exec(html))) inlineOnclick.push(om[1]);
  const inlineOnclickCode = stripComments(inlineOnclick.join("\n"));

  const clipRe = /(?:navigator\s*\.\s*)?clipboard\s*\.\s*writeText\s*\(/g;
  let cm;
  let clipTotal = 0;
  let clipInside = 0;
  let clipOutside = 0;
  while ((cm = clipRe.exec(combined))) {
    clipTotal++;
    const idx = cm.index;
    const inside = clickRanges.some(([a, b]) => idx >= a && idx <= b);
    if (inside) clipInside++;
    else clipOutside++;
  }
  // Count inline onclick clipboard uses as inside-handler occurrences.
  clipInside += countRegex(inlineOnclickCode, /clipboard\s*\.\s*writeText\b/);

  // Code shown with textContent only: innerHTML must never touch code/selections
  let innerHtmlTotal = 0;
  let innerHtmlViolations = 0;
  const ihRe = /\.innerHTML\s*=/g;
  let im;
  while ((im = ihRe.exec(combined))) {
    innerHtmlTotal++;
    const semi = combined.indexOf(";", im.index);
    const stmt = combined.slice(im.index, semi === -1 ? im.index + 200 : semi);
    if (/code|selections|caseCode|selection/i.test(stmt)) innerHtmlViolations++;
  }
  const remoteScripts = scripts.filter((s) => s.remote).map((s) => s.src);
  const result = {
    label,
    page: pageFile,
    inlineScripts: inlineCount,
    scriptsAudited: scripts.map((s) => s.src),
    remoteScripts,
    network: Object.assign({}, network, { total: Object.values(network).reduce((a, b) => a + b, 0) }),
    storage: Object.assign({}, storage, { total: Object.values(storage).reduce((a, b) => a + b, 0) }),
    logArgs: { callsChecked: logCalls.length, violations: logViolations, calls: logCalls },
    clipboard: { writeText: clipTotal, insideClickHandler: clipInside, outsideClickHandler: clipOutside },
    innerHTML: { assignments: innerHtmlTotal, withCodeOrSelections: innerHtmlViolations },
    rawHasWriteText: /clipboard\s*\.\s*writeText/.test(combinedRaw)
  };
  result.pass =
    result.network.total === 0 &&
    result.storage.total === 0 &&
    result.logArgs.violations === 0 &&
    result.clipboard.outsideClickHandler === 0 &&
    result.clipboard.writeText === 1 &&
    result.innerHTML.withCodeOrSelections === 0 &&
    result.remoteScripts.length === 0;
  return result;
}

const ko = auditPage("index.html", "KO");
const en = auditPage("en.html", "EN");
const out = {
  audit: "ca-apostille-precheck static audit (4 forbidden pattern groups)",
  ko,
  en,
  pass: ko.pass && en.pass
};
console.log(JSON.stringify(out, null, 2));
if (!out.pass) {
  console.error("STATIC AUDIT FAILED");
  process.exit(1);
}
console.log("STATIC AUDIT PASSED: all forbidden patterns are 0 for KO and EN");
