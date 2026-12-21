# 龟探社 · Yes/No Puzzle

Windows 主持人打开 `dist/GameTable.exe`，玩家在手机、平板或电脑的浏览器加入。桌面窗口需要 WebView2 运行时。无需安装 Node.js 即可运行成品。

## 开一局

1. 在「联机设置」查看本机玩家端口。内网穿透工具应把公网 HTTP(S) 地址转发到 `127.0.0.1:8849`。如果设置了 `WAN_PORT`，以客户端显示的实际端口为准。请优先使用 HTTPS，配置独立域名根路径，保留请求的 Authorization 头。
2. 把公网地址填入客户端并保存。留空可在主持电脑用普通浏览器试玩，其他设备无法访问本机回环地址。
3. 选题后创建房间。发送完整邀请链接或让玩家扫码，打开站点首页也可手填邀请码。邀请码只用于这间房，单独的码无法找到穿透地址。
4. 玩家逐条提问，主持人选择「是」「否」「无关」。主持人可选一条已回答的问题，参考高亮建议，再按「发送给全体」。汤底和未发线索保留在主持端。
5. 点星号摘录问答。手机用底部按钮展开笔记或线索，再点同一按钮收起。玩家笔记保存在当前设备的浏览器内。切换浏览器、域名、隐私模式或清理站点数据会影响恢复。
6. 揭晓后可沿用房间开下一局，换题会替换当前问答记录。退出程序会暂停连接，重开可恢复当前局。结束房间会使邀请码失效。

## 定制题包

四道内置长汤和独立题包《谢幕前请失明》各有四幕。手册中的人物、时间线、回答依据和推理点仅主持人可见。公开下一幕后玩家可以查看新增材料，勾选推理点和发放提示相互独立。详见 [开局指南](soup/开局指南.txt)。卡片时长为创作估计。

先尝试导入 [加餐示例](soup/加餐示例.json)。支持 UTF-8 JSON 的单个对象或对象数组。每包最多 50 道，文件不超过 1 MB。校验失败或重名时整包不写入。每题需要 title、surface、truth、clues，分别对应标题、汤面、汤底和线索数组。每条线索包含 keys 关键词数组和 text 内容。tag、difficulty、cover 可以省略。

长篇题包另含 `minutes` 时长范围、`cast` 人物关系、`timeline` 时间线和 `chapters` 幕次数组。每幕由 `title` 幕名、`page` 玩家材料和 `guide` 主持人回答依据组成。线索增加 `act` 所属幕次（从 1 开始）和 `point` 私密推理点。没有分幕的旧自定义题仍然可以导入。

把视频发到对话里，由制题者还原问答、梳理时间线、设计分幕材料和提示，交付 JSON 后由主持人导入。客户端不直接分析视频。题包含汤底，只分享给主持人。请使用原创或有授权的内容。

## 本地开发

使用 Node.js 22.13 以上和 npm，先运行 `npm ci`。Windows 上用 `npm start` 打开主持窗口，`npm test` 运行测试，`npm run exe` 生成独立客户端。打包还需 Python 3 的 python 命令。首次构建需要联网获取打包工具。

- `soup/desktop.js` 使用原项目的 Windows 窗口。它启动独立的本机主持入口和供穿透使用的玩家入口。
- `soup/http.js` 校验身份、生成邀请二维码，并只提供列入清单的网页资源。桌面启动票据只能兑换一次。
- `soup/game.js` 调用 `engine/modules/soup.js` 的问答规则，管理题包、发线索和角色可见范围。客户端通过版本号轮询更新。
- `soup/web/` 包含交互、样式和 WebP 插画，`soup/art/` 保留原图。内置剧本在 `soup/packs/`。
- 当前房间、导入的题库和穿透地址存在 `%LOCALAPPDATA%\TurtleDetective\table.json`，可通过 `SOUP_DATA` 指定其他目录。存档含汤底及本局凭证，请勿上传或转发。备份时先退出客户端。
- 升级后，已下架短汤的房间不再自动打开，旧记录会在下次保存时保留在 `retiredRoom` 中。原来导入的其他题目保留，按题名恢复房间。
- 旧版《三兄弟大冒险2》保留在原目录，可用 `npm run legacy` 单独运行。旧版的启动方式、权限和存档与龟探社不同。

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
