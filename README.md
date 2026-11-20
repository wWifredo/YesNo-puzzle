# GAME-TABLE · 剧本杀工坊

把整本剧本（文字、截图、照片）交给 Claude 从头读到尾：它排出游玩顺序，整理主持人手册和分幕身份卡，再为这本剧本配上场景画面、配乐和动效。主持人在电脑上控场，玩家用手机扫码加入，大屏可投到电视或投影。

## 直接使用

- **Windows**：下载 [download/GameTable-Windows.zip](download/GameTable-Windows.zip)，解压后双击 `剧本杀工坊.exe`。
- **站点版（已含依赖）**：下载 [download/GameTable-site.zip](download/GameTable-site.zip)，解压后双击 `启动.bat`，或运行 `node server.js`。
- **任何系统（需要 Node.js 18+）**：下载本仓库，在文件夹里运行

```bash
npm install
```

```bash
npm start
```

启动后浏览器会自动打开主界面。详细步骤见 [使用说明.txt](使用说明.txt)。

## 它怎么工作

- `server.js`：本地服务器。只有本机（主持人）能调用 Claude、修改牌桌数据；同一 Wi-Fi 下的玩家只能读取。API Key 保存在 `~/.jubensha-workshop/config.json`，不会发给玩家。
- 调用 Claude 用官方 `@anthropic-ai/sdk`，模型 `claude-opus-5-5`，流式输出；整理剧本用高推理强度，快速模式用低强度。可选填中转服务的 API 地址。
- 导入分四遍：通读全本 → 整理手册与流程 → 逐个角色整理身份卡 → 对照原文交叉校验。
- 牌桌同步：服务器把数据实时推送到玩家设备（Server-Sent Events）。
- `public/`：页面、运行时（`runtime.js`）、本地字体与 GSAP 动效库，离线也能显示完整界面。

## 修改页面

页面源码在 `src/`，按顺序拼接成一页。改完运行

```bash
npm run build
```

重新生成 `public/index.html`。打包 Windows exe：

```bash
npm run exe
```
