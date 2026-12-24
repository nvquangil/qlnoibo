@echo off
rem ==================================================================================================
rem  COPY_LEN_MAY_CHU.bat - chep ban moi sang MAY CHAY THAT, KHONG SOT FILE.
rem
rem  Vi sao co file nay: 16/12/2026 deploy thieu dung MOT file (backend\utils\lanToaMaRap.js) lam
rem  server khong khoi dong duoc. Chep tay theo danh sach trong tai lieu thi som muon cung sot.
rem
rem  HAI MAY:
rem    - May LAM VIEC ten LIVE. Du an o:
rem        tai cho  : C:\Users\QUAN\Claude\Projects\Quan\QLNoiBo
rem        qua mang : \\live\Users\QUAN\Claude\Projects\Quan\QLNoiBo
rem    - May CHAY THAT ten SERVER. Phan mem o:
rem        tai cho  : D:\QLSX
rem        qua mang : \\server\qlsx
rem
rem  BAM DUP O MAY NAO CUNG DUNG - file tu nhan biet theo TEN MAY:
rem    - Tren LIVE   => day   C:\...\QLNoiBo            SANG  \\server\qlsx
rem    - Tren SERVER => keo   \\live\Users\...\QLNoiBo  VE    D:\QLSX
rem
rem  Muon go tay (vi du may thu ba, hoac duong dan doi):
rem    COPY_LEN_MAY_CHU.bat "duong\dan\NGUON" "duong\dan\DICH"
rem
rem  Khong dung tieng Viet co dau trong file .bat: cmd.exe doc bang bang ma khac se vo lenh.
rem
rem  24/12/2026 (v11.47, Nguyen: "copy roi thi xoa cu di, chi copy file moi"): chep SACH xong (thieu 0, loi 0, lech 0)
rem  thi cac dong danh sach (set DS=...) TU XOA khoi file nay va duoc ghi vao DA_CHEP.txt (lich su, co ngay gio).
rem  Lan sau chi con file moi. Luoi an toan: truoc khi chep, backend\utils\kiem_danh_sach_chep.js liet ke file da SUA
rem  sau lan chep truoc ma KHONG co trong danh sach - hoi Y/N, mac dinh N (dung lai). Dat CHEP_KHONG_HOI=1 = luon N.
rem  Tu ghi de len chinh minh CHI o dong lenh cuoi cung (chep + exit /b trong MOT dong) - cmd khong doc tiep nua.
rem ==================================================================================================
setlocal EnableDelayedExpansion
chcp 65001 >nul

rem ==================================================================================================
rem  TU NHAN BIET MAY - bam dup o may nao cung dung chieu, khong can go tham so.
rem
rem  16/12/2026: ban dau file nay luon lay nguon = thu muc chua no. Bam dup TREN MAY CHAY THAT thi
rem  nguon = D:\QLSX va dich = \\server\qlsx => CUNG MOT CHO, suyt chep de len chinh no. Nay quyet
rem  dinh chieu theo TEN MAY, khong theo noi dat file.
rem ==================================================================================================
set "MAY_LAM_VIEC=LIVE"
set "NGUON_LIVE=\\live\Users\QUAN\Claude\Projects\Quan\QLNoiBo"
set "DICH_SERVER=D:\QLSX"
set "DICH_QUA_MANG=\\server\qlsx"

if /I "%COMPUTERNAME%"=="%MAY_LAM_VIEC%" (
  rem --- Dang o may LAM VIEC: day SANG may chay that ---
  set "ND=%~dp0"
  set "DD=%DICH_QUA_MANG%"
  set "CHIEU=day tu may LAM VIEC sang MAY CHAY THAT"
) else (
  rem --- Dang o may CHAY THAT (hoac may khac): keo VE tu may lam viec ---
  set "ND=%NGUON_LIVE%"
  set "DD=%DICH_SERVER%"
  set "CHIEU=keo tu may LAM VIEC ve MAY CHAY THAT"
)

rem ---- Tham so go tay van thang mac dinh ----
if "%~1"=="" (set "NGUON=%ND%") else (set "NGUON=%~1")
if "%NGUON:~-1%"=="\" set "NGUON=%NGUON:~0,-1%"
if "%~2"=="" (set "DICH=%DD%") else (set "DICH=%~2")
if "%DICH:~-1%"=="\" set "DICH=%DICH:~0,-1%"

echo ==================================================================
echo   CHEP BAN MOI SANG MAY CHAY THAT
echo   May dang go lenh : %COMPUTERNAME%
echo   Chieu chep       : %CHIEU%
echo   Nguon            : %NGUON%
echo   Dich             : %DICH%
echo ==================================================================
echo.

rem ---- Nguon phai LA thu muc du an, khong phai thu muc bat ky ----
if not exist "%NGUON%\backend\server.js" (
  echo [LOI] "%NGUON%" KHONG phai thu muc du an ^(khong thay backend\server.js^).
  echo.
  echo     Neu dang chay TREN MAY CHAY THAT, phai chi ro nguon va dich:
  echo       COPY_LEN_MAY_CHU.bat "\\live\Users\QUAN\Claude\Projects\Quan\QLNoiBo" "C:\qlsx"
  echo.
  pause
  exit /b 1
)

if not exist "%DICH%\backend\server.js" (
  echo [LOI] KHONG THAY "%DICH%\backend\server.js".
  echo.
  echo     Co the do:
  echo       - Chua dang nhap vao may do. Mo Explorer go:  %DICH%  dang nhap mot lan roi chay lai.
  echo       - Hoac duong dan khac: dua vao tham so thu hai, vi du  ... "D:\QLSX"
  echo.
  pause
  exit /b 1
)

rem ==================================================================================================
rem  BAN LENH DANG CHAY CO PHAI BAN MOI NHAT KHONG?
rem
rem  DANH SACH FILE NAM NGAY TRONG FILE NAY. Bam dup ban cu o D:\QLSX thi danh sach cung cu => file
rem  vua them o may lam viec se KHONG BAO GIO duoc chep sang, ma man hinh van bao "12/12 giong het"
rem  => tin la da deploy du, trong khi con thieu. Dung im lang: doi chieu voi ban o NGUON, lech thi dung.
rem
rem  cmd.exe doc file .bat theo vi tri byte trong luc dang chay, nen KHONG ghi de len no giua chung. v11.47 tu don
rem  danh sach CHI bang mot dong lenh cuoi cung (:DON_DS) roi exit ngay - an toan.
rem ==================================================================================================
if exist "%NGUON%\COPY_LEN_MAY_CHU.bat" (
  fc /b "%~f0" "%NGUON%\COPY_LEN_MAY_CHU.bat" >nul 2>&1
  if errorlevel 1 (
    echo [LOI] File lenh dang chay KHAC ban o thu muc nguon - danh sach file co the da cu.
    echo.
    echo        Dang chay : %~f0
    echo        Ban moi   : %NGUON%\COPY_LEN_MAY_CHU.bat
    echo.
    echo        Mo thu muc nguon roi bam dup file O DO:
    echo          %NGUON%
    echo.
    pause
    exit /b 1
  )
)

rem ==================================================================================================
rem  CHAN CHEP DE LEN CHINH NO - phai so THU MUC VAT LY, khong so chuoi.
rem  "D:\QLSX" va "\\server\qlsx" la HAI chuoi khac nhau nhung CUNG MOT CHO khi dung tren may chay
rem  that. So chuoi thi lot (gap that 16/12/2026). Nay tha mot file danh dau vao NGUON roi xem no co
rem  hien o DICH khong - cung cho thi chac chan hien.
rem ==================================================================================================
set "DANHDAU=__kiem_trung_thu_muc_%RANDOM%%RANDOM%.tmp"
echo danh dau> "%NGUON%\%DANHDAU%" 2>nul
if exist "%DICH%\%DANHDAU%" (
  del /q "%NGUON%\%DANHDAU%" 2>nul
  echo [LOI] NGUON va DICH LA CUNG MOT THU MUC - chep se de len chinh no. Dung lai.
  echo.
  echo        Nguon: %NGUON%
  echo        Dich : %DICH%
  echo.
  echo        Dang dung tren may %COMPUTERNAME%. Neu day la MAY CHAY THAT, nguon phai la
  echo        thu muc tren may lam viec, vi du:
  echo          COPY_LEN_MAY_CHU.bat "%NGUON_LIVE%" "%DICH_SERVER%"
  echo.
  pause
  exit /b 1
)
del /q "%NGUON%\%DANHDAU%" 2>nul

rem ==================================================================================================
rem  DANH SACH FILE CAN CHEP - moi ban giao THEM dong moi ngay duoi dong "set DS=" (Claude them bang script).
rem  v11.47: chep SACH xong, cac dong nay TU XOA (xem :DON_DS) va nam trong DA_CHEP.txt. Danh sach TRONG = khong co gi moi.
rem ==================================================================================================
set DS=
set DS=!DS! backend\utils\kiem_ai_audit.js
set DS=!DS! backend\routes\kiemvai.js
set DS=!DS! backend\utils\kiemVaiCauHinh.js
set DS=!DS! backend\utils\kiemVaiPhanTich.js
set DS=!DS! backend\utils\kiemVai.worker.js
set DS=!DS! backend\utils\kiemVaiGiamSat.js
set DS=!DS! backend\utils\kiemVaiAI.js
set DS=!DS! backend\utils\kiem_kiem_vai.js
set DS=!DS! frontend\js\module.kiemvai.js
set DS=!DS! database\migration_v940.sql
set DS=!DS! backend\utils\aiAudit\nhaCungCap.js
set DS=!DS! backend\utils\kiem_danh_sach_chep.js
set DS=!DS! backend\routes\qlsx.js
set DS=!DS! backend\routes\hrm.js
set DS=!DS! backend\routes\congno.js
set DS=!DS! backend\routes\khovai.js
set DS=!DS! frontend\js\common.js
set DS=!DS! frontend\js\module.khovai.js
set DS=!DS! frontend\js\module.marap.js
set DS=!DS! frontend\js\module.phanbovip.js
set DS=!DS! frontend\js\module.dashboard.js
set DS=!DS! backend\routes\zalocanhan.js
set DS=!DS! frontend\js\module.zalo.js
set DS=!DS! frontend\js\module.congno.js
set DS=!DS! frontend\js\module.payroll.js
set DS=!DS! frontend\js\module.khohang.js
set DS=!DS! backend\utils\lanToaMaRap.js
set DS=!DS! backend\utils\zaloCaNhan.js
set DS=!DS! backend\utils\kiem_zalo_ca_nhan.js
set DS=!DS! backend\utils\kiem_sua_phieu_bh_tu_congno.js
set DS=!DS! backend\utils\kiem_gia_vai_gia_cong_dong_goi.js
set DS=!DS! frontend\js\module.temnhan.js
set DS=!DS! frontend\js\module.tailieukythuat.js
set DS=!DS! backend\utils\kiem_tem_nhan.js
set DS=!DS! backend\utils\kiem_dinh_dang_khoi_tem.js
set DS=!DS! backend\utils\kiem_kho_giay_ban_in.js
set DS=!DS! backend\utils\congThucLai.js
set DS=!DS! backend\routes\baocao.js
set DS=!DS! backend\utils\khoanVay.js
set DS=!DS! backend\routes\khoanvay.js
set DS=!DS! backend\middleware\auth.js
set DS=!DS! backend\routes\users.js
set DS=!DS! backend\routes\auth.js
set DS=!DS! backend\utils\loadUserContext.js
set DS=!DS! backend\utils\phienBanQuyen.js
set DS=!DS! backend\utils\chongDoMatKhau.js
set DS=!DS! backend\utils\telegram.js
set DS=!DS! backend\utils\khoaTaiKhoan.js
set DS=!DS! backend\routes\pccc.js
set DS=!DS! backend\utils\pcccGiamSat.js
set DS=!DS! backend\utils\pcccGiamSat.worker.js
set DS=!DS! backend\utils\pcccYolo.js
set DS=!DS! backend\utils\pcccAnhCamera.js
set DS=!DS! backend\utils\pcccQuetMang.js
set DS=!DS! backend\utils\pcccThongBao.js
set DS=!DS! backend\utils\pcccGoiDien.js
set DS=!DS! backend\utils\pcccCauHinh.js
set DS=!DS! backend\utils\kiem_pccc.js
set DS=!DS! frontend\js\module.pccc.js
set DS=!DS! database\migration_v930.sql
set DS=!DS! ecosystem.config.js
set DS=!DS! services\fire_detector\fire_worker.py
set DS=!DS! services\fire_detector\requirements.txt
set DS=!DS! services\fire_detector\setup.cmd
set DS=!DS! .gitignore
set DS=!DS! services\fire_detector\README.md
set DS=!DS! database\migration_v939.sql
set DS=!DS! backend\.env.example
set DS=!DS! backend\routes\marap.js
set DS=!DS! backend\routes\upload.js
set DS=!DS! backend\utils\nenAnh.js
set DS=!DS! database\migration_v937.sql
set DS=!DS! backend\routes\phanbovip.js
set DS=!DS! backend\utils\phanBoKhachVip.js
set DS=!DS! database\migration_v938.sql
set DS=!DS! backend\utils\nhacKhoanVay.js
set DS=!DS! database\migration_v935.sql
set DS=!DS! database\migration_v936.sql
set DS=!DS! backend\server.js
set DS=!DS! backend\utils\giaBanTheoNhom.js
set DS=!DS! frontend\css\style.css
set DS=!DS! frontend\css\mobile.css
set DS=!DS! frontend\js\module.mypay.js
set DS=!DS! backend\routes\payroll.js
set DS=!DS! backend\utils\kiem_gia_ban_theo_nhom.js
set DS=!DS! backend\utils\kiem_o_chon_ngan.js
set DS=!DS! backend\utils\kiem_o_chon_so_danh_sach.js
set DS=!DS! backend\utils\kiem_dashboard_the_chi_tiet.js
set DS=!DS! backend\utils\kiem_dashboard_so_congno.js
set DS=!DS! backend\utils\kiem_doanh_thu_thuan_dashboard_bao_cao.js
set DS=!DS! backend\utils\kiem_quyen_tu_lam_moi.js
set DS=!DS! backend\utils\kiem_danh_muc_ma_rap.js
set DS=!DS! backend\utils\kiem_tem_nhieu_cot.js
set DS=!DS! backend\utils\kiem_phan_bo_vip.js
set DS=!DS! backend\utils\kiem_khoa_tai_khoan_dang_nhap.js
set DS=!DS! backend\utils\hangDoiGiaVon.js
set DS=!DS! backend\routes\danhmuc.js
set DS=!DS! frontend\js\module.danhmuc.js
set DS=!DS! database\migration_v934.sql
set DS=!DS! backend\utils\kiem_khoan_vay.js
set DS=!DS! database\migration_v933.sql
set DS=!DS! backend\utils\temNhan.js
set DS=!DS! backend\utils\maRapCuaDon.js
set DS=!DS! backend\utils\kiem_anh_va_marap_ban_in.js
set DS=!DS! backend\utils\kiem_cot_migration.js
set DS=!DS! backend\utils\kiem_phieu_thu_ncc.js
set DS=!DS! backend\utils\kiem_qlsx_v1091.js
set DS=!DS! backend\utils\kiem_qlsx_v1092.js
set DS=!DS! backend\utils\kiem_qlsx_v1093.js
set DS=!DS! frontend\js\module.qlsx.js
set DS=!DS! frontend\index.html
set DS=!DS! frontend\m.html
set DS=!DS! database\migration_v931.sql
set DS=!DS! database\migration_v932.sql
set DS=!DS! database\soi_marap_v931.sql
set DS=!DS! docs\TRIEN_KHAI_v936_v940.md

rem ---- Buoc 0: danh sach co gi khong? TRONG = lan truoc da chep sach va tu don, khong co file moi ----
set "DSTMP=%TEMP%\__chep_ds_%RANDOM%%RANDOM%.txt"
setlocal DisableDelayedExpansion
%SystemRoot%\System32\findstr.exe /b /c:"set DS=!DS! " "%~f0" > "%DSTMP%"
endlocal
set /a SODONG=0
rem (goi find.exe/findstr.exe bang duong dan day du: may co Git/MSYS trong PATH thi "find" la GNU find, quet ca o dia roi treo)
for /f %%N in ('type "%DSTMP%" ^| %SystemRoot%\System32\find.exe /c /v ""') do set /a SODONG=%%N
if !SODONG! EQU 0 (
  echo   Danh sach TRONG - khong co file moi nao de chep. Lan truoc da chep sach va tu don ^(xem DA_CHEP.txt^).
  echo   Them dong moi vao danh sach trong file nay roi bam lai.
  del /q "%DSTMP%" 2>nul
  pause
  exit /b 0
)
set "DSDAI=!DS:~7000!"
if defined DSDAI (
  echo   [LOI] Danh sach qua dai ^(hon 7000 ky tu^) - cmd.exe se cat bot ma khong bao. Chia lam hai lan chep.
  del /q "%DSTMP%" 2>nul
  pause
  exit /b 1
)

rem ---- Buoc 0b: file nao SUA sau lan chep truoc ma KHONG co trong danh sach? ^(luoi an toan, can node^) ----
set "TIEPTUC=Y"
where node >nul 2>&1
if errorlevel 1 (
  echo   [canh bao] khong co node o may nay - bo qua phep kiem "file sua ma chua vao danh sach".
) else if exist "%NGUON%\backend\utils\kiem_danh_sach_chep.js" (
  node "%NGUON%\backend\utils\kiem_danh_sach_chep.js" "%NGUON%" "%DSTMP%" "%NGUON%\DA_CHEP.txt"
  if errorlevel 2 (
    echo.
    if defined CHEP_KHONG_HOI (
      set "TIEPTUC=N"
    ) else (
      choice /C YN /N /T 30 /D N /M "   Van chep tiep? [Y/N] - 30 giay nua tu dong N: "
      if errorlevel 2 set "TIEPTUC=N"
    )
  )
)
del /q "%DSTMP%" 2>nul
if "!TIEPTUC!"=="N" (
  echo   Dung lai de them file vao danh sach. KHONG chep gi.
  pause
  exit /b 1
)
echo.

set /a TONG=0
set /a DAOK=0
set /a LOI=0
set /a THIEU=0
set "DSTHIEU="
set "DSLOI="
set "DSLECH="

echo --- Buoc 1: kiem thu muc nguon ^(chua chep gi^) ---
for %%F in (!DS!) do (
  set /a TONG+=1
  if exist "%NGUON%\%%F" (
    echo   [co]     %%F
  ) else (
    set /a THIEU+=1
    set "DSTHIEU=!DSTHIEU! %%F"
    echo   [THIEU]  %%F
  )
)
echo.

if !THIEU! GTR 0 (
  echo ==================================================================
  echo   DUNG LAI: thieu !THIEU! file o thu muc nguon.
  echo  !DSTHIEU!
  echo   KHONG chep gi ca - de khong de may chu o trang thai nua voi.
  echo ==================================================================
  pause
  exit /b 1
)

echo --- Buoc 2: chep !TONG! file ---
for %%F in (!DS!) do (
  rem 16/12/2026: KHONG dung %%~pF o day. Trong for-chuoi no phan giai theo THU MUC HIEN HANH,
  rem khong phai cat phan thu muc cua chuoi => tao nham thu muc, copy bao "cannot find the path".
  rem Lay thu muc tu chinh DUONG DAN DICH DAY DU. Va goi mkdir thang, khong "if not exist":
  rem `if exist "...\"` (co dau \ o cuoi) tra loi SAI cho thu muc chua ton tai.
  set "DFILE=%DICH%\%%F"
  for %%G in ("!DFILE!") do mkdir "%%~dpG" 2>nul
  copy /Y "%NGUON%\%%F" "!DFILE!" >nul
  if errorlevel 1 (
    set /a LOI+=1
    set "DSLOI=!DSLOI! %%F"
    echo   [LOI]  %%F
  ) else (
    set /a DAOK+=1
    echo   [ok]   %%F
  )
)
echo.

echo --- Buoc 3: doi chieu TUNG BYTE file da chep ---
set /a KHOP=0
set /a LECH=0
for %%F in (!DS!) do (
  fc /b "%NGUON%\%%F" "%DICH%\%%F" >nul 2>&1
  if errorlevel 1 (
    set /a LECH+=1
    set "DSLECH=!DSLECH! %%F"
    echo   [LECH]  %%F
  ) else (
    set /a KHOP+=1
  )
)
echo   !KHOP!/!TONG! file giong het ban nguon.
if !LECH! GTR 0 echo   [LOI] !LECH! file CHUA giong - chep lai hoac kiem quyen ghi.
echo.

echo ==================================================================
echo   Da chep !DAOK!/!TONG! file, loi !LOI!, lech !LECH!.
if !LOI! GTR 0  echo   [LOI]  chep HONG   :!DSLOI!
if !LECH! GTR 0 echo   [LOI]  CHUA giong  :!DSLECH!
echo ==================================================================
echo.
rem v11.47: chep SACH (thieu 0, loi 0, lech 0, co file) => cuoi cung se tu don danh sach (:DON_DS)
set "DON=0"
if !THIEU! EQU 0 if !LOI! EQU 0 if !LECH! EQU 0 if !TONG! GTR 0 set "DON=1"

rem ==================================================================================================
rem  BUOC 4 - TU DONG: kiem cot migration, restart, chay bo kiem.
rem
rem  CHI tu chay khi DU CA BON dieu kien, thieu mot la in huong dan go tay:
rem    1. Dang dung TREN MAY CHAY THAT. Dung o may LAM VIEC thi khong co duong nao goi pm2 o may
rem       kia - dung tu bia ra mot buoc "da restart" khong co that.
rem    2. Dich la o dia tai cho, khong phai \\may\thumuc (cung y 1).
rem    3. Chep SACH: loi 0 VA lech 0. Restart khi con thieu file = pm2 crash loop, ca nha may mat
rem       phan mem (da xay ra 16/12/2026).
rem    4. Cot migration DA CO THAT tren CSDL. Day la THU TU BAT BUOC: coCotQLSX() nho ket qua do cot
rem       VINH VIEN trong tien trinh, nen chay migration SAU pm2 restart thi cot co trong CSDL ma
rem       phan mem van nho la "khong co" => tinh nang chet CAM, khong bao loi gi.
rem ==================================================================================================
set "TUDONG=1"
if /I "%COMPUTERNAME%"=="%MAY_LAM_VIEC%" set "TUDONG=0"
if "%DICH:~0,2%"=="\\" set "TUDONG=0"
if !LOI! GTR 0 set "TUDONG=0"
if !LECH! GTR 0 set "TUDONG=0"

if "!TUDONG!"=="0" goto LAMTAY

where node >nul 2>&1
if errorlevel 1 (
  echo   [LOI] Khong thay "node" trong PATH - khong tu chay duoc buoc 4.
  goto LAMTAY
)

echo --- Buoc 4a: kiem cot migration ^(CHI DOC, chua restart^) ---
pushd "%DICH%\backend"
node utils\kiem_cot_migration.js
set "MIGLOI=!errorlevel!"
popd
echo.
if not "!MIGLOI!"=="0" (
  echo ==================================================================
  echo   [LOI] THIEU COT tren CSDL - DUNG LAI, KHONG restart.
  echo         Chay migration truoc roi bam dup lai file nay:
  echo           sqlcmd -S server -d QLNoiBo -i "%DICH%\database\migration_v931.sql"
  echo ==================================================================
  echo.
  goto HET
)

echo --- Buoc 4b: khoi dong lai ---
choice /C YN /N /T 5 /D Y /M "   Restart pm2 bay gio? [Y/N] - 5 giay nua tu dong Y: "
if errorlevel 2 (
  echo   Bo qua restart theo yeu cau. Ban moi CHUA chay - nho tu go: pm2 restart all
  echo.
  goto HET
)
call pm2 restart all
if errorlevel 1 (
  echo   [LOI] pm2 restart that bai - go tay: pm2 restart all
  echo.
  goto HET
)
echo   [ok] da restart.
echo.

echo --- Buoc 4c: bo kiem ^(chi in chi tiet khi HONG^) ---
set /a KIEMLOI=0
pushd "%DICH%\backend"
for %%K in (kiem_qlsx_v1091.js kiem_qlsx_v1092.js kiem_qlsx_v1093.js kiem_sua_phieu_bh_tu_congno.js kiem_gia_vai_gia_cong_dong_goi.js kiem_dinh_dang_khoi_tem.js kiem_kho_giay_ban_in.js kiem_khoan_vay.js kiem_gia_ban_theo_nhom.js kiem_o_chon_ngan.js kiem_o_chon_so_danh_sach.js kiem_dashboard_the_chi_tiet.js kiem_quyen_tu_lam_moi.js kiem_danh_muc_ma_rap.js kiem_tem_nhieu_cot.js kiem_phan_bo_vip.js kiem_khoa_tai_khoan_dang_nhap.js kiem_pccc.js kiem_kiem_vai.js) do (
  node "utils\%%K" > "%TEMP%\__kiem_%%K.txt" 2>&1
  if errorlevel 1 (
    set /a KIEMLOI+=1
    echo   [LOI]  %%K - CO MUC SAI, chi tiet:
    type "%TEMP%\__kiem_%%K.txt"
  ) else (
    echo   [ok]   %%K - TAT CA PHEP KIEM DAT
  )
  del /q "%TEMP%\__kiem_%%K.txt" 2>nul
)
popd
echo.

echo ==================================================================
if "!KIEMLOI!"=="0" (
  echo   XONG. Chep sach, cot du, da restart, bo kiem DAT.
) else (
  echo   [LOI] !KIEMLOI! bo kiem CO MUC SAI - doc o tren.
)
echo   Con lai duy nhat: Ctrl+F5 mot lan tren trinh duyet.
echo ==================================================================
echo.

rem --------------------------------------------------------------------------------------------------
rem  Buoc 4d DAT SAU khung tong ket CO Y: `pm2 logs` la lenh duy nhat o day co the treo (thieu
rem  --nostream, hoac pm2 doi doi khong hieu co do). Treo o day thi moi thu quan trong DA HIEN
rem  xong o tren, bam Ctrl+C la het - khong mat ket qua.
rem --------------------------------------------------------------------------------------------------
echo --- Buoc 4d: 20 dong log loi gan nhat ^(treo thi Ctrl+C, khong sao^) ---
call pm2 logs --err --lines 20 --nostream
echo.
echo   Thay "Cannot find module" la van con sot file - bao lai ngay.
echo.
goto HET

:LAMTAY
echo   CON LAI PHAI LAM TAY - dung thu tu nay, GO TREN MAY CHAY THAT:
echo.
if /I "%COMPUTERNAME%"=="%MAY_LAM_VIEC%" echo   ^(Dang o may LAM VIEC nen khong tu chay duoc - pm2 nam o may kia.^)
if !LOI! GTR 0  echo   ^(Chep con LOI nen co y KHONG tu restart - sua xong hay chay lai.^)
if !LECH! GTR 0 echo   ^(Con file LECH nen co y KHONG tu restart - sua xong hay chay lai.^)
echo.
echo   1. Kiem cot migration TRUOC khi restart ^(chi doc^):
echo        pushd "%DICH%\backend"
echo        node utils\kiem_cot_migration.js
echo      Thieu cot thi chay:
echo        sqlcmd -S server -d QLNoiBo -i "database\migration_v931.sql"
echo.
echo   2. Khoi dong lai:
echo        pm2 restart all
echo.
echo   3. Chay bo kiem - PHAI ra "TAT CA PHEP KIEM DAT":
echo        node utils\kiem_qlsx_v1091.js
echo        node utils\kiem_qlsx_v1092.js
echo        node utils\kiem_qlsx_v1093.js
echo        popd
echo.
echo   4. Xem log xem con sot file khong:
echo        pm2 logs --err --lines 20 --nostream
echo      Thay "Cannot find module" la van con sot file - bao lai ngay.
echo.
echo   5. Ctrl+F5 mot lan tren trinh duyet.
echo.

:HET
pause
if "!DON!"=="1" goto DON_DS
endlocal
exit /b 0

rem ==================================================================================================
rem  DON DANH SACH sau khi chep SACH (v11.47): ghi cac dong danh sach vao DA_CHEP.txt kem ngay gio, roi ghi de file
rem  nay bang ban KHONG con cac dong do. Ghi de o DONG LENH CUOI CUNG, cung dong voi exit /b: cmd da doc xong dong
rem  do truoc khi thuc thi nen khong bao gio doc tiep tu file da doi.
rem  Tat delayed expansion tam thoi de chuoi "set DS=!DS! " la chu thuong (khong bi thay bang gia tri DS).
rem ==================================================================================================
:DON_DS
set "BATMOI=%TEMP%\__chep_bat_%RANDOM%%RANDOM%.tmp"
set "DACHEP=%NGUON%\DA_CHEP.txt"
setlocal DisableDelayedExpansion
echo rem ===== %DATE% %TIME% - %COMPUTERNAME% - %CHIEU% - dich %DICH% =====>> "%DACHEP%"
%SystemRoot%\System32\findstr.exe /b /c:"set DS=!DS! " "%~f0" >> "%DACHEP%"
%SystemRoot%\System32\findstr.exe /v /b /c:"set DS=!DS! " "%~f0" > "%BATMOI%"
endlocal
if not exist "!BATMOI!" (
  echo   [LOI] Khong tao duoc ban .bat moi - danh sach GIU NGUYEN, lan sau se chep lai cac file nay ^(vo hai^).
  endlocal
  exit /b 0
)
echo   Da don danh sach: !TONG! file ghi vao DA_CHEP.txt; file lenh chi con khung - lan sau chi them file moi.
(if /I not "%~f0"=="%NGUON%\COPY_LEN_MAY_CHU.bat" copy /y "!BATMOI!" "%~f0" >nul) & (copy /y "!BATMOI!" "%NGUON%\COPY_LEN_MAY_CHU.bat" >nul) & (del /q "!BATMOI!" 2>nul) & (endlocal) & (exit /b 0)
