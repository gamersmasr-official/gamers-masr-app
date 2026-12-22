#!/usr/bin/env python3
"""Keep the active tab indicator inside the bottom bar.

The active tab's glow (a 10px box-shadow on the 2px indicator line) bled above
the bar, so the red pill looked like it was poking out of the navigation. This
clips the pill to a rounded shape inside the bar and drops the glow.
Idempotent.
"""
import io

PATH = "index.html"
MARK = "pgnavfix"
CSS = """<style id="pgnavfix">
#n button.on{border-radius:14px!important;overflow:hidden!important}
#n button.on::after{box-shadow:none!important}
#n button.on::before{box-shadow:none!important}
</style>
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("nav fix: already applied")
else:
    i = s.rfind("</head>")
    if i < 0:
        raise SystemExit("nav fix: no </head> found")
    io.open(PATH, "w", encoding="utf-8").write(s[:i] + CSS + s[i:])
    print("nav fix: style added")
