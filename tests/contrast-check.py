"""CA apostille pre-check — colour contrast check (WCAG 2.2 AA targets).

Run: python3 products/ca-apostille-precheck/tests/contrast-check.py

The page is intentionally small and uses a fixed palette from style.css, so each
text/background pair in use is listed here with the requirement it must meet:
4.5:1 for normal text, 3:1 for the focus indicator (non-text contrast).
Exit code 1 on any failure.
"""
import sys

PAIRS = [
    # name, foreground, background, required ratio
    ("body text on paper", "#3c4a43", "#f7f7f3", 4.5),
    ("body text on white", "#3c4a43", "#ffffff", 4.5),
    ("body text on alt section", "#3c4a43", "#eef2ee", 4.5),
    ("muted text on white", "#5b6a62", "#ffffff", 4.5),
    ("muted text on paper", "#5b6a62", "#f7f7f3", 4.5),
    ("muted text on alt section", "#5b6a62", "#eef2ee", 4.5),
    ("heading ink on white", "#17251f", "#ffffff", 4.5),
    ("white on primary button", "#ffffff", "#14563f", 4.5),
    ("white on primary button hover", "#ffffff", "#0f4231", 4.5),
    ("link green on white", "#14563f", "#ffffff", 4.5),
    ("green on green-soft", "#14563f", "#e4efe8", 4.5),
    ("gold eyebrow on paper", "#8a5a12", "#f7f7f3", 4.5),
    ("result tag A", "#0f4231", "#e4efe8", 4.5),
    ("result tag B", "#6b4508", "#fbf3e4", 4.5),
    ("result tag C", "#8f2f1e", "#fbeeea", 4.5),
    ("build bar text", "#5c3f0d", "#fbf3e4", 4.5),
    ("notice text", "#24404f", "#e9f1f6", 4.5),
    ("footer text", "#d3ddd7", "#10231c", 4.5),
    ("footer muted text", "#a9bdb1", "#10231c", 4.5),
    ("option label text", "#3c4a43", "#fcfcfb", 4.5),
    ("invalid field text", "#8f2f1e", "#fbeeea", 4.5),
    ("disabled button text", "#5d6a63", "#e7ebe8", 4.5),
    ("placeholder text", "#6b4508", "#fff3cd", 4.5),
    ("price emphasis", "#14563f", "#e4efe8", 4.5),
    ("focus ring on white", "#b06a14", "#ffffff", 3.0),
    ("focus ring on paper", "#b06a14", "#f7f7f3", 3.0),
]


def luminance(hex_color):
    h = hex_color.lstrip("#")
    channels = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]

    def linear(c):
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = [linear(c) for c in channels]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    la, lb = luminance(a), luminance(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


def main():
    failures = 0
    for name, fg, bg, need in PAIRS:
        r = ratio(fg, bg)
        good = r + 1e-9 >= need
        if not good:
            failures += 1
        print(f"{'OK  ' if good else 'FAIL'} {name}: {r:.2f}:1 (need {need}:1)")
    print(f"\n{len(PAIRS)} pairs checked, {failures} failed")
    if failures:
        return 1
    print("All colour pairs meet the WCAG 2.2 AA target (no certification claimed).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
