@echo off
REM ================================================================================================
REM  CAP_NHAT_CAI_DAT_VA_PUSH.bat   (v10.45 - 2/12/2026)
REM
REM  LAM 2 VIEC, DUNG NGAY NEU VIEC TRUOC HONG:
REM     1. Gop cac migration moi vao  database\CAI_DAT_DAY_DU.sql
REM        (goi  node database\tao_file_cai_dat.js  - script tu sao luu + tu kiem)
REM     2. git add -A  ->  cho XEM LAI  ->  git commit  ->  git push len GitHub
REM
REM  VI SAO LA .bat CHU KHONG PHAI CLAUDE TU CHAY:
REM     Claude khong co cua so lenh tren may nay (sandbox Linux hong ca phien), va  git push  can
REM     thong tin dang nhap GitHub nam trong Windows Credential Manager cua may Nguyen.
REM
REM  KHONG co dau tieng Viet trong file nay: cmd.exe doc .bat theo bang ma CU, moi dau tieng Viet
REM  deu vo (bai hoc v6.74.5 - backend\utils\gop_ten_khach_npp.bat).
REM
REM  CHAY: bam doi vao file nay (hoac go ten file trong cua so lenh tai thu muc QLNoiBo).
REM ================================================================================================
setlocal
REM  chcp 65001 = bang ma UTF-8 cho CUA SO, de doc duoc thong bao tieng Viet ma node in ra.
REM  (No KHONG cuu duoc chu tieng Viet viet trong chinh file .bat - cmd.exe da doc file nay bang
REM   bang ma cu truoc khi chcp kip chay; vi vay file nay van viet khong dau.)
chcp 65001 >nul 2>nul
REM  "%~dp0." - them dau cham de duong dan KHONG ket thuc bang dau \ (dau \ truoc dau " hay vo)
cd /d "%~dp0."
echo.
echo ================================================================================
echo   QLNoiBo - GOP MIGRATION VAO FILE CAI DAT  +  DAY MA NGUON LEN GITHUB
echo   Thu muc: %CD%
echo ================================================================================
echo.

where node >nul 2>nul
if errorlevel 1 goto khong_co_node
where git >nul 2>nul
if errorlevel 1 goto khong_co_git

echo --------------------------------------------------------------------------------
echo  BUOC 1/3 - Gop migration vao database\CAI_DAT_DAY_DU.sql
echo --------------------------------------------------------------------------------
node database\tao_file_cai_dat.js
if errorlevel 1 goto loi_gop
echo.

echo --------------------------------------------------------------------------------
echo  BUOC 2/3 - Nhung gi se duoc dua len GitHub
echo.
echo  SOAT KY - KHONG duoc co dong nao chua:
echo     .env    node_modules    uploads    zalo_files    *.bak    *.pfx
echo     mau_tin_la.jsonl   (mau tin Zalo THAT - da chan bang .gitignore ngay 2/12;
echo                         neu VAN hien ra o duoi thi no da bi commit tu truoc: HUY lai, bao Claude)
echo --------------------------------------------------------------------------------
git add -A
if errorlevel 1 goto loi_git
git status --short
echo.
set "tra="
set /p tra=Dung het thi go  c  roi Enter de commit + push (bo trong hoac go khac = huy):
if not defined tra goto huy
set "tra=%tra: =%"
if /i not "%tra%"=="c" goto huy
echo.

echo --------------------------------------------------------------------------------
echo  BUOC 3/3 - Commit va push
echo --------------------------------------------------------------------------------
set "nhan=v10.44-v10.45 - Zalo dong bo trang thai tu dien thoai, anh theo mau cua lenh, ma/ten/ten VAT san pham; gop migration v910-v919 vao CAI_DAT_DAY_DU"
echo  Loi commit mac dinh:
echo     %nhan%
echo.
set "tunhap="
set /p tunhap=Go loi commit khac roi Enter (de TRONG = dung loi tren):
if defined tunhap set "nhan=%tunhap%"
echo.
git commit -m "%nhan%"
if errorlevel 1 goto khong_co_gi_moi
git push
if errorlevel 1 goto loi_push
echo.
echo ================================================================================
echo   XONG. Ma nguon da len GitHub (nvquangil/qlnoibo, nhanh main).
echo   CON LAI PHAI LAM TAY: chay migration tren CSDL that va copy file sang D:\QLSX
echo   - xem docs\TRIEN_KHAI_v936_v940.md
echo ================================================================================
goto het

:khong_co_node
echo [LOI] Khong tim thay  node  trong PATH. Mo lai cua so lenh, hoac cai Node.js.
goto het

:khong_co_git
echo [LOI] Khong tim thay  git  trong PATH. Dung GitHub Desktop de commit + push thay the.
goto het

:loi_gop
echo.
echo [LOI] Buoc gop THAT BAI - KHONG commit gi ca.
echo       Doc ky dong bao loi o tren:
echo         - "file migration chua duoc khai" = them ten file vao BO_SUNG trong
echo           database\tao_file_cai_dat.js (hoac vao LOAI_BO_CO_Y neu co y khong gop).
echo         - Neu file CAI_DAT_DAY_DU.sql da hong: chep de
echo           database\CAI_DAT_DAY_DU.truoc_khi_gop.sql  len no.
goto het

:loi_git
echo [LOI] git add that bai - xem thong bao o tren.
goto het

:khong_co_gi_moi
echo.
echo [!] git commit khong tao commit nao - thuong la vi KHONG CO GI THAY DOI
echo     (da commit truoc do roi). Van thu push cho chac:
git push
if errorlevel 1 goto loi_push
goto het

:loi_push
echo.
echo [LOI] git push that bai. Hai ly do thuong gap:
echo       1. Chua dang nhap GitHub tren may nay  -^> mo GitHub Desktop, bam Push mot lan.
echo       2. Tren GitHub co commit moi hon  -^> chay:  git pull --rebase   roi push lai.
goto het

:huy
echo.
echo Da HUY o buoc commit. File cai dat van da duoc gop xong (buoc 1).
echo Cac thay doi dang o trang thai staged - go  git reset  neu muon bo.
goto het

:het
echo.
pause
endlocal
