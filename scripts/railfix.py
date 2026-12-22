#!/usr/bin/env python3
"""Stop the «أحدث البرامج» rail from cutting cards at the edges.

The rail is a horizontal scroller with fixed 220px cards, so whichever card
lands on the boundary is sliced in half. This makes the cards divide the rail
exactly: three per view on wide screens, two on phones, with snap points, so a
card is never clipped at the page edge.
Idempotent: does nothing once the block is in the file.
"""
import io

PATH = "index.html"
MARK = "pgrailfix"
CSS = """<style id="pgrailfix">
.mzrail{scroll-snap-type:x mandatory!important}
.mzrail>.pgc{width:calc((100% - 16px)/3)!important;flex:0 0 calc((100% - 16px)/3)!important;min-width:0!important;scroll-snap-align:start!important}
@media (max-width:700px){.mzrail>.pgc{width:calc((100% - 8px)/2)!important;flex:0 0 calc((100% - 8px)/2)!important}}
</style>
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("rail fix: already applied")
else:
    i = s.rfind("</head>")
    if i < 0:
        raise SystemExit("rail fix: no </head> found")
    io.open(PATH, "w", encoding="utf-8").write(s[:i] + CSS + s[i:])
    print("rail fix: style added")
