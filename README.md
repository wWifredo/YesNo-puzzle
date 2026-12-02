# running-man · 剧本杀工坊（三兄弟大冒险2）

《三兄弟大冒险2》的联网版：主持人在电脑上开，玩家用同一 Wi-Fi 下的电脑或 iPad 加入（也可以走内网穿透）。

主持人登录代码为1250621975

## 下载

Windows 版最新 exe：[GameTable.exe](https://github.com/wWifredo/running-man/releases/latest/download/GameTable.exe)（历次版本在 [Releases](https://github.com/wWifredo/running-man/releases)）。仓库是私有的，下载前要先登录 GitHub。

main 每次更新，GitHub 会自动跑测试、打包 exe 并发一个新版本（`.github/workflows/exe.yml`）。

## 直接使用

`npm start` 启动，或 `npm run exe` 在本地打包成 Windows exe。详细步骤见 [使用说明.txt](使用说明.txt)。

## 文件

| 位置 | 管什么 |
| --- | --- |
| `engine/` | 规则：登记表（`schema/`）、核心（`core/`）、玩法模块（`modules/`）。没有任何剧情名词 |
| `server/` | 游戏服务器（挂在 `/game`）：谁看得到什么只在这里算，文案按剧本挑好再发 |
| `client/` | 主持人页、玩家页和共用的画面、动画、画风（`shared/`） |
| `stories/sanxiongdi/` | 剧本：数据和文案分开；`source/` 是你给的原始素材（只读，`source/docs` 不对外开放） |
| `tools/text-lint/` | 文案检查器（跑在 `npm test` 里） |
| `tests/` | `npm test` |
| `server.js` | 外壳：安装窗口、开始页、主持人登录、局域网和内网穿透、应用窗口 |
| `home/` | 外壳的页面：开始页（左主持人、右玩家）、安装窗口 |
| `tools/build_home.py` 等 | 打包用：把外壳页面复制到 `public/`、生成 exe、窗口程序 |

## 修改与打包

改完 `home/` 下的页面，运行 `npm run build` 把页面复制到 `public/`。打包 Windows exe：

```bash
npm run exe
```

改完代码必须跑 `npm test`，全部通过才算完成。
