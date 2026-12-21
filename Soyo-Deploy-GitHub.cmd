@echo off
cd /d "%~dp0"
echo [1/4] Checking GitHub CLI login...
gh auth status
if errorlevel 1 (
  echo Please run "gh auth login -w" first.
  pause
  exit /b 1
)

echo [2/4] Committing Soyo files...
git add -A
git reset -- web-dist .env.local 2>nul
git commit -m "Deploy Soyo responsive Toss-style layout" 2>nul

echo [3/4] Creating/pushing GitHub repo (soyo)...
git remote get-url origin >nul 2>&1
if errorlevel 1 (
  gh repo create soyo --public --source=. --remote=origin --push
) else (
  git push -u origin HEAD
)
if errorlevel 1 (
  echo Push failed. Check the message above.
  pause
  exit /b 1
)

echo [4/4] Enabling GitHub Pages (GitHub Actions)...
for /f "delims=" %%u in ('gh api user --jq .login') do set GH_USER=%%u
gh api -X POST "repos/%GH_USER%/soyo/pages" -f build_type=workflow >nul 2>&1
gh api -X PUT "repos/%GH_USER%/soyo/pages" -f build_type=workflow >nul 2>&1

echo.
echo Done! GitHub Actions is building your site (about 1-2 min).
echo Account: %GH_USER% / Repo: soyo
pause
