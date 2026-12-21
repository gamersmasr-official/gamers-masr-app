# -*- coding: utf-8 -*-
import json, os, html, re, datetime
BASE="https://gamersmasr-official.github.io/gamers-masr-app/"
posts=json.load(open("data/posts.json",encoding="utf-8"))
try:
    covers=json.load(open("data/covers.json",encoding="utf-8")).get("posts",{})
except Exception:
    covers={}
os.makedirs("p",exist_ok=True)

def esc(s): return html.escape(s or "", quote=True)

def datefmt(ts):
    try:
        d=datetime.datetime.strptime(ts[:19],"%Y-%m-%dT%H:%M:%S")
        return d.strftime("%d/%m/%Y")
    except Exception:
        return ""

TPL="""<!doctype html><html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} | جيمرز مصر</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{canon}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="جيمرز مصر">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{img}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
<link rel="apple-touch-icon" href="../apple-touch-icon.png"><link rel="manifest" href="../manifest.webmanifest">
<script type="application/ld+json">{ld}</script>
<style>
:root{{--bg:#05070d;--card:#0d121c;--bd:rgba(255,255,255,.08);--tx:#eef2fa;--mut:#94a1b8;--red:#ff2e4d;--gold:#ffc861}}
*{{box-sizing:border-box}}
body{{margin:0;background:radial-gradient(900px 520px at 80% -10%,rgba(255,46,77,.16),transparent 60%),var(--bg);color:var(--tx);font-family:"Cairo",Tahoma,sans-serif;line-height:1.9}}
a{{color:var(--gold);text-decoration:none}}
header{{position:sticky;top:0;background:rgba(8,11,18,.9);backdrop-filter:blur(14px);border-bottom:1px solid var(--bd);padding:12px 16px;display:flex;align-items:center;gap:10px;z-index:5}}
header img{{width:38px;height:38px;border-radius:12px}}
header b{{font-size:15px}} header small{{display:block;font-size:9px;letter-spacing:1.4px;color:var(--gold)}}
header .open{{margin-right:auto;background:linear-gradient(135deg,#ff2e4d,#ff6a3d);color:#fff;padding:9px 14px;border-radius:12px;font-size:12.5px;font-weight:800}}
main{{max-width:820px;margin:0 auto;padding:16px 16px 40px}}
.hero{{border-radius:22px;overflow:hidden;border:1px solid var(--bd);background:var(--card);margin-bottom:16px}}
.hero img{{width:100%;display:block;max-height:420px;object-fit:cover}}
.tag{{display:inline-block;background:linear-gradient(135deg,#ff2e4d,#ff6a3d);color:#fff;border-radius:999px;font-size:11px;font-weight:800;padding:4px 12px;margin:14px 0 8px}}
h1{{font-size:26px;line-height:1.5;margin:6px 0 10px;font-weight:900}}
.meta{{color:var(--mut);font-size:12.5px;margin-bottom:18px}}
.body p{{font-size:16px;color:#dbe3f2;margin:0 0 14px}}
.share{{display:flex;gap:8px;flex-wrap:wrap;margin:26px 0 10px}}
.share a,.share button{{background:rgba(255,255,255,.06);border:1px solid var(--bd);color:var(--tx);border-radius:12px;padding:10px 14px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer}}
.more{{display:block;text-align:center;margin-top:24px;background:linear-gradient(135deg,#ff2e4d,#ff6a3d);color:#fff;padding:14px;border-radius:16px;font-weight:800}}
footer{{color:var(--mut);font-size:11.5px;text-align:center;padding:20px}}
</style></head><body>
<header><img src="../icon-192.png" alt=""><div><b>جيمرز مصر</b><small>GAMERS MASR OFFICIAL</small></div><a class="open" href="../">افتح التطبيق</a></header>
<main>
<article>
<div class="hero"><img src="{cover}" alt="{title}" loading="eager"></div>
<span class="tag">{tag}</span>
<h1>{title}</h1>
<div class="meta">{date}</div>
<div class="body">{body}</div>
<div class="share">
<a href="https://wa.me/?text={sharetxt}" target="_blank" rel="noopener">واتساب</a>
<a href="https://t.me/share/url?url={shareurl}&text={sharetxt}" target="_blank" rel="noopener">تيليجرام</a>
<a href="https://twitter.com/intent/tweet?url={shareurl}&text={sharetxt}" target="_blank" rel="noopener">إكس</a>
<a href="https://www.facebook.com/sharer/sharer.php?u={shareurl}" target="_blank" rel="noopener">فيسبوك</a>
<button onclick="navigator.clipboard.writeText('{canon}').then(function(){{this.textContent='اتنسخ'}}.bind(this))">انسخ الرابط</button>
</div>
{blogger}
</article>
<a class="more" href="../">تصفح باقي الأخبار والمودات في التطبيق</a>
</main>
<footer>© جيمرز مصر — كل الحقوق محفوظة</footer>
</body></html>"""

count=0
for p in posts:
    pid=p.get("id")
    if not pid: continue
    title=(p.get("title") or "").strip() or "مقال"
    body_raw=(p.get("body") or "").strip()
    paras=[x.strip() for x in re.split(r"\n{1,}", body_raw) if x.strip()]
    body_html="".join("<p>%s</p>"%esc(x) for x in paras) or "<p></p>"
    desc=re.sub(r"\s+"," ",body_raw)[:180]
    cover_rel=covers.get(pid) or ""
    cover=(BASE+cover_rel) if cover_rel else (BASE+"icon-512.png")
    canon=BASE+"p/%s.html"%pid
    ld=json.dumps({"@context":"https://schema.org","@type":"NewsArticle","headline":title,
                   "image":[cover],"datePublished":p.get("createdAt") or "","inLanguage":"ar",
                   "publisher":{"@type":"Organization","name":"جيمرز مصر"},"mainEntityOfPage":canon},ensure_ascii=False)
    bu=(p.get("body_url") or "").strip()
    blogger=('<a class="more" href="%s" target="_blank" rel="noopener">اقرأ المقال كامل على المدونة</a>'%esc(bu)) if bu else ""
    out=TPL.format(title=esc(title),desc=esc(desc),canon=canon,img=esc(cover),cover=esc(cover),
                   tag=esc(p.get("tag") or "أخبار"),date=esc(datefmt(p.get("createdAt") or "")),
                   body=body_html,ld=ld,sharetxt=esc(title),shareurl=esc(canon),blogger=blogger)
    open("p/%s.html"%pid,"w",encoding="utf-8").write(out)
    count+=1

# sitemap
urls=[BASE]+[BASE+"p/%s.html"%p["id"] for p in posts if p.get("id")]
sm='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
for u in urls: sm+="<url><loc>%s</loc></url>\n"%u
sm+="</urlset>\n"
open("sitemap.xml","w",encoding="utf-8").write(sm)
print("generated",count,"article pages")
