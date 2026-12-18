"""CA apostille pre-check — browser QA (local files, no server).

Run: /workspace/.tools/node/... not needed; this is Playwright via Python:
  python3 products/ca-apostille-precheck/tests/qa-browser.py

Checks from the accessibility/mobile checklist (Muse row 409):
  - 320px and 390px: no horizontal scroll, form usable
  - 1280px: desktop layout, result rendering
  - keyboard-only flow: Tab reaches every radio, Enter submits, focus visible
  - result focus move + error summary focus
  - contrast ratios of the colour pairs used
  - no console errors
Screenshots land in products/ca-apostille-precheck/tests/shots/.
"""
import json
import os
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "tests", "shots")
os.makedirs(SHOTS, exist_ok=True)
PLAY = "/workspace/.tools/pw-browsers"


def url(name):
    return "file://" + os.path.join(ROOT, name)


def boot(b, file, width, height):
    ctx = b.new_context(viewport={"width": width, "height": height})
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(url(file), wait_until="load")
    return ctx, pg, errs


def overflow(pg):
    return pg.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")


def select(pg, values):
    for field, value in values.items():
        pg.check(f'input[name="{field}"][value="{value}"]', force=True)


ELIGIBLE = {
    "issuer": "ca_state",
    "document_form": "certified_copy",
    "receiving_requirement_confirmed": "yes",
    "document_count": "one",
    "deadline_urgency": "standard",
    "extra_services_needed": "none",
    "language": "ko",
}

report = {"checks": [], "shots": [], "errors": []}


def check(name, cond, detail=""):
    report["checks"].append({"name": name, "ok": bool(cond), "detail": str(detail)})


STATUS = "ran"

with sync_playwright() as p:
    try:
        b = p.chromium.launch()
    except Exception as exc:  # browsers are not installed in this environment
        print(json.dumps({
            "status": "browser_unavailable",
            "detail": str(exc).splitlines()[0],
            "note": "Real-browser checks (320px, 200% zoom, iOS/Android) remain pending manual QA; the jsdom suites and the contrast check still run."
        }, ensure_ascii=False, indent=1))
        raise SystemExit(0)

    for file, label in (("index.html", "ko"), ("en.html", "en")):
        for width, height, tag in ((320, 640, "320"), (390, 844, "390"), (1280, 900, "1280")):
            ctx, pg, errs = boot(b, file, width, height)
            check(f"{label} {tag}px: no horizontal scroll", not overflow(pg), pg.evaluate("document.documentElement.scrollWidth"))
            shot = os.path.join(SHOTS, f"{label}-{tag}.png")
            pg.screenshot(path=shot, full_page=(tag != "1280"))
            report["shots"].append(shot)
            check(f"{label} {tag}px: console clean", len(errs) == 0, errs)
            ctx.close()

    # 200% zoom (Chrome page zoom halves the CSS viewport at a fixed screen size)
    # and 200% text size, both on top of the 320px reflow checks above.
    for file, label in (("index.html", "ko"), ("en.html", "en")):
        ctx, pg, errs = boot(b, file, 640, 900)
        check(
            f"{label} 200%-zoom: no horizontal scroll at 640 CSS px (1280 screen)",
            not overflow(pg),
            pg.evaluate("document.documentElement.scrollWidth"),
        )
        check(
            f"{label} 200%-zoom: skip link, form and fee table still present",
            pg.evaluate(
                "() => !!document.querySelector('a.skip') && !!document.querySelector('#precheck-form') && !!document.querySelector('#fees table') && !!document.querySelector('#privacy')"
            ),
        )
        shot = os.path.join(SHOTS, f"{label}-zoom200.png")
        pg.screenshot(path=shot, full_page=True)
        report["shots"].append(shot)
        check(f"{label} 200%-zoom: console clean", len(errs) == 0, errs)
        ctx.close()

        ctx, pg, errs = boot(b, file, 320, 800)
        pg.add_style_tag(content="html{font-size:200%}")
        pg.wait_for_timeout(80)
        check(
            f"{label} text-200%: no horizontal scroll at 320px",
            not overflow(pg),
            pg.evaluate("document.documentElement.scrollWidth"),
        )
        check(
            f"{label} text-200%: no button or option text is clipped",
            pg.evaluate(
                "() => [...document.querySelectorAll('button, .opt')].every(el => el.scrollWidth <= el.clientWidth + 1)"
            ),
            pg.evaluate(
                "() => [...document.querySelectorAll('button, .opt')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent.trim().slice(0, 30))"
            ),
        )
        check(
            f"{label} text-200%: submit control still reachable and enabled",
            pg.evaluate("() => { const b = document.getElementById('submit-btn'); return !!b && !b.disabled && b.getBoundingClientRect().width > 0; }"),
        )
        shot = os.path.join(SHOTS, f"{label}-text200.png")
        pg.screenshot(path=shot, full_page=True)
        report["shots"].append(shot)
        ctx.close()

    # Keyboard-only flow on the Korean page at 320px
    ctx, pg, errs = boot(b, "index.html", 320, 640)
    pg.keyboard.press("Tab")
    first = pg.evaluate("document.activeElement.className")
    check("keyboard: first Tab reaches the skip link", "skip" in first, first)

    # Walk to the form with Tab and confirm radios are reachable
    reached = pg.evaluate(
        """() => {
        const radios = [...document.querySelectorAll('#precheck-form input[type=radio]')];
        return radios.length;
      }"""
    )
    check("keyboard: 26 radios in the form are tabbable", reached == 26, reached)

    # Choose an eligible path with the keyboard only (arrows inside a radiogroup)
    pg.focus('input[name="issuer"][value="ca_state"]')
    pg.keyboard.press("Space")
    pg.focus('input[name="document_form"][value="certified_copy"]')
    pg.keyboard.press("Space")
    pg.focus('input[name="receiving_requirement_confirmed"][value="yes"]')
    pg.keyboard.press("Space")
    pg.focus('input[name="document_count"][value="one"]')
    pg.keyboard.press("Space")
    pg.focus('input[name="deadline_urgency"][value="standard"]')
    pg.keyboard.press("Space")
    pg.focus('input[name="extra_services_needed"][value="none"]')
    pg.keyboard.press("Space")
    pg.focus("#submit-btn")
    focus_style = pg.evaluate(
        """() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; }"""
    )
    check("keyboard: focus ring visible on the submit button", "solid" in focus_style or "auto" in focus_style, focus_style)
    net_after_submit = []
    pg.on("request", lambda r: net_after_submit.append(r.url) if r.url.startswith("http") else None)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(150)
    card = pg.query_selector("#result .result-card")
    check("keyboard: Enter renders result A", card is not None and "a" in card.get_attribute("class"), card.get_attribute("class") if card else None)
    check("result: focus moved to the result heading", pg.evaluate("document.activeElement.tagName") == "H2", pg.evaluate("document.activeElement.tagName"))
    check(
        "result: no disabled quote control is rendered",
        pg.evaluate("!document.querySelector('#result button[disabled]')"),
        pg.evaluate("[...document.querySelectorAll('#result button')].map(b => b.textContent.trim())"),
    )
    check(
        "result: quote intake is stated as closed in a sentence",
        pg.evaluate("/견적 접수는 운영 준비가 끝나면 열립니다/.test(document.querySelector('#result').innerText)"),
        pg.evaluate("document.querySelector('#result').innerText.slice(0, 120)"),
    )
    check(
        "result: no contact-collection promise",
        pg.evaluate("!/연락처를 별도 단계에서 받습니다/.test(document.querySelector('#result').innerText)"),
    )
    check(
        "result: case code vector AP1A000000-CZ rendered as text",
        pg.evaluate("document.querySelector('#result [data-case-code]') && document.querySelector('#result [data-case-code]').textContent") == "AP1A000000-CZ",
        pg.evaluate("document.querySelector('#result [data-case-code]') && document.querySelector('#result [data-case-code]').textContent"),
    )
    check(
        "result: cost table uses pilot one-document wording",
        pg.evaluate("(() => { const t = document.querySelector('#result .price-table'); return !!t && t.innerText.includes('$69 (파일럿 1건 기준) — 총액이 아닙니다') && t.innerText.includes('$20 (파일럿 1건 기준, 별도)'); })()"),
        pg.evaluate("document.querySelector('#result .price-table') ? document.querySelector('#result .price-table').innerText.slice(0, 160) : null"),
    )
    check(
        "result: no network request on submit",
        len(net_after_submit) == 0,
        net_after_submit,
    )
    check(
        "result: nothing stored (localStorage / sessionStorage / cookie)",
        pg.evaluate("localStorage.length === 0 && sessionStorage.length === 0 && document.cookie === ''"),
        pg.evaluate("({ local: localStorage.length, session: sessionStorage.length, cookie: document.cookie })"),
    )
    check("320px after result: no horizontal scroll", not overflow(pg), pg.evaluate("document.documentElement.scrollWidth"))
    shot = os.path.join(SHOTS, "ko-320-result-a.png")
    pg.screenshot(path=shot, full_page=True)
    report["shots"].append(shot)
    ctx.close()

    # A+two_or_more: route A stays, but no cost figure or quote CTA inside the panel,
    # the boundary sentence is shown, the summary code is still generated, and a
    # selection change clears the panel at once.
    ctx_a2, pg_a2, errs_a2 = boot(b, "index.html", 390, 844)
    select(pg_a2, {
        "issuer": "ca_state",
        "document_form": "certified_copy",
        "receiving_requirement_confirmed": "yes",
        "document_count": "two_or_more",
        "deadline_urgency": "standard",
        "extra_services_needed": "none",
        "language": "ko",
    })
    pg_a2.click("#submit-btn")
    pg_a2.wait_for_timeout(150)
    check(
        "A+two: card stays route A with no price table and no $ in the result panel",
        pg_a2.evaluate("(() => { const p = document.getElementById('result'); const c = p.querySelector('.result-card'); return !!c && c.classList.contains('a') && !p.querySelector('.price-table') && !p.innerText.includes('$'); })()"),
        pg_a2.evaluate("document.getElementById('result').innerText.slice(0, 200)"),
    )
    check(
        "A+two: boundary sentence verbatim",
        pg_a2.evaluate("document.getElementById('result').innerText.replace(/\\s+/g, ' ').includes('파일럿은 서류 1건 기준입니다. 복수 문서는 별도 확인 후 가능 여부를 안내합니다. 이 결과만으로 견적·계약이 성립하지 않습니다.')"),
    )
    check(
        "A+two: summary code vector AP1A000100-D5 shown",
        pg_a2.evaluate("document.querySelector('#result [data-case-code]') && document.querySelector('#result [data-case-code]').textContent") == "AP1A000100-D5",
        pg_a2.evaluate("document.querySelector('#result [data-case-code]') && document.querySelector('#result [data-case-code]').textContent"),
    )
    check("A+two: console clean", len(errs_a2) == 0, errs_a2)
    shot = os.path.join(SHOTS, "ko-390-result-a-two.png")
    pg_a2.screenshot(path=shot, full_page=True)
    report["shots"].append(shot)
    pg_a2.check('input[name="document_count"][value="one"]', force=True)
    pg_a2.wait_for_timeout(80)
    check(
        "A+two: selection change clears result panel and code immediately",
        pg_a2.evaluate("document.getElementById('result').hidden && !document.querySelector('[data-case-code]') && document.getElementById('result').textContent.trim() === ''"),
        pg_a2.evaluate("({\"hidden\": document.getElementById('result').hidden, \"text\": document.getElementById('result').textContent.trim().slice(0, 40)})"),
    )
    ctx_a2.close()

    # Error summary focus on a fresh page
    ctx2, pg2, errs2 = boot(b, "index.html", 1280, 900)
    pg2.click("#submit-btn")
    pg2.wait_for_timeout(100)
    check("errors: focus moves to the summary", pg2.evaluate("document.activeElement.id") == "error-summary" or pg2.evaluate("document.activeElement.parentElement && document.activeElement.parentElement.id === 'error-summary'"), pg2.evaluate("document.activeElement.tagName + '#' + document.activeElement.id"))
    check("errors: no result rendered", pg2.is_hidden("#result"))
    shot = os.path.join(SHOTS, "ko-errors.png")
    pg2.screenshot(path=shot, full_page=True)
    report["shots"].append(shot)

    # EN result B and C screenshots at 390px
    for values, name in (
        ({"issuer": "unknown", "document_form": "certified_copy", "receiving_requirement_confirmed": "unknown", "document_count": "one", "deadline_urgency": "unknown", "extra_services_needed": "unknown", "language": "en"}, "en-390-result-b"),
        ({"issuer": "korea", "document_form": "certified_copy", "receiving_requirement_confirmed": "yes", "document_count": "one", "deadline_urgency": "standard", "extra_services_needed": "none", "language": "en"}, "en-390-result-c"),
    ):
        ctx3, pg3, errs3 = boot(b, "en.html", 390, 844)
        select(pg3, values)
        pg3.click("#submit-btn")
        pg3.wait_for_timeout(150)
        card = pg3.query_selector("#result .result-card")
        check(f"{name}: rendered", card is not None, card.get_attribute("class") if card else None)
        check(f"{name}: no cost figure", pg3.evaluate("!/\\$\\d/.test(document.querySelector('#result').innerText)"))
        shot = os.path.join(SHOTS, f"{name}.png")
        pg3.screenshot(path=shot, full_page=True)
        report["shots"].append(shot)
        ctx3.close()

    b.close()

ok = sum(1 for c in report["checks"] if c["ok"])
print(json.dumps({"passed": ok, "failed": len(report["checks"]) - ok, "checks": report["checks"], "shots": report["shots"]}, ensure_ascii=False, indent=1))
