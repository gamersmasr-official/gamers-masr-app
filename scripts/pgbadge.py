#!/usr/bin/env python3
"""Put the catalog card badge on its own line under the program name.

Long program names used to run under the badge chip (مجاني / مدفوع), which
looked like the badge was sitting on top of the name. This appends one small
style block that stacks the card head vertically, name first then badge.
Idempotent: does nothing once the block is in the file.
"""
import io

PATH = "index.html"
MARK = "pgbadgefix"
CSS = """<style id="pgbadgefix">
.pgc .pgh{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:6px!important;flex-wrap:nowrap!important}
.pgc .pgn{flex:none!important;width:100%!important;min-width:0!important}
.pgc .pgb{flex:none!important;align-self:flex-start!important;margin:0!important;order:2!important}
</style>
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("catalog badge: already applied")
else:
    i = s.rfind("</head>")
    if i < 0:
        raise SystemExit("catalog badge: no </head> found")
    io.open(PATH, "w", encoding="utf-8").write(s[:i] + CSS + s[i:])
    print("catalog badge: style added")
