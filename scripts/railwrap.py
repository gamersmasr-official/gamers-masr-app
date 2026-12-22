#!/usr/bin/env python3
"""On phones, wrap the newest-programs rail instead of scrolling it.

At 390px the rail holds exactly two cards, so the auto-advance scroll always
left one card half off the edge. Wrapping into two columns shows every card
whole and stops the auto-advance (it bails when nothing overflows).
Idempotent.
"""
import io

PATH = "index.html"
MARK = "pgrailwrap"
CSS = """<style id="pgrailwrap">
@media (max-width:700px){
.mzrail{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important;overflow-x:visible!important;overflow-y:visible!important;scroll-snap-type:none!important;padding-bottom:0!important}
.mzrail>*{width:auto!important;flex:none!important;min-width:0!important;max-width:100%!important;scroll-snap-align:none!important}
}
</style>
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("rail wrap: already applied")
else:
    i = s.rfind("</head>")
    if i < 0:
        raise SystemExit("rail wrap: no </head> found")
    io.open(PATH, "w", encoding="utf-8").write(s[:i] + CSS + s[i:])
    print("rail wrap: style added")
