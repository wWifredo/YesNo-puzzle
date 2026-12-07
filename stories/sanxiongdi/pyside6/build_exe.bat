@echo off
chcp 65001 >nul
cd /d %~dp0
rem ============================================================
rem  三兄弟大冒险2 · PySide6 版 —— 本地打包 exe（必须在 Windows 上打）
rem  产物：dist\SanXiongDi2\SanXiongDi2.exe（onedir 模式，整文件夹拷走可用）
rem ============================================================

rem --- 先清掉代理环境变量：代理软件没开着的时候 pip 连不出去
set http_proxy=
set https_proxy=
set HTTP_PROXY=
set HTTPS_PROXY=
set ALL_PROXY=
set all_proxy=

rem --- 没有虚拟环境才新建 ---
if not exist .venv\Scripts\python.exe (
  echo 正在准备打包环境...
  py -m venv .venv
  if not exist .venv\Scripts\python.exe python -m venv .venv
  if not exist .venv\Scripts\python.exe (
    echo [出错] 打包环境没建起来，请先确认这台电脑装了 Python 3。
    pause
    exit /b 1
  )
)

rem --- 实测 PySide6 和 PyInstaller 能不能导入，缺了就装 ---
.venv\Scripts\python -c "import PySide6, PyInstaller" 2>nul
if errorlevel 1 (
  echo 正在安装 PySide6 和 PyInstaller，要等几分钟，别关窗口...
  .venv\Scripts\python -m pip install --no-cache-dir PySide6 PyInstaller
  if errorlevel 1 (
    echo 镜像源没装上，换官方源再试一次...
    .venv\Scripts\python -m pip install --no-cache-dir --index-url https://pypi.org/simple PySide6 PyInstaller
  )
  .venv\Scripts\python -c "import PySide6, PyInstaller" 2>nul
  if errorlevel 1 (
    echo [出错] 依赖还是没装上，多半是网络不通。连上网后重新双击 build_exe.bat 就行。
    pause
    exit /b 1
  )
)

.venv\Scripts\python -m PyInstaller --noconfirm --clean --onedir --windowed --name SanXiongDi2 ^
  --add-data "qml;qml" ^
  --add-data "data;data" ^
  --add-data "assets;assets" ^
  main.py
if errorlevel 1 (
  echo.
  echo [出错] 打包失败，把上面红字截图发我看看。
  pause
  exit /b 1
)
echo.
echo 打包完成：dist\SanXiongDi2\SanXiongDi2.exe
pause
