@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在本机打开预览：http://localhost:8800/
start "" http://localhost:8800/
where python >nul 2>nul && (python -m http.server 8800 & goto :eof)
where node >nul 2>nul && (npx -y serve -l 8800 . & goto :eof)
echo 没有找到 Python 或 Node.js，请安装其中一个后再双击本文件。
pause
