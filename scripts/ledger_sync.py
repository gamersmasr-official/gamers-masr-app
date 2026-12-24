#!/usr/bin/env python3
"""Keep data/bot_ids.json complete.

Every post the pipeline creates is recorded in the ledger automatically, so a
new episode never has to be added by hand. Runs in the Notify action right
after the push notifications, with the same Firestore access token.
"""
import json
import os
import sys
import urllib.request

PROJECT = "gamers-masr-app"
FS = "https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents" % PROJECT
TOKEN = os.environ.get("GCP_ACCESS_TOKEN", "")
LEDGER = "data/bot_ids.json"
PREFIX = ("botpm", "botm")
PAGE = 300


def list_posts():
    """Every document in the posts collection."""
    out, token = [], ""
    while True:
        url = FS + "/posts?pageSize=%d" % PAGE
        if token:
            url += "&pageToken=" + token
        r = urllib.request.Request(url, headers={"Authorization": "Bearer " + TOKEN})
        with urllib.request.urlopen(r, timeout=60) as resp:
            data = json.load(resp)
        out += data.get("documents") or []
        token = data.get("nextPageToken") or ""
        if not token:
            return out


def main():
    if not TOKEN:
        print("ledger: missing GCP_ACCESS_TOKEN", file=sys.stderr)
        return 1
    try:
        with open(LEDGER, encoding="utf-8") as fh:
            ledger = json.load(fh)
    except (OSError, ValueError):
        print("ledger: %s missing or unreadable, left alone" % LEDGER, file=sys.stderr)
        return 1
    if not isinstance(ledger, dict):
        print("ledger: %s is not an object, left alone" % LEDGER, file=sys.stderr)
        return 1
    ids = [str(x) for x in (ledger.get("bot_post_ids") or [])]
    seen = set(ids)
    add = []
    for doc in list_posts():
        pid = (doc.get("name") or "").rsplit("/", 1)[-1]
        if pid.startswith(PREFIX) and pid not in seen:
            seen.add(pid)
            add.append(pid)
    if not add:
        print("ledger: %d ids, nothing new" % len(ids))
        return 0
    ledger["bot_post_ids"] = add + ids
    with open(LEDGER, "w", encoding="utf-8") as fh:
        fh.write(json.dumps(ledger, ensure_ascii=False) + "\n")
    print("ledger: %d ids, +%d new" % (len(ids) + len(add), len(add)))
    return 0


sys.exit(main())
