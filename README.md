# 疑案放映社 · Yes/No Puzzle

Windows 主持人直接打开解压后的 `疑案放映社.exe`。主持界面使用 C# WPF 原生控件，需要 .NET Framework 4.8。成品内含本地房间服务，无需安装 Node.js 或 WebView2。朋友用手机、平板或电脑扫码进网页。详见[开局指南](soup/开局指南.txt)。

**Windows 版内置投稿四篇。** 点题卡查看汤面和主持手册，也可先开等候室。自有 JSON 仍可导入。旧题与内置题重名时，内置题自动加后缀，旧题原名和进度不变。已下架的剧本无法在新版继续。请按[新剧本开发清单](soup/新剧本开发清单.md)改编和试玩新题。

## 开一局

1. 在「联机设置」查看本机玩家端口。内网穿透工具应把公网 HTTP(S) 地址转发到 `127.0.0.1:8849`。如果设置了 `WAN_PORT`，以客户端显示的实际端口为准。请优先使用 HTTPS，配置独立域名根路径，保留请求的 Authorization 头。
2. 在汤库「联机开房」或「联机设置」粘贴公网地址，自动开等候室并显示邀请码、链接和二维码。手动输入后按回车。公网域名加端口如 `relay.example:57851` 默认用 HTTPS，本机和私网 IP 默认用 HTTP。写明 `http://` 或 `https://` 时保留所填协议。地址只用于生成邀请，穿透仍需自行配置。
3. 发送完整邀请链接或让玩家扫码，玩家取名后能看到入席名单。主持人点题卡查看手册，选「全员开场」一起进游戏。不填地址也可直接选题创建本机试玩房。单独使用邀请码时，玩家需先打开公网地址。
4. 玩家逐条提问，主持人选择「是」「否」「无关」。主持人可选一条已回答的问题，参考高亮建议，点击「发普通」或「发关键」。两种线索都会发给全体，每条仅发一次。揭晓前，汤底和未发线索保留在主持端。
5. 点星号摘录问答。手机用底部按钮展开笔记或线索，再点同一按钮收起。玩家笔记保存在当前设备的浏览器内。切换浏览器、域名、隐私模式或清理站点数据会影响恢复。
6. 需要休息时，主持人点「全员回等候室」，再点「继续原局」即可恢复幕次、问答和线索。中途换本需要确认，解散房间才会让邀请码失效。
7. 等候室和局内人数按钮都能查看成员。约 10 秒未同步显示暂离，60 秒显示离线，保留座位。手机切到后台也可能暂离。主持人可以确认昵称后移出玩家，历史发言保留，对方可以凭原邀请重新加入。

## 主持手册、玩家演出和声音

Windows 主持端上方是汤面，下方是问答，右边切换线索和笔记本。选题前可预览主持手册，分幕剧本开局后点「本幕速查」。醒目的黄底问题、绿红紫三色判定、证据、追问和提示分开排版。点击「查看本幕原文」核对公开材料与主持判定。卷宗、手册和汤底按窗口大小分页，支持翻页按钮、滚轮、方向键和 PageUp、PageDown。

房间最多 48 人。一个人同时可有一条待答问题，主持人可按任意顺序回答。关键词只用于推荐线索。点击「关联线索」选择已答问题，勾选推理点只做主持记录。主持人可以提前揭晓，揭晓后停止提问，所有幕的公开材料及汤底可供玩家查看。

玩家端保留通用漫画翻页、问答演出、关键线索特写和结案演出。多人抢答时，问答记录先同步，演出按顺序播放。轻触、滚动或按键可跳过分镜，「追上进度」跳过积压的演出。手机底部可以展开笔记和线索。游戏区域关闭蓝色拖选，输入框和笔记仍可选字复制。系统开启减少动态效果时仍可读到完整内容。

揭晓后，主持端和玩家端都会先压低底乐，盖章时播放结案短乐，再从短乐尾声过渡到回顾曲。玩家端等结案分镜退场后才显示题名和正文。正文按标点停顿、逐字浮现，点正文或按空格显示本页全文。可以直接翻页，返回读过的页时跳过文字动画。反复打开已揭晓的汤底不会重新起奏。提前私读仍可直接查阅。

保留大厅、选案、阅读、推理升温和回顾五首循环曲，以及关键线索、揭晓两段短乐。设备各自调整音乐与交互音效。玩家网页首次交互后启用音频。配乐使用 [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE) 的 CC0 乐器采样与合成音色。

## 投稿四篇 · 主持人私读

[内置题库](soup/packs/catalog.json)随 Windows 客户端打包，存档只记录内置原题名与本局进度。投稿者署名在各篇手册的时间线末尾。原视频和测试稿不会打进客户端。只向玩家分发邀请链接。

- 全队不限提问总数。题卡上的基准决定评分，《R1Z1规则怪谈》为 30 问，《替罪》为 20 问，《444寝室》为 15 问，《谎言之界》为 40 问。暂按谜题难度设置，未用真人样本校准。
- 揭晓时主持人选择「已猜中」或「未解开」。猜中才评分。每次成功提交算一问，包含待答、无关及已离席玩家的问题。每位玩家同时保留一个待答名额。发提示、重连和被拒绝的提交不计次。服务在揭晓时保存全队成绩和当时的基准，旧版已结案的房间不补算。
- 得分从 100 分起，每个基准扣 20 分。基准为 20 问时，10、20、30 问分别得 90、80、70 分。超过四倍基准的长局，得分为 20 ÷（提问数 ÷ 基准 − 3），扣分逐渐放缓。两端显示至多两位小数。
- 《谎言之界》两个正式结局均按通关评分。主持席提示本次轮次，首答为正，反轮手动对调是与否。约定无关照答且计一轮。按实际答复顺序交替，重新连接或暂停不重置。全队确认投降后直接选结局，提前揭晓可只发公共汤底。未选的结局只留在主持手册。
- 双结局字段 `endings` 只对内置题生效。

## 定制题包

将有权使用的视频或剧本交给制题者，核对时间线、分幕材料和判定后导出 UTF-8 JSON 文件，再在客户端导入。客户端只导入成品题包。请勿把含汤底的文件发给玩家。

- 单个对象或对象数组，文件上限 1 MB。一次 1 至 50 题，自定义题库最多 500 题。标题冲突或校验失败时整包不写入。
- 每题需要 `title` 标题、`surface` 汤面、`truth` 汤底和 `clues` 线索数组。每条线索需要 `keys` 关键词数组和 `text` 提示。可选 `tag`、`difficulty` 和兼容字段 `cover`。可用正整数 `scoreBase` 指定单题评分基准，未填时默认为 20 问，兼容旧题包。
- 分幕题另含 `cast` 人物关系、`timeline` 时间线和 `chapters` 数组（1 至 10 幕）。每幕含 `title` 幕名、`page` 公开材料和 `guide` 私密判定。线索增加 `act` 所属幕次（从 1 开始）和 `point` 私密推理点。题卡显示实际幕数，`minutes` 可省略。
- 要启用手册速查，在 `page` 中单独一行写「本幕之问」加空格和核心问题，该行会公开给玩家。在 `guide` 中写成 `问「问题」答是。`、`问「问题」答否。` 或 `问「问题」答无关。`，单独一行以「追问」加空格开头。未识别的判定保留为正文，原文可随时核对。

## 本地开发

Windows x64 需要 Node.js 22.13 以上、npm 和 .NET Framework 4.8。先 `npm ci`，再 `npm start`。打包用 `npm run exe` 生成 `dist/GameTable.exe`，另需 Python 3，首次获取打包工具需要网络。

### 一条问题怎样到达主持人

玩家在 [player.js](soup/web/player.js) 提问，[connection.js](soup/web/connection.js) 带上房间和玩家身份发送。[http.js](soup/http.js) 区分玩家与本机主持入口，[game.js](soup/game.js) 调用 [soup.js](engine/modules/soup.js) 校验并记录问题。[store.js](soup/store.js) 写入成功后更新版本，[view.js](soup/view.js) 按身份返回可见字段。主持人和各玩家下一次同步时分别刷新自己的界面。

| 位置 | 职责 |
| --- | --- |
| [desktop.js](soup/desktop.js)、[host.cjs](apps/desktop/build/host.cjs) | 启动本地服务与编译好的 WPF 窗口，通过标准输入传递一次性主持票据。正式版的主持端口不提供网页 |
| [原生窗口](apps/desktop/host/) | Desk 管窗口和同步，Service 调本机接口，Lobby 管导入、等候室和邀请，Table 管问答与笔记，Reader 排版翻页，Visuals、Skin 和 Sound 管视觉及声音 |
| [packs.js](soup/packs.js)、[validation.js](soup/validation.js) | 校验题包、文本与穿透地址 |
| [玩家界面](soup/web/) | room 展示问答和成员，notes 管私人笔记，reader 负责分页，motion、themes、audio 和 effects 管演出。host 模块供本机开发预览与回归使用 |

### 回归验证

`npm test` 包含 [接口与存档测试](tests/soup.test.js)。Windows 运行 `npm run test:native` 会编译独立验收窗口，自动测试导入、邀请、手册分页、问答、暂停、笔记、移出和揭晓，截图位于 `dist/qa/native`。

[连续分镜](tests/soup-cuts.cjs)、[音效与选项](tests/soup-effects.cjs)、[场景配乐](tests/soup-score.cjs)、[动效](tests/soup-motion.cjs)、[剧本主题](tests/soup-themes.cjs)、[翻页与排队](tests/soup-reader.cjs) 和 [三端联机](tests/soup-flow.cjs) 七组检查单独运行，需要本机 Chrome 和 playwright-core。下面的 PowerShell 命令把浏览器测试工具放在本地 `dist/qa`，已有工具时可以跳过第一行。

```powershell
npm.cmd install --prefix dist/qa --no-save --package-lock=false playwright-core@1.66.1
$env:NODE_PATH = (Resolve-Path 'dist/qa/node_modules').Path
node tests/soup-cuts.cjs
node tests/soup-effects.cjs
node tests/soup-score.cjs
node tests/soup-motion.cjs
node tests/soup-themes.cjs
node tests/soup-reader.cjs
node tests/soup-flow.cjs
```

浏览器测试使用临时存档和本机端口。连续分镜检查会在翻页中途转屏，逐帧确认大卡保持原尺寸、纸背经过屏幕中心、旧页退场前没有新标题，转回竖屏后正文能跟上进度。还会在关键特写时抢答、换幕和提前揭晓。联机检查会在三个独立浏览器会话中模拟主持人、手机和平板，走完开房到关房、再导入新题的流程。

### 存档与旧版

- 存档目录默认为 `%LOCALAPPDATA%\TurtleDetective`，可用 `SOUP_DATA` 指定其他目录。原生版使用 `native-table.json`。首次启动若没有新文件，会读取原版 `table.json`，保留可用的自有题包、房间与穿透地址。之后两个版本独立保存。请在退出客户端后备份，存档包含私人笔记和房间凭证，勿上传或转发。
- 已下架的题目不再恢复。原有私人存档文件仍可由对应旧版本使用。
- 旧版《三兄弟大冒险2》保留在原目录，可用 `npm run legacy` 单独运行。旧版的启动方式、权限和存档与疑案放映社不同。

<details>
<summary>历史项目说明，仅适用于旧版</summary>

# running-man · 剧本杀工坊（三兄弟大冒险2）

《三兄弟大冒险2》的联网版：主持人在电脑上开，玩家用同一 Wi-Fi 下的电脑或 iPad 加入（也可以走内网穿透）。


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

</details>
