# 疑案放映社 · Yes/No Puzzle

Windows 主持人打开测试包内的 `疑案放映社.exe`，自行构建时打开 `dist/GameTable.exe`。玩家在手机、平板或电脑的浏览器加入。桌面窗口需要 WebView2 运行时。无需安装 Node.js 即可运行成品。

## 开一局

1. 在「联机设置」查看本机玩家端口。内网穿透工具应把公网 HTTP(S) 地址转发到 `127.0.0.1:8849`。如果设置了 `WAN_PORT`，以客户端显示的实际端口为准。请优先使用 HTTPS，配置独立域名根路径，保留请求的 Authorization 头。
2. 把公网地址填入客户端并保存。留空可在主持电脑用普通浏览器试玩，其他设备无法访问本机回环地址。
3. 点封面后可翻页阅读长汤面，用底部按钮查看手册、创建房间。发送完整邀请链接或让玩家扫码，打开站点首页也可手填邀请码。邀请码只用于这间房，单独的码无法找到穿透地址。
4. 玩家逐条提问，主持人选择「是」「否」「无关」。主持人可选一条已回答的问题，参考高亮建议，点击「发普通」或「发关键」。两种线索都会发给全体，每条仅发一次。揭晓前，汤底和未发线索保留在主持端。
5. 点星号摘录问答。手机用底部按钮展开笔记或线索，再点同一按钮收起。玩家笔记保存在当前设备的浏览器内。切换浏览器、域名、隐私模式或清理站点数据会影响恢复。
6. 揭晓后可沿用房间开下一局，换题会替换当前问答记录。退出程序会暂停连接，重开可恢复当前局。结束房间会使邀请码失效。

## 多人推理和阅读

主持人从上方看汤面，问答在下方，线索和笔记在右侧。手机竖屏从底部打开线索和笔记。「看卷宗」可以读完整汤面，点击幕名直接查看当前材料。汤底、卷宗、主持手册可按键翻页，也支持左右轻扫、滚轮和方向键。

房间最多 48 人。每名玩家可保留一个待答问题，主持人可以自由选择回答顺序。点击「关联已回答的问题」下的问题卡可换一条问答。发出的线索对整间房间可见。揭晓前，主持人能看到尚未勾选的推理点，仍可直接确认揭晓。

玩家进房时，场景插画推近，切到案件特写。开场大卡随整张漫画页从右下角向左上方翻走，纸背遮住换图过程。旧页退净后，题名、汤面正文和问答区依次展开。换幕时预览新材料，揭晓时在尾页盖上结案章，再打开汤底。轻触画面、滚动或按键可跳过当前全屏分镜。

新回答同时出现在玩家演出条和问答记录中。「是」一笔画勾，「否」两笔交叉，「无关」的问号偏开后逐点落下。主持人可以在记录里看到相同的笔画。重连和减少动态效果时直接显示最终符号及文字。

普通线索在问答区展开。关键线索会优先播放全屏特写，在关联问答和线索册中都有闪电标记。长线索可以在这两处读全文。玩家正在输入、阅读弹窗或展开手机侧栏时，关键线索只在问答区演出。主持人发放时决定类型，已有题包和普通线索存档可直接使用。

多人抢答时，问答记录会先同步，演出按顺序播放。「追上进度」跳过待播动画，回到最新一条问答，保留聊天记录、笔记和线索。切到后台、换局、揭晓或打开系统的减少动态效果会清掉旧动画。

### 剧本画面和声音

四张原汤卡保留。第五张剧院卡在导入《谢幕前请失明》后出现。横幅场景图负责交代环境。每案另有[六格原画](soup/art/过场分镜.md)，依次用于开场特写、第二至第四幕、关键线索和结案。关键线索插画只烘托案件气氛，具体证据以本次发放的文字为准。其他自定义题包沿用通用胶片与放大镜特效。

| 场景 | 动态细节 | 原创配乐 |
| --- | --- | --- |
| 汤库和入场 | 放大镜入画、通行证盖印 | 开场前五分钟 |
| 选案 | 点开题卡或随机抽题 | 银幕亮起之前 |
| 阅读 | 卷宗、已公开材料、主持手册和私下查看谜底 | 纸页间的微光 |
| 十三号回光 | 灯塔扫海、窗口、两短一长、浪花 | 雾海的第十三盏灯 |
| 请在昨天留言 | 雨线、听筒、涟漪、霓虹 | 雨停之后请留言 |
| 两次抵达冬至 | 窗外雪、指针、车灯、壁灯 | 雪线下行 |
| 温室第零条 | 藤叶、花粉、日光、落叶 | 玻璃花房的午后 |
| 谢幕前请失明 | 拉幕、追光、三束灯、脚灯 | 第七排空座 |
| 关键线索 | 线索纸条弹出 | 银幕上那一点光 |
| 推理升温 | 首次发出关键线索或进入第三幕 | 一处矛盾 |
| 结案 | 盖章揭晓 | 谜底落印 |
| 结案回顾 | 阅读已揭晓的汤底与回顾问答 | 散场后，天亮了 |

Windows 主持窗口打开后尝试自动播放，普通浏览器在第一次点击或按键后启用音频。网页转入后台时暂停。喇叭按钮可分别调背景音乐和交互音效，设备各自记忆，设为 0 即静音。背景音乐控制当前循环曲和两段短乐。普通自定义题包以大厅曲开局，也可随线索和揭晓切换。

随包提供十首循环曲和两段短乐。播放器按需加载，新曲开始播放后，两路音乐用约一秒交叉淡入淡出。翻页、笔记和设置不打断当前曲目。卷宗和手册的阅读曲仅在当前设备播放，关闭后跟随房间最新进度。剧情音乐仅依据已公开幕次、已发关键线索和揭晓状态切换。主持端收到关键线索时播放短乐，玩家端跟随线索演出。短乐期间底乐降至原振幅的 26%，结束或跳过后恢复。音频未就绪时保留原有提示音。换题、回到大厅或重新连接时不会补播。配乐使用 [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE) 的 CC0 乐器采样与合成音色。

[effects.js](soup/web/effects.js) 用 Web Audio 在设备上生成交互音效。五案按各自调性和音色播放发送、收到提问、三种回答、两种线索和换幕提示。普通自定义题使用通用音色。[audio.js](soup/web/audio.js) 单独管理操作声和房间事件，关闭交互音效不会影响背景音乐和两段短乐。玩家端的回答随演出条播放一次，主持端和开启减少动态效果的玩家按最新房间状态接收提示。

《十三号回光》已更新汤面、证据和主持追问。内置题按标题关联存档。已有旧局可能混用旧问答与新版材料，建议先在原版结束该局，再用新版开局。

## 定制题包

四道内置长汤和独立题包《谢幕前请失明》各有四幕。手册中的人物、时间线、回答依据和推理点仅主持人可见。公开下一幕后玩家可以查看新增材料，勾选推理点和发放提示相互独立。详见 [开局指南](soup/开局指南.txt)。题卡显示实际幕数。`minutes` 保留用于兼容已有分幕题包，不作为实测时长展示。

先尝试导入 [加餐示例](soup/加餐示例.json)。支持 UTF-8 JSON 的单个对象或对象数组。每包最多 50 道，文件不超过 1 MB。校验失败或重名时整包不写入。每题需要 title、surface、truth、clues，分别对应标题、汤面、汤底和线索数组。每条线索包含 keys 关键词数组和 text 内容。tag、difficulty、cover 可以省略。

长篇题包另含 `minutes` 时长范围、`cast` 人物关系、`timeline` 时间线和 `chapters` 幕次数组。每幕由 `title` 幕名、`page` 玩家材料和 `guide` 主持人回答依据组成。线索增加 `act` 所属幕次（从 1 开始）和 `point` 私密推理点。没有分幕的旧自定义题仍然可以导入。

把视频发到对话里，由制题者还原问答、梳理时间线、设计分幕材料和提示，交付 JSON 后由主持人导入。客户端不直接分析视频。题包含汤底，只分享给主持人。请使用原创或有授权的内容。

## 本地开发

使用 Node.js 22.13 以上和 npm，先运行 `npm ci`。Windows 上用 `npm start` 打开主持窗口，`npm test` 运行测试，`npm run exe` 生成独立客户端。打包还需 Python 3 的 python 命令。首次构建需要联网获取打包工具。

### 从一次提问看代码怎么走

玩家点发送，`web/app.js` 把表单交给 `web/player.js`。`web/connection.js` 带上本局身份和房间编号发请求。`http.js` 核对入口和身份，`game.js` 调用 `engine/modules/soup.js` 检查能否提问。保存成功才更新版本号。主持人和玩家下次轮询时，由 `view.js` 按身份挑出能看的内容，交给 `web/room.js` 更新问答气泡。

下表的文件都在 [soup](soup/) 目录下。

| 想改什么 | 从哪里看 | 要一起检查什么 |
| --- | --- | --- |
| Windows 窗口、端口、邀请链接 | [desktop.js](soup/desktop.js) 和 [http.js](soup/http.js) | 主持人只从本机入口登录，邀请码只能让玩家加入 |
| 导入题目、校验字段 | [packs.js](soup/packs.js) 和 [validation.js](soup/validation.js) | 整包通过才写入。内置题在 `packs/` |
| 房间、回答、换幕和发线索 | [game.js](soup/game.js) | 检查身份和本局编号，防止上一局的操作落到新局 |
| 汤底、线索、主持笔记能否下发 | [view.js](soup/view.js) | 改字段时同时核对主持人和玩家收到的实际数据 |
| 旧存档恢复、写入 | [store.js](soup/store.js) | 先写临时文件再替换，写入失败时 `game.js` 恢复内存状态 |
| 点击、登录和轮询 | [web/app.js](soup/web/app.js) 和 [web/connection.js](soup/web/connection.js) | 只在联机模块更新登录身份和房间快照 |
| 主持题库、手册、线索推荐和玩家提问 | [web/host.js](soup/web/host.js) 和 [web/player.js](soup/web/player.js) | 两端分开处理操作，共用 [web/room.js](soup/web/room.js) 显示房间 |
| 笔记、摘录和侧栏 | [web/notes.js](soup/web/notes.js) | 主持笔记写入本局存档，玩家笔记按局和昵称保存在浏览器 |
| 漫画翻页、卷宗和手册 | [web/reader.js](soup/web/reader.js) 和 [web/paper.css](soup/web/paper.css) | 按实际可用高度分栏，横竖屏切换后重新计算页数 |
| 连续演出 | [web/motion.js](soup/web/motion.js)、[web/cuts.css](soup/web/cuts.css) 和 [web/performance.css](soup/web/performance.css) | 分镜只读取已公开的事件，问答与全屏特写分开播放。检查跳过、换局和横竖屏切换 |
| 剧本动效 | [web/themes.js](soup/web/themes.js) 和 [web/themes.css](soup/web/themes.css) | 按公开题名选择主题和图标，按已公开幕次切动作。改题名时同时检查映射和已有存档 |
| 音乐与音效 | [web/audio.js](soup/web/audio.js) 和 [web/audio.css](soup/web/audio.css) | 本地 MP3 放在 web/music，分镜放在 web/panels。新增主题时核对 http.js 的文件白名单 |
| 分镜、收纳和弹窗 | [web/motion.js](soup/web/motion.js)、[web/ui.js](soup/web/ui.js) 和 [web/style.css](soup/web/style.css) | 检查触控、草稿、减少动态效果。插画在 `web/`，原图在 `art/` |

前端用浏览器原生模块，从 [web/index.html](soup/web/index.html) 加载。新增浏览器脚本需要在 `http.js` 的 `scripts` 清单中登记。打包配置已覆盖 `soup/web/**/*`。服务端文件和题包留在网页目录外。

### 回归验证

`npm test` 包含 [接口与存档测试](tests/soup.test.js)。[连续分镜](tests/soup-cuts.cjs)、[音效与选项](tests/soup-effects.cjs)、[场景配乐](tests/soup-score.cjs)、[动效](tests/soup-motion.cjs)、[剧本主题](tests/soup-themes.cjs)、[翻页与排队](tests/soup-reader.cjs) 和 [三端联机](tests/soup-flow.cjs) 七组检查单独运行，需要本机 Chrome 和 playwright-core。下面的 PowerShell 命令把浏览器测试工具放在本地 `dist/qa`，已有工具时可以跳过第一行。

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

- 当前房间、导入的题库和穿透地址存在 `%LOCALAPPDATA%\TurtleDetective\table.json`，可通过 `SOUP_DATA` 指定其他目录。存档含汤底及本局凭证，请勿上传或转发。备份时先退出客户端。
- 升级后，已下架短汤的房间不再自动打开，旧记录会在下次保存时保留在 `retiredRoom` 中。原来导入的其他题目保留，按题名恢复房间。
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
