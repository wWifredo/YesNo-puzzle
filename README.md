# GAME-TABLE · 剧本杀工坊

在电脑上主持跑团、海龟汤、剧本杀，玩家用手机扫码加入。剧本由 Claude 整理成剧本包（`.jbs`），拖进工坊就能按流程开桌；工坊里不内置任何剧本。

主持人登录代码为1250621975

## 直接使用

- **Windows**：下载 [download/剧本杀工坊.exe](download/剧本杀工坊.exe)，双击运行。
- **Mac / Linux（需要 Node.js 18+）**：下载 [download/GameTable-site.zip](download/GameTable-site.zip)，解压后在文件夹里运行 `node server.js`（Windows 也可以双击 `启动.bat`）。

详细步骤见 [使用说明.txt](使用说明.txt)，剧本包怎么写见 [docs/剧本包格式.md](docs/剧本包格式.md)。

整理好的剧本包放在 [jvben/](jvben/) 文件夹（如《惊变一百天》《朱墙玉碎》《黑水溪》《三兄弟大冒险2》），下载后拖进工坊即可；剧本有更新时直接覆盖这里的旧文件。剧本包不会打进 exe。

让 AI 整理新剧本：先让它读 [jvben/生成要求.md](jvben/生成要求.md)（流程、硬规定、人名检查、已有剧本的记录），生成脚本示例在 [jvben/做法/](jvben/做法/)。

## 文件

- `server.js`：本地服务器。只有本机（主持人）能改动牌桌；同一 Wi-Fi 下的玩家只收到发给自己的内容（Server-Sent Events 实时推送）。
- `home/index.html`：主持人界面（剧本库、准备页、按流程开桌）。
- `home/p.html`：玩家手机页（`/p`），加 `?screen` 是大屏。
- `home/start.html`：开始页（启动动画，左边主持人代码登录，右边玩家输房间链接）。
- `home/install.html`：Windows 安装窗口（选安装位置、快捷方式；新版本显示「更新」）。
- `home/assets/`：页面用到的样式、背景动效、GSAP 和结局流程图。

## 修改与打包

改完 `home/` 下的页面，运行

```bash
npm run build
```

把页面复制到 `public/`。打包 Windows exe：

```bash
npm run exe
```
