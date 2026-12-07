# 三兄弟大冒险2（PySide6 桌面版 · 查 bug 包）

《三兄弟大冒险2》已完成部分的 PySide6 移植包，流程串联为一条线：
**标题 → 选角大厅 → 第一章（密室脱困 + 藏匿 5 轮）→ 第二章（海龟汤，3 个隐藏任务）→ BOSS1 大厅 → BOSS1 鼠鼠大王（36 宫格）→ BOSS2 百变小鹦（纯答题）→ 胜利结算屏**。

- 第三章「分别」本包跳过（未定版），第二章结束直接进 BOSS1 大厅；石板揭晓依赖第三章，本包不做。
- BOSS2 不使用技能：没有技能栏、没有技能/道具环节，三人同时答题；打赢停在胜利结算屏（终章结局未定版，不编结局正文）；任一人死亡全队判负，进结局1·疯人院（正式版原文照搬）。
- BOSS1 打赢后，三人带着 BOSS1 结束时的剩余生命进 BOSS2；BOSS1 打输则本轮串联结束（结算屏可再来一局单关或回主菜单）。
- 一切上屏名字用选角时填入的名字；每章独立字体/风格/UI。

技术路线：PySide6（Qt for Python）—— QML（Qt Quick）只做界面与演出，Python 写全部游戏逻辑。数据与规则以正式版 running-man 为唯一口径程序化抽取（第一章 70 条组合、第二章 27 段汤面 + 3 隐藏任务、BOSS2 正式版题库 67 题）。

## 在 Windows 上运行（一键）

在项目目录打开 PowerShell / 终端，依次执行：

```powershell
py -m venv .venv
.venv\Scripts\pip install PySide6
.venv\Scripts\python main.py
```

第一次装 PySide6 需要联网下载（约几百 MB），之后每次只需最后一行。
也可以双击 `run.bat`（已备好：自动建 venv、装依赖、启动）。

> 打包成 exe：双击 `build_exe.bat`（PyInstaller onedir，产物在 `dist\\SanXiongDi2\\`）。
> exe 必须在 Windows 本机打包（不能跨平台），本源码包不含 exe。

## 玩法

- 大厅：选模式（玩家模式 = 鼠王由电脑操控；主持人模式 = 鼠王由主持人操控），给三人改名，每人从技能池里正好选 4 个技能（带常驻技能各 1 个，不占名额）。
- 宣读屏：主持人模式显示主持人宣读稿，读完点「开始战斗」。
- 战斗：每回合先藏匿选格 → 排行动顺序 → 三人按序行动（普攻/移动/侦查/防御/休息/主动高亮 + 技能）→ 小鼠行动 → 鼠王行动 → 独立结算 → 下一回合。
- 规则与定稿一致：AP 每回合 2 点；普攻 猫3/龟4/狗6；鼠王 100 血、小鼠 2 只各 40 血；冷却回合 = AP 消耗；任何一名玩家倒下即全队判负；鼠王归零获胜。
- 右上角可随时切换主持人/玩家视角（可见性规则随视角变化：藏着的单位对方看不见，暴露/高亮才现形）。
- 播报口径（与 HTML demo 同步的定版）：所有角色（含小鼠、鼠王）的每一次技能生效都有播报并进战斗记录——被动、反击、结算期触发也不许静默生效。
- 战斗记录里的技能条目是醒目的技能条（图标 + 技能名名片），可点击：点开弹出技能详情卡（等级、所属、AP、冷却、限制、触发时机、效果全文），数据从技能表 v7 直出（tools/enrich_data.py 并入 data/*.json）。

## 项目结构

```
main.py                 入口（--auto 自测自动对局，--mode host）
run.bat                 Windows 一键运行
data/
  player_skills.json    玩家技能全量（猫22/狗14/龟21 + 常驻3，源自技能定稿/技能表 v7）
  enemy_skills.json     小鼠技能10 + 鼠王技能10（源自敌方技能定稿）
game/
  data.py               数据加载、角色数值、技能目标类型表
  engine.py             战斗引擎：状态、伤害结算全钩子链、暴露/高亮、同格误伤
  skills.py             技能系统：可用性判定 + 全部技能效果（数据驱动分发）
  ai.py                 敌方 AI（小鼠/鼠王）+ 玩家 AI（自测/演示用）
  flow.py               回合流程编排（生成器事件流）+ 双视角可见性快照
  bridge.py             Qt 桥接：事件泵（QTimer 驱动生成器栈）、快照下发、QML 输入路由
qml/
  Main.qml              窗口：大厅 / 宣读屏 / 横幅 / 技能演出卡 / 结算提示 / 终局
  Battle.qml            战斗屏：棋盘、谷子盖、徽章牌、特效层、队伍栏、记录栏
  Token.qml             令牌（肖像、鼠王呼吸光晕、行动者辉光、受击闪）
  PartyRow.qml          队伍行（血条滚动、AP 点、状态图标）
  ActionArea.qml        操作区（藏匿/顺序/玩家回合/鼠王回合四种面板）
assets/                 定版美术原文件引用（战场卡通图、谷子盖、肖像、圆形令牌图）
tests/selftest.py       逻辑层自测：双模式多局打到终局
tests/audit_broadcast.py 播报审计：技能条目覆盖与详情可查性验证
tools/screenshot.py     offscreen 自动对局截图自查
tools/make_circles.py   肖像圆形令牌图生成（已生成，在 assets/）
shots/                  验证截图
```

## 自测

```powershell
.venv\Scripts\python tests\selftest.py    # 逻辑层：双模式 × 3 局，全部打到终局
.venv\Scripts\python tests\audit_broadcast.py  # 播报审计：技能条全覆盖、详情全可查
.venv\Scripts\python main.py --auto       # GUI 层：AI 自动打一局
```
