@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在同步最新 Markdown、推送至 Supabase / GitHub / Vercel...
node "%~dp0auto-push.mjs" --vercel
if %errorlevel% neq 0 (
  echo 同步過程出現錯誤，請查看 auto-push.log。
  pause
  exit /b 1
)
echo 完成！
