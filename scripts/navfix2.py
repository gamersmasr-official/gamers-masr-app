#!/usr/bin/env python3
"""Lift the active tab pill off the top edge of the bottom bar.

The pill still sat flush against the bar's top edge, so it read as if it was
poking out of the navigation. Inset it a few pixels so it clearly lives inside
the bar. Idempotent.
"""
import io

PATH = "index.html"
MARK = "pgnavfix2"
CSS = """<style id="pgnavfix2">
#n button.on{margin-top:7px!important;margin-bottom:6px!important;border-radius:12px!important}
</style>
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("nav fix 2: already applied")
else:
    i = s.rfind("</head>")
    if i < 0:
        raise SystemExit("nav fix 2: no </head> found")
    io.open(PATH, "w", encoding="utf-8").write(s[:i] + CSS + s[i:])
    print("nav fix 2: style added")
