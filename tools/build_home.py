"""Copy the shell pages (start / install) and the files they load into public/ for the exe.
usage: python3 tools/build_home.py"""
import os, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOME, PUB = os.path.join(ROOT, "home"), os.path.join(ROOT, "public")
ASSETS = ["assets/winctl.js", "assets/gsap/gsap.min.js"]

def copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)

copy(os.path.join(HOME, "start.html"), os.path.join(PUB, "start.html"))
copy(os.path.join(HOME, "install.html"), os.path.join(PUB, "install.html"))
copy(os.path.join(HOME, "favicon.svg"), os.path.join(PUB, "favicon.svg"))
copy(os.path.join(HOME, "icon.ico"), os.path.join(PUB, "icon.ico"))
import json, datetime
open(os.path.join(PUB, "build.json"), "w").write(json.dumps({"time": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}))
for a in ASSETS:
    copy(os.path.join(HOME, a), os.path.join(PUB, a))
WIN_DIR = os.path.join(HOME, "win")
if os.path.isdir(WIN_DIR):
    for fn in os.listdir(WIN_DIR):
        src = os.path.join(WIN_DIR, fn)
        if os.path.isfile(src):
            copy(src, os.path.join(PUB, "win", fn))
print("start.html, install.html +", len(ASSETS), "assets -> public/")
