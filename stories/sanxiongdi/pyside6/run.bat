@echo off
chcp 65001 >nul
cd /d %~dp0
rem ============================================================
rem  三兄弟大冒险2 · PySide6 版 —— 双击运行
rem  第一次运行会自动装 PySide6（要联网），装好才启动游戏
rem ============================================================

rem --- 先清掉代理环境变量：代理软件没开着的时候，pip 会对着
rem --- 一个不存在的代理死等，最后超时装不上，这里全部清掉直连
set http_proxy=
set https_proxy=
set HTTP_PROXY=
set HTTPS_PROXY=
set ALL_PROXY=
set all_proxy=

rem --- 没有虚拟环境才新建 ---
if not exist .venv\Scripts\python.exe (
  echo 正在准备运行环境...
  py -m venv .venv
  if not exist .venv\Scripts\python.exe python -m venv .venv
  if not exist .venv\Scripts\python.exe (
    echo [出错] 运行环境没建起来，请先确认这台电脑装了 Python 3。
    pause
    exit /b 1
  )
)

rem --- 不管 .venv 在不在，都实测一遍 PySide6 能不能导入；
rem --- 导不了就装（上次就是 .venv 是空的、直接跳过安装才崩的）
.venv\Scripts\python -c "import PySide6" 2>nul
if errorlevel 1 (
  echo 正在安装 PySide6，第一次要等几分钟，别关窗口...
  .venv\Scripts\python -m pip install --no-cache-dir PySide6
  if errorlevel 1 (
    echo 镜像源没装上，换官方源再试一次...
    .venv\Scripts\python -m pip install --no-cache-dir --index-url https://pypi.org/simple PySide6
  )
  .venv\Scripts\python -c "import PySide6" 2>nul
  if errorlevel 1 (
    echo [出错] PySide6 还是没装上，多半是网络不通。连上网后重新双击 run.bat 就行。
    pause
    exit /b 1
  )
)

rem --- 装好才启动 ---
.venv\Scripts\python main.py
if errorlevel 1 (
  echo.
  echo [出错] 游戏没能启动，把上面红字截图发我看看。
  pause
)
