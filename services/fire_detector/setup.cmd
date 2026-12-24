@echo off
REM ================================================================================================
REM  setup.cmd  (QLNoiBo v10.88a)  —  Cai moi truong Python cho worker PCCC. Chay MOT LAN.
REM
REM  PM2 KHONG lam thay duoc viec nay: no chi CHAY python.exe, khong tao duoc venv va khong cai
REM  duoc thu vien. Chay file nay xong thi tu do chi can `pm2 start ecosystem.config.js`.
REM
REM  Cach chay: bam doi file nay, HOAC:  cd D:\QLSX\services\fire_detector  &&  setup.cmd
REM ================================================================================================
setlocal
cd /d "%~dp0"
echo.
echo === [1/4] Kiem Python ===
where python >nul 2>nul || (echo   SAI: khong thay python trong PATH. Cai Python 3.10-3.12 ^(64-bit^), nho tick "Add to PATH". & goto :loi)
for /f "tokens=2" %%v in ('python -V 2^>^&1') do set PYV=%%v
echo   Python %PYV%
echo %PYV% | findstr /b "3.13 3.14 3.9 3.8 2." >nul && (echo   SAI: can Python 3.10-3.12. torch/ultralytics chua chay on tren ban nay. & goto :loi)

echo.
echo === [2/4] Tao moi truong ao .venv ===
if exist ".venv\Scripts\python.exe" (
  echo   Da co .venv, bo qua.
) else (
  python -m venv .venv || goto :loi
  echo   Xong.
)

echo.
echo === [3/4] Cai thu vien ^(vai tram MB, lan dau co the 5-15 phut^) ===
".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet
".venv\Scripts\pip.exe" install -r requirements.txt || goto :loi

echo.
echo === [4/4] Kiem ODBC Driver cho SQL Server ===
".venv\Scripts\python.exe" -c "import pyodbc;d=[x for x in pyodbc.drivers() if 'SQL Server' in x];print('   Thay:', d or 'KHONG CO');print('   -> Dat PCCC_ODBC_DRIVER trong backend\\.env dung MOT ten o tren (nen Driver 17).') if d else print('   SAI: chua cai ODBC Driver for SQL Server.')"

echo.
echo ================================================================
echo  XONG PHAN MAY. Con DUNG MOT viec tay nua:
echo    - Dat file model .pt ^(lop fire/smoke^) vao:  %~dp0models\fire_smoke.pt
echo      ^(hoac tro PCCC_MODEL trong backend\.env^)
echo    - Khai PCCC_INTERNAL_KEY + TELEGRAM_* trong backend\.env
echo.
echo  Roi chay:   cd ..\..  ^&^&  pm2 start ecosystem.config.js  ^&^&  pm2 save
echo  Thieu gi, man PCCC se NOI RO tren giao dien ^(khong phai doc log^).
echo ================================================================
goto :het

:loi
echo.
echo ================================================================
echo  DUNG LAI vi loi o tren. Sua roi chay lai file nay.
echo ================================================================
exit /b 1

:het
endlocal
