#!/usr/bin/env python3
"""Release botpmxy6k14a335 into the reviewed set (zika: botpm posts publish without review)."""
import io, json

PID = "botpmxy6k14a335"
PATH = "data/review.json"
d = json.load(io.open(PATH, encoding="utf-8"))
posts = d.setdefault("posts", [])
if PID in posts:
    print("already in review.json")
else:
    posts.insert(0, PID)
    io.open(PATH, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, indent=1) + "\n")
    print("added %s; posts=%d" % (PID, len(posts)))
