#!/usr/bin/env python3
"""Keep the catalog card footer readable on narrow screens.

On a phone the two action buttons squeeze the developer/store name until it
wraps one letter per line ("M i c r o s o f t"). Let the footer wrap instead
and cut the name with an ellipsis. Idempotent.
"""
import io

PATH = "index.html"
MARK = "pgfootfix"
CSS = """<style id="pgfootfix">
.pgc .pgf{flex-wrap:wrap!important;row-gap:8px!important}
.pgc .pgdev{min-width:0!important;max-width:100%!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
</style>
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("card footer: already applied")
else:
    i = s.rfind("</head>")
    if i < 0:
        raise SystemExit("card footer: no </head> found")
    io.open(PATH, "w", encoding="utf-8").write(s[:i] + CSS + s[i:])
    print("card footer: style added")
