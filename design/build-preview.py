#!/usr/bin/env python3
"""design/preview.src.html -> design/preview.html (bitta mustaqil fayl).
Ikonkalar, tokenlar, logo va mahsulot rasmlari ichiga joylanadi.
Ishga tushirish: python3 design/build-preview.py"""
import base64, io, re, pathlib
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / "design"
SVG_OPEN = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'

# Lucide uslubidagi umumiy ikonkalar (ilovada lucide-react ishlatiladi)
GENERIC = {
    "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    "moon": '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z"/>',
    "check": '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    "pencil": '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    "x": '<path d="M18 6 6 18M6 6l12 12"/>',
    "phone": '<path d="M21 16.4v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 3.7 2 2 0 0 1 3.1 1.5h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L7.1 9.4a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
    "arrow-right": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    "more": '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    "layout": '<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5" rx="2"/><rect x="13.5" y="11" width="7.5" height="10" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>',
    "printer": '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
}
FLAVOR = {"granat": "--juice-granat", "apelsin": "--juice-apelsin", "olcha": "--juice-olcha",
          "shaftoli": "--juice-shaftoli", "olma": "--juice-olma", "multifrukt": "--juice-multifrukt"}

def icon(name: str) -> str:
    p = D / "icons" / f"{name}.svg"
    if p.exists():
        return p.read_text().strip()
    return SVG_OPEN + GENERIC[name] + "</svg>"

_img_cache: dict[str, str] = {}
def img(slug: str, size: int = 220) -> str:
    if slug not in _img_cache:
        src = next((ROOT / "assets/products" / slug).glob("*front*"))
        im = Image.open(src).convert("RGB")
        w, h = im.size
        im = im.crop((int(w * .2), int(h * .04), int(w * .8), int(h * .96)))
        im.thumbnail((size, size))
        buf = io.BytesIO(); im.save(buf, "WEBP", quality=80)
        _img_cache[slug] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
    return _img_cache[slug]

def logo() -> str:
    im = Image.open(ROOT / "assets/brand/barff-logo-white.png")
    im = im.crop(im.getbbox()); im.thumbnail((360, 360))
    buf = io.BytesIO(); im.save(buf, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

def prod(m):
    slug, name, price, *qty = m.group(1).split(":")
    action = (f'<div class="stepper"><span>−</span><b>{qty[0]}</b><span>+</span></div>' if qty
              else f'<div class="add">{icon("plus")}</div>')
    tag = '<span class="tag">Kam qoldi</span>' if slug == "olcha" else ""
    return (f'<div class="prod" style="--c:var({FLAVOR[slug]})">{tag}<div class="img"><img src="{img(slug)}" alt=""></div>'
            f'<div class="b"><h4>{name}</h4><div class="meta">1 L · yashikda 12 dona</div>'
            f'<div class="pr"><div class="price">{price}<small>so\'m / yashik</small></div>{action}</div></div></div>')

def oc(m):
    st, no, dealer, qty, total, pay = m.group(1).split(":")
    pay_style = {"Naqd": "pay-cash", "Qarz": "pay-credit", "To'langan": "pay-paid", "O'tkazma": "pay-credit", "Kamomad": "st-issue"}[pay]
    return (f'<div class="oc" style="--sc:var(--st-{st})"><div class="h">#{no}<span>12:00–15:00</span></div>'
            f'<div class="d">{dealer}</div><div class="m">{icon("juice-crate")}{qty}</div>'
            f'<div class="f"><b>{total}</b><span class="mini" style="background:var(--{pay_style}-bg);color:var(--{pay_style})">{pay}</span></div></div>')

def pl(m):
    slug, name, meta, loc, q, state = m.group(1).split(":")
    return (f'<div class="pl {state}" style="--c:var({FLAVOR[slug]})"><div class="im"><img src="{img(slug, 140)}" alt=""></div>'
            f'<div class="nm"><b>{name}</b><small>{meta}</small></div><span class="loc">{loc}</span>'
            f'<div class="q">{q}<small>yashik</small></div><div class="chk">{icon("x" if state == "issue" else "check")}</div></div>')

def main():
    html = (D / "preview.src.html").read_text()
    tokens = (D / "tokens.css").read_text()
    html = html.replace("{{tokens}}", tokens + "\n.badge svg{width:15px;height:15px}")
    html = html.replace("{{logo}}", logo())
    grid = "".join(f'<div class="ic"><div class="tile">{icon(p.stem)}</div><code>{p.stem}</code></div>'
                   for p in sorted((D / "icons").glob("*.svg")))
    html = html.replace("{{iconGrid}}", grid)
    html = re.sub(r"\{\{prod:(.+?)\}\}", prod, html)
    html = re.sub(r"\{\{oc:(.+?)\}\}", oc, html)
    html = re.sub(r"\{\{pl:(.+?)\}\}", pl, html)
    html = re.sub(r"\{\{icon:([a-z-]+)\}\}", lambda m: icon(m.group(1)), html)
    assert "{{" not in html, re.findall(r"\{\{.*?\}\}", html)[:3]
    (D / "preview.html").write_text(html)
    print("preview.html", len(html) // 1024, "KB")

if __name__ == "__main__":
    main()
