"""Turn the assembled artifact page into the standalone site's index.html.
usage: build_sa.py <jubensha.html> <standalone/public/index.html>"""
import sys, re
src, out = sys.argv[1], sys.argv[2]
h = open(src, encoding="utf-8").read()
h = re.sub(r'<link rel="preconnect"[^>]*>\n?', "", h)
h = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^"]*">', '<link rel="stylesheet" href="vendor/fonts/fonts.css">', h)
h = h.replace("https://cdnjs.cloudflare.com/ajax/libs/gsap/3.13.0/", "vendor/gsap/")
h = h.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', "")
assert "googleapis" not in h and "cdnjs" not in h
i = h.index("</style>") + len("</style>")
head, body = h[:i], h[i:]
first_script = body.index("<script src=")
body = body[:first_script] + '<!--BOOT-->\n<script src="runtime.js"></script>\n' + body[first_script:]
page = ('<!doctype html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<meta name="theme-color" content="#06080b">\n' + head + "\n</head>\n<body>" + body + "\n</body>\n</html>\n")
open(out, "w", encoding="utf-8").write(page)
print(out, len(page))
