#!/usr/bin/env python3
"""Rebuild the static data snapshot (data/posts.json, data/posts_img.json,
data/mods.json, data/mods_img.json) straight from Firestore.

Runs inside the existing Notify GitHub Action with the GCP access token that
Workload Identity Federation hands it, so nothing is stored as a secret.

Default mode is incremental: it asks Firestore only for documents created after
the newest entry already in the snapshot (a couple of reads per run). With
FULL=1 it walks every document, which also drops entries that were deleted
upstream; the workflow does that once a day.

The output keeps the format the app already reads: newest first, and cover
images downscaled to 320px wide as JPEG data URLs of at most 15000 base64
characters. Existing image entries are reused untouched.

Nothing is published until it has been reviewed: data/review.json lists the
ids cleared for publishing, per collection ("posts", "mods"). An entry that is
not on its list is held back from the snapshot, so it never reaches the app.
If that file is missing or unreadable the gate holds everything back and the
previous snapshot is left in place.
"""
import base64
import io
import json
import os
import re
import sys
import urllib.request

from PIL import Image

PROJECT = "gamers-masr-app"
FS = "https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents" % PROJECT
TOKEN = os.environ.get("GCP_ACCESS_TOKEN", "")
FULL = os.environ.get("FULL", "") not in ("", "0", "false", "False")

REVIEW = "data/review.json"
PINS = "data/pins.json"
HERO_N = 6
HERO_CAP = 60000

COLLECTIONS = {
    "posts": {
        "data": "data/posts.json",
        "imgs": "data/posts_img.json",
        "fields": ("id", "title", "body", "tag", "yt", "createdAt"),
    },
    "mods": {
        "data": "data/mods.json",
        "imgs": "data/mods_img.json",
        "fields": ("id", "title", "game", "desc", "link", "license", "kind", "createdAt"),
    },
}


def req(path, payload=None):
    url = FS + path
    data = None
    headers = {"Authorization": "Bearer " + TOKEN}
    if payload is not None:
        data = json.dumps(payload).encode()
        headers["Content-Type"] = "application/json"
    r = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(r, timeout=60) as resp:
        return json.load(resp)


def val(v):
    """Unwrap a Firestore value object into a plain Python value."""
    if not isinstance(v, dict) or not v:
        return ""
    k = list(v)[0]
    x = v[k]
    if k == "arrayValue":
        return [val(i) for i in x.get("values", [])]
    if k == "mapValue":
        return {f: val(g) for f, g in x.get("fields", {}).items()}
    if k == "nullValue":
        return ""
    return x


def doc_entry(doc, fields):
    doc_id = doc["name"].rsplit("/", 1)[1]
    raw = {k: val(v) for k, v in doc.get("fields", {}).items()}
    entry = {"id": doc_id}
    for f in fields:
        if f == "id":
            continue
        entry[f] = raw.get(f, "")
    return entry, raw


def body_img(html):
    """First usable image inside a post body.

    Posts from the pipeline often carry their cover inside the body HTML
    instead of an img field, which left their cards as a bare gradient in the
    feed. Take the first real image from the body so the card shows a picture.
    The post document itself is never changed.
    """
    for m in re.finditer(r'<img[^>]+src="([^"]+)"', html or "", re.I):
        src = m.group(1).replace("&amp;", "&")
        if src.startswith("http") and not src.lower().endswith(".gif"):
            return src
    return ""


def list_all(col):
    docs, token = [], ""
    while True:
        q = "/%s?pageSize=300%s" % (col, "&pageToken=" + token if token else "")
        r = req(q)
        docs += r.get("documents", [])
        token = r.get("nextPageToken", "")
        if not token:
            return docs


def newer_than(col, ts):
    q = {
        "structuredQuery": {
            "from": [{"collectionId": col}],
            "where": {
                "fieldFilter": {
                    "field": {"fieldPath": "createdAt"},
                    "op": "GREATER_THAN",
                    "value": {"timestampValue": ts},
                }
            },
            "orderBy": [{"field": {"fieldPath": "createdAt"}, "direction": "DESCENDING"}],
        }
    }
    out = []
    for item in req(":runQuery", q):
        if "document" in item:
            out.append(item["document"])
    return out


def downscale(src, maxw=320, cap=15000):
    # A document may store the cover as bare base64 with no data-URI prefix (the
    # poster bot did that on 8 Dec 2026), and a couple store an http(s) URL.
    # Normalise the first so one bad document cannot break the whole build, and
    # skip the second instead of trying to decode a URL as base64.
    if not src.startswith("data:"):
        if src.startswith("http://") or src.startswith("https://"):
            return None
        src = "data:image/jpeg;base64," + src
    raw = base64.b64decode(src.split(",", 1)[1])
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = im.size
    if w > maxw:
        im = im.resize((maxw, int(h * maxw * 1.0 / w)), Image.LANCZOS)
    b = ""
    for q in list(range(78, 26, -6)) + [25, 20]:
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=q, optimize=True)
        b = base64.b64encode(buf.getvalue()).decode()
        if len(b) <= cap:
            break
    return "data:image/jpeg;base64," + b


def img_width(val):
    try:
        raw = base64.b64decode(val.split(",", 1)[1])
        return Image.open(io.BytesIO(raw)).size[0]
    except Exception:
        return 0


def load(path, default):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return default


def approved(col):
    """Ids the review gate has cleared for publishing in this collection."""
    rv = load(REVIEW, None)
    if not isinstance(rv, dict):
        print(
            "snapshot: review gate: %s missing or unreadable, holding everything back" % REVIEW,
            file=sys.stderr,
        )
        return set()
    return {str(x) for x in (rv.get(col) or [])}


def save(path, obj):
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(json.dumps(obj, ensure_ascii=False) + "\n")


def main():
    if not TOKEN:
        print("snapshot: missing GCP_ACCESS_TOKEN", file=sys.stderr)
        return 1

    # A collection that fits in one page (list_all pages at 300) costs a single
    # request to walk, so rebuild it in full on every run. The createdAt
    # GREATER_THAN shortcut silently returned nothing on 30 Dec 2026 and a new
    # post stayed out of the snapshot for four runs; a full walk cannot miss it
    # and also carries edits and deletions through.
    full_mode = FULL
    if not full_mode:
        full_mode = all(len(load(cfg["data"], [])) < 300 for cfg in COLLECTIONS.values())

    changed = False
    for col, cfg in COLLECTIONS.items():
        entries = load(cfg["data"], [])
        before = json.dumps(entries, ensure_ascii=False)
        imgs = load(cfg["imgs"], {})
        known = {e["id"] for e in entries}
        ok = approved(col)

        if full_mode or not entries:
            docs = list_all(col)
            mode = "full"
        else:
            newest = max((str(e.get("createdAt") or "") for e in entries), default="")
            docs = newer_than(col, newest) if newest else list_all(col)
            mode = "incremental"

        print("snapshot: %s %s: %d docs from Firestore, %d already in the snapshot" % (col, mode, len(docs), len(known)))
        fresh = []
        rawimg = {}
        for doc in docs:
            entry, raw = doc_entry(doc, cfg["fields"])
            if col == "posts" and not raw.get("img"):
                raw["img"] = body_img(entry.get("body") or "")
            if entry["id"] in known and not full_mode:
                continue
            fresh.append(entry)
            src = raw.get("img", "")
            if src:
                rawimg[entry["id"]] = src
            if src and not imgs.get(entry["id"]) and entry["id"] in ok:
                small = downscale(src)
                if small:
                    imgs[entry["id"]] = small

        if mode == "full":
            keep = {e["id"] for e in fresh}
            merged = fresh
            imgs = {k: v for k, v in imgs.items() if k in keep}
        else:
            merged = fresh + entries
        merged.sort(key=lambda e: str(e.get("createdAt") or ""), reverse=True)

        held = [e["id"] for e in merged if e["id"] not in ok]
        if held:
            print("snapshot: %s review gate holds back %d: %s" % (col, len(held), ", ".join(held)))
            merged = [e for e in merged if e["id"] in ok]
            imgs = {k: v for k, v in imgs.items() if k in ok}

        pins = (load(PINS, {}) or {}).get(col) or []
        order = {str(pid): i + 1 for i, pid in enumerate(pins)}
        for e in merged:
            if order.get(e["id"]):
                e["pinned"] = order[e["id"]]
            else:
                e.pop("pinned", None)

        # The home carousel shows the first six posts full width, so keep a 720px
        # version for those and the small 320px one for every other card.
        if col == "posts":
            # Same order the home feed uses: pinned first (by pin number), then
            # newest first, so the six carousel slides are the six we enlarge.
            feed = sorted(merged, key=lambda e: e.get("pinned") or 999)
            for e in feed[:HERO_N]:
                src = rawimg.get(e["id"])
                if not src:
                    continue
                cur = imgs.get(e["id"])
                if cur and img_width(cur) >= 700:
                    continue
                big = downscale(src, 720, HERO_CAP)
                if big:
                    imgs[e["id"]] = big

        if not merged:
            print("snapshot: %s has no documents, left alone" % col)
            continue

        if json.dumps(merged, ensure_ascii=False) != before:
            save(cfg["data"], merged)
            changed = True
            print("snapshot: %s %s -> %d entries" % (col, mode, len(merged)))
        if json.dumps(imgs, ensure_ascii=False) != json.dumps(load(cfg["imgs"], {}), ensure_ascii=False):
            save(cfg["imgs"], imgs)
            changed = True
            print("snapshot: %s images -> %d" % (col, len(imgs)))

    print("snapshot: changed=%s" % ("yes" if changed else "no"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
