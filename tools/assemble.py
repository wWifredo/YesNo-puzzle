"""Assemble jubensha.html from build parts.  usage: assemble.py <build dir> <out.html> [--local-gsap]"""
import sys, re
b, out = sys.argv[1], sys.argv[2]
parts = ["a_head.html", "b_core.js", "e_fx.js", "f_views.js", "g_data.js", "i_events.js"]
html = "".join(open(f"{b}/{p}", encoding="utf-8").read() for p in parts)
if "--local-gsap" in sys.argv:
    html = re.sub(r'https://cdnjs\.cloudflare\.com/ajax/libs/gsap/3\.13\.0/', 'vendor/gsap/', html)
open(out, "w", encoding="utf-8").write(html)
print(out, len(html))
