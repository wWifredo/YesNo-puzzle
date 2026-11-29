"""Copy the main interface (home/index.html) and the kit files it loads into public/ for the exe.
usage: python3 tools/build_home.py"""
import os, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOME, PUB = os.path.join(ROOT, "home"), os.path.join(ROOT, "public")
ASSETS = [
    "assets/system.css", "assets/ui/base.css",
    "assets/effects/fx.js", "assets/flowmap.js", "assets/dice.js", "assets/winctl.js", "assets/sbx.js", "assets/sbxp.js", "assets/sbmap.js", "assets/effects/aurora-curtains/effect.js",
    "assets/gsap/gsap.min.js", "assets/gsap/CustomEase.min.js", "assets/gsap/CustomWiggle.min.js",
    "assets/gsap/SplitText.min.js", "assets/gsap/ScrambleTextPlugin.min.js", "assets/gsap/MotionPathPlugin.min.js",
]

def copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)

copy(os.path.join(HOME, "index.html"), os.path.join(PUB, "home.html"))
copy(os.path.join(HOME, "p.html"), os.path.join(PUB, "p.html"))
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
print("home.html +", len(ASSETS), "assets -> public/")

# 随版本带的剧本：jvben/*.jbs → public/jvben/（主持人页面打开剧本库时自动导入 / 更新）
import glob
jb = os.path.join(PUB, "jvben"); os.makedirs(jb, exist_ok=True)
for old in glob.glob(os.path.join(jb, "*.jbs")): os.remove(old)
pk = sorted(glob.glob(os.path.join(ROOT, "jvben", "*.jbs")))
for f in pk: copy(f, os.path.join(jb, os.path.basename(f)))
print(len(pk), "jbs -> public/jvben/")
