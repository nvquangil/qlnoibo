# Triển khai v9.36 → v9.40 — danh sách kiểm

*Soạn 10/11/2026. Máy khách hiện đang chạy **v9.33**.*

Đợt này gồm **4 nhóm việc độc lập**. Có thể deploy từng nhóm, nhưng migration phải chạy trước khi `pm2 restart`.

| Nhóm | Nội dung | Migration | Rủi ro tiền |
|---|---|---|---|
| v9.35 | Nội dung công việc → mục 1.5 hợp đồng lao động | `migration_v887` | không |
| v9.36 | Phí vận chuyển vải vào giá thành, không vào công nợ NCC | `migration_v888` | **CÓ** — số "Phải trả NCC" sẽ đổi |
| v9.37 → v9.41 | Sao lưu CSDL tự động (phân hệ mới) + bản sao Google Drive + **sao lưu transaction log** | không | không |
| v9.38 → v9.39 | Tách dải size về Kỹ thuật + cột tỷ lệ vải | `migration_v889` | không (xem §5) |
| **v9.45** | **Lương công nhật theo bảng thực tế** — bộ tính mới, thông số trên hợp đồng, tab Đánh giá KPI, điều chỉnh có lý do, in 3 chữ ký | `migration_v890` | **CÓ** — bảng lương công nhật đổi hẳn cách tính (xem §9) |
| v9.46 | Phiếu bán hàng: tên người lập + giờ/ngày lập dưới ô "Người làm phiếu"; phiếu đã sửa/hủy in "Sửa lần cuối: ai — lúc nào" | `migration_v891` | không (xem §10) |
| v9.47 | Rê chuột vào ảnh nhỏ (thẻ kho hàng hóa, chi tiết hàng hóa, thẻ kho phụ kiện, thẻ kho vải — và mọi ô ảnh nhỏ khác) là hiện to ngay; bấm vẫn mở toàn màn | không | không (xem §11) |
| **v9.48** | Hợp đồng lao động: điều khoản thưởng e) / 3.4 **in theo đúng Kiểu thưởng** đã chọn (KPI / Sản phẩm / Không) thay vì câu KPI cố định | không | không (xem §12) |
| **v9.49** | Chấm công: **kéo tự động từ máy chấm công theo giờ cài đặt** + tổng hợp bảng công; nút "Chạy ngay" | không | không (xem §13) |

*✅ **Đợt v9.35 → v9.48b ĐÃ deploy, migration v887 → v891 đã chạy** (Nguyen xác nhận 12/11/2026). **v9.49 CHƯA deploy** (§13). Việc còn mở: §9.1–§9.3 (khai hợp đồng + 3 giả định lương công nhật) và §8.*

---

## 0. Bắt buộc làm trước — không bỏ qua

🔴 **Bash sandbox của tôi hỏng suốt phiên này (12 lần liên tiếp).** Tôi **không chạy được** `node --check` lẫn bộ tự kiểm nào. Toàn bộ phần dưới là đọc mã bằng tay cộng với rà soát chéo độc lập. Bước 1 và bước 2 dưới đây là lưới an toàn **duy nhất** còn lại.

### Bước 1 — Biên dịch thử. Chạy trên thư mục C:\ (bản sửa), KHÔNG phải D:\

```
cd C:\Users\QUAN\Claude\Projects\Quan\QLNoiBo
node --check backend\utils\saoLuuCSDL.js
node --check backend\utils\lichSaoLuu.js
node --check backend\utils\canhBaoSaoLuu.js
node --check backend\routes\saoluu.js
node --check backend\routes\qlsx.js
node --check backend\routes\hrm.js
node --check backend\routes\khovai.js
node --check backend\routes\danhmuc.js
node --check backend\routes\baocao.js
node --check backend\utils\tienVaiNhap.js
node --check backend\utils\crudFactory.js
node --check frontend\js\module.saoluu.js
node --check frontend\js\module.qlsx.js
node --check frontend\js\module.hrm.js
node --check frontend\js\module.khovai.js
node --check frontend\js\module.danhmuc.js
node --check frontend\js\app.js
node --check backend\utils\luongCongNhat.js
node --check backend\routes\payroll.js
node --check frontend\js\module.payroll.js
node --check frontend\js\module.mypay.js
node --check backend\routes\banhang.js
node --check frontend\js\module.khohang.js
node --check frontend\js\common.js
node --check backend\routes\khohang.js
node --check backend\routes\congno.js
node --check backend\routes\users.js
node --check backend\utils\luongGiaCongInThe.js
node --check frontend\js\module.congno.js
node --check frontend\js\module.users.js
node --check backend\utils\bangLuongTuDong.js
node --check backend\utils\nghiPhep.js
node --check backend\utils\loadUserContext.js
node --check backend\server.js
node --check backend\routes\hopdong.js
node --check backend\routes\publicKy.js
node --check backend\utils\hopDongCore.js
node --check backend\utils\hopDongPdf.js
node --check backend\utils\kySoPdf.js
node --check backend\utils\kiemChuKySo.js
node --check backend\utils\guiOtp.js
node --check backend\utils\nhatKyHopDong.js
node --check backend\utils\thu_ky_so.js
node --check frontend\js\module.hopdong.js
node --check frontend\js\ky.js
node --check frontend\js\kysoclient.js
node --check backend\utils\kyTuXa.js
node --check backend\utils\chuoiTinCay.js
node --check backend\utils\nhacHanKy.js
node --check backend\utils\kiem_hop_dong_gd2.js
node --check backend\routes\baocao.js
node --check backend\routes\dashboard.js
node --check frontend\js\module.baocao.js
node --check frontend\js\module.dashboard.js
node --check backend\utils\kiem_doanh_thu_thuan_dashboard_bao_cao.js
node --check backend\routes\congno.js
node --check frontend\js\module.congno.js
node --check frontend\js\module.hoadon.js
node --check backend\utils\kiem_xem_nam_truoc.js
node --check backend\routes\nhapkho.js
node --check backend\utils\giaNhapHangHoa.js
node --check frontend\js\module.nhapkho.js
node --check backend\utils\kiem_ton_dau_ky_khong_cong_no.js
node --check frontend\js\module.khovai.js
node --check backend\utils\sanLuongTheoLenh.js
node --check backend\routes\qlsx.js
node --check backend\routes\payroll.js
node --check frontend\js\module.qlsx.js
node --check frontend\js\module.payroll.js
node --check frontend\js\module.hrm.js
node --check frontend\js\module.mypay.js
node --check backend\utils\kiem_san_luong_theo_lenh.js
node --check backend\utils\luongCongNhat.js
node backend\utils\kiem_luong_cong_nhat_v945.js
node backend\utils\kiem_dieu_khoan_thuong_hop_dong.js
node backend\utils\kiem_mypay_cham_cong_cua_toi.js
node --check backend\routes\danhmuc.js
node --check frontend\js\module.danhmuc.js
node --check backend\routes\users.js
node --check backend\routes\auth.js
node --check backend\utils\loadUserContext.js
node --check frontend\js\app.js
node --check frontend\js\module.users.js
node backend\utils\kiem_cong_tac_vien_thiet_ke.js
node backend\utils\kiem_mypay_mac_dinh_theo_nhan_vien.js
node --check backend\utils\anhLenhSX.js
node --check backend\routes\hrm.js
node backend\utils\kiem_nghi_phep_le_chuyen_can.js
node --check backend\utils\kieuThuong.js
node --check backend\utils\nghiPhep.js
node --check frontend\js\common.js
node backend\utils\kiem_san_luong_theo_lenh.js
node --check backend\utils\kyGuiDangGiu.js
node --check backend\routes\kygui.js
node --check backend\routes\banhang.js
node --check backend\server.js
node --check frontend\js\module.kygui.js
node --check frontend\js\module.khohang.js
node backend\utils\kiem_hang_ky_gui.js
node --check backend\utils\sanLuongTheoLenh.js
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_san_luong_theo_lenh.js
node --check backend\routes\danhmuc.js
node --check backend\routes\dashboard.js
node --check frontend\js\module.danhmuc.js
node --check frontend\js\module.dashboard.js
node backend\utils\kiem_nhom_khach_hang.js
node --check backend\utils\luongCongNhat.js
node --check backend\routes\hrm.js
node --check frontend\js\module.hrm.js
node --check frontend\js\module.payroll.js
node --check frontend\js\module.mypay.js
node backend\utils\kiem_luong_cong_nhat_v945.js
```

*(6 dòng cuối là v9.78 (§38) — **xăng = số tiền/1 NGÀY × ngày công thực tế (bản chốt v9.79 19/11; cách tính theo km đã bỏ; `module.hrm/payroll.js` lên 9.80, phải copy LẠI)** + mã rập ở list lệnh + vòng tròn theo nhóm; `module.mypay/qlsx/dashboard.js` **9.78**; cần migration_v904. Chạy lại `kiem_dieu_khoan_thuong_hop_dong.js` + `kiem_san_luong_theo_lenh.js` + `kiem_nhom_khach_hang.js` vì đụng mẫu hợp đồng / picker lệnh / biểu đồ.)*

*(5 dòng cuối là v9.77 (§37) — nhóm khách hàng + dashboard theo nhóm; `module.danhmuc/dashboard.js` 9.77; cần migration_v903. Chạy lại `kiem_doanh_thu_thuan_dashboard_bao_cao.js` vì đụng `/kinhdoanh`.)*

*(4 dòng trước đó là v9.76 (§36) — chọn sản phẩm may mẫu theo hợp đồng; `module.qlsx.js` 9.76; cần migration_v902.)*

*(7 dòng `kyGuiDangGiu…kiem_hang_ky_gui` là v9.75 (§35) — `kyGuiDangGiu.js` MỚI, `banhang.js` require lúc nạp; `server.js` vỡ là KHÔNG ai vào được; cần migration_v901 TRƯỚC restart. `danhmuc.js`, `module.danhmuc.js` ở trên v9.75 sửa tiếp — chạy lại; `module.khohang/danhmuc.js` 9.75. Chạy lại `kiem_hang_mau_o_khach.js`, `kiem_chot_ban_hang_mau.js` vì đụng guard sửa phiếu bán hàng.)*

*(2 dòng `kieuThuong.js` / `nghiPhep.js` + chạy lại `kiem_san_luong_theo_lenh.js`, `kiem_luong_cong_nhat_v945.js`, `kiem_dieu_khoan_thuong_hop_dong.js`, `kiem_nghi_phep_le_chuyen_can.js` là v9.73 (§33) — `kieuThuong.js` MỚI, 4 file route/util require lúc nạp; `module.hrm/payroll/mypay/qlsx.js` 9.73; cần migration_v899.)*

*(3 dòng `anhLenhSX…kiem_nghi_phep` + chạy lại `kiem_luong_cong_nhat_v945.js`, `kiem_dieu_khoan_thuong_hop_dong.js` là v9.72 (§32) — `module.hrm.js`, `module.payroll.js` 9.72.)*

*(5 dòng `users.js…module.users.js` + bộ kiểm `kiem_mypay_mac_dinh` chạy lại là v9.71 — §30 mục 3 lương CTV theo mã rập + §31 user bắt đổi mật khẩu; `payroll.js`, `module.payroll.js` 9.71.)*

*(`module.khovai.js` là v9.66; 8 dòng `module.qlsx…kiem_san_luong` là v9.67 (§27); 3 dòng `luongCongNhat…kiem_dieu_khoan` là v9.68 (§28, `module.hrm.js` 9.68); `kiem_mypay_cham_cong` là v9.69 (§29); 3 dòng cuối là v9.70 (§30 — `qlsx.js`, `payroll.js`, `danhmuc.js`, `module.qlsx/payroll/danhmuc/mypay.js` 9.70, cần migration_v896) — sản lượng theo lệnh ⇒ thưởng sản phẩm tự động. `baocao.js`, `congno.js` ở trên v9.66 cũng sửa 1 dòng.)*

*(4 dòng cuối + `baocao`/`dashboard` ở trên là v9.65 (§25) — "xem năm trước" + công nợ "tính đến ngày".)*

*(5 dòng cuối là v9.63 (§24) — doanh thu thuần dashboard = báo cáo. `baocao.js` đã có ở trên (v9.36) nhưng v9.63 sửa tiếp — chạy lại.)*

*(từ `server.js` trở xuống là v9.61 (§22) — `server.js` vỡ là KHÔNG ai vào được phần mềm; `hrm.js` v9.61 thêm 2 dòng cuối — chạy lại. Ba file `kyTuXa.js` / `chuoiTinCay.js` / `nhacHanKy.js` là MỚI của v9.62 (§23); v9.62 sửa tiếp `server.js`, `hopdong.js`, `publicKy.js`, `hopDongCore.js`, `hopDongPdf.js`, `module.hopdong.js`, `ky.js` — chạy lại cả.)*

*(`bangLuongTuDong.js` / `nghiPhep.js` là file MỚI của v9.53 / v9.55; `loadUserContext.js` là v9.59 (§20) — file này nạp quyền cho MỌI lần đăng nhập, vỡ là không ai đăng nhập được; `payroll.js` / `hrm.js` / `congno.js` / `luongCongNhat.js` / `module.payroll.js` / `module.hrm.js` / `module.mypay.js` ở trên v9.53–v9.55 sửa tiếp, `users.js` hai phía v9.59 sửa tiếp — chạy lại.)*

*(bốn dòng v9.45: luongCongNhat / payroll / module.payroll / module.mypay — `hrm.js` hai phía đã có ở trên nhưng v9.45 sửa tiếp, chạy lại. banhang / module.khohang là v9.46; `common.js` là v9.47 — file này nạp cho MỌI màn hình, vỡ cú pháp là cả phần mềm đứng.)*

**Yêu cầu: KHÔNG dòng nào in ra gì cả.** In ra một dòng = máy chủ sẽ không khởi động được.

> Vì sao gắt: lỗi "dấu backtick nằm trong comment bên trong template literal" đã **sập production hai lần** (v7.98, v8.73), và trong chính đợt này rà soát chéo bắt được tôi tái phạm ở `baocao.js`. `node --check` bắt được nó trong 1 giây.

### Bước 2 — Bộ tự kiểm

```
node backend\utils\kiem_sao_luu_csdl.js
node backend\utils\kiem_bang_rieng_theo_dai.js
node backend\utils\kiem_he_so_hieu_luc.js
node backend\utils\kiem_phi_van_chuyen_vai.js
node backend\utils\kiem_noi_dung_cong_viec.js
node backend\utils\kiem_tach_mau_cung_dai.js
node backend\utils\kiem_luong_cong_nhat_v945.js
node backend\utils\kiem_tam_ung_tru_luong.js
node backend\utils\kiem_dau_vet_phieu_ban_hang.js
node backend\utils\kiem_xem_truoc_anh_khi_re_chuot.js
node backend\utils\kiem_xem_anh_dien_thoai.js
node backend\utils\kiem_keo_cham_cong_tu_dong.js
node backend\utils\kiem_quet_ma_vach_phieu_ban_hang.js
node backend\utils\kiem_ma_vach_the_kho.js
node backend\utils\kiem_sl_giao_va_mypay_tu_dong.js
node backend\utils\kiem_bang_luong_tu_tinh_lai.js
node backend\utils\kiem_nghi_phep_le_chuyen_can.js
node backend\utils\kiem_mypay_mac_dinh_theo_nhan_vien.js
node backend\utils\kiem_mypay_luong_trai_vai_cat.js
node backend\utils\kiem_hop_dong_ky_dien_tu.js
node backend\utils\kiem_hop_dong_gd2.js
node backend\utils\kiem_doanh_thu_thuan_dashboard_bao_cao.js
node backend\utils\kiem_xem_nam_truoc.js
node backend\utils\kiem_ton_dau_ky_khong_cong_no.js
```

*(`kiem_hop_dong_ky_dien_tu.js` mục 7 KÝ THẬT bằng chứng thư tự ký — chỉ chạy khi đã `npm install` các thư viện v9.61 (§22); chưa cài thì in "⏭ BO QUA", không đỏ. `kiem_hop_dong_gd2.js` (v9.62, §23) cũng vậy ở mục 2 và 3; mục 3 ghi tạm một file `__kiem_tam_root.pem` vào `backend\chungthu_goc\` rồi tự xóa — nếu bộ kiểm sập giữa chừng mà file còn, XÓA TAY (đó là CA giả).)*

**Hoặc một lệnh chạy hết** (từ 12/11, chạy cả bộ cũ lẫn mới — đừng chọn tay nữa, v9.45 đã sót 4 phép vì chọn tay):

```
node backend\utils\kiem_tat_ca.js --nhanh
```

*(`kiem_xem_anh_dien_thoai.js` là bộ kiểm cũ của lightbox v7.77 — chạy lại vì v9.47 chèn mã ngay dưới khối đó trong `common.js`; mục 2 của nó cần jsdom, không có thì tự bỏ qua, không phải lỗi.)*

`kiem_luong_cong_nhat_v945.js` chạy **bộ tính thật trên đúng 47 dòng của file `Tháng 10.2026.xlsx`** — đỏ ở dòng nào là công thức tôi giải mã sai dòng đó. `kiem_tam_ung_tru_luong.js` (v9.32) phải chạy lại vì v9.45 đổi route tính lương.

**Đỏ nào cũng gửi tôi nguyên văn, đừng tự sửa.** Bộ kiểm có thể đỏ oan — và đỏ oan là lỗi của tôi, không phải của anh.

### Bước 2b — Kết quả lần chạy ĐỦ 88 bộ đầu tiên (anh chạy 14/11): 40 đỏ, đã phân loại

Lần đầu `kiem_tat_ca.js` chạy hết 88 bộ (trước đây mỗi đợt chỉ chạy vài bộ chọn tay) nên lòi ra bộ kiểm **mục ruỗng tích lũy nhiều tháng**: bộ viết ở bản X ghim cứng số cột / số lần gọi / `?v=` đúng bằng X, bản sau đổi là đỏ dù mã đúng.

| Nhóm | Bộ | Đã làm |
|---|---|---|
| **Thuộc đợt này** | `kiem_ma_vach_the_kho` (1 đỏ oan: regex `class="kh-mavach-quet"` trong khi class thật là `btn small secondary kh-mavach-quet`) · `kiem_keo_cham_cong_tu_dong` ("chênh 3": phép kiểm dùng `Math.round(2 ngày 23h59)` = 3 — mã đúng; **và** phát hiện bộ này từ 13/11 **treo im ở mục 7** rồi Node thoát mã 0 không in KET QUA — "xanh giả". Nay stub trả máy thứ 2 ngay + canh gác 20 s) | sửa bộ kiểm, chạy lại |
| **Đỏ oan do bản sau đổi mã** | `kiem_luong_cong_nhat_v945` ([123/123] → file sinh lại là [123/124]) · `kiem_dau_vet_phieu_ban_hang` (nới [124/124]) · `kiem_o_tim_moi_danh_sach` (payroll 6→7 chỗ gọi vì tab KPI v9.45; `dataset.tim` → `hasAttribute('data-tim')`) · `kiem_tam_ung_tru_luong` (SQL `bp.TenBoPhan AS BoPhan` sau rà chéo) · `kiem_bao_gia_gia_sau_thue` / `kiem_cong_no_loc_ky` / `kiem_co_gui_mau_so_cong_no` / `kiem_luong_cat_marap_excel` (ghim `?v=` bằng đúng, nay ≥) · `kiem_so_quy_tren_dashboard` (stub thiếu `themOTimTuDong` v9.05) · `kiem_zalo_webhook` (2 phép 🔴 thứ tự: `indexOf('xuLy(sk)')` bắt nhầm dòng ĐỊNH NGHĨA hàm nằm trên route — thứ tự thật ĐÚNG, mã an toàn) | sửa bộ kiểm |
| **Lỗi thật, đã sửa mã** | `kiem_tam_ung_tru_luong`: v9.45 đổi route tính lương sang `ISNULL(TrangThaiLaoDong,'') <> 'Đã nghỉ việc'` (NULL = đang làm) nhưng ô chọn nhân viên ở phiếu chi (`congno.js GET /nhanvien`) vẫn `<>` (NULL bị loại) ⇒ người trạng thái NULL có lương mà không ứng được. **Sửa `backend\routes\congno.js` theo luật v9.45** — copy file này cùng đợt, `pm2 restart` | sửa mã |
| **Thiếu môi trường** | 9 bộ `Cannot find module 'jsdom'` (be_rong_cot_form, chon_danh_muc_ma_hang, cot_stt_tu_dong, gia_nhap_ma_hang, gia_thanh_chi_phi_chung, lenh_sx_phieu_nhap_kho, phieu_kem_chuyen_thang, tim_kiem_lenh_sx, xuat_in_cong_no) | `kiem_tat_ca` nay ghi **BOQUA**, không tính đỏ. Muốn chạy: `cd backend && npm install --no-save jsdom` (không vào package.json, máy chủ không cần) |
| **Mục ruỗng cũ, CHƯA rà** (không nằm trong mã đợt này) | `kiem_excel_phieu_ban_hang` (13 cột vs 12 — cột "Chương trình KM" v8.70 thêm sau) · `kiem_hang_mau_o_khach` (route chốt bán mẫu v9.08 tự viết lại câu "đã trả") · `kiem_tong_tien_phieu_nhap_vai` (đỏ sẵn từ trước v9.36, đã ghi ở trên) · `kiem_sao_luu_csdl` (5) · `kiem_so_ke_toan` (10) · `kiem_v754` (5) · `kiem_kho_nhap_nhieu_dot` (4) · `kiem_cong_no_doi_tac_2_chieu` (2) · `kiem_danh_sach_moi_nhat_len_dau` (2) · `kiem_dashboard_so_congno` · `kiem_he_so_hieu_luc` · `kiem_in_phieu_xuat_tra_ncc` · `kiem_nhap_lai_hang_hoa` · `kiem_nhaplai_bat_loi` · `kiem_phieu_thu_ncc` · `kiem_sua_phieu_nhap_lai` · `kiem_thong_ke_chi_tiet` · `kiem_tracuu_ma_cong_khai` · `kiem_chon_cay_kg_met` · `kiem_lenh_sx_o_phieu_nhap` (bộ kiểm tự vỡ cú pháp) | **chưa đụng** — cần một buổi riêng đọc từng cặp bộ kiểm ↔ mã để tách "bộ kiểm cũ" với "lỗi thật". 4 bộ có mùi lỗi thật: `kiem_danh_sach_moi_nhat_len_dau` (sổ quỹ bị đảo chiều — bộ kiểm từng khóa "đảo là SAI"), `kiem_he_so_hieu_luc` (nút Sửa/Xóa sổ cắt gác sai quyền — cùng họ lỗi v9.27), `kiem_chon_cay_kg_met` (lấy `vc.SoMet` làm số đã cấp), `kiem_sua_phieu_nhap_lai` (lưới thiếu dòng) |

**Luật từ nay:** bộ kiểm không ghim `?v=` bằng đúng, không ghim số cột/số chỗ gọi nếu không kèm lý do; bộ kiểm có `await` phải có canh gác thời gian (treo = Node thoát mã 0 = xanh giả).

⚠️ **Biết trước một chỗ đỏ KHÔNG phải do đợt này:** `kiem_tong_tien_phieu_nhap_vai.js` dòng 107 đỏ sẵn **từ trước v9.36** (nó đòi `congno.js` gọi `bieuThucTienCay(` 4 lần, thực tế 3 — bảng chứng từ đã dời sang `utils/chungTu.js`). Thấy đỏ đừng truy vào v9.36.

---

## 1. Trước khi deploy — hai câu SQL phải chạy

### 1.1 🔴 Ước lượng chênh lệch "Phải trả NCC" (v9.36)

Số công nợ NCC **sẽ đổi** sau v9.36. Phải biết trước đổi bao nhiêu, nếu không thì sau deploy không phân biệt được "đổi do tính năng mới" với "có người sửa phiếu".

Câu SQL nằm ở **`docs/PRD_v936_phi_van_chuyen_vai.md` §7**. Chạy, chụp màn hình kết quả, giữ lại.

### 1.2 Mẫu hợp đồng đã bị sửa trong CSDL chưa (v9.35)

```sql
SELECT MaMau FROM MauVanBanHRM WHERE MaMau IN ('HDLD_CHINHTHUC','HDLD_THUVIEC');
```

- **Không ra dòng nào** → tốt, phần mềm dùng mẫu gốc, tính năng chạy đúng.
- **Ra dòng** → mẫu đó đã bị sửa tay trước v9.35 và **không có chỗ cắm `{{NoiDungCongViec}}`**. Gõ nội dung vào sẽ lưu được, hiện được trên màn hình, mà **bản hợp đồng IN RA vẫn là điều khoản cũ**. v9.35 có toast cảnh báo, nhưng tốt nhất là sửa lại mẫu trước.

---

## 2. Migration — chạy TRƯỚC `pm2 restart`

Ba file, chạy theo thứ tự, trên CSDL `QLNoiBo` ở máy chủ:

```
database\migration_v887.sql    -- HopDongLaoDong.NoiDungCongViec
database\migration_v888.sql    -- VaiCay.PhiVanChuyenDonGia + NhaCungCap.PhiVanChuyenDonGia/DVT
database\migration_v889.sql    -- DonHangDaiSize.TyLeVai
database\migration_v890.sql    -- v9.45: HopDongLaoDong +6 cột, CauHinhLuong +4 cột, BangLuongChiTiet +16 cột,
                               --        3 bảng mới (HopDongSanPham, DanhGiaKPI, ThuongSanPhamThang), ChucNang PAYROLL/kpi
database\migration_v891.sql    -- v9.46: PhieuBanHang.NguoiSuaID + UpdatedAt (ai sửa/hủy, lúc nào)
database\migration_v892.sql    -- v9.55 (14/11, §18): 3 bảng mới (HopDongChuyenCan, NgayLeChung, PhieuNghi),
                               --        BangLuongChiTiet.SoKhongPhep, nới CHECK KieuThuong thêm 'ChuyenCan',
                               --        ChucNang PAYROLL/nghiphep (v9.57: tab "Tạo giấy nghỉ phép / Nghỉ cá nhân")
database\migration_v893.sql    -- v9.61 (14/11, §22): HỢP ĐỒNG MUA BÁN + KÝ ĐIỆN TỬ — 8 bảng mới (MauHopDongMB(+LichSu),
                               --        HopDongMB, HopDongMBHang, HopDongMBBenKy, HopDongMBLink, HopDongMBOTP, HopDongMBNhatKy),
                               --        KhachHang +9 cột, Module HOPDONG + 4 ChucNang (kyso MacDinhCho=0), mẫu HDMB_CHUAN
database\migration_v894.sql    -- v9.62 (14/11, §23): HopDongMB +5 cột (LoaiVanBan HopDong|PhuLuc|ThanhLy, HopDongChaID,
                               --        SoHoaDon, NgayHoaDon, NhacLanCuoi), HopDongMBBenKy +3 (KyTuXaNha, KyTuXaUserId, ChuoiTinCay),
                               --        2 mẫu PHULUC_CHUAN / THANHLY_CHUAN. CHẶN (RAISERROR) nếu chưa chạy v893.
database\migration_v895.sql    -- v9.67 (16/11, §27): DonHangSanXuat.NhanVienMayMauID (FK NhanVien), bảng SanLuongTheoLenh
                               --        (lệnh + người + tên SP + SL + ngày; Nguon MayMau|Tay), ChucNang QLSX/sanluong + MYPAY/sanluongcuatoi
                               --        (cả hai MacDinhCho = 0 — phải tick). Độc lập v892–v894.
database\migration_v896.sql    -- v9.70 (16/11, §30): bảng CongTacVien (đơn giá thiết kế / lệnh), DonHangSanXuat.CongTacVienID (FK),
                               --        ChucNang DANHMUC/congtacvien + PAYROLL/luongctv. Độc lập.
database\migration_v897.sql    -- v9.71 (16/11, §31): Users.PhaiDoiMatKhau (user tạo không mật khẩu ⇒ bắt đổi lần đầu). Độc lập.
database\migration_v898.sql    -- v9.72 (17/11, §32): HopDongChuyenCan.SoNgayNghiToiDa (chuyên cần theo số ngày nghỉ). Sau v892.
database\migration_v899.sql    -- v9.73 (17/11, §33): KieuThuong NVARCHAR(50) + bỏ CHECK (nhiều kiểu thưởng); BLCT.KieuThuong 50;
                               --        PhieuNghi.NuaNgay (nghỉ ½ ngày). Sau v890 + v892.
database\migration_v900.sql    -- v9.74 (17/11, §34): HopDongLaoDong.ChuyenCanTinhCN (chuyên cần có đếm CN không, mặc định 1). Độc lập.
database\migration_v901.sql    -- v9.75 (17/11, §35): HÀNG KÝ GỬI — 4 bảng PhieuKyGui*/PhieuKyGuiTra*, PhieuBanHangChiTiet.KyGuiCTID,
                               --        KhachHang.PhanTramCKKyGui, ChucNang KHOHANG/kygui. Độc lập. 🔴 TRƯỚC pm2 restart (crudFactory khách hàng).
database\migration_v902.sql    -- v9.76 (17/11, §36): DonHangSanXuat.MayMauTenSP (sản phẩm may mẫu chọn theo danh mục hợp đồng). Sau v895.
database\migration_v903.sql    -- v9.77 (19/11, §37): NhomKhachHang + KhachHang.NhomKhachHangID + ChucNang DANHMUC/nhomkhachhang. Độc lập.
database\migration_v904.sql    -- v9.78 (19/11, §38): CauHinhLuong.XangXeDonGiaKm + HopDongLaoDong.SoKmDiLam (2 cột để đó, v9.79 không đọc). Sau v890.
database\migration_v905.sql    -- v9.81 (19/11, §39): SanLuongTheoLenh.DonHangID cho NULL + cột MaHangCu + CHECK (làm lại mã cũ). Sau v895.
⛔ database\migration_v906.sql -- v9.82 (19/11): SoSizeRi — HẾT HIỆU LỰC NGAY TRONG NGÀY (v9.85 dùng HeSoQuyDoi sẵn có). KHÔNG CHẠY.
```

🔴 **CHỐT (v9.79, 19/11):** xăng = `HopDongLaoDong.PhuCapXangXe` (**đ/NGÀY**) × ngày công đi làm thực tế — công thức duy nhất. Cách tính theo km của v9.78 đã bỏ; hai cột của `migration_v904` để nguyên, không đọc (vẫn chạy migration cho khớp CSDL, không cần migration mới).

🔴 Vì cột `PhuCapXangXe` lại được dùng để tính: `database\sua_phu_cap_xang_xe_theo_ngay_v972.sql` **LẠI CẦN CHẠY** (hợp đồng cũ ghi SỐ THÁNG ⇒ 540.000 × 27 = 14,58 triệu/người). KHỐI A xem trước → gửi kết quả → "proceed" → KHỐI B. Bảng lương có dòng đỏ "TRẢ THỪA" réo tên mọi hợp đồng còn ≥ 100.000 đ/ngày.

Cả năm đều chạy lại được nhiều lần không sao (`IF COL_LENGTH(...) IS NULL`). v887–v891 anh đã chạy (12/11); **còn v892** (đợt v9.55), **v893 rồi v894** (đúng thứ tự — v894 tự chặn nếu v893 chưa chạy), **v895** (v9.67, không phụ thuộc v893/v894 nhưng cần v890 — bảng `HopDongSanPham`). Chạy xong: `cd database && node tao_file_cai_dat.js` để gộp vào `CAI_DAT_DAY_DU.sql` ([i/N] đổi, bộ kiểm không ghim số).

⚠️ v894: cột được dò **một lần rồi đệm** (`hopDongCore.coV894`) — chạy migration SAU khi máy chủ đã lên thì phải `pm2 restart` mới thấy phụ lục / hóa đơn / nhắc hạn. Chưa chạy v894 thì phân hệ vẫn chạy như v9.61 (màn Cấu hình ký báo đỏ "Chưa chạy migration_v894").

⚠️ v890: cột mới được dò **mỗi lần gọi** (không cache) nên thứ tự migration/restart không gây lệch số. Tab **Đánh giá KPI** hiện cho mọi người có quyền PAYROLL ngay sau khi copy JS (dòng `ChucNang PAYROLL/kpi` chỉ để **Quản trị → Phân quyền** có thể *cấm* riêng tab này cho ai đó).

Kiểm sau khi chạy:

```
node backend\utils\kiem_cot_migration.js
```

⚠️ Bộ kiểm này đọc cấu hình CSDL của chính phần mềm. Bản đầu tôi **đoán nhầm tên 2 bảng** và nó báo "THIẾU CỘT" rất thuyết phục — suýt đẩy anh đi sửa lược đồ production. Nay tên bảng chép từ `ALTER TABLE` trong file migration. **Vẫn vậy: nó báo thiếu cột thì gửi tôi, đừng tự `ALTER`.**

---

## 3. Deploy

1. Copy các file đã đổi từ `C:\Users\QUAN\Claude\Projects\Quan\QLNoiBo` sang `D:\QLSX` (giữ nguyên cấu trúc thư mục).
2. Nhớ file **mới hoàn toàn** — dễ quên nhất:
   - `backend\utils\saoLuuCSDL.js`
   - `backend\utils\lichSaoLuu.js`
   - `backend\utils\canhBaoSaoLuu.js`
   - `backend\routes\saoluu.js`
   - `frontend\js\module.saoluu.js`
   - **v9.45:** `backend\utils\luongCongNhat.js` (bộ tính mới — thiếu file này `payroll.js` nổ ngay lúc `require`, máy chủ không lên), `database\migration_v890.sql`
   - v9.45 sửa: `backend\routes\payroll.js`, `backend\routes\hrm.js`, `frontend\js\module.payroll.js`, `frontend\js\module.hrm.js`, `frontend\js\module.mypay.js` (phiếu lương nhân viên tự xem — rà chéo bắt được in cứng "−thuế")
   - v9.46: `database\migration_v891.sql` (mới), `backend\routes\banhang.js`, `frontend\js\module.khohang.js`
   - v9.47: `frontend\js\common.js` (bump `?v=9.47` trong index.html — PWA sẽ tự nạp lại)
   - v9.49: `backend\utils\lichChamCong.js` (MỚI), `backend\routes\payroll.js`, `backend\server.js`, `frontend\js\module.payroll.js` (§13)
   - v9.50: `frontend\js\common.js` (bump `?v=9.50`; §14)
   - v9.51: `backend\routes\khohang.js` (route `PUT /items/:id/mavach` — cần `pm2 restart`), `frontend\js\module.khohang.js` (bump `?v=9.51`, gồm cả v9.50 — §15)
   - 14/11 (từ lần chạy đủ bộ kiểm, §0 bước 2b): `backend\routes\congno.js` — ô chọn nhân viên ở phiếu chi lọc cùng luật với route tính lương v9.45 (NULL = đang làm)
   - v9.52 (§16): `backend\routes\users.js`, `backend\utils\luongGiaCongInThe.js`, `frontend\js\module.payroll.js` (9.52), `frontend\js\module.users.js` (9.52), `frontend\js\module.congno.js` (9.52)
   - **v9.53 (§17):** `backend\utils\bangLuongTuDong.js` (**MỚI** — thiếu file này `payroll.js`, `hrm.js`, `congno.js` nổ ngay lúc `require`, máy chủ không lên), `backend\routes\payroll.js`, `backend\routes\hrm.js`, `backend\routes\congno.js`, `frontend\js\module.payroll.js` (9.53), `frontend\js\module.mypay.js` (9.53). Không migration (cờ ghi vào bảng `CauHinh` có sẵn).
   - **v9.54 (§17.2):** `backend\routes\payroll.js` (route bỏ chốt), `frontend\js\module.payroll.js`.
   - **v9.55 (§18):** `backend\utils\nghiPhep.js` (**MỚI** — `payroll.js` require lúc nạp, thiếu là máy chủ không lên), `backend\utils\luongCongNhat.js`, `backend\routes\payroll.js`, `backend\routes\hrm.js`, `frontend\js\module.payroll.js` (9.55), `frontend\js\module.hrm.js` (9.55), `frontend\js\module.mypay.js` (9.55), `database\migration_v892.sql` (MỚI — chạy trước restart).
   - **v9.56 (§19):** `frontend\js\module.khohang.js` (9.56 — gồm cả v9.50/v9.51).
   - **v9.57 (§18.2):** `backend\routes\payroll.js`, `frontend\js\module.payroll.js`, `database\migration_v892.sql` (thêm dòng ChucNang — chạy lại được), `backend\utils\kiem_o_tim_moi_danh_sach.js` (payroll 8 chỗ gọi).
   - **v9.58 (§18.2/§18.3):** `backend\routes\payroll.js`, `backend\utils\luongCongNhat.js`, `frontend\js\module.payroll.js` (**9.58**) — giấy nghỉ in không đầu trang chung (anh gửi ảnh 14/11); tooltip liệt kê ngày không phép.
   - **v9.59 (§20):** `backend\utils\loadUserContext.js` (luật MYPAY theo nhân viên — cần `pm2 restart`), `backend\routes\users.js` (danh sách trả `NhanVienID`), `frontend\js\module.users.js` (**9.59**). Không migration.
   - **v9.60 (§21):** `backend\routes\payroll.js` (route `GET /luongtraivaicat/cuatoi` MỚI + `/luongmay/cuatoi` trả bộ phận — `pm2 restart`), `frontend\js\module.payroll.js` (**9.60**), `frontend\js\module.mypay.js` (**9.60**). Không migration.
   - **v9.61 (§22) — PHÂN HỆ MỚI, nhiều file:** MỚI `backend\routes\hopdong.js`, `backend\routes\publicKy.js`, `backend\utils\hopDongCore.js`, `hopDongPdf.js`, `kySoPdf.js`, `kiemChuKySo.js`, `guiOtp.js`, `nhatKyHopDong.js`, `thu_ky_so.js`, `kiem_hop_dong_ky_dien_tu.js`; `frontend\js\module.hopdong.js`, `frontend\js\ky.js`, `frontend\js\kysoclient.js`, `frontend\ky.html`, `frontend\tools\MoynKySo\index.html` (+ `MoynKySo.exe` anh build từ `tools\MoynKySo\`); SỬA `backend\server.js` (**mount route + danh sách trắng cổng công khai**), `backend\routes\hrm.js` (2 dòng cuối), `frontend\js\app.js` (**9.61**), `frontend\index.html`, `backend\.env.example`; `database\migration_v893.sql`. 🔴 `npm install` trong `backend\` TRƯỚC `pm2 restart` (thiếu `pdf-lib`/`pkijs`… thì route ký nổ lúc gọi; `server.js` vẫn lên).
   - **v9.62 (§23) — giai đoạn 2:** MỚI `backend\utils\kyTuXa.js`, `backend\utils\chuoiTinCay.js`, `backend\utils\nhacHanKy.js` (**`server.js` + `hopdong.js` require lúc nạp — thiếu một file là máy chủ KHÔNG lên**), `backend\utils\kiem_hop_dong_gd2.js`, `database\migration_v894.sql`, thư mục `backend\chungthu_goc\` (tự tạo khi chạy, chép .cer CA gốc vào); SỬA `backend\server.js` (dòng đặt lịch nhắc hạn), `backend\routes\hopdong.js`, `backend\routes\publicKy.js`, `backend\utils\hopDongCore.js`, `backend\utils\hopDongPdf.js`, `backend\utils\kiem_hop_dong_ky_dien_tu.js` (bỏ ghim `?v=`), `frontend\js\module.hopdong.js` (**9.62**), `frontend\js\ky.js` (**9.62** — bump trong `frontend\ky.html`, KHÔNG phải index.html), `frontend\js\kysoclient.js` (**9.62**, bump ở CẢ `index.html` và `ky.html` — báo đúng câu khi công cụ từ chối origin), `frontend\ky.html`, `frontend\index.html`, `backend\.env.example` (mục KYTUXA_*), `backend\package.json` (+8 thư viện v9.61 — `npm install` là đủ), `tools\MoynKySo\Program.cs` (**v1.0.1**: nhận mọi origin mạng nội bộ + `origins.txt`; cửa sổ xác nhận ghi trang nào gọi — build lại .exe). Hướng dẫn cấu hình: `docs\HUONG_DAN_CAU_HINH_KY.md`.
   - **v9.63 (§24) — doanh thu thuần dashboard = báo cáo:** `backend\routes\baocao.js`, `backend\routes\dashboard.js` (`pm2 restart`), `frontend\js\module.baocao.js` (**9.63**), `frontend\js\module.dashboard.js` (**9.63**), `backend\utils\kiem_doanh_thu_thuan_dashboard_bao_cao.js` (MỚI). Không migration.
   - **v9.65 (§25) — xem năm trước + công nợ tính đến ngày:** `backend\routes\congno.js` (`pm2 restart`), `frontend\js\module.congno.js` (**9.65**), `frontend\js\module.baocao.js` (**9.65**), `frontend\js\module.dashboard.js` (**9.65**), `frontend\js\module.hoadon.js` (**9.65**), `frontend\index.html`, `backend\utils\kiem_xem_nam_truoc.js` (MỚI), `backend\utils\kiem_phieu_thu_ncc.js` (bỏ ghim chữ ký hàm). Không migration.
   - **v9.66 (§26) — loại nhập "Tồn đầu kỳ / nhập khác" không vào công nợ NCC:** `backend\routes\nhapkho.js`, `backend\utils\giaNhapHangHoa.js`, `backend\routes\baocao.js` (1 nhãn) (`pm2 restart`), `frontend\js\module.nhapkho.js` (**9.66**), `frontend\js\module.khovai.js` (**9.66** — chỉ nhãn ô NCC phiếu nhập vải), `frontend\index.html`, `backend\utils\kiem_ton_dau_ky_khong_cong_no.js` (MỚI), `kiem_gia_nhap_ma_hang.js` / `kiem_xoa_phieu_va_nguon_hang.js` / `kiem_lenh_sx_o_phieu_nhap.js` (bỏ ghim). Không migration (cột `LoaiNhap` không có CHECK). Sửa dữ liệu cũ (tùy chọn, SSMS, mặc định ROLLBACK): `database\sua_phieu_ton_dau_ky_v966.sql` (hàng hóa) + `database\sua_phieu_ton_dau_ky_vai_pk_v966.sql` (vải + phụ kiện).
   - **v9.67 (§27) — sản lượng theo lệnh ⇒ thưởng sản phẩm tự động:** `database\migration_v895.sql` (TRƯỚC restart), `backend\utils\sanLuongTheoLenh.js` (MỚI), `backend\routes\qlsx.js`, `backend\routes\payroll.js` (`pm2 restart`), `frontend\js\module.qlsx.js` (**9.67**), `frontend\js\module.payroll.js` (**9.67**), `frontend\js\module.hrm.js` (**9.67**, chỉ dòng gợi ý), `frontend\js\module.mypay.js` (**9.67**, mục tự ghi), `frontend\index.html`, `backend\utils\kiem_san_luong_theo_lenh.js` (MỚI).
   - **v9.78 (§38) — xăng theo km + mã rập ở list lệnh + vòng tròn theo nhóm:** `database\migration_v904.sql` (TRƯỚC restart), `backend\utils\luongCongNhat.js`, `backend\routes\payroll.js`, `backend\routes\hrm.js`, `backend\routes\qlsx.js` (`pm2 restart`), `frontend\js\module.hrm.js` (**9.78**), `module.payroll.js` (**9.78**), `module.mypay.js` (**9.78**), `module.qlsx.js` (**9.78**), `module.dashboard.js` (**9.78**), `frontend\index.html`. Sau restart: khai **Tiền xăng hỗ trợ (đ/km)** ở Cấu hình lương rồi khai **Số km** cho từng hợp đồng.
   - **v9.77 (§37) — nhóm khách hàng + dashboard theo nhóm:** `database\migration_v903.sql` (TRƯỚC restart — tab mới cần dòng ChucNang), `backend\routes\danhmuc.js`, `backend\routes\dashboard.js` (`pm2 restart`), `frontend\js\module.danhmuc.js` (**9.77**), `frontend\js\module.dashboard.js` (**9.77**), `frontend\index.html`, `backend\utils\kiem_nhom_khach_hang.js` (MỚI). Sau restart: Quản trị → Phân quyền tick **DANHMUC/nhomkhachhang** cho nhóm cần dùng (Admin thấy sẵn).
   - **v9.76 (§36) — sản phẩm may mẫu theo danh mục hợp đồng:** `database\migration_v902.sql` (TRƯỚC restart), `backend\utils\sanLuongTheoLenh.js`, `backend\routes\qlsx.js` (`pm2 restart`), `frontend\js\module.qlsx.js` (**9.76**), `frontend\index.html`.
   - **v9.75 (§35) — hàng ký gửi:** `database\migration_v901.sql` (TRƯỚC restart — bắt buộc, crudFactory khách hàng), `backend\utils\kyGuiDangGiu.js` (**MỚI**), `backend\routes\kygui.js` (**MỚI**), `backend\routes\banhang.js`, `backend\routes\danhmuc.js`, `backend\server.js` (`pm2 restart`), `frontend\js\module.kygui.js` (**MỚI**), `frontend\js\module.khohang.js` (**9.75**), `frontend\js\module.danhmuc.js` (**9.75**), `frontend\index.html`, `backend\utils\kiem_hang_ky_gui.js` (MỚI).
   - **v9.74 (§34) — chuyên cần theo ngày nghỉ: tích/bỏ tích "Tính cả chủ nhật":** `database\migration_v900.sql` (TRƯỚC restart), `backend\routes\payroll.js`, `backend\routes\hrm.js` (`pm2 restart`), `frontend\js\module.hrm.js` (**9.74**), `frontend\index.html`.
   - **v9.73 (§33) — nhiều kiểu thưởng; bậc chuyên cần không lưu (báo lỗi rõ); nghỉ ½ ngày; bản in Lương CTV có ảnh:** `database\migration_v899.sql` (TRƯỚC restart), `backend\utils\kieuThuong.js` (**MỚI** — `luongCongNhat.js`, `payroll.js`, `hrm.js`, `qlsx.js` require lúc nạp, thiếu là máy chủ không lên), `backend\utils\luongCongNhat.js`, `backend\utils\nghiPhep.js`, `backend\routes\payroll.js`, `backend\routes\hrm.js`, `backend\routes\qlsx.js` (`pm2 restart`), `frontend\js\module.hrm.js` (**9.73**), `frontend\js\module.payroll.js` (**9.73**), `frontend\js\module.mypay.js` (**9.73**), `frontend\js\module.qlsx.js` (**9.73**), `frontend\index.html`.
   - **v9.72 (§32) — xăng xe đ/ngày; chuyên cần theo số ngày nghỉ; Lương CTV có ảnh:** `database\migration_v898.sql` (TRƯỚC restart), `database\sua_phu_cap_xang_xe_theo_ngay_v972.sql` (dữ liệu, chờ proceed), `backend\utils\luongCongNhat.js`, `backend\utils\anhLenhSX.js` (MỚI), `backend\routes\payroll.js`, `backend\routes\hrm.js`, `backend\routes\qlsx.js` (`pm2 restart`), `frontend\js\module.hrm.js` (**9.72**), `frontend\js\module.payroll.js` (**9.72**), `frontend\index.html`.
   - **v9.71 (§30 mục 3 + §31) — lương CTV theo MÃ RẬP; user không mật khẩu bắt đổi lần đầu:** `database\migration_v897.sql`, `backend\routes\payroll.js`, `backend\routes\users.js`, `backend\routes\auth.js`, `backend\utils\loadUserContext.js` (`pm2 restart`), `frontend\js\module.payroll.js` (**9.71**), `frontend\js\app.js` (**9.71**), `frontend\js\module.users.js` (**9.71**), `frontend\index.html`.
   - **v9.70 (§30) — cộng tác viên thiết kế + lệnh đã ghi sản lượng không hiện lại:** `database\migration_v896.sql` (TRƯỚC restart), `backend\routes\qlsx.js`, `backend\routes\payroll.js`, `backend\routes\danhmuc.js` (`pm2 restart`), `frontend\js\module.qlsx.js` (**9.70**), `module.payroll.js` (**9.70**), `module.danhmuc.js` (**9.70**), `module.mypay.js` (**9.70**), `frontend\index.html`, `backend\utils\kiem_cong_tac_vien_thiet_ke.js` (MỚI).
   - **v9.69 (§29) — chấm công bên cạnh Bảng lương của tôi:** `backend\routes\payroll.js` (`pm2 restart`), `frontend\js\module.mypay.js` (**9.69**), `frontend\index.html`, `backend\utils\kiem_mypay_cham_cong_cua_toi.js` (MỚI). Không migration.
   - **v9.68 (§28) — bỏ ô công chuẩn xăng xe / ăn trưa trên HĐ:** `backend\utils\luongCongNhat.js` (`pm2 restart`), `frontend\js\module.hrm.js` (**9.68**), `frontend\index.html`, `kiem_luong_cong_nhat_v945.js` + `kiem_dieu_khoan_thuong_hop_dong.js` (thêm phép). Không migration.
3. `frontend\index.html` — bắt buộc copy, nếu không trình duyệt vẫn chạy JS cũ.
4. `pm2 restart` (sau migration).
5. `pm2 logs` — tìm dòng `[saoluu] Lịch: ...`. Không thấy dòng đó là lịch chưa chạy.

> ⚠️ Máy chủ chạy dưới tài khoản Windows **Admin** (`C:\Users\Admin\.pm2`), không phải QUAN. Đường dẫn `C:\Users\QUAN\...` không dùng được trong PowerShell trên máy đó.
>
> ⚠️ `findstr` **nói dối** trên `backend\routes\hrm.js` (có byte điều khiển ở comment chết dòng 603-610 từ v8.85). Kiểm file đó đã copy chưa bằng **kích thước + ngày sửa**, đừng dùng `findstr`.

---

## 4. Nghiệm thu — sao lưu CSDL (v9.37 → v9.40)

Đây là phần anh vừa vấp sáng nay nên để trước.

### 4.1 Tìm phân hệ

Menu trái phải có **💾 Sao lưu dữ liệu** (biểu tượng đĩa mềm). Chỉ tài khoản Admin thấy — cố ý: file `.bak` chứa **toàn bộ dữ liệu công ty**.

### 4.2 Chọn thư mục — điều đã làm hỏng lần thử sáng nay

🔴 **`G:\BackupQLNoiBo` (Google Drive) KHÔNG dùng được làm thư mục sao lưu chính, và không có cách nào sửa được điều đó.**

Lý do: ổ Google Drive (cũng như OneDrive, Dropbox, ổ ánh xạ mạng) được gắn vào **phiên đăng nhập của anh**. Dịch vụ SQL Server chạy ở phiên khác, dưới tài khoản khác — với nó ký tự ổ `G:` **không tồn tại**. Cấp quyền thư mục bao nhiêu cũng vô ích. Lỗi `BACKUP DATABASE is terminating abnormally` anh nhận được là **câu tổng kết cuối cùng** của SQL Server, không phải lý do; lý do thật (Msg 3201) bị driver vứt đi — nay đã sửa, phần mềm gom đủ cả hai.

Cách làm đúng, đã cài sẵn:

| Ô | Điền | Ai ghi |
|---|---|---|
| **Thư mục lưu \*** | `D:\BackupQLNoiBo` | SQL Server |
| **Bản sao thứ hai** | `G:\BackupQLNoiBo` | phần mềm (Node) chép sang sau khi đã xác minh |

Danh sách ổ trên màn hình nay đánh dấu **🚫 SQL không ghi được** cho đúng những ổ kiểu này, và bấm vào chúng sẽ điền vào ô **Bản sao thứ hai**, không phải ô chính.

### 4.3 Chạy thử

1. Điền hai ô như trên, đặt **Giữ lại 30 ngày**, **Bản sao thứ hai giữ 30 ngày**.
2. Bấm **Kiểm tra thư mục**. Phải ra **hai dòng xanh**:
   - `SQL Server GHI ĐƯỢC vào D:\BackupQLNoiBo...`
   - `Bản sao thứ hai: Phần mềm GHI ĐƯỢC vào G:\BackupQLNoiBo...`
   - Đỏ thì **đọc nguyên câu** — nó nói thẳng phải làm gì và nêu đúng tên tài khoản dịch vụ SQL (đọc từ chính SQL Server, không phải đoán).
3. Bấm **Lưu cấu hình**. Toast phải nói *"Lịch chạy lúc 01:15 mỗi ngày"*. Nói *"Lịch KHÔNG chạy"* thì đọc lý do kèm theo.
4. Bấm **Sao lưu ngay**.
   - Nếu trình duyệt báo hết giờ chờ, **đừng đóng trang** — phần mềm sẽ tự hỏi lại máy chủ 15 giây một lần tới 10 phút rồi báo kết quả thật. (Sao lưu vẫn chạy tiếp ở máy chủ sau khi trình duyệt bỏ cuộc; bản cũ báo "thất bại" ở đây là **nói sai**.)
5. Kiểm bằng mắt:
   - `D:\BackupQLNoiBo\QLNoiBo_20261110_HHMM.bak` — có file, kích thước vài chục MB.
   - `G:\BackupQLNoiBo\` — có **đúng một file cùng tên**, và **không có** file nào tên bắt đầu bằng `~dangchep_`.
   - Màn hình: ô to màu xanh *"Bản sao lưu dùng được gần nhất"* hiện giờ vừa rồi.
6. Bấm **Tải về** ở một bản — file tải được.

### 4.4 Đọc kỹ phần cảnh báo đỏ trên đầu màn hình

Màn hình nay tự nêu các vấn đề sau nếu có. **Đọc hết, đừng bỏ qua:**

- 🔴 **Lịch tự động không chạy** — kèm lý do cụ thể. Trước đây ô tick "Chạy tự động" chỉ phản ánh **ý muốn đã lưu**, không phản ánh thực tế; lịch có thể chết câm mà ô vẫn xanh.
- 🔴 **Bản sao ngoài máy hỏng** — sao lưu vào máy vẫn tốt, nhưng mất tuyến phòng thủ ngoài máy.
- ⚠️ **Chưa cấu hình SMTP** → cảnh báo **chỉ hiện trên màn hình, không có email nào được gửi**. Ô "Email báo khi hỏng" lưu được, hiện được, mà không ai đọc — trước v9.40 đúng là như vậy, nay đã sửa nhưng vẫn cần `SMTP_HOST` trong `backend\.env`.
- ⚠️ **Thư mục sao lưu cùng ổ với file CSDL** — `D:` đang chứa `QLNoiBo1.ndf`, nên cảnh báo này **sẽ hiện** với cấu hình ở §4.2. Đó là lý do bản trên Google Drive là tuyến phòng thủ chính.

### 4.5 Sao lưu transaction log (v9.41) — Nguyen đã chốt giữ FULL recovery

**Trước khi bật, chạy câu này trên máy chủ:**

```sql
SELECT name, size*8/1024 AS MB, log_reuse_wait_desc
FROM sys.database_files;
```

```powershell
Get-PSDrive C,D | Select-Object Name, @{n='TrongGB';e={[math]::Round($_.Free/1GB,1)}}
```

🔴 **Nếu ổ D: còn dưới ~5 GB thì ĐỪNG bật.** Giữ 30 ngày log ở chu kỳ 1 giờ nghĩa là tới **720 file `.trn`** cộng 30 bản `.bak` — trên chính ổ đang chứa file CSDL. Ổ đầy là vòng lặp chết: `BACKUP LOG` hỏng → log không được cắt → `.ldf` phình → đầy nốt ổ chứa CSDL → **SQL Server ngừng nhận ghi → cả xưởng dừng**. Phần mềm có chặn (sàn 2 GB) nhưng chặn xong thì log vẫn không được cắt.

Nếu `log_reuse_wait_desc` ra gì khác `NOTHING` / `LOG_BACKUP` thì gửi tôi — có thứ khác đang giữ log, sao lưu log sẽ không cắt được.

**Bật thế nào:** màn hình Sao lưu → tick **Sao lưu transaction log** → chọn chu kỳ (mặc định 1 giờ) → **Lưu cấu hình** → bấm **📝 Sao lưu log ngay** một lần để thử.

**Nghiệm thu:**

1. Có file `QLNoiBo_LOG_20261110_HHMMSS.trn` trong `D:\BackupQLNoiBo` và trong `G:\BackupQLNoiBo`.
2. Màn hình hiện mục **"Bản sao lưu log gần đây"** với dòng **"Log đang dùng X% của 136 MB"**.
3. Sau vài lần chạy, `X%` phải **giảm** và ở mức thấp. Đó là bằng chứng log thực sự được cắt.
4. 🔴 **File `.ldf` vẫn 136 MB** — đúng như vậy, không phải lỗi. `BACKUP LOG` giải phóng chỗ *bên trong* file, không thu nhỏ file. Nó đã **thôi phình**, đó là mục tiêu. Muốn lấy lại 136 MB trên ổ thì phải `DBCC SHRINKFILE` một lần — thao tác riêng, làm phân mảnh chỉ mục, **nói tôi trước khi làm**.
5. Khối trên cùng màn hình đổi từ *"mất nhiều nhất 14 giờ"* thành *"mất nhiều nhất 1 giờ"*.

### 4.6 Tự xóa bản cũ nhất khi ổ sắp đầy (v9.44)

Anh yêu cầu: *"khi còn 5 GB thì xóa file cũ nhất để lưu file mới, có chỗ cài đặt"*. Ô **Giữ trống ổ đích (GB)** trong Cấu hình, mặc định 5.

Luật chạy, đọc kỹ vì nó **xóa file sao lưu**:

| | |
|---|---|
| Khi nào xóa | Trước mỗi lần sao lưu, nếu ổ đích còn **dưới ngưỡng** (hoặc không đủ chỗ cho bản mới) |
| Xóa gì, thứ tự | ① file `.HONG` (đã biết hỏng) → ② bản log vô dụng → ③ bản **đầy đủ cũ nhất**, kéo theo log của nó |
| Xóa bao nhiêu | Tới khi lên lại ngưỡng, nhưng **tối đa 3 bản đầy đủ mỗi lần chạy** |
| Không bao giờ | Xóa xuống dưới **"Luôn giữ ít nhất"** (3 bản) — lưới an toàn cuối, không nới |
| Sao lưu **log** | **Không được xóa bản đầy đủ** — chỉ dọn log vô dụng. Lịch log chạy mỗi giờ; để nó xóa bản đầy đủ là vài giờ mất hết |
| Xóa xong vẫn thiếu | Đủ chỗ cho bản mới thì **vẫn ghi**, kèm cảnh báo. Không đủ thì từ chối và nói rõ |
| Báo | **Email mỗi lần có xóa** — thao tác không đảo ngược mà im lặng là sai |

🔴 **Vì sao giới hạn 3 bản/lần**: rà soát chéo chỉ ra bản đầu không giới hạn — ổ tụt sâu một đêm (vì file `.ldf` phình chẳng hạn) là xóa sạch 27 bản **rồi vẫn từ chối**, hủy toàn bộ lịch sử mà không đổi lại được gì. Giờ lịch sử mòn 3 bản/đêm, có email, nhìn thấy được — đủ thời gian để anh đi tìm thứ thật sự đang ăn ổ.

**Nghiệm thu:** đặt ngưỡng tạm **thật cao** (ví dụ 500 GB — chắc chắn ổ D: đang dưới) → Lưu → **Sao lưu ngay** → dòng kết quả phải có *"đã xóa N bản đầy đủ cũ nhất … để lấy chỗ"* với N ≤ 3, và email tới. Rồi **đặt lại 5 GB**. Đừng quên bước cuối.

**Hai điều phải biết để không tự phá:**

- 🔴 **Đừng xóa tay file `.trn`.** Chúng là một **chuỗi liên tục**: xóa một file ở giữa làm mất khả năng khôi phục của *tất cả* các mốc sau nó, và không có dấu hiệu nào nhìn thấy được cho tới đúng lúc cần. Phần mềm tự quyết hạn giữ (chỉ xóa bản cũ hơn bản `.bak` cũ nhất còn giữ) — vì thế màn hình **không có ô** để gõ số ngày giữ log.
- Khôi phục về **đúng một thời điểm**: phục hồi bản `.bak` `WITH NORECOVERY`, rồi lần lượt các `.trn` sau nó theo đúng thứ tự, bản cuối dùng `WITH STOPAT`. Chỉ cần quay về mốc 01:15 thì **một mình file `.bak` là đủ**, không cần `.trn` nào.

---

## 5. Nghiệm thu — tách dải size + tỷ lệ vải (v9.38 → v9.39)

### 5.1 Nút nằm ở đâu

| Công đoạn | Nút hiện |
|---|---|
| **Kỹ thuật** | 📏 Tách dải size |
| **Cắt** | 🧩 Tách mẫu |
| Công đoạn khác | không nút, nhưng **vẫn thấy tóm tắt** dải/mẫu |

Đúng như anh chốt: *"chỉ tách dải size ở công đoạn kỹ thuật, còn tách mẫu vẫn ở công đoạn cắt"*.

### 5.2 Cột tỷ lệ vải

Mở **Kỹ thuật → Tách dải size**. Bảng có hai cột mới: **Tỷ lệ vải** (gõ tay) và **= %** (tự tính).

Kiểm:

1. Gõ `0.8` và `1.2` → cột `= %` ra **40,0%** và **60,0%**.
2. Xóa đi, gõ `40` và `60` → vẫn ra **40,0%** và **60,0%**. (Đơn vị tự do — hệ thống chỉ lấy tỷ lệ.)
3. Xóa trắng **một** dải → cả hai dòng về `—`, và dòng chữ dưới bảng chuyển sang màu cam. Cố ý: khuyết một dải thì không bịa tỷ lệ nửa vời.
4. **Lưu**, đóng, **mở lại** → hai số vẫn còn nguyên.

🔴 **Bước 4 là bước quan trọng nhất.** Rà soát chéo bắt được lỗi: backend **vứt sạch** `tyLeVai` trước khi ghi, nên nó luôn lưu NULL — và câu `UPDATE` còn **đè NULL lên số đã khai trước đó**, nghĩa là chỉ cần mở hộp thoại sửa tên dải là mất sạch tỷ lệ, im lặng. Đã sửa, nhưng phải tự mắt kiểm.

5. Mở **Cắt → Tách mẫu** → **không có** hai cột đó. Đúng: các mẫu dùng chung một dải size nên tỷ lệ vải của chúng bằng nhau theo định nghĩa.

### 5.2b Hệ số ở sổ cắt nay ĐIỀN SẴN từ tách dải (v9.42)

Tổ cắt **không phải gõ** hệ số nữa — ô tự điền:

| Lệnh | Ô hệ số điền sẵn |
|---|---|
| Tách dải `2-7` (6) + `8-12` (5) | **11** — một lớp cắt ra cả ri gồm mọi dải |
| Tách mẫu (mỗi mẫu 6) | **6** — các mẫu chung một dải size, không cộng dồn |
| Không tách | hệ số ở Ra lệnh SX, y như trước |

🔴 **Ô vẫn sửa được, cố ý.** Tách dải là kế hoạch, sổ cắt là cái đã xảy ra. Khóa cứng thì khi ri thật khác kế hoạch sẽ không còn chỗ nào khai đúng, và sai đó chảy thẳng vào lương cắt lẫn giá thành mà không ai thấy.

Gõ số khác tổng dải thì hiện chữ đỏ ngay dưới ô: *"Lệch với tách dải size: 11. Kiểm lại — nhiều khả năng gõ nhầm."* Chỉ cảnh báo, không chặn.

**Nghiệm thu — làm ở CẢ HAI màn, đây là chỗ tôi suýt bỏ sót:**

1. **Ghi tiến độ → Cắt** → thêm một cây → ô Hệ số phải hiện sẵn **11** (không phải hệ số ở Ra lệnh SX).
2. **Sửa sổ cắt** (nút Sửa ở một sổ cắt cũ) → dòng cũ giữ **nguyên hệ số đã lưu**, dòng **thêm mới** hiện **11**.
3. Gõ 12 vào một dòng → chữ đỏ hiện ngay; xóa về 11 → chữ đỏ biến mất.
4. Lưu rồi mở lại → số không bị nhảy.

🔴 **Trước khi deploy, xác nhận hai điều** (nếu không, lệnh tách MẪU sẽ bị cộng dồn và **SL cái gấp đôi** — sai thẳng vào lương cắt):

```sql
SELECT COL_LENGTH('DonHangDaiSize','LoaiTach') AS CoCot;   -- phải KHÁC NULL
```

và **pm2 đã restart SAU khi chạy migration_v885**. Phần mềm nhớ kết quả dò cột vĩnh viễn trong một lần chạy, nên chạy migration mà không restart thì nó vẫn tưởng cột chưa có.

### 5.3 🔴 Phải nói rõ: tỷ lệ này CHƯA vào giá thành

Hiện tại `tinhGiaThanh()` vẫn gộp toàn bộ tiền vải của lệnh rồi chia cho số lượng hoàn thành — ra **một con số chung**, giống hệt trước v9.38. Cột `TyLeVai` **đã được lưu nhưng chưa được dùng**.

Bản đầu của tôi viết trên màn hình *"giá thành chia vải theo tỷ lệ trên"* — **sai**, hứa một cơ chế chưa tồn tại, mà đây đúng là chữ anh đọc để quyết định về tiền. Rà soát chéo bắt được, đã sửa thành *"đã khai đủ tỷ lệ vải (chưa dùng vào giá thành)"*.

Chia giá thành theo dải là việc riêng, vì phải tách **cả mẫu số** (số lượng hoàn thành theo dải) chứ không chỉ tử số — không thì ra đơn giá vô nghĩa. Anh muốn làm thì nói, tôi viết PRD riêng.

### 5.4 ⚠️ Việc anh cần kiểm — ai bị khóa ngoài công đoạn Kỹ thuật

```sql
SELECT u.Username, u.HoTen, s.TenCongDoan
FROM UserCongDoan uc
JOIN Users u ON u.UserID = uc.UserID
JOIN CongDoan s ON s.StageID = uc.StageID
ORDER BY u.Username;
```

Ai **chỉ** được gán công đoạn Cắt (không có Kỹ thuật) thì từ v9.39 **không còn đường nào mở hộp thoại tách dải size** — ở Cắt họ thấy dòng chữ *"— sửa ở công đoạn Kỹ thuật"* dẫn tới nơi họ vào không được.

Đây đúng là triệu chứng anh báo ngày 06/11 (*"nhân viên tổ cắt không thấy chức năng tách dải size"*), lần này qua một cửa khác. Gửi tôi kết quả câu trên, tôi sẽ nói nên cấp thêm công đoạn hay nới điều kiện hiện nút.

---

## 6. Nghiệm thu — phí vận chuyển vải (v9.36)

1. **Danh mục → Nhà cung cấp**: mỗi NCC có **Đơn giá phí vận chuyển** + **ĐVT phí VC** (kg / mét). Điền cho vài NCC rồi Lưu.
   - 🔴 Sửa một NCC **không điền** hai ô này → giá cũ phải **còn nguyên**, không bị xóa.
2. **Kho vải → lập phiếu nhập** cho NCC đã có đơn giá phí → mỗi cây vải tự mang phí theo **bản chụp tại thời điểm nhập**. Đổi giá ở danh mục **không** hồi tố phiếu cũ — cố ý.
3. **QLSX → tính giá thành** một lệnh dùng vải đó → dưới Đơn giá có dòng `gồm phí VC ...`.
4. 🔴 **Công nợ NCC**: mở sổ công nợ của chính NCC đó → số **không được** chứa phí vận chuyển. Đây là ràng buộc trung tâm của v9.36.
5. So **"Phải trả NCC"** với ảnh chụp ở §1.1. Chênh lệch phải khớp với ước lượng.

⚠️ **Nợ đã biết, cố ý chưa sửa:** số **"giá trị tồn kho vải"** trong báo cáo vẫn sai (bỏ sót vải mua theo mét). Tôi đã thử sửa, rà soát chéo chỉ ra bản sửa **còn sai hơn** (`tonCuoiKG` luôn là KG trong khi đơn giá bình quân thành đ/mét), nên đã rút khỏi đợt. Sửa đúng cần quy đổi mét ↔ kg (định lượng + khổ vải) hoặc thêm cột riêng. Lý do đầy đủ nằm trong khối ghi chú của CTE `gia` trong `baocao.js`.

---

## 7. Nghiệm thu — nội dung công việc hợp đồng (v9.35)

1. **Nhân sự → Hợp đồng → Ký hợp đồng**: có ô **Nội dung công việc** (ô nhiều dòng, nhập tay).
2. Để trống → in hợp đồng → mục 1.5 phải là **đúng câu gốc của mẫu đó** (hai mẫu Chính thức / Thử việc có câu khác nhau), **không được để trống**. In chỗ trống = hợp đồng thiếu điều khoản.
3. Gõ nội dung riêng → in → mục 1.5 đúng nội dung vừa gõ, **xuống dòng giữ nguyên**.
4. Nếu hiện toast cảnh báo "mẫu không có chỗ cắm" → xem lại §1.2.

---

## 9. Nghiệm thu — lương công nhật theo bảng thực tế (v9.45)

Anh chốt 11/11 (10 điểm + "mỗi SP một đơn giá"). Những gì đã làm theo đúng từng điểm:

| Anh chốt | Phần mềm làm |
|---|---|
| 1. OT = lương CB ÷ giờ/ngày × 1,5 × giờ OT, chung mọi người | Hệ số lấy ở **Cấu hình lương → Hệ số TC ngày thường** (đang 1,5). CN/lễ **không** nhân khác. Thử việc × tỷ lệ thử việc (Loan: 25.000 × 1,5 × 0,85) |
| 2. Thuế TNCN để sẵn, không trừ | Cột **Thuế TNCN** luôn tính và hiện (xám, "không trừ"). Công tắc **Cấu hình → Trừ thuế TNCN vào thực lĩnh**, mặc định **Không** |
| 3. KPI 100 điểm tối đa | Tab **Đánh giá KPI**: điểm 0–100; tiền = quỹ KPI (hợp đồng) × điểm/100 × tổng công ÷ công chuẩn (chặn trên 1). Ô **Tiền ghi đè** khi muốn ấn định số |
| 4. Chuyên cần: đủ công chuẩn + không phép + không đi muộn | Đúng ba điều kiện; đi muộn = giờ vào máy chấm công trễ hơn giờ vào của nhóm quá **phút châm chước** (cấu hình, mặc định 5) |
| 5. Công chuẩn theo tháng | Lấy `CongChuanThang` — **một số cho cả 47 người** (sheet 1 đang chia 26, sheet 2 chia 27 ⇒ KPI kế toán Soan/Duyên sẽ khác file) |
| 6. Xăng trừ ngày phép | = đơn giá/ngày × ROUND(ngày đi làm thật) |
| 7. Gộp một bảng, cột kiểu lương | Cột **Kiểu** (Ngày/Tháng), cột Công TV / Công CT / Phép / Muộn / OT / KPI-SP / Xăng / Chức vụ / Chuyên cần / BH / Thuế / Tạm ứng / **Điều chỉnh** / Thực lĩnh. In có **3 chữ ký** |
| 8. Đánh giá KPI từng người | Tab mới **Lương → Đánh giá KPI**, theo tháng |
| 9–10. Theo SP: tên, đơn giá, SL; HĐ chọn KPI hay SP; nhiều SP mỗi SP một đơn giá | Hợp đồng: **Kiểu thưởng** = KPI / Sản phẩm + **danh mục SP & đơn giá** (nhiều dòng). Tab KPI: nút **📝 Sản phẩm** nhập SL từng SP trong tháng, đơn giá tự điền từ hợp đồng |

### 9.1 🔴 Việc anh phải làm TRƯỚC khi tính được: khai hợp đồng cho 47 người

Bảng lương chỉ tính người có **hợp đồng Hiệu lực** (Nhân sự → Hợp đồng lao động). Người chưa có **không có trong bảng** — sau khi bấm Tính lương, hộp kết quả liệt kê tên. Với mỗi người, khung **"Thông số tính lương công nhật (v9.45)"** trong form hợp đồng:

| Ô | Sheet 1 (36 người lương ngày) | Sheet 2 (11 người lương tháng) |
|---|---|---|
| Kiểu lương | **Ngày** | **Tháng** |
| Đơn giá ngày | cột "Lương ngày công" (Soan 500.000) | — |
| Lương cơ bản (ô cũ phía trên) | — | "Mức lương cơ bản" (Lan 10.000.000) |
| Mức đóng BHXH | suy từ tiền BH: 840k→8tr, 630k→6tr, 584k→**5,56tr**, 558k→**5,31tr**; người không đóng để trống | Hường 7tr, Ngọc 8tr; còn lại trống |
| Lương cố định/tháng | O Tám **10.000.000** | — |
| Ngày hết thử việc | — | người có "Ngày công thử việc" > 0 (Lan 16/10…) |
| Kiểu thưởng + quỹ KPI | Soan, Duyên: KPI, quỹ 500.000 | KPI, quỹ = "Thưởng KPIs"; **Hương Media: Sản phẩm** (ảnh 20.000, video 50.000) |
| Phụ cấp chức vụ (ô cũ) | Hợp 500.000 ("TN") | Lan 2tr, Thanh 1tr, Loan 1,6tr |
| Phụ cấp chuyên cần (ô cũ) | Hợp 300k, Nhung 300k, Cô Lan 200k | 500k / Thanh 300k / Ngọc 0 |
| Phụ cấp xăng xe + số công xăng (ô cũ) | Nhung: 15.000 × 26 = **390.000**, số công **26** | 20.000 × 27 = 540.000, số công 27 (Hường/Xuân 30.000 × 27) |
| Tỷ lệ thử việc (ô cũ) | trống | **Sâm: 70** (file 829.630 = 8tr/27 × 4 × 0,7 — không phải 85%) |

Nếu 47 hợp đồng là quá nặng để khai tay, nói tôi — tôi viết màn "Khai nhanh thông số lương" nhập một bảng, mỗi người một dòng.

### 9.2 Chạy thử T10/2026 và so với file

1. Cấu hình lương: **Công chuẩn tháng 10** = số anh chọn (file dùng cả 26 và 27 — phải chọn một). Hệ số TC ngày thường 1,5. Trừ thuế: Không. Làm tròn 1.000.
2. Tab Đánh giá KPI tháng 10: chấm **100 điểm** cho mọi người KPI (file đang trả đủ quỹ). **Lan: Tiền ghi đè 8.000.000** (file trả đủ 8tr dù 26,5/27 công — không theo công thức). Hương Media: 📝 Sản phẩm → ảnh × 247.
3. Lương công nhật → Tính lương. So **Thực lĩnh** với cột Thành tiền / Thực nhận của file:
   - **Khớp đến đồng** (đã kiểm bằng bộ tự kiểm trên 47 dòng): mọi người **không có OT** ở sheet 1 (15 người) và 10/11 người sheet 2 — *sheet 2 file không làm tròn nghìn, phần mềm làm tròn ⇒ lệch dưới 500đ là đúng*.
   - **Cố ý khác file:** 17 người có OT (công thức OT mới — file dùng 4 tỷ lệ lẫn lộn và hệ số 1,0); Duyên KPI 500k (file 519.231 vì chia 26 trong tháng 27 công); Hợp OT 7h = 468.563 (file 249.900).
   - **Ngọc −200k**: bấm ô **±** ở cột Điều chỉnh, ghi lý do "Nghỉ nhiều không xin phép". Số này giữ nguyên khi tính lại.
4. Chấm công: phần mềm lấy **công, phép (P), lễ (LT), giờ OT, giờ vào** từ Chấm công. Nếu T10 chưa có dữ liệu chấm công trong phần mềm thì chưa so được — khi đó so từng khoản bằng bộ tự kiểm là đủ để tin công thức, còn số công thì tháng 11 mới so được.
5. 🔴 **Nhìn cột "Muộn" trước khi chốt.** Luật "đi muộn dù một ngày = mất chuyên cần" (anh chốt) chạy trên **giờ vào của nhóm chấm công** (mặc định 08:00) + châm chước 5 phút. Nếu giờ vào cấu hình lệch giờ thật của xưởng thì **cả xưởng mất chuyên cần** ngay lần tính đầu (200k–500k/người). Thấy quá nhiều người "Muộn" ⇒ sửa giờ vào ở Chấm công → Cấu hình nhóm / phút châm chước ở Cấu hình lương, **không phải** sửa luật.
6. Nhân viên tự xem (menu "Bảng lương của tôi") thấy đúng các khoản như phiếu lương: thuế chỉ in dấu trừ khi có trừ, có dòng Điều chỉnh kèm lý do.

### 9.3 Giả định tôi tự đặt — anh xác nhận hoặc bác

- **Khoản tháng (quỹ KPI, chức vụ, trang phục, điện thoại) chặn trên 1 × mức tháng** khi công > công chuẩn. Bằng chứng: Hợp 31 công/26 nhận đúng 500k. Hệ quả: Duyên 27/26 nhận 500k thay vì 519.231.
- **Phép không tính xăng nhưng CÓ tính KPI và chức vụ** (Lan: chức vụ 2tr × 26,5/27 với 1 phép).
- **Lễ hưởng lương (LT)** tính như ngày làm cho lương + chuyên cần, **không** tính xăng.
- Người có **lương cố định** (O Tám) vẫn tính xăng/chuyên cần/BH theo công nếu có khai.
- **OT thử việc xét ở CUỐI THÁNG, không theo từng ngày**: người còn thử việc đến hết tháng thì toàn bộ giờ OT × tỷ lệ thử việc (Loan); hết thử việc giữa tháng thì toàn bộ OT tính 100%. Phần LƯƠNG thì tách đúng theo ngày. Đơn giản hóa cố ý — tách OT theo ngày cần sửa `gomChamCong`, làm khi anh thấy cần.
- Hợp đồng **hết hạn (Đến ngày đã qua) nhưng còn trạng thái Hiệu lực** vẫn được dùng để tính, kèm cảnh báo tên người — không tự loại ai.

---

## 10. Nghiệm thu — dấu vết lập / sửa trên phiếu bán hàng (v9.46)

Anh yêu cầu 11/11: *"phiếu bán hàng thêm giờ, ngày tháng lập đầu tiên để dưới người làm phiếu, tên người làm phiếu theo tên user đăng nhập. Nếu sửa ghi rõ, ngày sửa cuối cùng."*

| Chỗ | Trước | Nay |
|---|---|---|
| Bản in, ô ký **Người làm phiếu** | chỉ có nhãn | dưới nhãn: **tên user đã lập** (cách chỗ ký ~1 cm) + *Lập lúc hh:mm ngày dd/mm/yyyy* (giờ lập **đầu tiên**, không đổi khi sửa) |
| Bản in, chân phiếu | — | phiếu đã sửa hoặc đã hủy: dòng nghiêng *Sửa lần cuối: &lt;tên&gt; — hh:mm ngày dd/mm/yyyy* (căn phải). Chưa sửa thì **không có dòng này** |
| Màn xem phiếu (bấm số phiếu) | "Người lập: tên" | "Người lập: tên (hh:mm ngày …)" + dòng cam "Sửa lần cuối: …" khi có |

Kiểm nhanh (sau `migration_v891` + copy file + `pm2 restart`):

1. **Lập phiếu mới** bằng tài khoản A → In → dưới "Người làm phiếu" thấy tên A và giờ vừa lập. **Không** có dòng "Sửa lần cuối".
2. **Sửa phiếu đó** (đổi ghi chú) bằng tài khoản B → In → tên A + giờ lập **giữ nguyên**; thêm dòng *Sửa lần cuối: B — giờ vừa sửa*.
3. **Hủy** một phiếu → in bản hủy → có "(PHIẾU ĐÃ HỦY)" như cũ **và** dòng "Sửa lần cuối" = người hủy.
4. **Phiếu cũ** (lập trước v9.46, chưa ai sửa): có tên + giờ lập (cột `CreatedAt` có từ v6.68), không có "Sửa lần cuối" — đúng, vì chưa ai sửa **kể từ khi có v9.46**. Phiếu cũ từng sửa trước v9.46 cũng không có dòng này — phần mềm không bịa dấu vết quá khứ.
5. Giờ hiện trên phiếu phải là **giờ máy chủ** (giờ VN) — nếu lệch đúng 7 tiếng, gửi tôi: nghĩa là có chỗ nào đó đã đổi `useUTC`.

Chưa chạy `migration_v891` thì mọi thứ vẫn chạy: tên + giờ lập vẫn in; chỉ thiếu dấu vết sửa (im lặng, vì sửa phiếu không được phép thất bại vì thiếu một cột dấu vết).

---

## 12. Nghiệm thu — điều khoản thưởng trên hợp đồng theo Kiểu thưởng (v9.48, CHƯA deploy)

Anh yêu cầu 12/11: *"chỗ kiểu thưởng chọn kiểu gì thì khi nội dung và in ra phải theo cái đó. Hiện tại đang cố định [câu e) KPI]"*.

**Deploy (v9.48 + v9.48b):** trên **C:\**: `node --check backend\routes\hrm.js`, `node --check frontend\js\module.hrm.js`, `node --check frontend\js\module.payroll.js` → `node backend\utils\kiem_tat_ca.js --nhanh` (chạy MỌI bộ kiểm, trừ 3 bộ cần CSDL — xem §12.2) → copy `backend\routes\hrm.js`, `frontend\js\module.hrm.js`, `frontend\js\module.payroll.js`, `frontend\index.html` (hrm + payroll bump 9.48) → `pm2 restart`. Không migration.

| Kiểu thưởng trên hợp đồng | Câu e) (HĐLĐ) / 3.4 (HĐ thử việc) in ra |
|---|---|
| **Theo KPI** | *Thưởng/thu nhập hiệu suất KPI: Quỹ KPI tham chiếu tối đa là X đồng/tháng tương ứng 100 điểm…* — **nguyên văn câu cũ**, hợp đồng KPI đã ký in lại y hệt |
| **Theo sản phẩm** | *Thưởng theo sản phẩm: … với đơn giá: Ảnh: 20.000 đồng/sản phẩm; Video: 50.000 đồng/sản phẩm. Mức hưởng thực tế bằng số lượng sản phẩm nghiệm thu nhân với đơn giá…* — danh mục lấy từ bảng sản phẩm khai ở form hợp đồng; chưa khai thì in dấu chấm |
| **Không** | *Thưởng/thu nhập hiệu suất: Không áp dụng thưởng KPI hay thưởng theo sản phẩm cố định. Các khoản thưởng khác (nếu có) thực hiện theo Quy chế…* |

Thử: mở một hợp đồng → Sửa → đổi Kiểu thưởng lần lượt 3 giá trị → Lưu → In. Màn **Xem hợp đồng** (bấm vào dòng ở Hồ sơ nhân viên) có thêm hai dòng "Kiểu lương" và "Thưởng (điều khoản e / 3.4)" — đúng cái sẽ in.

🔴 **Luật nhất quán với bảng lương:** in theo **đúng** ô Kiểu thưởng, không "đoán". Hợp đồng cũ (trước v9.45) chỉ khai *Quỹ KPI* mà Kiểu thưởng còn để *Không* ⇒ bảng lương **không tính KPI** và bản in **không có điều khoản KPI** — form hiện cảnh báo đỏ ngay dưới ô Kiểu thưởng, bấm In cũng báo. Những người thưởng KPI thật: mở hợp đồng, chọn **Theo KPI**, Lưu — một lần.

### 12.1 v9.48b — "deploy rồi mà vẫn in câu KPI cố định" (Nguyen 12/11)

Nguyên nhân: mẫu HĐLĐ **đã được sửa** trong tab *Mẫu văn bản* trước v9.48 ⇒ bản trong CSDL còn câu KPI cứng, và phần mềm ưu tiên bản đó hơn mẫu gốc. (Kiểm: tab *Mẫu văn bản*, cột "Đang dùng" của hai mẫu hợp đồng ghi **Bản sửa (vN)** chứ không phải *Mẫu gốc*.)

Bản in anh gửi 12/11 cho thấy mẫu đã sửa có **cả hai**: câu KPI cũ (tách gạch đầu dòng "- Quỹ KPI…") **và** `{{DieuKhoanThuong}}` chèn tay phía sau ⇒ in ra hai điều khoản. v9.48b xử lý luôn ca này: nhận ra câu cũ kể cả có gạch đầu dòng/xuống dòng, và nếu biến xuất hiện hai lần thì giữ một.

Sửa trong v9.48b: khi đọc mẫu đã sửa, phần mềm **tự nhận ra câu KPI cũ nguyên văn và thay bằng `{{DieuKhoanThuong}}`** ngay lúc in — không bắt ai đi sửa mẫu; mở ô *Sửa mẫu* cũng thấy biến mới, bấm Lưu là thành bản chính thức. Không tự ghi vào CSDL. Câu nào đã bị **viết khác đi** thì không nhận ra ⇒ vẫn báo đỏ "thiếu chỗ cắm" như trước — khi đó chèn `{{DieuKhoanThuong}}` vào câu e)/3.4 hoặc bấm **Mẫu gốc**.

Cùng bản: tab **Lương → Đánh giá KPI → 📝 Sản phẩm** nay **lấy danh mục từ hợp đồng**: mỗi sản phẩm hợp đồng là một dòng sẵn, tên + đơn giá khóa, chỉ gõ số lượng; dòng tháng trước ngoài danh mục vẫn hiện (nhãn "ngoài danh mục hợp đồng"); vẫn thêm được dòng phát sinh. File: `module.payroll.js` (bump 9.48), `module.hrm.js`.

### 12.2 Vì sao `kiem_ho_so_nhan_su.js` đỏ 8 phép (chạy 12/11)

| Phép đỏ | Lý do | Xử lý |
|---|---|---|
| 3 phép `.gitignore` / `uploads_hr/.gitkeep` (§1) | Anh chạy trên **D:\QLSX** — bản deploy không có `backend\.gitignore` và `.gitkeep` (không phải kho git). Trên C:\ cả ba đều có | Chạy bộ kiểm trên **C:\** (như §0). Không phải lỗi |
| `payroll.js van tinh theo NhanVien.SoNguoiPhuThuoc` (§2b) | Phép ghim một dòng mã của bộ tính v6.1 — v9.45 đã thay bằng `luongCongNhat.js` (cách tính giảm trừ **không đổi**) | Đã sửa phép kiểm: soi `payroll.js` SELECT cột + `luongCongNhat.js` nhân |
| 3 phép `payroll.js KHONG doc PhuCapChuyenCan / PhuCapChucVu / QuyKPI` (§6d) | Phép mô tả thiết kế **trước v9.45** ("chỉ để in"). Anh đã chốt 11/11 bảng lương lấy các khoản này từ hợp đồng — phép cũ nay sai, không phải mã sai | Đã đảo phép: payroll **phải** đọc; kèm phép "tính lại bị chặn khi đã chốt" |
| `printHopDong() goi inVanBan()` (§7g) | Phép cắt cứng 400 ký tự đầu hàm; v9.48 thêm cảnh báo quỹ KPI trước lệnh in nên lệnh in rơi ra ngoài 400 ký tự | Đã sửa: cắt đến hết hàm |

Bài học ghi lại: v9.45 đổi payroll mà bộ kiểm HRM không nằm trong danh sách §0 nên 4 phép đỏ nằm im một ngày. Từ nay §0 Bước 2 = **một lệnh chạy tất cả**:

```
cd C:\Users\QUAN\Claude\Projects\Quan\QLNoiBo
node backend\utils\kiem_tat_ca.js --nhanh
```

(`--nhanh` bỏ 3 bộ cần CSDL thật: `kiem_cot_migration`, `kiem_ten_bang_cot`, `kiem_ton_am` — chạy riêng khi cần kiểm dữ liệu. Bộ nào đỏ thì nó in sẵn 40 dòng cuối, không phải chạy lại từng bộ. `--chi-tiet` in hết.)

---

## 13. Nghiệm thu — kéo chấm công tự động theo giờ (v9.49, CHƯA deploy)

Anh yêu cầu 13/11: *"phần tải về chấm công từ máy chấm công cho tải tự động vào 1 thời gian cài đặt"*.

**Deploy:** trên C:\ `node --check` 4 file `backend\routes\payroll.js`, `backend\utils\lichChamCong.js`, `backend\server.js`, `frontend\js\module.payroll.js` → `node backend\utils\kiem_tat_ca.js --nhanh` → copy 4 file đó (`lichChamCong.js` **MỚI** — thiếu là `server.js` không lên) + `frontend\index.html` (payroll bump 9.49) → `pm2 restart` → `pm2 logs` tìm dòng `[chamcong-tudong] Lịch: …` hoặc `Lịch không chạy — Kéo tự động đang TẮT` (mặc định tắt, không có gì chạy ngầm cho đến khi anh bật). Không migration — cấu hình ghi vào bảng `CauHinh` khóa `CHAM_CONG_TU_DONG`.

**Ở đâu:** Lương → Chấm công → dưới bảng máy chấm công có khối **⏰ Kéo tự động theo giờ**: Bật · Giờ chạy mỗi ngày (mặc định 23:30) · Kéo mấy ngày gần nhất (mặc định 3) · Tổng hợp bảng công sau khi kéo · **Lưu** · **▶ Chạy ngay**.

**Cách chạy:** đúng giờ, với **mọi máy đang Hoạt động** (máy "Tạm dừng" bỏ qua), kéo N ngày gần nhất (bản ghi trùng tự bỏ — kéo lại 3 ngày là cố ý, máy tắt hay mất mạng một hôm thì hôm sau vẫn vớt được), rồi **Tổng hợp từ máy → bảng công** tháng hiện tại (ngày 1–3 tổng hợp cả tháng trước). Dòng bảng công **đã sửa tay không bị ghi đè** (cùng MERGE với nút tay). Một máy lỗi không chặn máy khác; mọi máy đều lỗi thì không tổng hợp.

Kiểm:
1. Bật, đặt giờ **2 phút sau hiện tại**, Lưu → dòng trạng thái phải ghi "● Đang chạy — mỗi ngày lúc hh:mm…". Đợi qua giờ, bấm tab Chấm công lại → dòng "Lần chạy gần nhất … (theo lịch): May X +N lần quẹt mới". `pm2 logs` cũng có dòng `[chamcong-tudong] …`.
2. **▶ Chạy ngay** → kết quả hiện ngay, bảng công tháng đổi theo. Bấm hai lần liền → lần hai báo "Đang có một lượt kéo chưa xong".
3. Tắt → Lưu → trạng thái "● Không chạy — Kéo tự động đang TẮT". Sau `pm2 restart` trạng thái phải giữ đúng như đã lưu.
4. Đặt giờ thật: **sau giờ tan ca muộn nhất** — tổng hợp trước khi người ca tối quẹt ra thì ngày đó thiếu giờ ra (mã `x?`); lần kéo hôm sau sẽ sửa lại vì kéo lại 3 ngày và dòng đó là `Nguon='May'`.

Không làm trong bản này (nói trước): không gửi email/Zalo khi máy lỗi — kết quả chỉ hiện trên màn và `pm2 logs`. Muốn báo thì nói, ghép vào kênh cảnh báo của sao lưu.

---

## 14. Nghiệm thu — quét mã vạch bằng camera máy tính bảng để thêm hàng theo Ri (v9.50, CHƯA deploy)

Anh yêu cầu 13/11: *"Lập phiếu bán hàng thêm chức năng quét mã vạch qua camera máy tính bảng để thêm hàng theo số lượng ri. Đối chiếu tên khách và mã hàng ở khách đặt hàng nếu có thì chuyển trạng thái bên khách đặt hàng đã xuất hàng luôn."*

**Deploy:** trên C:\ `node --check frontend\js\common.js` + `node --check frontend\js\module.khohang.js` → `node backend\utils\kiem_quet_ma_vach_phieu_ban_hang.js` (bộ kiểm MỚI, giả lập camera + DOM, không cần CSDL) → `node backend\utils\kiem_tat_ca.js --nhanh` → copy **2 file** `frontend\js\common.js`, `frontend\js\module.khohang.js` + `frontend\index.html` (bump `common 9.50`, `khohang 9.50`) → **không** `pm2 restart` cũng được (không đổi máy chủ, không migration) nhưng restart cho chắc cũng không sao. Máy tính bảng mở lại trang (PWA tự nạp lại khi thấy `?v=` đổi).

**Giả định tôi đặt — anh bác thì nói:**
1. **Mã vạch trên tem = `Mã barcode` khai ở Thẻ kho hàng hóa** (cột `MaBarcode`, nhập tay — cùng nguồn với tra cứu Zalo v9.25). Tem nào in **mã hàng** thay vì mã barcode cũng quét được (dò mã hàng sau mã vạch). Mã chưa khai barcode → quét báo "Không có mã hàng nào mang mã vạch …" — khai thêm ở Thẻ kho rồi quét lại.
2. **1 lần quét = +1 Ri = +`LoaiRi` đơn vị** trên dòng (đúng hệ số mà cột "Quy đổi" của form đang dùng). Mã chưa khai hệ số (`LoaiRi` trống/1) → mỗi lần quét +1 cái, dòng trạng thái nói rõ.
3. **Các màu dùng chung một mã vạch** (anh xác nhận 13/11). Mã chỉ có **đúng 1 màu** → tự chọn, không hỏi. Mã nhiều màu → **lần đầu quét, nút màu hiện ngay dưới camera, bấm màu của tem** (★ = màu khách đặt, số trong ngoặc = khả dụng); các tem sau **cùng mã cộng thẳng vào màu đó**; sang màu khác thì **bấm màu khác TRƯỚC khi quét**. Chưa bấm màu = tem chưa được cộng (quét 3 tem rồi bấm Đen = +3 Ri Đen); đóng camera khi còn tem chưa bấm màu → hỏi trước. Bấm nhầm / quét nhầm: nút **↶ Hoàn lại** (dòng về đúng số trước lần quét đó). Không đoán màu theo đơn khách, cũng không theo "màu duy nhất còn khả dụng" (khả dụng đã trừ chính đơn của khách này — khách đặt Đen đúng bằng tồn thì Đen khả dụng 0, đoán sẽ chọn nhầm Trắng).
4. **Khớp đơn khách đặt:** cùng **khách** (tên chuẩn hoá hoa/thường/khoảng trắng — cùng luật với nút "Chọn đơn" — hoặc khách danh mục liên kết của đơn web) + cùng **mã hàng** (+ cùng màu khi dòng đã có màu), đơn đang *Chờ xác nhận/Chờ xử lý* chưa gắn phiếu. **Đơn Đi tuyến (shop/NPP) KHÔNG tự khớp** — phiếu của đơn đó phải ghi cho NPP + gắn shop/nhân viên, vẫn dùng nút "Chọn đơn" như cũ. Khi lưu, đơn khớp chuyển **"Đã xuất hàng"** bằng đúng đường cũ của dòng lấy từ đơn (backend không đổi một dòng nào).

**Ở đâu:** Lập phiếu bán hàng (mới hoặc sửa) → dưới bảng dòng hàng, cạnh "+ Thêm dòng hàng" có nút **📷 Quét mã vạch (+1 Ri/lần)**. Cần **https** (máy tính bảng đã cài rootCA như hướng dẫn cũ) — mở bằng http thì nút báo đúng câu đó, không mở camera.

Kiểm trên máy tính bảng (Android Chrome hoặc iPad Safari):
1. Chọn khách → bấm nút → khung camera **ngang** (rộng, thấp) hiện. Đưa tem của mã **1 màu** vào: **bíp** ngắn + rung, dòng xanh dưới camera: `✓ AB123 · Đen — dòng 1: 1 Ri = 12 Cái`, dưới nữa là hàng nút màu (1 nút, tô đậm) và tóm tắt "Đang có trên phiếu (từ quét): …".
1b. Tem của mã **nhiều màu**: bíp, dòng chữ "AB123 có 3 màu — bấm màu của tem ở dưới" + hàng nút `Đen (24)` `Trắng ★ (12)` `Xanh (0)`, tóm tắt đỏ "⚠ Đang giữ 1 tem AB123 chưa bấm màu". **Chưa bấm thì phiếu chưa đổi.** Quét thêm 2 tem nữa cùng mã (đưa camera ra/vào) → "đang giữ 3 tem"; bấm **Trắng** → dòng Trắng 3 Ri. Quét tem tiếp → cộng thẳng vào Trắng, không hỏi. Bấm **Đen** rồi quét → tem sau vào Đen (dòng mới). Bấm **↶ Hoàn lại** → dòng về đúng số trước lần quét vừa rồi. Đang giữ tem mà quét sang mã khác → tem bị bỏ, câu báo của lần quét mới mở đầu bằng "⚠ Bỏ N tem …". Bấm Đóng khi còn tem chưa bấm màu → hộp hỏi "đóng là bỏ số tem này".
2. **Giữ nguyên tem trong khung 5 giây** → vẫn 1 Ri (không đếm trùng). **Đưa camera ra chỗ khác ≈1–2 giây rồi đưa lại cùng tem** → 2 Ri. Đây là cách đếm nhiều ri cùng mã. (Ngưỡng 1,2 giây khung trống liên tục cho mã vạch — nếu thực tế hay **đếm trùng** khi tay rung/lóa, hoặc **đếm chậm**, nói tôi chỉnh `nghiMs`.)
3. Quét tem mã khác → dòng mới (đang giữ tem chưa bấm màu của mã trước thì tem đó bị bỏ, có báo). Quét lại mã + màu đã cộng **trong cùng lượt mở camera** → cộng tiếp, không tạo dòng mới. **Đóng camera rồi mở lại** → màu phải bấm lại; gặp lại mã + màu đã có trên phiếu thì hỏi một lần "đếm lại từ đầu / cộng thêm" (dòng đang 0 thì không hỏi). Dòng thêm tay chưa chọn màu → nhận luôn màu vừa bấm.
4. Tem lạ / mã không khai barcode → bíp dài + dòng đỏ, không thêm dòng. Hai mã hàng khai **trùng** một barcode → dòng đỏ "đang gắn cho 2 mã hàng … không tự chọn" (sửa barcode ở Thẻ kho).
5. Bấm Đóng → bảng dòng hàng đã có đủ, mỗi (mã, màu) một dòng, ô màu đã chọn sẵn; ô SL sửa tay được như thường; cột Quy đổi hiện số Ri.
6. **Khớp đơn:** khách có đơn chờ cho mã đó → sau khi quét, dòng chuyển sang kiểu "từ đơn" (mã hàng in đậm, nhãn `khớp đơn #123 3 Ri`), dòng trạng thái ghi "khớp 1 đơn khách đặt (#123) → lưu phiếu là chuyển Đã xuất hàng". Lưu phiếu → vào **Đơn khách đặt hàng**, đơn #123 phải là **Đã xuất hàng** và gắn số phiếu.
7. **Giao thiếu:** đơn đặt 3 Ri, chỉ quét 2 Ri → bấm Lưu phải ra hộp hỏi "Số lượng trên phiếu NHỎ HƠN số khách đặt … OK = vẫn lưu". OK thì đơn vẫn đóng với số đặt 3 Ri (phiếu trừ tồn 2 Ri) — đúng luật cũ của dòng lấy từ đơn; Cancel thì sửa lại.
8. **Đổi màu / đổi khách** trên dòng quét → nhãn đơn khớp lại theo màu/khách mới (đơn của khách cũ không còn trên phiếu). Dòng lấy từ nút "Chọn đơn" mà anh tự tích thì quét vào **không** bị khớp lại — chỉ hỏi một lần "đếm lại từ đầu hay cộng thêm".
9. Trên **máy tính** không camera: nút vẫn hiện, bấm báo "Không tìm thấy camera" — không hỏng gì. Các chỗ quét QR cũ (kho vải, giao vải) chạy y như trước (tôi chỉ **thêm** tùy chọn vào `openQrScanner`, mặc định giữ nguyên hành vi, không thêm khoảng trắng dưới camera).

**Rà chéo độc lập 13/11 đã bắt và tôi đã sửa trước khi giao:** (1) đếm ma sau hộp confirm (đo "kể từ lần thấy cuối" sai khi luồng bị chặn → nay đo khung trống **liên tục**); (2) phiếu 2 dòng cùng mã khác màu bị cộng hết vào dòng đầu → nay dòng khóa theo (mã, màu), màu bấm ngay dưới camera; (3) bộ kiểm đếm sai số chỗ gọi (đỏ oan). Sau rà chéo anh xác nhận "các màu cùng 1 mã vạch" → đổi cách chọn màu từ "chọn trên dòng sau khi đóng camera" sang "bấm màu ngay dưới camera" (1b). **Rà chéo lần 2** trên phần này bắt thêm và đã sửa: tự chọn "màu duy nhất còn khả dụng" là sai im lặng (bỏ); câu "Bỏ N tem" bị câu ✓ đè mất (ghép vào đầu câu ✓); nút Hoàn lại khi đang giữ tem làm mất nút màu; đóng camera còn tem không hỏi; lỗi trong nút bấm im lặng (bọc anToan); đơn đã ở dòng khác bị gắn lại (2 dòng cùng DonID). Chưa đo được trên máy thật — điểm 1b, 2 và 6 của bảng kiểm trên là chỗ dễ lệch nhất.

Không làm trong bản này: không in tem / sinh mã vạch (tem đã có sẵn), không quét bằng máy quét USB (máy quét USB gõ như bàn phím — nếu anh có, nói, thêm ô "gõ mã vào đây" là xong, không cần camera). Nếu Android đọc mã vạch kém: có thể bật `useBarCodeDetectorIfSupported` (bộ đọc native của Chrome) — chưa bật vì trên Chrome Windows nó "có mà không đọc được gì", cần đo trước.

---

## 15. Nghiệm thu — cột MÃ VẠCH ở danh sách Thẻ kho hàng hóa, sửa/quét ngay tại dòng (v9.51, CHƯA deploy)

Anh báo 13/11: *"tôi kiểm tra danh mục hàng hóa chưa có cột mã vạch"*. Đúng: `MaBarcode` chỉ có trong form **Sửa thẻ kho** (ô "Mã Barcode") và form Nhập kho, danh sách không hiện, và không có cách điền nhanh cho hàng trăm mã trước khi dùng quét v9.50.

**Deploy (gộp với v9.50):** `node --check backend\routes\khohang.js` (thêm) → `node backend\utils\kiem_ma_vach_the_kho.js` (bộ kiểm MỚI, route chạy thật với CSDL giả) → `kiem_tat_ca.js --nhanh` → copy thêm `backend\routes\khohang.js` + `frontend\js\module.khohang.js` (bump **9.51**) + `frontend\index.html` → **`pm2 restart`** (lần này có đổi máy chủ). Không migration (cột `MaBarcode` có từ migration_v517).

**Ở đâu:** Thẻ kho hàng hóa → cột **Mã vạch** mới, ngay sau Tên hàng (chữ "— chưa có —" khi trống). Có quyền Sửa thì mỗi dòng có nút **✎**:
1. Bấm ✎ → ô nhập + **📷** + **💾** + **✕** hiện ngay tại ô. Gõ tay hoặc bấm 📷 đưa tem vào camera — đọc được là tự điền, bấm 💾 (hoặc Enter). Esc/✕ = bỏ.
2. Lưu chỉ ghi **đúng một cột** `MaBarcode` (route mới `PUT /items/:id/mavach`), không đi qua đường Sửa thẻ kho 15 cột (đường đó từng làm mất ảnh màu — v9.03). Lưu xong chữ trên dòng đổi ngay, không vẽ lại cả bảng (giữ bộ lọc/ô tìm đang gõ).
3. **Trùng:** mã vạch đã gắn cho mã hàng khác → báo "đang gắn cho mã hàng X", không lưu. So trùng theo cùng luật với quét ("8938-000111" = "8938000111"). Sửa bên kia trước nếu muốn chuyển.
4. **Xóa:** để ô trống rồi 💾 → mã vạch về trống. (Form Sửa thẻ kho KHÔNG xóa được — nó bọc ISNULL — đây là đường xóa duy nhất.)
5. Ô tìm kiếm nay tìm được theo mã vạch; nút **📷** cạnh ô tìm: quét tem → lọc danh sách theo mã đó, báo số dòng; không có mã nào → gợi ý bấm ✎ để gán.
6. Zalo tra cứu (v9.25) nhận mã vạch mới ngay (xóa chỉ mục), không đợi 60 s.

Việc anh làm trước khi dùng quét v9.50: đi một lượt qua các mã có tem — bấm ✎ → 📷 → 💾 cho từng mã (máy tính bảng, ngay tại kho). Nếu tem in **mã hàng** (không phải số barcode riêng) thì không cần gán gì: quét v9.50 dò theo mã hàng sau khi dò mã vạch.

---

## 16. Nghiệm thu — ba việc nhỏ 14/11 (v9.52, CHƯA deploy)

Anh yêu cầu 14/11: *"Chi tiết gia công thêm cột sl giao"* · *"Khi thêm user mới gắn với mã nhân viên auto có chức năng bảng lương của tôi"* · *"Phiếu chi ⚠️ Tạm ứng — TRỪ vào lương tháng thì khi in phiếu chi ghi rõ Tạm ứng trừ lương tháng chọn"*.

**Deploy (gộp đợt):** thêm `node --check backend\routes\users.js`, `backend\utils\luongGiaCongInThe.js`, `frontend\js\module.congno.js`, `frontend\js\module.users.js` → `node backend\utils\kiem_sl_giao_va_mypay_tu_dong.js` (bộ kiểm MỚI) → copy 2 file backend + `module.payroll.js` (9.52), `module.users.js` (9.52), `module.congno.js` (9.52) + `index.html` → `pm2 restart`. Không migration.

**16.1 Cột SL giao** — Lương → Lương gia công / in thêu: mọi bảng (tổng hợp theo nhà, chi tiết, popup + bản in từng nhà) có cột **SL giao** cạnh **SL nhận**. SL giao = số ghi ở công đoạn Giao gia công / Giao in thêu. **Tiền KHÔNG đổi** — vẫn SL nhận × đơn giá; cột này chỉ để thấy hao hụt giao/nhận. Dòng giao mà chưa nhận vẫn không nằm trong bảng (tiền chỉ phát sinh khi hàng về — luật cũ). Sổ công nợ nhà gia công dùng chung util nên số tiền ở đó cũng không đổi. Ghi chú dưới bảng đã sửa câu "Lọc theo tháng tạo dòng giao (CreatedAt)" vốn sai từ v8.61 (thực tế lọc theo tháng QC).

**16.2 Tự bật "Bảng lương của tôi"** — Quản lý user: tạo user có chọn **Liên kết nhân viên**, hoặc sửa user và gắn nhân viên MỚI (trước trống, hoặc đổi người) → máy chủ tự thêm **ghi đè riêng theo user** cho phân hệ MYPAY (Xem = 1) và tab *Bảng lương của tôi*; toast "Đã tự bật…". Vì sao cần: migration_v620 chỉ cấp MYPAY cho các nhóm có LÚC ĐÓ, nhóm tạo sau không có, user không thuộc nhóm nào thì không thấy gì. Kiểm: tạo user mới không thuộc nhóm nào, gắn nhân viên → người đó đăng nhập → thấy "Bảng lương của tôi". Xem lại ở Quản lý user → Phân quyền riêng theo user: dòng MYPAY có tick "Ghi đè riêng" + Xem. Gỡ liên kết KHÔNG tự thu hồi (quản trị bỏ tick nếu muốn). Máy chưa chạy migration_v5_userperm thì bỏ qua lặng lẽ, user vẫn tạo được.

**16.3 Phiếu chi tạm ứng in rõ tháng trừ** — phiếu chi loại *⚠️ Tạm ứng — TRỪ vào lương tháng*: bản in có khung đậm **"TẠM ỨNG — TRỪ VÀO LƯƠNG THÁNG m/yyyy"** ngay dưới "Lý do chi"; danh sách phiếu chi và popup chứng từ hiện cùng câu đó (màu cam). Tháng = tháng đã chọn trên phiếu; phiếu cũ trước v9.32 chưa có tháng thì = tháng của ngày chi — đúng luật trừ lương của bảng lương (bản in không được nói khác bảng lương). Loại khác (Khác / Công tác phí / Hoàn ứng / Thưởng) không in gì thêm. Kiểm: tạo phiếu chi NV tạm ứng chọn trừ tháng 12/2026 → 🖨️ → thấy khung "TẠM ỨNG — TRỪ VÀO LƯƠNG THÁNG 12/2026"; phiếu công tác phí → không có khung.

---

## 17. Nghiệm thu — bảng lương công nhật TỰ TÍNH LẠI khi có biến động (v9.53, CHƯA deploy)

Anh yêu cầu 14/11: *"Lương công nhật – tính lương khi có biến động ngày công phiếu thu chi hay ký hợp đồng tự động tính lương luôn không cần bấm tính lương"*.

**Deploy (gộp đợt):** `node --check backend\utils\bangLuongTuDong.js` (MỚI) + chạy lại `node --check` cho `payroll.js`, `hrm.js`, `congno.js`, `module.payroll.js`, `module.mypay.js` → `node backend\utils\kiem_bang_luong_tu_tinh_lai.js` (bộ kiểm MỚI — chạy THẬT `routes/payroll.js`, `routes/congno.js`, `routes/hrm.js` với CSDL giả; cần `express`/`exceljs`/`xlsx`/`multer` trong `backend\node_modules`, máy anh có sẵn vì máy chủ cũng cần) → `kiem_tat_ca.js --nhanh` → copy `backend\utils\bangLuongTuDong.js` + 3 route + `module.payroll.js` (9.53) + `module.mypay.js` (9.53) + `index.html` → **`pm2 restart`**. **Không migration** — cờ ghi vào bảng `CauHinh` có sẵn (khóa `BANG_LUONG_TU_DONG`).

**17.1 Cách làm — cờ bẩn + tính lúc xem, không tính lúc ghi.** Mỗi nơi làm đổi đầu vào bảng lương ghi một cờ *"tháng m/yyyy cần tính lại, vì …"*; mở tab **Lương → Lương công nhật** (hoặc nhân viên mở **Bảng lương của tôi**) là máy chủ tính lại **trước khi** trả bảng — đúng hàm của nút Tính lương (`tinhBangLuongThang`, tách ra từ route), xóa cờ, và hiện dòng trạng thái ngay trên bảng. Vì sao không tính ngay lúc ghi: một buổi sửa 40 dòng chấm công = 40 lần tính cả bảng mà chưa ai xem; lịch kéo chấm công 23:30 cũng vậy. Tính lúc xem: mỗi lần mở tối đa MỘT lần tính, luôn ra số mới nhất.

Các chỗ đánh dấu (hook): **chấm công** — nút Tổng hợp + lịch tự động v9.49 (`tongHopChamCongThang`), sửa tay một ngày, xóa bảng chấm công tháng; **phiếu chi tạm ứng** (Công nợ) — lập / sửa / xóa phiếu loại *Tạm ứng* (sửa thì đánh dấu CẢ tháng trừ cũ lẫn mới; đổi sang Hoàn ứng cũng đánh dấu tháng cũ); **hợp đồng** (Nhân sự) — thêm / sửa / xóa: đánh dấu **mọi tháng từ ngày hiệu lực tới nay** (sửa lùi ngày thì từ ngày sớm hơn; tối đa 12 tháng gần nhất); **nhân viên** — đổi trạng thái qua lại ranh giới *Đã nghỉ việc* (sửa hồ sơ hoặc thanh lý hợp đồng): tháng này + tháng trước; **KPI / thưởng sản phẩm**; **cấu hình lương / biểu thuế** (tháng này + tháng trước), **công chuẩn** (tháng đó). Không hook: cấu hình giờ chấm công và nhóm chấm công (chỉ ảnh hưởng lần Tổng hợp sau — Tổng hợp đã hook), kéo dữ liệu máy (ghi punch thô, chưa thành công).

**17.2 Luật quan trọng:**
- 🔴 **Đã chốt thì KHÔNG tự tính** (giữ luật v9.32): cờ vẫn ghi, bảng hiện dòng cam *"⚠ Bảng đã chốt nhưng có biến động sau đó (giờ): …"*, số đã chốt giữ nguyên. **v9.54 (anh chốt 14/11): có nút 🔓 Bỏ chốt** — chỉ hiện khi bảng đã chốt, **bắt buộc ghi lý do**, máy chủ ghi dấu vết `[giờ] Bỏ chốt — <người>: <lý do>` vào `BangLuong.GhiChu` (cột có sẵn, không migration; hiện 📝 cạnh trạng thái) và đưa bảng về Nháp. Bỏ chốt **không tự tính ngay** — mở lại tab, có cờ biến động thì tự tính và nói vì sao, rồi chốt lại. Quyền: như Chốt (sửa + tab Lương công nhật). Route `PUT /bangluong/:id/bochot`; UPDATE có điều kiện `TrangThai='Đã chốt'` (hai người bấm cùng lúc ⇒ người sau nhận 409).
- **Tháng này và tháng trước chưa có bảng ⇒ tự tạo lần đầu** khi mở tab (không bắt bấm nút). Tháng cũ hơn chưa từng có bảng thì không tự tạo (mở xem T3 năm ngoái không nên sinh một bảng lương) — hiện dòng xám, bấm Tính lương nếu thật sự cần.
- Lỗi lúc tự tính (SQL hỏng…) **không làm mất bảng**: GET vẫn trả bảng cũ, dòng đỏ nói lỗi, cờ giữ để lần sau tính lại; bấm Tính lương để thấy lỗi đầy đủ.
- Hai người mở cùng lúc ⇒ **một** lần tính. Biến động đến **trong lúc** đang tính ⇒ cờ vẫn còn, lần mở sau tính nữa (không nuốt biến động).
- Nút **Tính lương** vẫn còn (tính lại ngay, không cần chờ mở lại). Bấm xong cờ được trả nợ. Điều chỉnh ± có lý do vẫn giữ qua mọi lần tính (v9.45).
- Nhân viên mở *Bảng lương của tôi* cũng kích tính lại (cùng hàm) nhưng chỉ thấy *"Vừa cập nhật tự động lúc …"* — **không thấy lý do** (lý do nhắc tên phiếu chi / hợp đồng của người khác). Người lập bảng (`NguoiLapID`) không bị ghi đè thành nhân viên đó.
- Hỏng cờ (bảng `CauHinh` lỗi) không làm hỏng việc lưu phiếu chi / hợp đồng — các hàm đánh dấu không bao giờ ném; chỉ mất một lần tự tính.

**17.3 Kiểm sau deploy (T11/2026, bảng đang Nháp):**
1. Mở Lương công nhật T11 → nếu chưa có bảng: tự tạo, dòng xanh *"⟳ Bảng đã tự tính lại lúc … vì: Chưa có bảng lương tháng này — tạo lần đầu"* (+ link *"N người chưa có hợp đồng — xem"* nếu còn người chưa khai HĐ). Mở lại → dòng xám *"Số liệu đang là mới nhất — tính lần cuối …"*, **không** tính nữa (nhìn `pm2 logs` không có DELETE/INSERT mới — hoặc tin dòng xám).
2. Chấm công → sửa tay một ngày của một người (đổi số công) → quay lại Lương công nhật → dòng xanh *"… vì: Sửa tay chấm công ngày dd/mm/yyyy"*, công của người đó đổi theo.
3. Công nợ → Phiếu chi → lập phiếu NV *Tạm ứng* 500.000 trừ tháng 11 → Lương công nhật → dòng xanh *"… vì: Phiếu chi tạm ứng PC26xxxx"*, cột Tạm ứng của người đó +500.000. Sửa phiếu đó sang trừ tháng 12 → T11 tự tính lại (tạm ứng về 0), T12 (chưa có bảng? tháng sau chưa tự tạo — mở T12 sau 1/12 mới tạo) .
4. Nhân sự → Hợp đồng → sửa đơn giá ngày của một người (ngày hiệu lực 01/10) → Lương công nhật T11 **và** T10 (nếu T10 còn Nháp) đều báo *"… vì: Sửa hợp đồng số …"* khi mở.
5. Chốt bảng T11 → sửa thêm một ngày chấm công → mở T11: dòng **cam** *"Bảng đã chốt nhưng có biến động sau đó"*, số không đổi, nút Tính lương không hiện (như cũ). **v9.54:** bấm 🔓 Bỏ chốt → không ghi lý do thì bị chặn; ghi lý do → bảng về Nháp, cạnh trạng thái có 📝 dấu vết; tab tải lại → dòng xanh *"⟳ Bảng đã tự tính lại … vì: Sửa tay chấm công …"*, công của người đó đã đổi → chốt lại.
6. Đăng nhập tài khoản nhân viên → Bảng lương của tôi → có dòng *"Vừa cập nhật tự động lúc …"* / *"Số liệu tính lúc …"*, không có lý do.
7. Nếu bật lịch kéo chấm công v9.49: sáng hôm sau mở Lương công nhật → dòng xanh *"… vì: Tổng hợp chấm công 11/2026"*.

**17.4 Giả định (nói rõ, anh sửa nếu sai):** (a) *"tự động tính lương luôn"* = số luôn mới khi mở xem, không cần nút — không phải "tính lại ngay tại giây ghi phiếu"; hai cách cho cùng kết quả, cách này rẻ hơn và không chạy ngầm 40 lần/buổi. (b) Bảng **đã chốt** vẫn không tự tính (luật v9.32) — nếu anh muốn "chốt rồi vẫn tự tính" thì phải bỏ luôn ý nghĩa của chốt, tôi không khuyến nghị. (c) Tháng cũ (trước tháng trước) chưa từng tính thì không tự sinh bảng.

---

## 18. Nghiệm thu — nghỉ phép / lịch nghỉ lễ / nghỉ cá nhân / cột Không phép / thưởng chuyên cần bậc thang (v9.55, CHƯA deploy)

Anh yêu cầu 14/11: *"Ký hợp đồng: kiểu thưởng thêm phần chuyên cần: tự tạo danh sách chuyên cần (28 công 300k, 30 công 50k)"* · *"Tạo phiếu nghỉ phép chọn nhân viên, chọn ngày nghỉ phép để đưa vào bảng lương. Chữ ký có người xin nghỉ và trưởng bộ phận"* · *"Lương công nhật thêm cột không phép"* · *"Chấm công thêm chức năng tạo lịch nghỉ lễ chung cho cả công ty. Tạo lịch nghỉ không lương, thai sản, tai nạn theo từng cá nhân"*.

**Anh chốt 14/11 (bốn câu hỏi):** bậc chuyên cần = **chỉ nhận bậc cao nhất đạt được, trả đúng số tiền ghi ở bậc đó, KHÔNG cộng dồn** — anh nói lại lần 2: *"đạt 28 công thưởng 300.000, đạt 30 công thưởng 500.000"* (người 30 công nhận 500.000, không phải 800.000) · chọn kiểu này thì **phụ cấp chuyên cần cố định bỏ qua** (bậc thang thay thế) · **phép (P) vẫn KHÔNG lương** như v9.45 · **lễ chung KHÔNG công** (chỉ là ngày nghỉ). Giả định tôi kèm (anh chưa phản đối): công xét bậc = công đi làm + lễ hưởng lương, **không tính phép, không xét đi muộn**; "không phép" = ngày làm việc **T2–T7, trừ CN, trừ lễ chung, từ ngày vào làm, tới hôm nay** mà không có dòng chấm công nào (x / P / KL / TS / TN / LT đều là "có dòng").

**Deploy (gộp đợt):** chạy `database\migration_v892.sql` **trước** → `cd database && node tao_file_cai_dat.js` → `node --check` 7 file (§0 bước 1, gồm `utils\nghiPhep.js` MỚI) → `node backend\utils\kiem_nghi_phep_le_chuyen_can.js` (bộ kiểm MỚI — chạy thật `luongCongNhat`, `nghiPhep`, `payroll.js`, `hrm.js` với CSDL giả) → `kiem_tat_ca.js --nhanh` → copy (§3, v9.55) + `index.html` (hrm/payroll/mypay **9.55**) → **`pm2 restart`**. Chưa chạy migration mà đã copy code: máy vẫn chạy (mọi bảng/cột đều dò trước), các nút mới báo *"chưa chạy migration_v892"*, bảng lương có thêm một dòng cảnh báo; ngày lễ đã gõ ở Cài đặt chấm công **không mất** (POST cài đặt giữ danh sách cũ khi form không gửi).

**18.1 Lịch nghỉ lễ chung** — Chấm công → **📅 Lịch nghỉ lễ** (xem theo năm ở ô Kỳ lương): thêm ngày + tên, xóa. Lần đầu mở, các ngày đã gõ ở ô *"Ngày lễ / Tết"* cũ của Cài đặt chấm công được **chép sang bảng** `NgayLeChung` (ô cũ bỏ khỏi form; bảng là nguồn duy nhất từ đó — xóa ở lịch là mất hẳn). Tác dụng: không tính công, không tính "không phép", phiếu nghỉ bỏ qua ngày đó, OT ngày đó vào cột Lễ/Tết (như cũ). Thêm/xóa lễ ⇒ bảng lương tháng đó tự tính lại (v9.53).

**18.2 Giấy nghỉ phép + lịch nghỉ cá nhân** — **v9.57 (anh 14/11): là TAB RIÊNG "Tạo giấy nghỉ phép / Nghỉ cá nhân"** ngay dưới Chấm công trong phân hệ Tính lương (chức năng `PAYROLL/nghiphep`, dòng `ChucNang` thêm trong migration_v892 — không có dòng cấu hình = ai có quyền Tính lương đều thấy; Quản trị → Phân quyền cấm riêng được). Trên tab: form tạo giấy + danh sách giấy chạm tới tháng đang chọn (ô tìm tự động); từ *Chấm công → Sửa chi tiết* một người có nút *🏖️ Tạo giấy nghỉ cho người này* chuyển sang tab với người đó chọn sẵn. Chọn nhân viên, loại **P phép / KL không lương / TS thai sản / TN tai nạn**, từ ngày – đến ngày, lý do, người duyệt (trống = *Quản lý trực tiếp* trên hợp đồng). Lưu ⇒ số giấy `NP<yy><4 số>`, máy chủ ghi **các ngày làm việc** trong khoảng (bỏ CN + lễ) vào bảng chấm công: mã = loại, 0 công, nguồn **PhieuNghi**; bảng lương đọc như cũ (P → cột Phép; KL/TS/TN → không công không lương, mã TN mới thêm vào bộ gom). **🖨️ In** ra **GIẤY NGHỈ PHÉP** (/ KHÔNG LƯƠNG / THAI SẢN / DO TAI NẠN LAO ĐỘNG) có khung ký **TRƯỞNG BỘ PHẬN** (tên người duyệt) và **NGƯỜI XIN NGHỈ**, tên công ty lấy từ module Nhân sự. Sửa/xóa giấy ⇒ gỡ dòng cũ, áp lại mọi giấy của các tháng bị đụng, bảng lương tự tính lại. **Luật va chạm:** ngày đã có quẹt máy (nguồn May) hoặc sửa tay (ThuCong) thì **máy/tay thắng giấy**; ngược lại *Tổng hợp từ máy* được ghi đè dòng PhieuNghi thành May (người về sớm hơn giấy) — và sau mỗi lần tổng hợp giấy được **áp lại** cho tháng đó (xóa bảng công tháng rồi tổng hợp lại không mất phép). Nút 📅 Lịch nghỉ lễ vẫn ở tab Chấm công.

**18.3 Cột Không phép** — Lương công nhật có cột **Không phép** (đỏ khi > 0; dòng tính trước migration thì trống), có trong Excel (29 cột, vị trí tính theo tên cột), bản in, phiếu lương từng người và *Bảng lương của tôi*. **Không trừ tiền** (chuyên cần đã mất vì thiếu công). Trong tháng đang chạy, số này tính tới **hôm nay** nên ngày chưa kéo máy sẽ hiện là không phép — kéo máy / tổng hợp xong là tự đúng. **Chủ nhật KHÔNG bao giờ được tính** (anh hỏi 14/11): hàm `dsNgayLamViec` trong `utils/luongCongNhat.js` bỏ mọi ngày có `getUTCDay() === 0` và mọi ngày trong lịch lễ chung, trước khi đếm — bộ kiểm có phép *"T10/2026: 31 ngày − 4 CN = 27"* và phép *"không dòng nào cả tháng → 12 ngày, không ngày nào là CN"*. **v9.58:** rê chuột vào số Không phép (và trong phiếu lương từng người) là thấy **đúng danh sách ngày** bị đếm (`GET /bangluong` tính lại tại chỗ bằng cùng hàm) — nếu có Chủ nhật trong danh sách đó, gửi tôi ảnh; không có thì con số là ngày thường chưa có chấm công (chưa kéo máy / chưa tổng hợp).

**18.4 Thưởng chuyên cần bậc thang** — Nhân sự → Hợp đồng: *Kiểu thưởng* có thêm **"Chuyên cần bậc thang (theo số công)"** + bảng bậc (*Từ số công* → *Tiền thưởng*, ghi số TỔNG của bậc). Bảng lương: cột **Thưởng KPI/SP/CC** = tiền của bậc cao nhất có số công ≤ công đi làm; cột **Chuyên cần** (cố định) = 0 cho người này (form cảnh báo nếu ô cố định còn số; bảng lương cũng cảnh báo). Hợp đồng in ra điều khoản e)/3.4: *"Thưởng chuyên cần theo số ngày công: … đạt từ 28 công trở lên: 300.000 đồng; … Chỉ hưởng mức của bậc cao nhất đạt được …"*. Tab Đánh giá KPI không liệt kê người kiểu này (không có gì để chấm). Chưa khai bậc ⇒ 0 + cảnh báo.

**18.5 Kiểm sau deploy (T11/2026):**
1. Chấm công → 📅 Lịch nghỉ lễ: thấy các ngày từng gõ ở cài đặt cũ (nếu có); thêm 01/01/2027 "Tết Dương lịch"; mở Cài đặt chấm công → ô ngày lễ cũ thành dòng "Quản lý ở 📅 Lịch nghỉ lễ (đang có N ngày)".
2. Tính lương → tab **Tạo giấy nghỉ phép / Nghỉ cá nhân** (có trong menu trái ngay dưới Chấm công) → tạo giấy P cho một người, 17–18/11 (T3–T4) → toast "2 ngày làm việc đã ghi" → Chấm công → Sửa chi tiết người đó: 2 dòng 17, 18/11 mã **P**, 0 công, nguồn **PhieuNghi** → nút *🏖️ Tạo giấy nghỉ cho người này* đưa về tab với người đó chọn sẵn → 🖨️ In: tiêu đề **GIẤY NGHỈ PHÉP**, hai khung ký, tên trưởng bộ phận = Quản lý trực tiếp trên hợp đồng → Lương công nhật: dòng xanh *"… vì: Nghỉ phép NP26xxxx — <tên>"*, cột Phép +2, chuyên cần 0 (nếu có khoản cố định). Quản trị → Phân quyền: thấy chức năng *Tạo giấy nghỉ phép / Nghỉ cá nhân* để cấm riêng nếu cần.
3. Kéo máy / Tổng hợp từ máy sau ngày 17/11 nếu người đó thực tế có quẹt → dòng 17/11 đổi sang nguồn **May** có công (máy thắng); phiếu vẫn còn trong danh sách.
4. Thêm lịch **TS** cho một người 25/11 → 10/02/2027 → bảng chấm công T11 có dòng TS từ 25/11 (bỏ CN + lễ); T12 và T1 cũng có khi mở tới.
5. Lương công nhật: cột **Không phép** của người thiếu quẹt một ngày trong tuần (không phép, không nghỉ) = 1; người có phiếu P ngày đó = 0.
6. Hợp đồng một người: Kiểu thưởng = Chuyên cần bậc thang, bậc 20 → 300.000, 22 → 350.000; ô "Phụ cấp chuyên cần" đang có số → form báo bỏ qua → Lưu → Lương công nhật tự tính lại: cột Thưởng = 300.000 nếu công đi làm 20–21,5, = 350.000 từ 22; cột Chuyên cần = 0 → In hợp đồng: điều khoản e) liệt kê hai bậc.
7. Xóa phiếu P ở bước 2 → hai dòng P biến mất khỏi bảng chấm công, bảng lương tự tính lại, Phép về 0.

**18.6 Chưa làm / nói rõ:** phép năm **có lương** (12 ngày/năm) — anh chọn làm sau; phiếu nghỉ chưa có luồng duyệt điện tử (in ra ký tay — đúng yêu cầu); tạo phiếu không kiểm chồng khoảng với phiếu khác của cùng người (hai phiếu chồng ngày thì ngày đó mang mã của phiếu áp sau — thứ tự theo ngày bắt đầu); người nghỉ thai sản nhiều tháng vẫn nằm trong bảng lương với 0 công (không tự ẩn).

---

## 19. Nghiệm thu — cột Mã hàng ở phiếu bán hàng rộng theo mã dài nhất (v9.56, CHƯA deploy)

Anh yêu cầu 14/11: *"Giao diện lập phiếu bán hàng, cột mã hàng để thể hiện dài ô theo chữ cái của mã hàng. Hiện đang ngắn quá."*

Nguyên nhân: 9 cột còn lại của bảng dòng hàng đều ghim chiều rộng px, cột Mã hàng là cột duy nhất "co giãn" nên trên màn hẹp (máy tính bảng, modal) nó bị bóp — ô chọn chỉ còn vài ký tự. Sửa (`module.khohang.js` 9.56, `veDong()`): cột Mã hàng có **chiều rộng tối thiểu theo mã dài nhất trong danh mục** (≈9,5px/ký tự + 48px, kẹp 150–420px) và vùng bảng **cuộn ngang** khi không đủ chỗ thay vì bóp cột. Kiểm: lập phiếu bán hàng trên máy tính bảng → ô Mã hàng đọc trọn mã dài nhất; thêm dòng, chọn mã, quét mã vạch vẫn như cũ (chỉ đổi CSS của cột). Deploy: `node --check frontend\js\module.khohang.js` → copy + `index.html` (khohang **9.56**). Không máy chủ, không migration.

---

## 20. Nghiệm thu — "Bảng lương của tôi" tự có cho mọi tài khoản đã gắn mã nhân viên (v9.59, CHƯA deploy)

Anh yêu cầu 14/11: *"Bảng lương của tôi mặc định tự phân quyền cho user được gán mã nhân viên"*.

**Vì sao v9.52 chưa đủ:** v9.52 chỉ **ghi dòng** ghi-đè-riêng đúng lúc gắn (tạo / sửa user). Người gắn **trước** v9.52 không có dòng; và nhóm nào từng mở *Ma trận phân quyền* rồi bấm Lưu thì bị MERGE `CanView=0` cho mọi phân hệ chưa tick — MYPAY nằm trong số đó ⇒ vẫn "gắn rồi mà không thấy".

**Luật mới (`utils/loadUserContext.js`, lúc nạp phiên — không cần dòng nào trong CSDL, không backfill):** tài khoản có `Users.NhanVienID` ⇒ phân hệ **MYPAY Xem = có** và tab *Bảng lương của tôi* không bị ẩn, **bất kể nhóm**. Chỉ **nhường** một trường hợp: quản trị đã cố ý vào *Phân quyền riêng theo user*, tick "Ghi đè riêng" dòng MYPAY (hoặc chức năng *luongcuatoi*) rồi **bỏ Xem** — người đó vẫn bị chặn (màn hình hiện đúng dòng ấy nên không ai phải đoán). Dòng theo **nhóm** không được coi là "cấm" (lý do ở trên). Admin không đổi gì (thấy hết sẵn). Route `/bangluong/cuatoi` vốn chỉ `requireAuth` + tự lọc theo NhanVienID của chính phiên ⇒ luật này chỉ **mở menu**, không mở dữ liệu của ai khác. `moBangLuongCuaToi` v9.52 **giữ lại** (vô hại, trùng luật).

**Giao diện (`module.users.js` 9.59):** ở *Phân quyền riêng theo user*, dòng MYPAY ghi "Tài khoản đã gắn nhân viên ⇒ TỰ thấy phân hệ này, không cần tick" (hoặc "Tự có khi tài khoản được gắn nhân viên" nếu chưa gắn) — `/api/users` trả thêm `NhanVienID` cho việc này. Nhãn ô *Liên kết nhân viên* ở form tài khoản nói rõ gắn là tự thấy.

**Kiểm (sau `pm2 restart`):**
1. Lấy một tài khoản đã gắn nhân viên **từ trước 14/11**, không có tick MYPAY ở nhóm lẫn ở phân quyền riêng → người đó **đăng nhập lại** → menu có 🧾 *Bảng lương của tôi*, mở ra thấy lương của chính mình. (Chưa đăng nhập lại thì chưa thấy — quyền nạp lúc đăng nhập, giống mọi thay đổi phân quyền.)
2. Tài khoản **chưa gắn** nhân viên, nhóm không cấp MYPAY → vẫn không thấy (không mở bừa).
3. Muốn chặn riêng một người đã gắn: *Phân quyền riêng theo user* → dòng MYPAY tick "Ghi đè riêng", bỏ "Xem", Lưu → người đó đăng nhập lại → mất menu. Bỏ tick "Ghi đè riêng" → đăng nhập lại → có lại.
4. Quản lý user → Phân quyền riêng → chọn người đã gắn → dòng MYPAY có câu nhắc xanh; chọn người chưa gắn → câu nhắc xám.

**Chưa làm:** gỡ liên kết không tự xóa dòng v9.52 cũ (người gỡ sau khi gắn qua v9.52 vẫn thấy phân hệ, mở ra "chưa liên kết") — quản trị bỏ tick nếu cần; giữ nguyên như §16.2.

---

## 21. Nghiệm thu — "Bảng lương của tôi": lương trải vải cắt cho bộ phận Cắt, lương khoán may chỉ bộ phận May (v9.60, CHƯA deploy)

Anh yêu cầu 14/11: *"Bảng lương của tôi, nhân viên bộ phận cắt thể hiện bảng lương cắt trải vải. Chỉ thể hiện bảng lương của nhân viên được gắn vào."* và *"Lương khoán may chỉ những người thuộc bộ phận may mới hiện ra."*

**21.1 Lương trải vải cắt của chính mình.** Route tự phục vụ mới `GET /api/payroll/luongtraivaicat/cuatoi` (cùng kiểu hai route `/cuatoi` cũ: chỉ cần đăng nhập, lọc theo `Users.NhanVienID` của phiên — KHÔNG gác tab `luongtraivaicat`, nhân viên không có tab đó). Dùng đúng bộ loader + `tongHopLuongCat` của tab kế toán rồi **cắt về một người**: trả MỘT dòng lương của chính người đó (không gửi bảng của cả bộ phận, không gửi tổng lương/chênh lệch bộ phận), chỉ bàn cắt người đó **trải vải hoặc cắt** (luật v9.20, lọc theo ID — bản backend của `laBanCuaNV`, bộ kiểm so với bản màn hình), còn **quỹ / tổng giờ / lương 1 giờ của cả bộ phận giữ** để phiếu nói được cách chia. Không thuộc bộ phận "Cắt" ⇒ `boPhanCat:false`, không tải sổ cắt. Màn "Bảng lương của tôi" dựng phiếu bằng **chính** `buildLuongCatNVBody` của tab kế toán (`ModulePayroll.buildLuongCatNVBody` — cùng cách chia, cùng câu chữ); kỳ in theo dữ liệu (`d.thang/d.nam`) chứ không theo kỳ đang chọn ở tab kế toán. Người không thuộc bộ phận Cắt **không có mục này** (không vẽ mục trống). Máy chủ chưa cập nhật / lỗi ⇒ hai phần trên vẫn hiện, phần cắt ghi rõ "Không tải được…".

**21.2 Lương khoán may chỉ bộ phận May.** `/luongmay/cuatoi` trả thêm `boPhan` + `boPhanMay` (so TÊN bộ phận = "May", trim + không phân biệt hoa thường — cùng kiểu luật "Cắt" ở `loadGioCongCat`; **tên bộ phận là dữ liệu Danh mục, đổi tên là đổi luật**). Màn chỉ vẽ mục *Lương khoán may* khi `boPhanMay`, **hoặc khi tháng đó có dòng khoán may thật** (giả định tôi tự chốt: tiền có thì không giấu, dù người đó không thuộc bộ phận May — nếu anh muốn chặt đúng theo bộ phận, bỏ vế `(may.rows || []).length > 0` ở `hienMay`). Máy chủ cũ chưa trả `boPhanMay` ⇒ hiện như trước.

**Kiểm (sau copy + `pm2 restart`):**
1. Đăng nhập tài khoản gắn nhân viên bộ phận **Cắt** → Bảng lương của tôi: dưới Lương công nhật có **PHIẾU LƯƠNG TRẢI VẢI CẮT — Tháng m/yyyy** (giờ công, hệ số, quỹ, lương 1 giờ, LƯƠNG KHOÁN THÁNG = giờ × hệ số × lương 1 giờ) + bảng "Bàn cắt có … tham gia" — đối chiếu với Tính lương → Lương trải vải cắt → bấm đúng người: **cùng số**. Mục *Lương khoán may* **không hiện** (trừ khi người đó có dòng khoán may thật).
2. Tài khoản gắn nhân viên bộ phận **May** → có mục Lương khoán may (kể cả trống: "Không có lương khoán may tháng này."), **không** có mục trải vải cắt.
3. Tài khoản gắn nhân viên bộ phận khác (Kho, Kinh doanh…) → chỉ Lương công nhật.
4. Đổi kỳ ở ô Kỳ lương → phiếu cắt in đúng tháng vừa chọn (không phải tháng của tab kế toán).

**Deploy:** `node --check backend\routes\payroll.js`, `frontend\js\module.payroll.js`, `frontend\js\module.mypay.js` → `node backend\utils\kiem_mypay_luong_trai_vai_cat.js` (bộ kiểm MỚI — gọi thẳng route thật với CSDL giả; đồng thời chạy lại `kiem_luong_cat_marap_excel.js` vì tôi đụng `buildLuongCatQuyBody`/`buildLuongCatNVBody`) → copy 3 file + `index.html` (payroll **9.60**, mypay **9.60**) → `pm2 restart`. Không migration.

---

## 22. Nghiệm thu — HỢP ĐỒNG MUA BÁN + KÝ ĐIỆN TỬ qua link (v9.61, CHƯA deploy, CHƯA `node --check`)

Anh yêu cầu 14/11 (4 tin nhắn + trả lời câu hỏi): ký HĐ mua bán với công ty / hộ KD; gửi link ký; bên không có chữ ký số ký **OTP** (email ngay, SMS/Zalo làm sẵn); bên có USB token **ký ngay trên web**; MOYN **ký số tự động** + dấu thời gian (TSA công cộng); trang quản trị (lọc, tạo HĐ, gửi lại OTP/link, nhật ký, tải PDF đủ chữ ký); portal khách responsive; soạn HĐ **riêng** (không gắn đơn hàng sỉ), **tải file mẫu lên** như HĐLĐ, điền các trường. PRD: `docs/PRD_v961_hop_dong_mua_ban_ky_dien_tu.md`.

**22.1 Điểm phải biết trước khi thử**
- **"Ký ngay trên web bằng USB token"** = công cụ **MOYN Ký số** (`tools\MoynKySo`, C#, anh build bằng `dotnet publish` — xem csproj) chạy trên máy người ký (khách hoặc giám đốc), lắng nghe `localhost:8765`, trang web đưa hash → token ký (Windows hỏi PIN) → máy chủ ghép CMS + dấu thời gian. Không cài công cụ thì dùng đường **tải PDF về → ký bằng phần mềm CA / Adobe → tải lên** (máy chủ kiểm: phần đầu file = bản gửi, chữ ký hợp lệ, hạn chứng thư, MST). Đây là cách mọi nền tảng ký trên web làm — trình duyệt không đọc được token.
- **MOYN ký số tự động** cần `.env`: `HOPDONG_KY_TU_DONG=pfx` + `HOPDONG_PFX_PATH/PASS` (chứng thư file xin CA), hoặc `=pkcs11` + `HOPDONG_PKCS11_DLL/PIN` (token cắm cố định ở máy chủ, cần `npm install pkcs11js` — module native, máy chủ phải có Build Tools). **Để trống = TẮT**: sau khi khách ký, hợp đồng sang "Chờ MOYN ký số", người có năng lực **HOPDONG/kyso** (Phân quyền → tick) ký bằng công cụ trên máy mình hoặc tải bản đã ký lên. 🔴 PKCS#11: PIN sai là phần mềm KHÔNG thử lại (token khóa).
- **Dấu thời gian**: mặc định `http://timestamp.digicert.com` (công cộng, miễn phí — anh chốt). TSA lỗi/không tới ⇒ vẫn ký, nhật ký ghi "không có dấu thời gian", nút "Ký số lại" để ghép lại.
- **OTP**: email đi ngay khi máy chủ có `SMTP_*`; SMS (`SMS_PROVIDER=esms|speedsms` + key) và Zalo ZNS (`ZALO_ZNS_TEMPLATE_OTP`) đã làm sẵn, bật khi có tài khoản — chưa cấu hình thì nút kênh đó **mờ**, không lỗi.
- **Bản khách ký số** (nếu khách ký số) được **giữ nguyên file riêng** — không ghép trang chứng nhận vào (ghép là chữ ký khách vô hiệu). Bản cuối = bản gốc + trang CHỨNG NHẬN KÝ ĐIỆN TỬ (ghi SHA-256 bản khách ký, OTP, IP, thời điểm, QR mã tra cứu) + chữ ký số MOYN (+TSA).
- Nhật ký (audit trail) **chỉ thêm**, mỗi dòng băm nối dòng trước — màn Nhật ký báo "chuỗi băm nguyên vẹn" / "KHÔNG khớp từ dòng #n".

**22.2 Chuẩn bị máy chủ (anh làm, theo thứ tự)**
1. `cd D:\QLSX\backend && npm install pdf-lib pkijs asn1js node-forge @signpdf/signpdf @signpdf/placeholder-pdf-lib @signpdf/utils mammoth` (+ `pkcs11js` chỉ khi dùng token ở máy chủ).
2. Chạy `database\migration_v893.sql` → `cd database && node tao_file_cai_dat.js`.
3. `backend\.env`: thêm theo mẫu `.env.example` (mục v9.61 + mục Email SMTP). Tối thiểu để thử: `SMTP_*`, `PUBLIC_BASE_URL`. Ký tự động: `HOPDONG_KY_TU_DONG` + PFX/PKCS11.
4. `node backend\utils\thu_ky_so.js --chungthu` (đọc được chứng thư?) → `node backend\utils\thu_ky_so.js <file bất kỳ>.pdf` → mở `_da_ky.pdf` bằng **Adobe Acrobat Reader** → bảng Signatures: chữ ký hợp lệ (chuỗi tin cậy có thể báo "unknown" nếu CA chưa trong danh sách tin cậy của Adobe — bình thường với CA VN, bấm "Add to trusted"), có dòng *timestamp*.
5. Copy file (§3 v9.61) + `index.html` → `pm2 restart` → `pm2 logs` không có dòng lỗi `Cannot find module`.
6. Build công cụ: máy có .NET 8 SDK: `cd tools\MoynKySo && dotnet publish -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true` → chép `MoynKySo.exe` vào `D:\QLSX\frontend\tools\MoynKySo\`. (Sửa `ORIGINS` trong Program.cs nếu tên miền khác.)
7. Quản trị → Phân quyền: cấp phân hệ HOPDONG cho nhóm kế toán/kinh doanh; tick năng lực **Ký số phía MOYN** cho giám đốc/kế toán trưởng.

**22.3 Thử — luồng OTP (chính)**
1. Hợp đồng mua bán → **Cấu hình ký**: điền bên bán (tên pháp nhân, MST, địa chỉ, người ký, chức vụ, email kế toán), Lưu; bấm **Kiểm bộ ký** → thấy chứng thư (hoặc "TẮT").
2. **Mẫu hợp đồng**: có `HDMB_CHUAN` (migration); bấm Sửa → sửa điều khoản → Lưu (phiên bản tăng, Lịch sử có bản cũ). Thử **Tải file mẫu lên** một .docx → mở ra trong khung soạn → chèn biến → Lưu. In thử: biến hiện ‹TenBien›.
3. **Danh sách → + Tạo hợp đồng**: chọn mẫu, chọn khách từ danh mục (các ô bên mua tự điền) hoặc gõ tay, **SĐT + email người ký = của chính anh để thử**, thêm 2 dòng hàng, điền các ô "Các trường trong mẫu", Lưu → màn chi tiết.
4. **Xem trước** (biến còn trống thì báo) → **Xuất bản & gửi link ký** (Email) → thấy link; email đến hộp thư anh.
5. Mở link trên **điện thoại**: thấy hai bên, bảng hàng, PDF; tab *Ký bằng mã OTP* → chọn kênh Email → **Gửi mã OTP** → mã về email → nhập → vẽ chữ ký → tick đồng ý → **Tôi đồng ý ký kết / Xác nhận đơn hàng** → báo thành công; 10–20 giây sau (ký tự động bật) có nút **Tải bản PDF có chữ ký số**.
6. Quản trị: hợp đồng **Đã ký**; chi tiết: bên mua ✅ OTP email → đích che, IP; bên bán ✅ chứng thư; **Tải nhật ký** → chuỗi băm nguyên vẹn, có dòng XEM / GUI_OTP / OTP_DUNG / KY_OTP / KY_SO_MOYN / DAU_THOI_GIAN; **Tải PDF đã ký số** → Adobe Reader: trang cuối "CHỨNG NHẬN KÝ ĐIỆN TỬ", bảng Signatures hợp lệ. Đổi **Thanh toán** → lọc "Chưa thanh toán" đúng.
7. Thử sai: nhập OTP sai 5 lần → khóa 15 phút; gửi OTP > 6 lần/giờ → chặn; mở link sau khi đã xuất bản lại → "không còn hiệu lực"; **Từ chối** → quản trị thấy lý do, **Thu hồi về nháp** → sửa → xuất bản lại.
8. Ký tự động TẮT: sau bước 5 hợp đồng ở **Chờ MOYN ký số**; người có kyso: **Ký bằng USB token máy này** (công cụ đang chạy, chọn chứng thư, nhập PIN) hoặc **PDF chờ MOYN ký** → ký Adobe → **Tải lên bản đã ký**.

**22.4 Thử — khách ký số**: trên trang ký, tab *Ký bằng chữ ký số*: Cách 1 (công cụ) hoặc Cách 2 (tải về → ký Adobe/plugin CA → tải lên). Tải lên file **ghi lại toàn bộ** (vd in lại PDF) → báo "phần mềm ký đã GHI LẠI toàn bộ file…". Sau ký: quản trị có nút **Bản khách đã ký số (file riêng)**; trang chứng nhận ghi SHA-256 bản đó.

**22.5 Tra cứu công khai**: `https://thoitrangmoyn.id.vn/ky.html?tra=<mã>` (QR cuối PDF) → trạng thái + hash, không lộ nội dung.

**22.6 Chưa làm (nói trước):** ~~kiểm chuỗi tin cậy tới gốc NEAC / CRL~~, ~~ký từ xa qua CA~~, ~~phụ lục/thanh lý~~, ~~nhắc hạn ký~~ → **đã làm ở v9.62 (§23)**. Còn lại: OCSP (chỉ CRL); nhiều người ký mỗi bên; hợp đồng nguyên tắc nhiều đơn.

---

## 23. Nghiệm thu — HỢP ĐỒNG MUA BÁN giai đoạn 2 (v9.62, CHƯA deploy, CHƯA `node --check`)

Anh nói 14/11: *"làm luôn giai đoạn 2"* = 5 việc ở PRD §7 GĐ2: **phụ lục / thanh lý** hợp đồng, **hóa đơn** (số/ngày HĐĐT), **nhắc hạn ký tự động**, **kiểm chuỗi tin cậy + CRL**, **ký từ xa qua CA** (VNPT SmartCA / chuẩn CSC) cho cả khách lẫn MOYN. Làm trên nền §22 — §22 phải chạy được trước (thư viện, migration_v893, SMTP).

**23.1 Điểm phải biết trước khi thử**
- **Ký từ xa qua CA**: khách (hoặc giám đốc) KHÔNG cần USB token, không cài gì — nhập SĐT/CCCD đăng ký SmartCA → máy chủ gửi hash cho CA → khách bấm xác nhận trên **app SmartCA** (hoặc nhập OTP nếu CA theo chuẩn CSC) → CA trả chữ ký → máy chủ ghép vào PDF như ký USB token. 🔴 **Cần hợp đồng dịch vụ tích hợp với CA** (tài khoản SP) — chưa có thì mục này **ẩn** (không khai `KYTUXA_NHA` trong .env). ⚠️ Mã viết theo tài liệu công khai, **chưa đối chiếu được với tài khoản thật** (sandbox chết, chưa có tài khoản) — lần gọi thật đầu tiên xem `pm2 logs` dòng `[kyTuXa]` (ghi gọn trả lời của CA, không ghi mật khẩu); tên trường lệch thì gửi tôi đoạn log, sửa `utils\kyTuXa.js` một chỗ.
- **Chuỗi tin cậy**: chép file `.cer/.pem` của CA gốc + CA trung gian (tải từ cổng NEAC `rootca.gov.vn` hoặc trang CA: VNPT-CA, Viettel-CA, FPT-CA…) vào `D:\QLSX\backend\chungthu_goc\` — đọc lại ngay khi file đổi, **không cần restart**. Chưa có file nào ⇒ cột ghi "Chưa kiểm chuỗi tin cậy", không coi là lỗi. CRL tải từ điểm phân phối trong chứng thư (đệm 6 giờ) — máy chủ phải ra được internet.
- **Nhắc hạn ký**: mỗi ngày đúng giờ (Cấu hình ký → mặc định 08:30), hợp đồng *Chờ ký* còn ≤ N ngày (mặc định 2) → **gửi lại link** (link cũ vô hiệu — CSDL chỉ giữ hash) + ghi `NhacLanCuoi`; quá hạn → *Hết hạn* + email kế toán. 🔴 Nhắc **KHÔNG dời hạn ký** (rà chéo bắt được: gửi lại link tay thì đặt lại hạn = hôm nay + 7, nhắc tự động mà cũng vậy thì hợp đồng không bao giờ hết hạn — đã chặn trong `nhacHanKy.js`).
- **Phụ lục / thanh lý** = một "hợp đồng" loại `PhuLuc` / `ThanhLy` trỏ tới **hợp đồng gốc đã ký**; số tự sinh `PL<yy>0001` / `TL<yy>0001`; ký y như hợp đồng (OTP / ký số / từ xa); mẫu `PHULUC_CHUAN` / `THANHLY_CHUAN` có biến `{{HopDongCha_So}}`, `{{HopDongCha_Ngay}}`, `{{NoiDungSuaDoi}}`, `{{KetQuaThucHien}}`, `{{DaThanhToan}}`… (anh sửa mẫu theo ý). Hợp đồng gốc chỉ được chọn khi **Đã ký** và là loại hợp đồng (không phụ lục của phụ lục).
- **Hóa đơn**: chỉ ghi tay số + ngày HĐĐT để kế toán đối chiếu (hiện ở danh sách 🧾) — **không** tự xuất hóa đơn (phân hệ HĐĐT v8.36 riêng).

**23.2 Chuẩn bị máy chủ**
1. Xong §22.2 (thư viện, v893, SMTP) → chạy `database\migration_v894.sql` → `cd database && node tao_file_cai_dat.js` → copy file §3 v9.62 → `pm2 restart` → `pm2 logs` thấy dòng `[hopdong] Lịch nhắc hạn ký: mỗi ngày 08:30 (30 8 * * *)`.
2. Tạo thư mục `D:\QLSX\backend\chungthu_goc\` (máy chủ tự tạo khi mở Cấu hình ký) → chép .cer của CA gốc (ít nhất CA cấp chứng thư cho MOYN + CA của khách hay ký).
3. (Khi có tài khoản CA) `.env`: mục `KYTUXA_*` theo `.env.example` → `pm2 restart` → Cấu hình ký hiện dòng "Ký từ xa qua CA ● …".
4. Bộ kiểm: `node backend\utils\kiem_hop_dong_gd2.js` (mục 2–3 cần thư viện §22.2; mục 3 ghi tạm `__kiem_tam_root.pem` vào `chungthu_goc\` rồi tự xóa).

**23.3 Thử**
1. **Cấu hình ký**: thấy 3 dòng mới (Ký từ xa, Chứng thư CA gốc — liệt kê file đã chép, CSDL v894 nếu chưa chạy); mục **Nhắc hạn ký tự động**: bật, 2 ngày, 08:30 → Lưu (lịch đổi ngay, không restart) → **Chạy nhắc ngay (thử)** → toast "Đã chạy: 0 hết hạn, 0 nhắc".
2. **Nhắc hạn**: tạo HĐ thử, xuất bản gửi link (hạn 7 ngày); trong SQL tạm đặt `UPDATE HopDongMB SET HanKy = DATEADD(day, 1, SYSDATETIME()) WHERE SoHopDong='<số>'` → bấm **Chạy nhắc ngay** → email link MỚI tới hộp thư; chi tiết HĐ: dòng "Nhắc hạn ký lần cuối …", nhật ký `NHAC_HAN` + `GUI_LINK`; **hạn ký không đổi** (vẫn +1 ngày); bấm lần nữa cùng ngày → "0 nhắc" (1 lần/ngày). Đặt `HanKy` = hôm qua → Chạy → HĐ sang **Hết hạn**, email kế toán, link cũ mở ra "hết hạn".
3. **Phụ lục**: mở HĐ **Đã ký** → nút **➕ Tạo phụ lục** → form điền sẵn loại = Phụ lục, hợp đồng gốc, bên mua, tên; mẫu `PHULUC_CHUAN` tự chọn; điền *Nội dung sửa đổi*; Lưu → số `PL26xxxx`; **Xem trước** thấy số/ngày hợp đồng gốc; xuất bản → khách ký OTP y như HĐ. Chi tiết HĐ gốc: bảng "Phụ lục / thanh lý thuộc hợp đồng này" → Mở. Danh sách: lọc **Loại văn bản = Phụ lục**. Thử sai: tạo phụ lục không chọn gốc → chặn; chọn gốc là HĐ chưa ký → máy chủ 400.
4. **Thanh lý**: như trên với **➕ Tạo biên bản thanh lý**, mẫu `THANHLY_CHUAN` (điền *Kết quả thực hiện*, *Đã thanh toán*…).
5. **Hóa đơn**: HĐ Đã ký → dòng **Hóa đơn điện tử**: số + ngày → Lưu → danh sách hiện 🧾 số; nhật ký `HOA_DON`.
6. **Chuỗi tin cậy**: sau khi chép .cer CA gốc, khách (hoặc MOYN) ký số → bảng *Các bên ký* có dòng 🔗 "✔ Chuỗi tin cậy hợp lệ tới gốc "…" · không bị thu hồi (CRL)" (xanh) hoặc "✖ …" (đỏ, vd chứng thư CA lạ / hết hạn / đã thu hồi); trang CHỨNG NHẬN cuối PDF ghi cùng dòng; nhật ký `CHUOI_TIN_CAY`. Chưa chép .cer → "Chưa kiểm chuỗi tin cậy (chưa nạp chứng thư gốc)" (vàng).
7. **Ký từ xa (khi có tài khoản CA)**: trang ký của khách → tab *Ký bằng chữ ký số* có **Cách 0 — Ký từ xa qua VNPT SmartCA**: nhập SĐT → tick → **Gửi yêu cầu ký** → điện thoại nhận thông báo SmartCA → xác nhận → trang tự báo "Đã ký số từ xa" (hỏi mỗi 2 giây, dừng sau 3 phút). Phía MOYN: HĐ *Chờ MOYN ký số* → nút **📲 Ký từ xa qua VNPT SmartCA** → nhập SĐT người ký → xác nhận trên app → Đã ký. CA chuẩn CSC: thay xác nhận app bằng ô nhập OTP.

**23.4 Cách chữa khi hỏng**
- Máy chủ không lên sau copy: `pm2 logs` → `Cannot find module './utils/nhacHanKy'` / `kyTuXa` / `chuoiTinCay` ⇒ thiếu file mới (§3 v9.62).
- Form tạo không có ô "Loại văn bản" ⇒ `index.html` chưa bump `module.hopdong.js?v=9.62` (sidebar phải hiện v9.62).
- Trang ký của khách không có Cách 0 ⇒ bình thường khi chưa khai `KYTUXA_NHA`; đã khai mà vẫn không ⇒ `ky.html` chưa copy (`ky.js?v=9.62`) hoặc thiếu `KYTUXA_SP_ID/PASSWORD` (vnptsmartca) / `CLIENT_ID` hay `USERNAME` (csc).
- Nhắc hạn không chạy ⇒ `pm2 logs` lúc khởi động không có dòng `[hopdong] Lịch nhắc hạn ký` ⇒ xem lỗi ngay trên dòng `không đặt được lịch`; giờ máy chủ phải đúng múi giờ VN.

---

## 24. Nghiệm thu — "Doanh thu thuần" Dashboard kinh doanh = Báo cáo kinh doanh (v9.63, CHƯA deploy)

Anh gửi ảnh 16/11: cùng kỳ 01/01–16/11/2026, Dashboard ghi doanh thu thuần **9.257.966.214**, Báo cáo kinh doanh ghi **9.273.601.772**, cùng 867 phiếu.

**Vì sao lệch — hai màn hình đang dùng HAI định nghĩa, không màn nào đúng chuẩn kế toán:**

| | Dashboard (cũ) | Báo cáo KD (cũ) |
|---|---|---|
| Doanh thu | `SUM(TongThanhToan)` = **gồm VAT** 9.465.528.673 | `SUM(TienTruocVAT)` = chưa VAT 9.273.601.772 |
| Hàng khách trả | trừ 207.562.459 (gồm VAT) | **không trừ** (migration_v676 để bảng riêng "muốn trừ thì trừ có ý thức" — chưa ai trừ) |
| Thuần | 9.257.966.214 | 9.273.601.772 |

Hai số gần nhau là trùng hợp (VAT ≈ 191,9 triệu ≈ hàng trả 207,6 triệu). Chuẩn VAS: **doanh thu thuần = doanh thu chưa VAT − hàng bán bị trả lại (chưa VAT)**. v9.63 đưa cả hai về đúng một công thức.

**Thay đổi**
- Báo cáo KD: thêm dòng **"Hàng bán bị trả lại"** (phiếu nhập lại theo *ngày nhập* trong kỳ, chưa VAT) giữa "Doanh thu bán hàng" và "DOANH THU THUẦN"; **giá vốn** tính trên (số cái bán − số cái trả) — hàng trả đã nhập kho lại thì giá vốn của nó không còn là giá vốn hàng bán; bảng B ghi "(−x trả)" ở cột SL, mã chỉ có trả lại (bán kỳ trước) hiện dòng âm; Excel có thêm cột SL bán / SL trả / SL thuần.
- Dashboard: ba thẻ Doanh thu / Hàng khách trả / Doanh thu thuần và cột tương ứng trong bảng khách **chuyển sang chưa VAT**; số gồm VAT (= số vào công nợ) hiện ở dòng phụ của thẻ và tooltip từng ô. **Đã thu / Còn nợ không đổi** (tiền thật). Biểu đồ 12 tháng cũng chưa VAT.

**v9.64 (cùng ngày, Nguyen: "lãi phải lấy giá SAU trừ CK NPP — thực tế thu về theo phiếu xuất kho bán hàng"):**
- Báo cáo KD bảng B: doanh thu từng mã = Σ(tiền dòng × TienTruocVAT/TongTienHang **của chính phiếu đó**) — CK NPP của từng phiếu, không còn phân bổ một tỷ lệ chung cả kỳ. Tổng các dòng = DOANH THU THUẦN (lệch tối đa vài đồng do làm tròn từng dòng).
- Tab **Giá vốn hàng hóa**: thêm cột **Giá thực thu (1 cái)** = bình quân mọi phiếu bán chưa hủy, sau CK shop + CK NPP từng phiếu, chưa VAT; **Lãi gộp 1 cái = giá thực thu − giá vốn** (kèm %); giá niêm yết của thẻ kho chỉ còn để tham khảo. Mã chưa bán lần nào: lãi tạm theo niêm yết, ghi chữ "niêm yết" xám. `module.baocao.js` **9.64**.

**Nghiệm thu (sau copy + restart, Ctrl+F5):**
0. Tab Giá vốn: mã bán cho NPP có CK (vd 10%) phải thấy Giá thực thu ≈ 90% giá niêm yết (nếu không CK shop) và lãi 1 cái giảm tương ứng so với trước; rê chuột vào ô thấy "Đã bán n cái, lần cuối …".
1. Cùng kỳ 01/01–16/11: Dashboard "Doanh thu trong kỳ (chưa VAT)" phải = Báo cáo KD dòng "Doanh thu bán hàng" = **9.273.601.772** (số cũ của báo cáo, nếu không có phiếu mới). Dòng phụ "gồm VAT 9.465.528.673".
2. Dashboard "Doanh thu thuần" = Báo cáo KD "DOANH THU THUẦN" — **bằng nhau đến từng đồng**. Giá trị ≈ 9.273.601.772 − hàng trả chưa VAT (≤ 207.562.459; bằng đúng số đó nếu các phiếu trả không có VAT).
3. Báo cáo KD: "Giá vốn hàng bán" **giảm** so với 6.530.538.114 đúng bằng (số cái trả × giá vốn) — lãi gộp đổi theo; ô "Doanh thu thuần" ghi "… − n phiếu trả lại (x cái, y đ)".
4. Lọc Dashboard theo một khách có phiếu trả: cột Hàng trả < số trên phiếu nhập lại nếu phiếu có VAT; rê chuột vào ô thấy "Gồm VAT: …" = đúng số trên phiếu.
5. Bộ kiểm `kiem_doanh_thu_thuan_dashboard_bao_cao.js` — chạy kịch bản giả qua ĐÚNG hai route thật, hai bên ra cùng 1.314.000.

**Hệ quả anh nên biết:** từ v9.63, tổng cột "Doanh thu" trên Dashboard **không** còn bằng tổng tiền ghi trên phiếu (thiếu phần VAT) — ai quen đối chiếu với công nợ thì nhìn dòng "gồm VAT". Lãi gộp / lợi nhuận trên báo cáo các kỳ có hàng trả sẽ **thấp hơn** số cũ (đúng hơn).

---

## 25. Nghiệm thu — "Xem năm trước" ở mọi kỳ báo cáo + công nợ "tính đến ngày" (v9.65, CHƯA deploy)

Anh nói 16/11: *"các kỳ xem báo cáo, công nợ chưa có xem năm trước. rà soát lại hết thêm xem năm trước"*. Rà cả 5 màn có kỳ:

| Màn | Trước | v9.65 |
|---|---|---|
| Báo cáo kinh doanh (5 tab) | Tháng này · Tháng trước · Quý này · Năm nay | + **Quý trước**, **Năm trước** (01/01–31/12 năm trước) |
| Dashboard kinh doanh | Tháng này · Năm nay | + **Tháng trước**, **Năm trước** |
| Hóa đơn điện tử | Tháng này · Tháng trước | + **Năm nay**, **Năm trước** (xem trong phần mềm; bấm *Tải từ TCT* cả năm sẽ lâu) |
| Công nợ — sổ chi tiết / phiếu thu / chi / điều chỉnh / sổ quỹ | select Tháng/Quý/Năm đã có 4 năm (v9.17) | ghi rõ **"Năm 2026 (năm nay)" / "Năm 2025 (năm trước)"** |
| Công nợ — **bảng tổng hợp** KH / NCC / gia công | chỉ lũy kế đến hiện tại, **không có kỳ** — đây là chỗ "chưa có xem năm trước" | thêm **"Tính đến ngày"** (select kỳ nhanh hoặc gõ ngày): Còn nợ = số dư tại hết ngày đó; xuất Excel + sổ chi tiết mở từ bảng cũng cắt đến cùng mốc |

**Cách tính "tính đến ngày"** (backend `?denNgay=`): mỗi nguồn chỉ cộng chứng từ có ngày ≤ mốc — KH: phiếu BH `NgayBan`, phiếu thu `NgayThu`, điều chỉnh `Ngay`, nhập lại `NgayNhap`; NCC: nhập vải `NgayNhap`, nhập/trả PK `Ngay`, phiếu chi `NgayChi`, thu lại `NgayThu`, điều chỉnh `Ngay`, trả vải `NgayXuat`, nhập kho hàng hóa `NgayNhap`; gia công/in thêu: ngày QC của dòng (cùng mốc với sổ chi tiết). Không chọn = lũy kế như cũ, số không đổi một đồng.

**Thử:**
1. Công nợ KH → *Tính đến ngày* chọn "Năm 2025 (năm trước)" → ô ngày = 31/12/2025, bảng vẽ lại, dòng tóm tắt ghi "(tính đến 31/12/2025)". Bấm tên một khách → sổ chi tiết mở với kỳ … → 31/12/2025: **Dư cuối kỳ phải = Còn nợ** trên bảng. Bấm ✖ → về số hiện tại = số cũ.
2. Xuất Excel khi đang chọn mốc → tiêu đề "Số dư tính đến ngày 31/12/2025", tên file có `_den_2025-12-31`.
3. NCC + gia công: như trên. Gia công: dòng QC sau mốc không tính.
4. Báo cáo KD: bấm **Năm trước** → từ 01/01 đến 31/12 năm trước; **Quý trước** vào tháng 1 phải ra Q4 năm trước (bộ kiểm có ca này).
5. Dashboard: **Tháng trước** = 01→cuối tháng trước; **Năm trước**.

Màn **danh sách** nhập kho / nhập lại / phiếu BH (lọc ngày tự do, không phải kỳ báo cáo) tôi để nguyên — nói nếu anh muốn thêm nút ở đó.

---

## 26. Nghiệm thu — phiếu nhập kho hàng hóa "Tồn đầu kỳ / nhập khác" KHÔNG vào công nợ NCC (v9.66, CHƯA deploy)

Anh nói 16/11: *"Trong công nợ nhà cung cấp có Nhập tồn kho hàng hoá đầu kỳ — cái này không tính vào công nợ trả nhà cung cấp."*

**Vì sao nó lọt vào:** phiếu nhập kho hàng hóa trước v9.66 chỉ có 2 loại — *Từ nhà cung cấp* (bắt chọn NCC, cộng công nợ) và *Từ sản xuất* (bắt chọn lệnh SX, không đơn giá). Nhập tồn đầu kỳ không thuộc loại nào, kế toán buộc phải chọn "Từ nhà cung cấp" + một NCC bất kỳ ⇒ cả kho hàng đầu kỳ thành nợ phải trả NCC đó.

**v9.66:** loại thứ ba **"Tồn đầu kỳ / nhập khác (có giá vốn, không công nợ)"** — có đơn giá (= giá vốn, vào bình quân gia quyền giá vốn như phiếu NCC), **không** gắn NCC, **không** gắn lệnh SX, **không** vào công nợ (bảng tổng hợp lẫn sổ chi tiết NCC chỉ cộng loại *Từ nhà cung cấp* — mã cũ, không đụng). Tồn kho, báo cáo tồn vẫn tính như mọi phiếu nhập. Mã hàng mới sinh từ phiếu này được đặt *Nguồn hàng = Đặt ngoài* (sửa ở Danh mục nếu là hàng tự may). Không migration.

**Việc anh làm với phiếu ĐÃ nhập:** mở phiếu tồn đầu kỳ đang gắn NCC → **Sửa** → Loại nhập = "Tồn đầu kỳ / nhập khác" → Lưu (ô NCC biến mất; phiếu giữ nguyên dòng hàng + đơn giá). Công nợ NCC đó giảm đúng bằng tổng phiếu. Nhiều phiếu: chạy `database\sua_phieu_ton_dau_ky_v966.sql` trong SSMS — KHỐI A chỉ SELECT (xem danh sách phiếu khớp NCC/ghi chú "Nhập tồn kho hàng hoá đầu kỳ"), KHỐI B UPDATE trong transaction, **mặc định ROLLBACK**; đọc kết quả đúng rồi mới đổi dòng cuối thành COMMIT. **Sửa dữ liệu thật — lưu kết quả KHỐI A trước để đổi ngược.**

**Vải và phụ kiện tồn đầu kỳ** (anh hỏi tiếp 16/11: *"Nhập tồn kho vải đầu kỳ cũng chưa có"*): phiếu nhập vải và phiếu nhập phụ kiện **không có loại phiếu** — chúng chỉ vào công nợ khi **có chọn NCC** (`NCC_ID IS NOT NULL`). Phần mềm đã cho lưu phiếu nhập vải **không chọn NCC** từ trước; v9.66 chỉ đổi nhãn ô NCC thành *"-- Không có (tồn đầu kỳ / nhập khác — không vào công nợ) --"* (`module.khovai.js` 9.66) để kế toán biết đường. Phiếu cũ đang gắn NCC giả "Nhập tồn kho vải đầu kỳ": chạy `database\sua_phieu_ton_dau_ky_vai_pk_v966.sql` — KHỐI A liệt kê NCC khớp tên (`%tồn kho vải đầu kỳ%`, `%tồn kho phụ kiện đầu kỳ%`, `%tồn đầu kỳ%`) + từng phiếu vải/phụ kiện + cột *SoPhieuChi_PhaiLa0* (nếu > 0 là đã từng chi tiền cho NCC giả → dừng lại); KHỐI B đặt `NCC_ID = NULL`, mặc định ROLLBACK. Giá nhập vải / giá vốn không đổi. Nếu NCC giả đặt tên khác, gửi tên để tôi sửa LIKE.

**Thử:** lập phiếu loại mới, có đơn giá, không chọn gì ở ô Nguồn → lưu được (trước đây báo "phải chọn nhà cung cấp"); Công nợ NCC không đổi; Báo cáo tồn hàng hóa có dòng "Nhập kho (tồn đầu kỳ / khác)"; tab Giá vốn: mã mới có giá = đơn giá phiếu; danh sách phiếu lọc được theo loại mới; Excel ghi "Tồn đầu kỳ / nhập khác".

---

## 27. Nghiệm thu — sản lượng theo lệnh SX ⇒ thưởng theo sản phẩm TỰ ĐỘNG: nhân viên may mẫu, ảnh, video (v9.67, CHƯA deploy, cần migration_v895)

Anh yêu cầu 16/11: *"Ký hợp đồng có nhân viên trả thưởng theo kiểu sản phẩm. Phần chỉ định sản xuất thêm trường nhân viên may mẫu, chọn trong list nhân viên. Phần tính lương sẽ cập nhật từ đây."* và *"Thêm chức năng cập nhật ảnh, video gán theo lệnh sản xuất — số lượng ảnh, video theo danh mục trong ký hợp đồng KPI theo sản phẩm (SL × đơn giá), phần tính lương sẽ cập nhật từ đây, không phải cập nhật tay."*

**Cách tôi hiểu và làm (giả định — anh xem có đúng ý không):**

1. **Một cơ chế cho cả hai**: bảng `SanLuongTheoLenh` — mỗi dòng = *lệnh SX + nhân viên + tên sản phẩm + số lượng + ngày*. "May mẫu", "Ảnh", "Video" chỉ là **tên sản phẩm trong danh mục của hợp đồng lao động** (Nhân sự → Hợp đồng → Kiểu thưởng *Theo sản phẩm* → Danh mục sản phẩm & đơn giá). Không có danh mục cứng "ảnh/video" trong phần mềm — anh khai tên gì ở hợp đồng thì ghi sản lượng theo tên đó.
2. **Nhân viên may mẫu**: ô chọn mới ở *Chỉ định sản xuất* và *Sửa lệnh* (chọn trong danh sách nhân viên đang làm — mã + bộ phận, không gõ tay như Thiết kế/Rập vì phải gắn được vào lương). Chọn xong, phần mềm **tự ghi 1 dòng** sản lượng: lệnh đó, người đó, sản phẩm = dòng có chữ "mẫu" trong hợp đồng của người đó (không có thì ghi "May mẫu" và báo đỏ), SL = 1, **ngày = Ngày đặt của lệnh** (⇒ tháng lương). Đổi người / bỏ chọn / đổi ngày đặt ⇒ dòng tự sửa theo, cả hai tháng liên quan đều được đánh dấu tính lại. Bản in lệnh có dòng "May mẫu: tên".
3. **Ảnh, video**: tab mới **QLSX › Sản lượng theo lệnh** (ChucNang `QLSX/sanluong`): chọn tháng → bảng mọi dòng (kể cả dòng may mẫu tự động, chỉ xem) + tổng tiền từng người; nút **＋ Ghi sản lượng**: ngày, lệnh (gõ mã/tên → chọn trong 60 lệnh gần nhất), nhân viên, **sản phẩm = danh sách theo hợp đồng của người đó** (đổi người/ngày là nạp lại; hợp đồng không phải kiểu *Theo sản phẩm* hoặc chưa khai danh mục thì báo đỏ ngay), số lượng, ghi chú. Sửa/xóa từng dòng (dòng may mẫu thì không — sửa ở lệnh).
3b. **Nhân viên TỰ ghi cho mình** (anh nói thêm 16/11: *"Sản lượng theo lệnh gán với nhân viên luôn, nghĩa là tự cập nhật cho mình. Khi nhân viên ký hợp đồng theo sản phẩm thì sẽ hiện ở chức năng này"*): trong **Bảng lương của tôi** (MYPAY — tài khoản gắn mã nhân viên tự có, v9.59) thêm mục **"Sản lượng theo lệnh của tôi"** — **chỉ hiện khi hợp đồng hiệu lực của người đó là kiểu *Theo sản phẩm*** (máy chủ quyết, không cần phân quyền thêm; đổi hợp đồng là mục tự hiện/ẩn). Dòng danh mục SP + đơn giá theo hợp đồng, nút ＋ Ghi sản lượng: ngày, lệnh (gõ mã/tên → chọn), **sản phẩm = list theo hợp đồng của chính mình**, số lượng. Sửa/xóa dòng mình ghi; dòng may mẫu chỉ xem. Máy chủ lấy người = `Users.NhanVienID` của phiên — client không chọn được người khác; hợp đồng không phải *Theo sản phẩm* ⇒ từ chối ghi (409). Tab QLSX › Sản lượng theo lệnh (mục 3) vẫn còn cho quản lý ghi hộ / rà toàn bộ. `module.mypay.js` 9.67.
3c. **Nhiều dòng sản phẩm cho một lệnh** (anh: *"Ghi sản lượng 1 lệnh thêm được nhiều dòng sản phẩm chọn từ list"*): cả hai form (QLSX và Bảng lương của tôi) — chọn ngày + lệnh (+ nhân viên) **một lần**, bảng dòng sản phẩm: mỗi dòng = SP chọn từ list hợp đồng + SL + ghi chú, nút **＋ Thêm dòng sản phẩm**, ✕ bỏ dòng. Máy chủ nhận `rows[]`, kiểm hết các dòng trước (sai một dòng là không ghi dòng nào), chặn cùng một SP lặp hai dòng (gộp SL). Sửa vẫn từng dòng.
3d. **Phân quyền** (anh: *"Thêm chức năng phân quyền"*): dòng ChucNang mới **`MYPAY/sanluongcuatoi` — "Sản lượng theo lệnh của tôi (tự ghi ảnh / video)"** (migration_v895, mặc định tick). Quản trị → Phân quyền bỏ tick cho nhóm (hoặc ghi đè riêng cho người) ⇒ mục biến mất ở Bảng lương của tôi **và** máy chủ chặn 403 các route `/sanluong/cuatoi…` — hai lớp cùng một luật. Tab quản lý vẫn theo `QLSX/sanluong` như trước.
3e. **Mặc định KHÔNG có** (anh: *"Ghi sản lượng mặc định không có, phân quyền ai có quyền mới hiển thị"*): cả hai dòng ChucNang `QLSX/sanluong` và `MYPAY/sanluongcuatoi` đặt **`MacDinhCho = 0`** (năng lực "phải tick mới có", cùng cơ chế `QLSX/xemtatca`, `HOPDONG/kyso`): chưa tick ⇒ tab/mục **không hiện** và API trả 403; Quản trị → Phân quyền tick cho nhóm (hoặc ghi đè riêng cho người) mới có. Admin thấy sẵn. Lưu ý kỹ thuật: `loadUserContext` không đưa chức năng `MacDinhCho=0` vào `hiddenChucNang`, nên tab QLSX và mục MYPAY tự hỏi `chucNangPerm` — vì thế **phải đăng nhập lại** sau khi tick.
3f. **Cột Mã rập + Ảnh** (anh: *"Ghi sản lượng thêm cột mã rập; ảnh sản phẩm lấy từ ảnh hàng hóa, tự cập nhật khi có ảnh hàng hóa"*): hai bảng sản lượng thêm cột **Mã rập** (một công thức hai nguồn `utils/maRapCuaDon.maRapTheoDon` — sơ đồ + tiến độ kỹ thuật) và **Ảnh**: ưu tiên **ảnh đại diện hàng hóa** của mã hàng thuộc lệnh (hợp hai nguồn: thẻ kho gắn lệnh ∪ phiếu nhập kho của lệnh, không hủy), chưa có thì lùi về ảnh lệnh (`AnhSanPham`). Tính lúc đọc — thêm ảnh ở Thẻ kho là lần mở sau hiện ngay, không chép cột. Rê chuột hiện to (v9.47), bấm mở ảnh gốc.
4. **Tính lương**: bộ tính lương công nhật cộng **Σ SL × đơn giá hợp đồng** của các dòng có ngày trong tháng vào `thuongSanPham` — **cộng thêm** phần nhập tay cũ ở tab *Đánh giá KPI / sản phẩm* (vẫn giữ cho sản phẩm ngoài lệnh SX). Tab KPI hiện riêng "Từ lệnh SX: Ảnh × 12; Video × 3" (chỉ xem) và phần "Nhập tay"; cửa sổ Sản phẩm tháng có khối xanh "Tự động từ lệnh sản xuất" trên bảng nhập tay. Ghi/sửa/xóa sản lượng ⇒ bảng lương tháng đó tự tính lại khi mở (v9.53); **tháng đã chốt không đổi**.
5. **Đơn giá KHÔNG lưu ở dòng sản lượng** — tra từ hợp đồng hiệu lực *cuối tháng* lúc tính (cùng mốc bảng lương). Sửa đơn giá ở hợp đồng ⇒ tháng chưa chốt tự đúng. Tên không khớp (vd ghi "Clip" mà hợp đồng khai "Video") ⇒ **0 đồng + chữ đỏ "(không khớp HĐ)"** ở cả hai tab — không đoán, không tự sửa tên.

**Những gì tôi KHÔNG làm (nói rõ để anh quyết):**
- **Không tải file ảnh/video lên** — chỉ ghi *số lượng*. Tôi hiểu "cập nhật ảnh video" là ghi sản lượng để tính thưởng; nếu anh muốn lưu cả file (để xem lại ảnh/video của lệnh) thì nói, đó là việc khác: video nặng, `/uploads` đang **công khai không cần đăng nhập**, cần đường tải riêng.
- Không ghi sản lượng từ *Ghi tiến độ* (công đoạn may/cắt) — những cái đó đã có lương khoán may / lương cắt riêng.
- Không tự chuyển các dòng *nhập tay* cũ ở tab KPI sang lệnh.

**Giả định cần anh xác nhận:** (a) 1 lệnh = 1 "sản phẩm may mẫu" (không theo số mẫu/số màu); (b) tháng tính thưởng may mẫu = tháng **Ngày đặt** lệnh (không phải ngày may xong); (c) ảnh/video đếm theo **cái** (SL gõ tay), người ghi là người có quyền *tạo* ở QLSX; (d) thưởng theo SP **không prorate** theo công (luật v9.45 giữ nguyên).

**Thử (sau migration_v895 + pm2 restart + copy JS):**

| Việc | Mong đợi |
|---|---|
| Nhân sự → Hợp đồng của 1 người: Kiểu thưởng *Theo sản phẩm*, danh mục: `May mẫu 150.000`, `Ảnh 50.000`, `Video 200.000` | Lưu được; dưới bảng có dòng gợi ý tên phải khớp sản lượng |
| QLSX → Chỉ định sản xuất: chọn người đó ở **Nhân viên may mẫu**, lưu | Toast xanh "Thưởng may mẫu: May mẫu — 150.000 đ/lệnh"; tab Sản lượng theo lệnh (tháng của Ngày đặt) có dòng 🧵 May mẫu (tự động), 1 × 150.000 |
| Chọn người có hợp đồng kiểu KPI / Không | Vẫn lưu lệnh; toast đỏ "hợp đồng không phải kiểu Theo sản phẩm — không cộng thưởng" |
| Sửa lệnh: bỏ chọn may mẫu | Dòng tự động biến mất; tổng tháng giảm 150.000 |
| Sản lượng theo lệnh → ＋ Ghi: lệnh X, người đó, **Ảnh**, SL 12 | Dòng mới 12 × 50.000 = 600.000; tổng người = 750.000 |
| Ghi thêm SP gõ tên không có trong HĐ (chỉ xảy ra với dòng cũ) | Chữ đỏ "(không khớp HĐ)", 0 đ |
| Tính lương → Đánh giá KPI / sản phẩm, tháng đó | Dòng người đó: "Từ lệnh SX: May mẫu × 1; Ảnh × 12", Tiền thưởng 750.000; bấm 📝 Sản phẩm → khối xanh tự động + bảng nhập tay trống |
| Nhập tay thêm `Video × 1` ở cửa sổ đó, lưu | TỔNG = 950.000; tab Lương công nhật mở ra tự tính lại, cột thưởng = 950.000 |
| Sửa đơn giá Ảnh ở hợp đồng thành 60.000 | Mở lại tab KPI: Ảnh × 12 = 720.000 (không cần ghi lại sản lượng) |
| Xóa lệnh X (Danh sách lệnh → Xóa) | Dòng sản lượng của lệnh đi theo (FK CASCADE), lương tính lại |
| Bảng lương **đã chốt** của tháng cũ, rồi ghi thêm sản lượng vào tháng đó | Bảng chốt KHÔNG đổi (v9.53); chỉ báo "có biến động" |
| Sau migration, đăng nhập tài khoản thường (không admin) chưa được tick | KHÔNG thấy tab QLSX › Sản lượng theo lệnh, KHÔNG thấy mục ở Bảng lương của tôi |
| Quản trị → Phân quyền: tick `QLSX/sanluong` cho nhóm → đăng nhập lại | Tab hiện; cột Ảnh (ảnh hàng hóa của lệnh, không có thì ảnh lệnh), cột Mã rập |
| Thêm ảnh đại diện cho mã hàng của lệnh ở Thẻ kho → mở lại tab | Ô Ảnh của các dòng lệnh đó tự đổi sang ảnh hàng hóa |
| Đăng nhập bằng tài khoản gắn nhân viên có HĐ *Theo sản phẩm* → Bảng lương của tôi | Dưới phiếu lương có mục "Sản lượng theo lệnh của tôi" + dòng SP/đơn giá theo HĐ; ＋ Ghi: chọn lệnh, SP (chỉ list của HĐ mình), SL → dòng hiện, tổng cập nhật; dòng may mẫu "(tự động từ lệnh)" không có nút Sửa/Xóa |
| Tài khoản gắn nhân viên có HĐ kiểu KPI / Chuyên cần / Không | KHÔNG có mục này |
| Nhân viên tự ghi xong → kế toán mở Tính lương › Đánh giá KPI | Dòng người đó có "Từ lệnh SX: …" đúng số nhân viên vừa ghi |
| ＋ Ghi sản lượng: 1 lệnh, thêm 2 dòng Ảnh × 10 và Video × 2, Lưu | Toast "Đã ghi 2 dòng"; 2 dòng hiện; chọn cùng SP ở 2 dòng ⇒ báo "bị lặp hai dòng", không ghi gì |
| Quản trị → Phân quyền: bỏ tick `MYPAY/sanluongcuatoi` cho nhóm → đăng nhập lại bằng tài khoản nhóm đó | Bảng lương của tôi KHÔNG còn mục Sản lượng; gọi thẳng API trả 403 |

Bộ kiểm: `node backend\utils\kiem_san_luong_theo_lenh.js` (chạy thật `thuongTheoThang`/`dongBoMayMau` với CSDL giả: khớp tên hoa/thường, không khớp = 0, xóa-rồi-chèn dòng may mẫu, đánh dấu 2 tháng).

---

## 28. Nghiệm thu — bỏ ô "Số công chuẩn — xăng xe / ăn trưa" trên hợp đồng, chia theo công chuẩn THÁNG (v9.68, CHƯA deploy)

Anh yêu cầu 16/11: *"Ký hợp đồng bỏ trường Số công chuẩn — xăng xe, Số công chuẩn — ăn trưa. Tính lương lấy theo công chuẩn của tháng trong phần cấu hình lương."*

**Làm:** `utils/luongCongNhat.js` — đơn giá/ngày xăng xe = `PhuCapXangXe ÷ CC`, ăn trưa = `PhuCapAnCa ÷ CC` (CC = công chuẩn tháng, Cấu hình lương → `getCongChuan`), **không đọc** `SoCongXangXe`/`SoCongAnTrua` nữa; vẫn × ROUND(ngày đi làm) như v9.45. Form hợp đồng (`module.hrm.js` 9.68) bỏ 2 ô; payload không gửi ⇒ máy chủ ghi NULL vào 2 cột (cột CSDL giữ nguyên, không migration). Mẫu in HĐLĐ gốc: câu b)/c) thành *"… đồng/tháng, tính theo số công chuẩn của tháng."*; **mẫu đã sửa trong CSDL** còn `{{SoCongXangXe}} công.` được nâng cấp lúc đọc (`nangCapMauCu`, cùng cách v9.48b); mẫu tự viết khác còn chứa biến thì in chữ "theo công chuẩn tháng" thay cho số.

**Hệ quả số:** người đang khai 26 công chuẩn trên HĐ nhưng tháng có CC 27 ⇒ đơn giá xăng/ngày giảm (540.000/27 thay vì /26) — bảng lương tháng chưa chốt sẽ đổi khi mở (v9.53 tự tính lại khi hợp đồng/cấu hình đổi; **đổi mã bộ tính thì anh bấm Tính lương lại** hoặc chờ biến động). Tháng đã chốt không đổi.

| Việc | Mong đợi |
|---|---|
| Nhân sự → Hợp đồng → Sửa | Không còn 2 ô "Số công chuẩn — xăng xe / ăn trưa"; lưu được |
| In HĐLĐ (mẫu gốc hoặc mẫu đã sửa) | Mục b)/c): "… đồng/tháng, tính theo số công chuẩn của tháng." — không có "…" trống |
| Cấu hình lương công chuẩn tháng = 26, HĐ xăng 540.000, đi làm 25 ngày | Xăng xe = 540.000/26 × 25 = 519.231 |

Bộ kiểm: `node backend\utils\kiem_luong_cong_nhat_v945.js` (+3 phép v9.68) và `kiem_dieu_khoan_thuong_hop_dong.js` (+2 phép nâng cấp mẫu).

---

## 29. Nghiệm thu — "Bảng lương của tôi" có bảng chấm công (giờ vào / giờ ra) bên cạnh (v9.69, CHƯA deploy)

Anh yêu cầu 16/11: *"Bảng lương của tôi thêm bảng chấm công của nhân viên đó bên cạnh. Lấy bảng giờ vào giờ ra."*

**Làm:** route tự phục vụ `GET /api/payroll/chamcong/cuatoi?nam&thang` (chỉ đăng nhập; người = tài khoản đang gắn — không chọn được người khác; ngày/giờ trả chuỗi để không lệch múi giờ), đặt trước `/chamcong/:nhanVienId`. `module.mypay.js` 9.69: phiếu lương bên trái, **bảng chấm công bên phải** (màn hẹp thì xuống dưới): Ngày, Thứ, Mã, **Giờ vào, Giờ ra**, Công, Tăng ca (giờ), Ghi chú; đầu bảng tổng số ngày · công · giờ tăng ca; Chủ nhật tô nhạt. Nguồn = `ChamCongNgay` (bảng đã tổng hợp từ máy chấm công + sửa tay + phiếu nghỉ) — đúng bảng mà lương đang tính, nên công ở đây = công trên phiếu lương. Không migration.

| Việc | Mong đợi |
|---|---|
| Đăng nhập tài khoản gắn nhân viên → Bảng lương của tôi | Bên phải phiếu lương có bảng chấm công tháng đang chọn, giờ vào/ra như tab Chấm công của kế toán (cùng người, cùng ngày) |
| Đổi tháng | Cả phiếu lương lẫn chấm công đổi theo |
| Tháng chưa tổng hợp chấm công | "Chưa có ngày chấm công nào trong tháng này." — phiếu lương vẫn hiện |
| Tài khoản chưa gắn nhân viên | Không có bảng (giữ câu hướng dẫn liên kết như cũ) |

Bộ kiểm: `node backend\utils\kiem_mypay_cham_cong_cua_toi.js` (chạy thật handler với CSDL giả + `phanChamCong`).

---

## 30. Nghiệm thu — CỘNG TÁC VIÊN THIẾT KẾ: danh mục, đơn giá, lương CTV; lệnh SX tích "Cộng tác viên"; lệnh đã ghi sản lượng không hiện lại (v9.70, CHƯA deploy, cần migration_v896)

Anh yêu cầu 16/11: *"Thêm chức năng lương CTV, đơn giá, danh mục CTV. Lệnh sản xuất thêm dấu tích cộng tác viên bên trường nhân viên thiết kế. Nếu là CTV thì chọn list CTV ra. Không tích thì chọn nhân viên thiết kế trong bộ phận thiết kế. Kỹ thuật rập chọn từ list nhân viên bộ phận kỹ thuật."* và *"Ghi sản lượng: những lệnh đã cập nhật thì không hiện ra ở list lệnh sản xuất nữa."*

1. **Danh mục → Cộng tác viên thiết kế** (ChucNang `DANHMUC/congtacvien`): tên, SĐT, email, **Đơn giá thiết kế (đ / 1 lệnh SX)**, số TK + ngân hàng, trạng thái (Đang hợp tác / Ngừng), ghi chú. CTV "Ngừng" không hiện trong ô chọn của lệnh mới (lệnh cũ vẫn giữ tên).
2. **Lệnh SX** (Chỉ định SX + Sửa lệnh): cạnh "Thiết kế" có ô tích **Cộng tác viên** — tích ⇒ ô chọn CTV (tên + đơn giá); không tích ⇒ ô tên + nút ↧ NV chỉ lọc **bộ phận Thiết kế** (trước đây lọc "kỹ thuật" cho cả hai ô). **Kỹ thuật rập** ↧ NV lọc **bộ phận Kỹ thuật**. Lọc theo TÊN bộ phận không dấu — bộ phận phải có tên chứa "Thiết kế" / "Kỹ thuật" (Danh mục → Bộ phận); bộ phận không có ai ⇒ lùi về toàn bộ NV. Lưu: `CongTacVienID` + **ThietKeVien = tên CTV** (bản in cũ hiện tên như trước, thêm "(CTV)").
3. **Tính lương → Lương CTV thiết kế** (ChucNang `PAYROLL/luongctv`) — **v9.71 đổi đơn vị tính sang MÃ RẬP** (anh: *"Tính lương CTV căn cứ vào mã rập bộ phận kỹ thuật cập nhật; nếu đã tính rồi lệnh SX sau sẽ không tính nữa. Mỗi mã rập chỉ tính 1 lần."*): mã rập của lệnh lấy bằng công thức hai nguồn sẵn có (sơ đồ + tiến độ Kỹ thuật — do Kỹ thuật gõ). Duyệt mọi lệnh gắn CTV theo Ngày đặt: mã rập gặp **lần đầu** ⇒ tính cho CTV của lệnh đó, tháng = tháng Ngày đặt lệnh đó, tiền = đơn giá hiện tại; gặp lại ở lệnh sau ⇒ **0 đ**, hiện ở bảng "đã tính ở lệnh X"; lệnh gắn CTV mà Kỹ thuật **chưa cập nhật mã rập** ⇒ chưa tính, hiện ở bảng đỏ "chưa có mã rập". Một lệnh có 2 mã rập ⇒ 2 × đơn giá. Tổng hợp: số mã rập, số lệnh, đơn giá/mã rập, thành tiền; xem/in từng CTV. **Không** vào bảng lương công nhật, không thuế/BH — chi bằng phiếu chi ở Công nợ.
4. **Ghi sản lượng — lệnh đã ghi không hiện lại**: ô chọn lệnh (QLSX và Bảng lương của tôi) **loại lệnh đã có dòng ghi tay của người đang chọn** (tab QLSX chưa chọn người ⇒ loại lệnh bất kỳ ai đã ghi; đổi người là danh sách nạp lại); đang Sửa thì lệnh đó vẫn giữ. Dòng may mẫu tự động không tính là "đã ghi".

**Giả định:** (a) ✅ **anh chốt 17/11**: đơn vị = **mã rập**, mỗi mã rập một lần **toàn hệ thống** — CTV B dùng lại mã rập CTV A đã được tính ⇒ B không được tính; (b) so mã rập không phân biệt hoa/thường, bỏ khoảng trắng; (c) tháng tính = tháng Ngày đặt của lệnh có mã rập lần đầu (không phải ngày Kỹ thuật cập nhật); (d) đơn giá KHÔNG chốt theo mã rập — sửa ở danh mục là mọi tháng chưa chi đổi theo.

| Việc | Mong đợi |
|---|---|
| Danh mục → Cộng tác viên thiết kế: thêm "Hương Media", đơn giá 500.000 | Lưu được; hiện ở ô chọn CTV của lệnh |
| Chỉ định SX: tích Cộng tác viên → chọn Hương Media → lưu | Lệnh có Thiết kế = "Hương Media"; bản in "Thiết kế: Hương Media (CTV)" |
| Không tích: ↧ NV ở Thiết kế | Chỉ NV bộ phận Thiết kế; ↧ NV ở Kỹ thuật rập chỉ bộ phận Kỹ thuật |
| Sửa lệnh đó: bỏ tích | Lưu ⇒ CongTacVienID NULL, tên thiết kế giữ nguyên chữ |
| Tính lương → Lương CTV thiết kế, tháng của Ngày đặt — Kỹ thuật CHƯA ghi mã rập | Bảng đỏ "chưa có mã rập", 0 đ |
| Kỹ thuật ghi mã rập MR01 cho lệnh đó (Bổ sung sơ đồ / tiến độ KT) → mở lại tab | Hương Media: 1 mã rập × 500.000 |
| Lệnh thứ hai cùng CTV, Kỹ thuật ghi lại MR01 | Bảng "đã tính ở lệnh …", 0 đ; tổng không đổi |
| Lệnh có 2 mã rập MR02, MR03 | 2 × 500.000 |
| Sửa đơn giá danh mục → 600.000, mở lại tab | 600.000 / mã rập (đơn giá tra lúc xem) |
| Ghi sản lượng: ghi lệnh X cho NV A → mở lại ＋ Ghi, chọn NV A, gõ "X" | Lệnh X không còn trong danh sách; chọn NV B thì vẫn thấy X |
| Sửa dòng của lệnh X | Ô lệnh vẫn hiện X |

Bộ kiểm: `node backend\utils\kiem_cong_tac_vien_thiet_ke.js` (chạy thật `timLenhChuaGhi` với CSDL giả; v9.71: chạy thật `tinhLuongCTVTheoMaRap` 4 tình huống + kiểm mục §31).

---

## 31. Nghiệm thu — tạo user không mật khẩu ⇒ mật khẩu tạm = tên đăng nhập, đăng nhập lần đầu BẮT đổi (v9.71, CHƯA deploy, cần migration_v897)

Anh yêu cầu 16/11: *"Thay đổi lại user. Khi tạo user mới nếu không có mật khẩu thì đăng nhập lần đầu yêu cầu đổi mật khẩu."*

**Làm:** `migration_v897.sql` thêm `Users.PhaiDoiMatKhau BIT DEFAULT 0`. Quản lý User → Thêm: ô Mật khẩu **không bắt buộc**; để trống ⇒ máy chủ đặt **mật khẩu tạm = chính tên đăng nhập** + cờ bắt đổi (toast báo mật khẩu tạm cho quản trị đọc cho người dùng). Đăng nhập xong, `app.js` thấy cờ ⇒ **chặn toàn màn hình** bằng form "Đổi mật khẩu trước khi sử dụng" (không menu, không Hủy, không Esc): nhập mật khẩu tạm + mật khẩu mới (≥ 6 ký tự, **không trùng tên đăng nhập**) ⇒ hạ cờ, vào phần mềm. Tài khoản tạo **có** mật khẩu: như cũ, không bị bắt. Chưa chạy migration mà để trống mật khẩu ⇒ báo rõ, không tạo (không để tài khoản mật khẩu tạm lọt mà không bắt đổi).

| Việc | Mong đợi |
|---|---|
| Quản lý User → Thêm "ngocA", để trống mật khẩu | Tạo được; toast "Mật khẩu tạm = ngocA…" |
| Đăng nhập ngocA / ngocA | Vào màn hình chỉ có form đổi mật khẩu, không có menu |
| Nhập mật khẩu mới = "ngocA" | Báo "không được trùng tên đăng nhập" |
| Đổi thành mật khẩu riêng | Tải lại, vào phần mềm bình thường; đăng nhập lại bằng mật khẩu mới, không bị bắt nữa |
| Thêm user có nhập mật khẩu | Không bị bắt đổi |

Bộ kiểm: mục 6 của `kiem_cong_tac_vien_thiet_ke.js`. File: `migration_v897.sql`, `routes/users.js`, `routes/auth.js`, `utils/loadUserContext.js` (`pm2 restart`), `app.js` (**9.71**), `module.users.js` (**9.71**), `index.html`.

---

## 32. Nghiệm thu — xăng xe theo NGÀY × công thực tế; chuyên cần bậc thang theo SỐ NGÀY NGHỈ (cả chủ nhật); Lương CTV có ảnh (v9.72, CHƯA deploy, cần migration_v898)

> ✅ **Mục 1 (xăng đ/NGÀY × công) VẪN LÀ LUẬT ĐANG CHẠY** — v9.78 từng đổi sang km rồi v9.79 chốt lại về đây (xem §38). Nhớ chạy `sua_phu_cap_xang_xe_theo_ngay_v972.sql` trước khi tính lương. Mục 2 (chuyên cần) và mục 3 (ảnh CTV) không đổi.

Anh yêu cầu 17/11: *"Ký hợp đồng: xăng xe sẽ tính theo ngày, ví dụ 1 ngày 20k × số công thực tế."* · *"Chuyên cần bậc thang định nghĩa lại: đi làm đủ số ngày của tháng thì được 500k, nghỉ 2 ngày trên 1 tháng thì được 300k, vì tháng 30/31 ngày tính cả chủ nhật."* · *"Lương CTV thêm hình ảnh giống Sản lượng theo lệnh của tôi."*

**1. Xăng xe = đơn giá/ngày × công đi làm thực tế** (`utils/luongCongNhat.js`): ô "Phụ cấp xăng xe" trên hợp đồng nay là **đ/NGÀY** (nhãn đổi, bản in b) đổi: "… đồng/ngày, nhân với số ngày công làm việc thực tế trong tháng"; mẫu đã sửa trong CSDL nâng cấp lúc đọc). Công đi làm = thử việc + chính thức (phép, lễ không tính), **không làm tròn** (25,5 công × 20k = 510k — Excel T10 từng làm tròn 26 ngày = 520k; khác là cố ý theo luật mới). Không còn phụ thuộc công chuẩn.
🔴 **DỮ LIỆU CŨ**: hợp đồng khai trước v9.72 ghi **số tháng** (vd 540.000) — sau khi copy mã mà chưa sửa, lương xăng sẽ nhảy ×27. Chạy `database\sua_phu_cap_xang_xe_theo_ngay_v972.sql` trong SSMS: KHỐI A liệt kê hợp đồng có xăng > 0 kèm số "nếu chia @CC" (đặt @CC = 26 hay 27 theo cách anh đã khai); KHỐI B UPDATE chia, **mặc định ROLLBACK**, loại trừ được hợp đồng đã sửa tay. **Việc này sửa dữ liệu thật — tôi chờ anh xem KHỐI A rồi "proceed".** Hoặc sửa từng hợp đồng trên form.

**2. Chuyên cần bậc thang theo số ngày nghỉ** (`migration_v898`: `HopDongChuyenCan.SoNgayNghiToiDa`): form hợp đồng đổi ô bậc thành **"Nghỉ tối đa (ngày/tháng)"** + tiền: `0 → 500.000`, `2 → 300.000`. Bộ tính: nghỉ = **số ngày của tháng (28–31, tính cả CN) − số ngày lễ chung trong tháng − số ngày có mặt** (ngày có chấm công công > 0, CN đi làm cũng tính); nhận tiền của **bậc chặt nhất còn đạt** (nghỉ 1 ngày ⇒ 300k; nghỉ 3 ⇒ 0). Phép vẫn là nghỉ. Hợp đồng còn bậc kiểu cũ (theo số công) **vẫn chạy luật v9.55** cho tới khi anh khai lại — ô form hiện trống kèm gợi ý "bậc cũ: đạt X công — khai lại". Điều khoản e)/3.4 in theo kiểu bậc.
Giả định: lễ chung không tính là nghỉ (nếu anh muốn lễ cũng là nghỉ thì nói); ngày có mặt = có công > 0 (nửa ngày vẫn là có mặt).

**3. Lương CTV có ảnh**: cột Ảnh ở bảng chi tiết mã rập và bảng "chưa có mã rập" — cùng công thức ảnh với Sản lượng theo lệnh (tách ra `utils/anhLenhSX.js`, dùng chung): ảnh hàng hóa ưu tiên, lùi về ảnh lệnh, rê chuột phóng to.

| Việc | Mong đợi |
|---|---|
| Hợp đồng: xăng xe 20.000, chấm công 25,5 ngày đi làm | Phiếu lương: xăng 510.000 |
| Hợp đồng: Kiểu thưởng Chuyên cần bậc thang, bậc `0 → 500.000`, `2 → 300.000`; tháng 11 (30 ngày), có mặt 30 ngày | Thưởng 500.000 |
| Cùng người, có mặt 28 ngày (nghỉ 2, kể cả CN) | 300.000; có mặt 27 ⇒ 0 |
| Tháng có 1 ngày lễ chung, có mặt 29/30 | Nghỉ 0 ⇒ 500.000 |
| Hợp đồng cũ còn bậc "28 công → 300k" chưa khai lại | Vẫn tính theo số công như trước; form hiện ô trống + gợi ý khai lại |
| Tính lương › Lương CTV thiết kế | Cột Ảnh hiện ảnh hàng hóa của lệnh |

Bộ kiểm: `kiem_luong_cong_nhat_v945.js` (sheet 2 tổng đổi −10.000 cố ý; +9 phép v9.72), `kiem_dieu_khoan_thuong_hop_dong.js` (+1 phép), `kiem_nghi_phep_le_chuyen_can.js` (sửa regex), `kiem_cong_tac_vien_thiet_ke.js` (+2). File: `migration_v898.sql`, `sua_phu_cap_xang_xe_theo_ngay_v972.sql`, `utils/luongCongNhat.js`, `utils/anhLenhSX.js` (MỚI), `routes/payroll.js`, `routes/hrm.js`, `routes/qlsx.js` (`pm2 restart`), `module.hrm.js` (**9.72**), `module.payroll.js` (**9.72**), `index.html`.

---

## 33. Nghiệm thu — Kiểu thưởng chọn NHIỀU kiểu (cộng dồn); bậc chuyên cần theo ngày nghỉ KHÔNG LƯU (nguyên nhân + sửa); giấy nghỉ phép ½ ngày; bản in Lương CTV có ảnh (v9.73, CHƯA deploy, cần migration_v899)

Anh yêu cầu 17/11: *"Kiểu thưởng thay đổi cách lựa chọn, có thể chọn 2 hoặc 3 kiểu thưởng, áp dụng cả các kiểu đã chọn trong tính lương."* · *"Bậc thưởng chuyên cần theo SỐ NGÀY NGHỈ đang không lưu, lưu xong quay lại lại mất."* · *"Tạo giấy nghỉ phép có thể nghỉ ½ ngày."* · *"Bản in lương CTV thiết kế đang không có ảnh."*

**1. Kiểu thưởng = tập hợp.** Form hợp đồng: ô chọn một kiểu thành **3 ô tích** (Theo KPI / Theo sản phẩm / Chuyên cần bậc thang); tích cái nào khung đó hiện (danh mục SP, bậc chuyên cần). CSDL lưu một chuỗi thứ tự cố định `KPI,SanPham,ChuyenCan` (cột `HopDongLaoDong.KieuThuong` rộng ra 50, **bỏ CHECK** — `migration_v899`; `BangLuongChiTiet.KieuThuong` cũng rộng ra). Hợp đồng cũ một kiểu **giữ nguyên giá trị**, không phải sửa. Luật tách/ghép ở `utils/kieuThuong.js` (một nơi, backend; `module.hrm.js` có bản gương `tachKieu`).
Bộ tính (`utils/luongCongNhat.js`): **thưởng = KPI + sản phẩm + chuyên cần bậc thang**, mỗi phần theo đúng luật cũ của kiểu đó; trả thêm `thuongKPI / thuongSP / thuongCC`. Có "ChuyenCan" trong tập hợp ⇒ phụ cấp chuyên cần cố định bỏ qua (như trước). Tab Đánh giá KPI: người có cả KPI lẫn SP hiện **hai dòng** (dòng chấm điểm + dòng sản phẩm, đánh dấu "(cùng người)"). Điều khoản e)/3.4 bản in hợp đồng: nối các câu của từng kiểu đã chọn; màn xem nối bằng " + ". Nhãn ở bảng lương / phiếu lương / MYPAY ghép "KPI+SP+CC".
🔴 Chưa chạy `migration_v899` mà lưu hợp đồng ≥ 2 kiểu ⇒ máy chủ báo rõ "Chưa chạy database/migration_v899.sql…" (không cắt chuỗi im lặng). Bảng lương chốt trước v9.73 giữ ảnh chụp `KieuThuong` cũ.

**2. Bậc chuyên cần theo ngày nghỉ "không lưu".** Nguyên nhân tìm thấy khi đọc `hrm.js luuBacChuyenCan`: khi CSDL **chưa có cột `SoNgayNghiToiDa`** (chưa chạy `migration_v898`), hàm lọc bỏ im lặng mọi dòng kiểu mới (SoCong = 0) ⇒ lưu "thành công" mà bảng trống. Sửa: thiếu cột thì **ném lỗi rõ** "Chưa chạy database/migration_v898.sql — bậc chuyên cần theo SỐ NGÀY NGHỈ chưa lưu được…", form hiện lỗi, không báo thành công giả. **Trên máy anh: chạy `migration_v898.sql` (và `v899`) rồi khai lại bậc — sẽ lưu.** Nếu đã chạy v898 mà vẫn mất, báo tôi kèm F12 › Network › PUT /api/hrm/hopdong/… (response).

**3. Nghỉ ½ ngày** (`migration_v899`: `PhieuNghi.NuaNgay BIT`): form giấy nghỉ phép thêm ô tích **"Chỉ nghỉ ½ ngày"** — bắt buộc Từ = Đến (1 ngày). Chấm công tháng ghi **0,5 công nghỉ** cho ngày đó (bản in giấy / cột Phép hiện 0,5); máy chấm đã có dòng của ngày đó thì máy thắng giấy (như mọi phiếu nghỉ — giả định cũ §18). Chuyên cần theo ngày nghỉ: ngày có công > 0 là **có mặt** (giả định §32 giữ).

**3b. Phiếu lương tách từng dòng thưởng** (Nguyen 17/11: *"phiếu lương công nhật tách Thưởng KPI (100/100 điểm) + Thưởng chuyên cần (bậc thang) 2 dòng riêng biệt"*): bảng lương chụp thêm `BangLuongChiTiet.ThuongKPI / ThuongSP / ThuongCC` (migration_v899; `Thuong` vẫn là tổng). Phiếu lương (Tính lương › in phiếu NV) và Bảng lương của tôi in **mỗi kiểu một dòng** — nhiều dòng thì in cả dòng 0 để thấy khoản nào không đạt. Bảng tính TRƯỚC khi chạy v899 (như T10 anh đang xem) chưa có 3 cột ⇒ lần xem đầu sau deploy máy chủ tự đánh dấu + tính lại (bảng chưa chốt), mở phiếu lần sau là tách; bảng đã chốt thì giữ một dòng gộp. Luật ở `common.js cacDongThuongPhieuLuong` (dùng chung 2 màn) — `common.js` bump **9.73**.

**4. Bản in Lương CTV có ảnh**: bản in "In tổng hợp" / "In" từng CTV và modal chi tiết nay có cột **Ảnh** (56 px) ở bảng chi tiết mã rập — ảnh `<img>` trần, cùng gốc, `printHtml` đợi ảnh tải xong mới in (cơ chế sẵn có từ v7.x). Bảng "chưa có mã rập" không in (không phải lương).

| Việc | Mong đợi |
|---|---|
| Hợp đồng: tích KPI + Theo sản phẩm, quỹ KPI 2.700.000, SP "Video" 50.000; chấm 100 điểm, 10 video; đủ công | Thưởng = 2.700.000 + 500.000 = 3.200.000; phiếu lương ghi "Thưởng KPI (100/100 điểm) + Thưởng theo sản phẩm" |
| Tích cả 3, có mặt đủ tháng, bậc 0 → 500.000 | Cộng thêm 500.000; phụ cấp chuyên cần cố định = 0 |
| Bỏ tích "Theo sản phẩm" khi hợp đồng đã khai SP | Hỏi xác nhận XÓA danh mục SP rồi mới lưu |
| Lưu hợp đồng 2 kiểu khi CHƯA chạy migration_v899 | Lỗi rõ "Chưa chạy database/migration_v899.sql…" |
| In hợp đồng tích KPI + SP | Điều khoản e) có cả câu KPI lẫn câu sản phẩm |
| Khai bậc "0 → 500k, 2 → 300k" rồi mở lại hợp đồng | Bậc còn nguyên (sau khi chạy v898); chưa chạy v898 ⇒ lỗi rõ, không "lưu thành công" giả |
| Giấy nghỉ phép 20/11 → 20/11, tích ½ ngày | Chấm công 20/11: Phép 0,5; giấy không tích ½ mà Từ ≠ Đến ⇒ lỗi "nửa ngày chỉ cho giấy 1 ngày" |
| Lương CTV › In | Cột Ảnh có hình ở bảng chi tiết mã rập |
| Tính lương lại T10 (sau v899) rồi in phiếu NV tích KPI + Chuyên cần | Hai dòng: "Thưởng KPI (100/100 điểm) 2.700.000" và "Thưởng chuyên cần (bậc thang) 500.000"; Bảng lương của tôi cùng hai dòng |

Bộ kiểm: `kiem_luong_cong_nhat_v945.js` (+11 phép v9.73, có chạy thật `cacDongThuongPhieuLuong`; regex form đổi sang ô tích), `kiem_dieu_khoan_thuong_hop_dong.js` (+3; mốc cắt đổi sang `THU_TU_KIEU`), `kiem_nghi_phep_le_chuyen_can.js` (+2; mốc cắt + regex LIKE), `kiem_san_luong_theo_lenh.js` (regex `coKieu`). File: `migration_v899.sql` (MỚI, sau v898), `utils/kieuThuong.js` (**MỚI** — `luongCongNhat.js`, `payroll.js`, `hrm.js`, `qlsx.js` require lúc nạp, thiếu là máy chủ không lên), `utils/luongCongNhat.js`, `utils/nghiPhep.js`, `routes/payroll.js`, `routes/hrm.js`, `routes/qlsx.js` (`pm2 restart`), `module.hrm.js` (**9.73**), `module.payroll.js` (**9.73**), `module.mypay.js` (**9.73**), `module.qlsx.js` (**9.73**, so sánh `.includes('SanPham')`), `common.js` (**9.73**, `cacDongThuongPhieuLuong` — nạp cho MỌI màn, `node --check` bắt buộc), `index.html`.

---

## 34. Nghiệm thu — chuyên cần theo ngày nghỉ: hợp đồng chọn "Tính cả chủ nhật" hay không (v9.74, CHƯA deploy, cần migration_v900)

Anh hỏi 17/11: *"Văn phòng nghỉ chủ nhật, tháng có 4 hay 5 chủ nhật thì làm thế nào? Chỉ khối sản xuất tính nghỉ 2 ngày/tháng."*

Luật v9.72 đếm mọi ngày của tháng ⇒ người nghỉ CN theo lịch bị tính 4–5 ngày nghỉ, không bao giờ đạt bậc. Sửa: ô tích **"Tính cả chủ nhật"** trong khung bậc chuyên cần của hợp đồng (`HopDongLaoDong.ChuyenCanTinhCN`, `migration_v900`, mặc định **1** = mọi hợp đồng hiện có giữ luật sản xuất). Bỏ tích (văn phòng): ngày của tháng trừ các CN; lễ chung rơi vào CN không trừ hai lần; **CN đi làm không tính là có mặt** (không bù cho ngày thường nghỉ). Theo hợp đồng, không theo tên bộ phận. Điều khoản e) in "không kể chủ nhật và ngày nghỉ lễ chung"; màn xem ghi "(không tính chủ nhật)". Chưa chạy v900 mà bỏ tích ⇒ lỗi rõ khi lưu.

| Việc | Mong đợi |
|---|---|
| T11/2026 (30 ngày, 5 CN), văn phòng bỏ tích, đi đủ 25 ngày thường | Nghỉ 0 ⇒ 500.000 |
| Cùng người nghỉ thứ Ba 10/11, đi làm CN 8/11 | Nghỉ 1 ⇒ 300.000 (CN không bù) |
| Khối sản xuất (tích), đi 25 ngày thường | Nghỉ 5 ⇒ 0 (như v9.72) |
| Lễ chung rơi vào CN, văn phòng | Không bị trừ hai lần |

Bộ kiểm: `kiem_nghi_phep_le_chuyen_can.js` (+6 phép, gọi thật `payroll.ngayChuyenCanThang`). File: `migration_v900.sql` (MỚI), `routes/payroll.js`, `routes/hrm.js` (`pm2 restart`), `module.hrm.js` (**9.74**), `index.html`.

---

## 35. Nghiệm thu — HÀNG KÝ GỬI: xuất ký gửi không công nợ, khách báo bán theo kỳ ⇒ phiếu bán hàng CK 12%, trả về (v9.75, CHƯA deploy, cần migration_v901)

Anh nêu 17/11: *"Xuất hàng ký gửi theo nguyên giá 100.000, hợp đồng CK 12% trên số khách bán được; khách thanh toán tự trừ 12%; PXK 10 cái ghi nợ 1.000.000, khách bán 3 trả 264.000 — làm sao khớp công nợ. ~30 khách, mỗi khách nhiều mặt hàng."* Chốt: báo bán **theo kỳ** (bảng kê cuối tháng), **CK theo khách**.

**Nghiệp vụ (VAS — hàng gửi bán TK 157 vẫn là tồn kho của mình):**

| Bước | Màn | Kho | Doanh thu | Công nợ |
|---|---|---|---|---|
| Xuất ký gửi 10 cái | Thẻ kho › **Hàng ký gửi › Phiếu xuất ký gửi** | tồn giữ nguyên, **khả dụng −10** (hiện "đang giữ" như đơn khách) | 0 | 0 |
| Khách báo bán 3 | Sổ ký gửi › **Báo bán** | **phiếu bán hàng thật** trừ tồn 3 | 300.000 − CK 12% | **+264.000** |
| Khách trả 264.000 | Phiếu thu như thường | — | — | 0 ✔ |
| Khách trả 7 cái chưa bán | Sổ ký gửi › **Trả về** | khả dụng +7 (không chứng từ kho) | 0 | 0 |

**Kiến trúc — vì sao không thêm cờ vào `PhieuBanHang`:** khảo sát 17/11 cho thấy ~20 truy vấn công nợ / sổ kế toán / báo cáo KD / dashboard / công nợ trước chứng từ / hóa đơn đọc thẳng `PhieuBanHang` và **không cái nào** lọc `LaHangMau`. Cờ mới = sửa 20 chỗ, sót một là nợ phồng im lặng. Nên ký gửi là **bảng riêng** (`PhieuKyGui*`, `PhieuKyGuiTra*`) — mọi báo cáo tiền đúng theo cấu trúc. Hàng ký gửi **không trừ `XuatCai`**: nó cắm vào `banhang.layHangDangGiu` (nguồn "đang giữ" duy nhất) ⇒ Thẻ kho / lên đơn / catalogue tự thấy khả dụng giảm, không sửa màn nào. Báo bán gọi `banhang.taoPhieuBanHang` (ruột POST /phieu tách ra) ⇒ một đường duy nhất trừ tồn + công nợ; dòng mang `PhieuBanHangChiTiet.KyGuiCTID`. `Còn ở khách = gửi − Σ báo bán (phiếu chưa hủy) − Σ trả (phiếu chưa hủy)` — một công thức ở `utils/kyGuiDangGiu.js`.

**Chặn:** phiếu bán hàng sinh từ báo bán **không sửa được** (như phiếu có "khách mua luôn") — hủy rồi báo bán lại (hủy tự trả số về sổ); phiếu ký gửi đã có báo bán / trả không sửa / hủy được cho tới khi hủy các phiếu đó; form bán hàng thường gửi `kyGuiCTID` bị từ chối; xuất ký gửi quá khả dụng (tồn − đang giữ, theo **đơn vị chính** — bẫy Ri) bị chặn.

**% CK:** `KhachHang.PhanTramCKKyGui` (Danh mục › Khách hàng, ô mới) ⇒ tự điền vào phiếu ký gửi (`PhieuKyGui.PhanTramCK`, chụp lúc lập) ⇒ báo bán dùng số đó làm CK NPP cả phiếu (sửa được trên form báo bán). 🔴 `crudFactory` không dò cột ⇒ **chạy v901 TRƯỚC `pm2 restart`**, không thì thêm/sửa khách hàng lỗi "Invalid column name".

**Giới hạn cố ý (nói trước):** (1) báo cáo tồn kho / NXT hiện **tồn gồm cả hàng đang ở khách** (đúng kế toán 157); "tại kho" = tồn − đang giữ — Thẻ kho cột "Đang giữ" đã gồm ký gửi; chưa có cột riêng "trong đó ký gửi" ở báo cáo NXT. (2) Phiếu ký gửi **đã lập trước v9.75 bằng phiếu bán hàng nguyên giá** không tự chuyển — anh xử lý tay một lần: hủy phiếu bán cũ (nếu chưa thu tiền) rồi lập phiếu ký gửi; đã thu tiền thì giữ nguyên, chỉ lập ký gửi cho phần còn ở khách. Cần SQL liệt kê thì tôi viết. (3) Hàng khách **đã mua** mà trả ⇒ Phiếu nhập lại như thường, không qua "Trả về".

| Việc | Mong đợi |
|---|---|
| Danh mục › Khách hàng › Shop A: % CK ký gửi = 12 | Lưu được (sau v901) |
| Thẻ kho › Hàng ký gửi › Phiếu xuất ký gửi: Shop A, M1 đen 10 cái | Phiếu KG26xxxx; Công nợ Shop A **không đổi**; Thẻ kho M1: tồn không đổi, "đang giữ" +10 |
| Lập phiếu bán hàng thường M1 đen 15 cái khi tồn 20 | Form báo khả dụng 10 (tồn − giữ); máy chủ vẫn cho lưu nếu tồn đủ (như đơn giữ hôm nay) |
| Sổ ký gửi › Shop A › Báo bán: M1 3 cái, CK 12% | Phiếu bán hàng PX… 3 cái × 100.000, CK NPP 12% ⇒ công nợ +264.000; sổ: đã bán 3, còn 7; Thẻ kho đang giữ 7, tồn −3 |
| Phiếu thu Shop A 264.000 | Còn nợ 0 |
| Sổ ký gửi › Trả về 7 | Còn 0; đang giữ 0; tồn không đổi (chưa bao giờ trừ) |
| Tab Phiếu bán hàng › phiếu PX… vừa sinh › Sửa | Bị chặn, lý do "dòng BÁO BÁN hàng ký gửi"; Hủy ⇒ sổ ký gửi còn 7 trở lại |
| Báo bán 8 khi còn 7 | 400 "còn ở khách chỉ 7" |

Bộ kiểm: `kiem_hang_ky_gui.js` (MỚI — chạy thật util + route với CSDL giả, có phép bẫy Ri). File: `migration_v901.sql` (MỚI), `utils/kyGuiDangGiu.js` (**MỚI** — `banhang.js` require lúc nạp, thiếu là máy chủ không lên), `routes/kygui.js` (**MỚI**), `routes/banhang.js`, `routes/danhmuc.js`, `server.js` (`pm2 restart`), `module.kygui.js` (**MỚI**), `module.khohang.js` (**9.75**), `module.danhmuc.js` (**9.75**), `index.html`.

---

## 36. Nghiệm thu — Nhân viên may mẫu: chọn SẢN PHẨM theo danh mục hợp đồng (v9.76, CHƯA deploy, cần migration_v902)

Anh yêu cầu 17/11: *"Nhân viên may mẫu (thưởng theo SP tự động) thêm lựa chọn theo danh mục sản phẩm trong ký hợp đồng."*

Trước (v9.67): chọn người ⇒ máy tự lấy dòng có chữ "mẫu" trong hợp đồng ⇒ hợp đồng có "May mẫu áo" 150k và "May mẫu quần" 200k thì luôn dính dòng đầu. Nay: dưới ô "Nhân viên may mẫu" (form Chỉ định SX và Sửa lệnh) có ô **"Sản phẩm may mẫu"** — nạp đúng danh mục SP của hợp đồng hiệu lực của người đó tại ngày đặt (kèm đơn giá); chọn dòng nào thì dòng `SanLuongTheoLenh` (Nguon MayMau) ghi đúng tên đó ⇒ lương lấy đúng đơn giá. Để trống = luật cũ. Lưu ở `DonHangSanXuat.MayMauTenSP` (migration_v902); đổi người thì ô SP nạp lại và giữ lựa chọn nếu còn trong danh mục; tên không còn trong hợp đồng ⇒ hiện "(không còn trong danh mục — 0 đ)" và tab KPI báo đỏ như trước. Ô SP đọc qua route mới `GET /api/qlsx/maymau/sanpham` gác bằng quyền **lệnh SX** (QLSX/orders), không gác QLSX/sanluong (mặc định không tick — người lập lệnh sẽ bị 403).

| Việc | Mong đợi |
|---|---|
| Hợp đồng NV A: Theo sản phẩm, "May mẫu áo" 150.000, "May mẫu quần" 200.000 | — |
| Chỉ định SX: NV may mẫu = A ⇒ ô Sản phẩm liệt kê 2 dòng kèm giá; chọn "May mẫu quần" | Toast "Thưởng may mẫu: May mẫu quần — 200.000 đ/lệnh"; Sản lượng theo lệnh có dòng MayMau tên "May mẫu quần" |
| Sửa lệnh: ô SP đang chọn "May mẫu quần"; đổi NV sang B (hợp đồng không có tên đó) | Ô SP nạp danh mục của B + dòng "(không còn trong danh mục — 0 đ)" đang chọn — người dùng chọn lại |
| Không chọn SP | Như v9.67: tự lấy dòng có chữ "mẫu" |

Bộ kiểm: `kiem_san_luong_theo_lenh.js` (+3 phép chạy thật `dongBoMayMau(..., tenSP)`; regex chữ ký mới). File: `migration_v902.sql` (MỚI), `utils/sanLuongTheoLenh.js`, `routes/qlsx.js` (`pm2 restart`), `module.qlsx.js` (**9.76**), `index.html`.

---

## 37. Nghiệm thu — NHÓM KHÁCH HÀNG: danh mục + gán khách vào nhóm; Dashboard kinh doanh theo nhóm (v9.77, CHƯA deploy, cần migration_v903)

Anh yêu cầu 19/11: *"Thêm chức năng danh mục nhóm khách hàng, tự thêm khách hàng vào nhóm hoặc khi tạo danh mục khách hàng thì chọn nhóm."* · *"Dashboard kinh doanh thêm theo nhóm khách hàng."*

**1. Danh mục › Nhóm khách hàng** (tab mới, quyền `DANHMUC/nhomkhachhang`): tên nhóm (chặn trùng), mô tả, thứ tự; cột **Số khách** và nút **👥 Khách hàng trong nhóm** — tích chọn hàng loạt, có ô tìm, "Chọn hết / Bỏ chọn hết" tác động lên các dòng đang hiện. **2. Danh mục › Khách hàng** thêm ô **"Nhóm khách hàng"** (chọn khi tạo/sửa), bảng hiện tên nhóm. Một khách thuộc **tối đa một nhóm** — cột `KhachHang.NhomKhachHangID`, gán ở hai nơi nhưng chỉ một chỗ lưu nên không thể lệch; tích ở nhóm B cho khách đang ở nhóm A = **chuyển** sang B.

**3. Dashboard kinh doanh**: ô lọc **Nhóm khách hàng** (tất cả / từng nhóm / "Chưa gán nhóm"), bảng **tổng hợp theo nhóm** (số khách, số phiếu, doanh thu, hàng trả, doanh thu thuần + % tỷ trọng, đã thu, còn nợ) đặt trên bảng khách, và cột **Nhóm** ở bảng khách. Lọc nhóm thì cả thẻ số, biểu đồ 12 tháng và bảng đều theo đúng tập khách đó.

🔴 **Cách ghép (đọc trước khi sửa sau này):** dashboard gom phiếu theo **TÊN khách** (`PhieuBanHang.TenKhach` — khóa công nợ, xem `congno.js`), còn nhóm nằm ở bảng `KhachHang`. Nên bản đồ tên → nhóm gom **một dòng/tên** (`MIN(NhomKhachHangID) GROUP BY LTRIM(RTRIM(TenKhachHang))`) rồi gắn ở **JS sau truy vấn**; **không** thêm JOIN vào câu SQL công nợ — danh mục có hai dòng trùng tên là JOIN nhân đôi dòng, đúng lớp lỗi `#kh` v6.69.2. Tên trên phiếu không có trong danh mục khách ⇒ **"Chưa gán nhóm"**. Tổng hợp theo nhóm cộng từ chính các dòng khách (không truy vấn lần hai ⇒ không lệch). Chưa chạy v903 ⇒ chạy như cũ, mọi khách vào "Chưa gán nhóm", dashboard báo một dòng cảnh báo.

| Việc | Mong đợi |
|---|---|
| Danh mục › Nhóm khách hàng: thêm "Nhà phân phối", "Shop lẻ" | Lưu được; trùng tên bị chặn |
| Nút 👥 ở nhóm "Shop lẻ": tích 5 khách, Lưu | Toast "Shop lẻ: 5 khách hàng"; cột Số khách = 5 |
| Gõ tìm "shop" rồi Lưu | Vẫn giữ nguyên các khách đã tích đang bị ẩn (không gỡ oan) |
| Danh mục › Khách hàng: mở 1 khách, chọn nhóm "Nhà phân phối" | Bảng khách hiện nhóm; nút 👥 của nhóm đó thấy khách này đã tích |
| Dashboard: bảng "theo nhóm" | Tổng các nhóm = TỔNG CỘNG của bảng khách; % cộng lại 100% |
| Dashboard lọc nhóm "Shop lẻ" | Thẻ số, biểu đồ, bảng chỉ còn khách nhóm đó |
| Dashboard lọc "Chưa gán nhóm" | Ra đúng các khách chưa gán (dùng để gán nốt) |
| Chưa chạy v903 | Không lỗi; cảnh báo cam nói rõ tên file migration |

Bộ kiểm: `kiem_nhom_khach_hang.js` (MỚI — chạy thật `/kinhdoanh`, `/khach`, route gán nhóm với CSDL giả; có phép bẫy tên trùng danh mục). File: `migration_v903.sql` (MỚI), `routes/danhmuc.js`, `routes/dashboard.js` (`pm2 restart`), `module.danhmuc.js` (**9.77**), `module.dashboard.js` (**9.77**), `index.html`.

---

## 38. Nghiệm thu — XĂNG XE = SỐ TIỀN /1 NGÀY × NGÀY CÔNG THỰC TẾ (chốt lại, bỏ cách tính theo km); list lệnh ghi sản lượng có MÃ RẬP; biểu đồ tròn theo NHÓM khách (v9.78 + bản chốt v9.79, CHƯA deploy, cần migration_v904)

Anh yêu cầu 19/11: *"Xăng xe quy định bao nhiêu/1 km tính từ nhà đến công ty. Đơn giá chung của công ty là bao nhiêu 1 km, số km mỗi người khác nhau nên tiền hỗ trợ khác nhau × ngày công thực tế. Thêm trong cài đặt lương tiền xăng hỗ trợ/1 km dùng chung cả công ty. Số km nhập theo từng người."* · *"Ghi sản lượng theo lệnh: sổ list danh sách lệnh thêm cả mã rập."* · *"Thêm biểu đồ tròn cho nhóm khách nữa."*

**1. Xăng xe = SỐ TIỀN MỘT NGÀY × ngày công thực tế** — anh chốt lại 19/11: *"Chốt lại xăng xe điền theo số tiền /1 ngày × ngày công thực tế."*

Nhân sự › **Hợp đồng** › ô **"Phụ cấp xăng xe (đ / 1 NGÀY công đi làm thực tế)"** (`HopDongLaoDong.PhuCapXangXe`). Công thức duy nhất: **xăng = đơn giá đ/ngày × ngày công đi làm thực tế** (không tính phép, không tính lễ, không làm tròn — 25,5 công × 20k = 510k). Không phụ thuộc công chuẩn.

⛔ **Cách tính theo km (bản v9.78 viết trước đó trong cùng ngày) ĐÃ BỎ.** Ô "Tiền xăng hỗ trợ (đ/1 km)" ở Cấu hình lương **gỡ khỏi màn hình**; ô "Số km đi làm" **gỡ khỏi form hợp đồng**. Hai cột của `migration_v904` (`CauHinhLuong.XangXeDonGiaKm`, `HopDongLaoDong.SoKmDiLam`) **để nguyên trong CSDL** — không đọc, không xóa; số km ai đã nhập vẫn còn nếu sau này quay lại. **Không cần migration mới.**

> 🔴 **TIỀN THẬT — PHẢI LÀM TRƯỚC KHI TÍNH LƯƠNG:** hợp đồng khai từ **trước v9.72** đang ghi **SỐ THÁNG** (vd 540.000). Đọc số đó là đ/ngày ⇒ **540.000 × 27 = 14.580.000 tiền xăng một người**. Vì vậy `database\sua_phu_cap_xang_xe_theo_ngay_v972.sql` **LẠI CẦN** (file đã đổi ghi chú đầu trang): chạy KHỐI A xem trước → gửi kết quả → "proceed" → KHỐI B.
> Lưới chắn trong code: mỗi lần Tính lương, hợp đồng nào còn khai **≥ 100.000 đ/ngày** sẽ bị réo tên ở dòng đỏ **"TRẢ THỪA"** kèm số tiền sẽ trả; màn Xem hợp đồng cũng gắn ⚠️ ngay dòng phụ cấp xăng xe. Còn dòng đỏ đó thì **chưa được chốt tháng**.

Điều khoản b) hợp đồng vẫn dùng **một biến `{{HoTroXangXe}}`** (giữ tên biến của v9.78, chỉ đổi nội dung — đổi tên biến lần nữa là thêm một vòng "mẫu cũ in ra câu sai"), nội dung: "**N** đồng/ngày, nhân với số ngày công làm việc thực tế trong tháng." Mẫu đã sửa trong CSDL tự nâng cấp khi đọc (`nangCapMauCu` nâng cả dạng v9.68 lẫn v9.72 về biến mới).

**2. Ghi sản lượng theo lệnh — ô chọn lệnh có MÃ RẬP** (cả QLSX › Sản lượng theo lệnh lẫn MYPAY › tự ghi): mỗi dòng trong danh sách gợi ý hiện `Rập <mã> · <tên SP> · <ngày>`, dòng "đã chọn" cũng kèm mã rập. Lấy từ cùng một bản công thức mã rập hai nguồn (`utils/maRapCuaDon`), không ghép lại.

**3. Dashboard: hai biểu đồ tròn theo NHÓM** ("Tỷ lệ doanh thu thuần theo NHÓM khách", "Tỷ lệ công nợ theo NHÓM khách") hiện **luôn** phía trên hai vòng theo khách — không phải chọn nhóm mới thấy. Vòng theo nhóm không gộp đuôi (ít nhóm).

| Việc | Mong đợi |
|---|---|
| Mở form Hợp đồng | Có ô **"Phụ cấp xăng xe (đ / 1 NGÀY công đi làm thực tế)"**; **không còn** ô "Số km đi làm" |
| Mở Cấu hình lương | **Không còn** ô "Tiền xăng hỗ trợ (đ/1 km)" |
| NV A: 20.000 đ/ngày, tháng có 20 công đi làm | Xăng = **400.000** |
| NV A có thêm 3 ngày phép | Xăng vẫn **400.000** (phép, lễ không tính xăng) |
| NV A đi 25,5 công | Xăng = 20.000 × 25,5 = **510.000** (không làm tròn lên 26) |
| 🔴 NV C còn khai **540.000** (số tháng cũ) | Bảng lương hiện dòng đỏ **"TRẢ THỪA … NV C (540.000/ngày ⇒ 14.580.000)"**; màn Xem hợp đồng gắn ⚠️ — chạy SQL v972 rồi tính lại |
| NV D chưa khai xăng, có ngày công | Xăng = 0; bảng lương liệt kê tên ở dòng cảnh báo thường |
| In hợp đồng | Điều khoản b) = "**20.000** đồng/ngày, nhân với số ngày công làm việc thực tế trong tháng." |
| QLSX › Sản lượng theo lệnh › chọn lệnh | Danh sách gợi ý có "Rập …" ở đầu mỗi dòng |
| Dashboard | Có 4 vòng tròn: 2 theo nhóm (trên) + 2 theo khách (dưới) |

Bộ kiểm: `kiem_luong_cong_nhat_v945.js` (7 phép chạy thật công thức đ/ngày — có ca "540.000 số tháng ⇒ bật cờ cảnh báo" và ca "km bị bỏ, khai km vẫn không cộng đồng nào" — + 5 phép so chuỗi), `kiem_dieu_khoan_thuong_hop_dong.js` (2 phép câu b) `{{HoTroXangXe}}`), `kiem_nhom_khach_hang.js` (+1 phép vòng tròn nhóm). File: `migration_v904.sql` (vẫn cần chạy, không đổi), `utils/luongCongNhat.js`, `routes/payroll.js`, `routes/hrm.js`, `routes/qlsx.js` (`pm2 restart`), `module.hrm.js` (**9.80**), `module.payroll.js` (**9.80**), `module.mypay.js` (**9.78**), `module.qlsx.js` (**9.78**), `module.dashboard.js` (**9.78**), `index.html`.

> 🔴 **Bản sửa LẦN HAI, 19/11 (anh chốt lại xăng = đ/ngày)** — các file sau **ĐÃ ĐỔI, phải copy LẠI** dù trước đó đã copy: `backend\utils\luongCongNhat.js`, `backend\routes\payroll.js`, `frontend\js\module.hrm.js` (**→ 9.80**), `frontend\js\module.payroll.js` (**→ 9.80**), `frontend\index.html`, `backend\utils\kiem_luong_cong_nhat_v945.js`, `database\sua_phu_cap_xang_xe_theo_ngay_v972.sql` (đổi ghi chú đầu trang — **lại cần chạy**). `migration_v904.sql` **KHÔNG đổi**; `kiem_dieu_khoan_thuong_hop_dong.js` không đổi so với bản sửa lần một.

---

## 39. Nghiệm thu — Ghi sản lượng: dấu tích **LÀM LẠI MÃ CŨ** (không có lệnh SX, nhập mã hàng) (v9.81, CHƯA deploy, cần migration_v905)

Anh yêu cầu 19/11: *"Ghi sản lượng theo lệnh, trường lệnh SX thêm dấu tích làm lại mã cũ, nhập mã hàng."*

Làm lại một mã hàng cũ thì không có lệnh sản xuất nào để chọn, nhưng dòng sản lượng vẫn phải ghi được (vẫn tính thưởng theo sản phẩm). Ô **Lệnh sản xuất** nay có dấu tích **"♻️ Làm lại mã cũ"**: tích vào thì ô tìm lệnh biến mất, thay bằng ô **gõ mã hàng**; dòng ghi với `DonHangID = NULL` + `MaHangCu`.

Có ở **cả hai** màn, vì cùng một nghiệp vụ: QLSX › **Sản lượng theo lệnh** (quản lý ghi hộ) và MYPAY › **Sản lượng theo lệnh của tôi** (nhân viên tự ghi).

Mọi thứ khác **không đổi**: vẫn chọn nhân viên, vẫn chọn sản phẩm theo danh mục hợp đồng, vẫn nhiều dòng một lần, vẫn vào thưởng theo sản phẩm, vẫn đánh dấu tính lại lương theo ngày.

**Điểm kỹ thuật dễ chết người:** hai câu lấy danh sách sản lượng trước đây `JOIN DonHangSanXuat` — với dòng không có lệnh thì **JOIN thường nuốt mất dòng**, nhân viên mất thưởng mà không ai thấy. Đã đổi sang `LEFT JOIN`; bộ kiểm có phép chặn tái phạm. Dòng làm lại không có ảnh và không có mã rập (không có lệnh thì không có hai thứ đó) — đúng như vậy, không phải lỗi.

| Việc | Mong đợi |
|---|---|
| Mở form Ghi sản lượng (cả 2 màn) | Trên ô "Lệnh sản xuất" có dấu tích "♻️ Làm lại mã cũ" |
| Tích vào | Ô tìm lệnh ẩn đi, hiện ô "Mã hàng cũ" |
| Tích mà để trống mã hàng rồi Lưu | Báo "Đã tích Làm lại mã cũ thì phải nhập mã hàng", không ghi |
| Tích + nhập mã hàng + chọn NV + SP + SL rồi Lưu | Ghi được; bảng hiện "♻️ Làm lại mã cũ" + mã hàng ở cột Lệnh SX, cột Ảnh và Mã rập trống |
| Thưởng tháng đó | Cộng bình thường như dòng có lệnh (Tính lương → tab KPI/sản phẩm) |
| Bỏ tích, chọn lệnh như cũ | Ghi như trước, không đổi gì |
| Sửa một dòng "làm lại" | Form mở ra đã tích sẵn, mã hàng điền sẵn |
| Chưa chạy migration_v905 mà tích | Báo rõ "Chưa chạy migration_v905.sql …", dòng CÓ lệnh vẫn ghi bình thường |

Bộ kiểm: `kiem_san_luong_theo_lenh.js` (+7 phép mục 6 — có phép chặn JOIN thường quay lại). File: `migration_v905.sql` (**MỚI**), `utils/sanLuongTheoLenh.js`, `routes/qlsx.js` (`pm2 restart`), `module.qlsx.js` (**9.81**), `module.mypay.js` (**9.81**), `index.html`.

---

## 40. Nghiệm thu — 1 MÀU TRẢI NHIỀU BÀN CẮT hệ số khác nhau: Đóng gói / Kho nhập quy đổi Ri theo SỐ SIZE, hệ số lấy theo từng bàn (v9.82, CHƯA deploy, cần migration_v906)

Anh hỏi 19/11: *"1 lệnh sản xuất có 1 màu trải nhiều bàn cắt hệ số khác nhau, phần ghi tiến độ đóng gói và kho nhập thể hiện như nào. Chỉ lấy hệ số theo cắt không lấy theo lệnh."* — và chốt công thức: *"Lấy hệ số của bàn cắt chia theo số size. Ví dụ 3-7 có 5 size lấy 10/5 để tính số ri: 10/5 = 2 × 5 lớp = 10 ri."*

**🔴 Gốc của lỗi: hệ thống đang gộp HAI con số khác hẳn nhau làm một.**

| | Nghĩa | Lưu ở | Thuộc về |
|---|---|---|---|
| **cái / LỚP** | một lớp vải cắt ra mấy cái | `TienDoCatChiTietCay.HeSoQuyDoi` | **từng bàn cắt** |
| **cái / RI** | một ri gồm mấy cái (= số size) | `DonHangDaiSize.HeSo`, hoặc **`DonHangSanXuat.HeSoQuyDoi`** (ô "Hệ số quy đổi" sẵn có) | **dải size / lệnh** |

> 🔴 **Bản chốt v9.85 (anh chốt sau khi đọc §40 bản đầu):** *"Giữ nguyên hệ số quy đổi và bỏ chỗ vừa thêm số size cái/1 ri. Phần đóng gói và kho nhập lấy từ hệ số quy đổi."* ⇒ **không thêm cột nào**; ô **"Hệ số quy đổi"** ở Ra lệnh SX chính là số cái trong 1 ri, đổi nhãn thành **"Hệ số quy đổi (số cái trong 1 ri)"**. ⛔ `migration_v906.sql` **KHÔNG CẦN CHẠY** (đã ghi chú đầu file). Kèm theo: ô **"Đơn vị quy đổi"** **bỏ khỏi form** — bảng `DanhMucDonViQuyDoi` và cột `DonViQuyDoiID` **giữ nguyên**, form Sửa chép lại giá trị cũ nên lệnh cũ vẫn in được "240 Ri × 5 = 1.200 Cái".

Trước v9.82, khi lệnh không tách dải, màn Đóng gói / Kho nhập lấy **cái/LỚP** đem nhân với số Ri — chỉ đúng khi một lớp = đúng một bộ ri. Các bàn lệch hệ số thì còn tệ hơn: `HeSoCat = null` ⇒ **lùi về hệ số của LỆNH** (mặc định 1) ⇒ gõ "3 Ri" lưu 3 cái.

**Luật mới:**

1. **Ri → Cái = SỐ CÁI TRONG 1 RI**: có tách dải → `DonHangDaiSize.HeSo`; không tách dải → ô **"Hệ số quy đổi (số cái trong 1 ri)"** trên form lệnh SX. **Không bao giờ lấy hệ số CẮT (cái/lớp) làm hệ số RI nữa** — đó mới là lỗi gốc.
2. **Hệ số quy đổi để 1 / chưa khai** ⇒ ô Ri **hiện nhưng khoá**, kèm câu "lệnh chưa khai Hệ số quy đổi…" — gõ thẳng số Cái. Không đoán.
3. **Hệ số cắt lấy theo TỪNG BÀN**: dưới ô nhập của màu nào cắt từ 2 bàn trở lên có bảng nhỏ `bàn · cái/lớp · lớp · cái · ri`, cộng tổng.
4. Số ri đã cắt của màu = **tổng CÁI đã cắt ÷ số cái/ri** — đúng cả khi các bàn lệch hệ số (50 = 250 ÷ 5 trong ví dụ của anh).

| Việc (dải 3-7 = 5 size) | Mong đợi |
|---|---|
| Form lệnh SX (tạo + sửa) | Ô **"Hệ số quy đổi (số cái trong 1 ri)"**; **không còn** ô "Đơn vị quy đổi", **không còn** ô "Số size" |
| Sửa một lệnh cũ rồi Lưu | Đơn vị quy đổi cũ **giữ nguyên** (bản in vẫn có "× 5 = 1.200 Cái") |
| Lệnh để Hệ số quy đổi = 1 | Ô Ri **khoá**, gõ thẳng Cái |
| Màu A: bàn 1 hệ số 5 × 20 lớp | Bảng ghi **100 cái = 20 ri** |
| Bàn 2 hệ số 10 × 5 lớp | **50 cái = 10 ri** |
| Bàn 3 hệ số 10 × 10 lớp | **100 cái = 20 ri** |
| Dòng tổng của màu A | **35 lớp · 250 cái · 50 ri** |
| Gõ "3 Ri" ở Đóng gói | Tổng (cái) = **15** (3 × 5 size) — **không** phải 3 và không phải 30 |
| Lệnh chưa khai Số size | Ô Ri **khoá**, câu đỏ "lệnh chưa khai Số size…", gõ Cái vẫn được |
| Lệnh có tách dải size | Không đổi gì — vẫn lấy hệ số của dải như v8.59 |

> ⚠️ **Số đã lưu từ trước KHÔNG đổi**: `TienDoChiTietMau` lưu số CÁI, phép quy đổi chỉ xảy ra lúc gõ. Nhưng kể từ bản này, cùng một thao tác gõ "3 Ri" có thể ra số khác trước — đó là chủ đích, trước sai.

> 🔶 **Chưa đụng tới:** phiếu nhập kho hàng hóa (`nhapkho.js`) vẫn quy đổi bằng `TheKhoHangHoa.LoaiRi` của mã hàng, không liên quan sổ cắt — anh chốt "để nguyên". Sổ cắt 11 mà mã hàng khai Ri 6 vẫn chưa có chỗ cảnh báo.

Bộ kiểm: `kiem_san_luong_theo_lenh.js` (+8 phép mục 7 — có phép cấm `heSoCuaDong` và `SoSizeRi` quay lại). File: `routes/qlsx.js` (`pm2 restart`), `module.qlsx.js` (**9.82**), `index.html`. ⛔ **`migration_v906.sql` KHÔNG chạy** — không cần migration nào cho §40.

---

## 41. Nghiệm thu — Nhóm khách hàng: mỗi khách MỘT nhóm, nhóm khác không hiện lại; bấm tên nhóm xem danh sách khách (v9.83, CHƯA deploy, không cần migration)

Anh yêu cầu 19/11: *"Mỗi khách chỉ gán vào 1 nhóm. Khi gán vào nhóm rồi ở nhóm khác thêm thì không hiện ra nữa. Khi click vào nhóm khách hiện ra list khách thuộc nhóm đó."*

1. **Một khách một nhóm** — vốn đã đúng từ v9.77 (cột đơn `KhachHang.NhomKhachHangID`), không phải sửa gì.
2. **Màn "➕ Thêm khách vào nhóm"** nay **chỉ hiện** khách chưa gán nhóm nào + khách đang thuộc chính nhóm này. Khách của nhóm khác **biến mất khỏi danh sách**, kèm dòng đếm "N khách đang thuộc nhóm khác nên không hiện ở đây — muốn chuyển thì vào nhóm cũ gỡ ra trước".
3. **Bấm vào TÊN NHÓM (hoặc số khách)** → màn **xem** danh sách khách thuộc nhóm đó, chỉ đọc, mỗi dòng có nút **Gỡ khỏi nhóm**. Tách hẳn khỏi màn thêm, bấm nhầm không còn mở ra màn gán hàng loạt.

| Việc | Mong đợi |
|---|---|
| Bấm tên nhóm "Shop lẻ" | Hiện list khách thuộc Shop lẻ + số lượng ở tiêu đề |
| Bấm số ở cột "Số khách" | Mở đúng màn xem đó |
| Nhóm rỗng | "Nhóm này chưa có khách hàng nào…" |
| Gán khách X vào Shop lẻ, rồi mở "Thêm khách" của nhóm NPP | **Không thấy** khách X; dòng đếm báo có 1 khách ở nhóm khác |
| Vào Shop lẻ → Gỡ khách X → mở lại NPP | Khách X hiện ra, tích được |
| Gỡ một khách | Chỉ khách đó rời nhóm, những người còn lại giữ nguyên |

Bộ kiểm: `kiem_nhom_khach_hang.js` (+3 phép). File: `module.danhmuc.js` (**9.83**), `index.html`. **Không migration, không đụng backend.**

---

## 42. 🔴 SỬA SỐ SAI — Phải thu khách hàng ở Báo cáo kinh doanh khai KHỐNG (thiếu trừ hàng khách trả lại) (v9.86, CHƯA deploy, không cần migration)

Nguyen 19/11: *"Số phải thu của khách ở dashboard và báo cáo kinh doanh đang lệch."* Màn hình anh gửi: Báo cáo **6.166.008.191 đ**, Dashboard **5.525.846.877 đ** — lệch **640.161.314 đ**.

**Nguyên nhân:** công thức phải thu khách của hệ thống là

```
Phải thu = Bán hàng + Điều chỉnh công nợ − Đã thu − HÀNG KHÁCH TRẢ LẠI (PhieuNhapLai)
```

`congno.js:1069` (màn Công nợ khách hàng) và `dashboard.js:200` đều trừ vế cuối từ **v6.66**. Riêng **mục B của Báo cáo tài chính** (`baocao.js:654`, `:713`) vẫn dùng công thức thời **trước v6.66** — không biết bảng `PhieuNhapLai` tồn tại. Nên nó **khai khống phải thu đúng bằng toàn bộ hàng khách đã trả lại từ trước tới nay**. Dashboard mới là số đúng.

Ba màn, một nghiệp vụ, **ba câu SQL chép tay** — `dashboard.js` có sẵn dòng cảnh báo "sửa congno.js phải sửa cả file này" nhưng `baocao.js` nằm ngoài vòng cảnh báo đó.

**Sửa:** `baocao.js` đọc thêm `PhieuNhapLai` (gác bảng bằng `OBJECT_ID` y như `congno.js`, máy chưa chạy migration_v676 vẫn chạy) và trừ vào `tongPhaiThu`; trả thêm `PhaiThu_TraLai`; bảng mục B + Excel thêm dòng **"Hàng khách trả lại"**.

**Sửa kèm (lỗi hiển thị riêng):** phụ đề thẻ chỉ in *"Bán hàng − đã thu"* nên **nhìn vào thẻ không bao giờ ra số** (9.958.021.240 − 6.432.511.657 = 3.525.509.583 ≠ 6.166.008.191 — vì thiếu Điều chỉnh công nợ ≈ 2,64 tỷ). Nay in đủ bốn vế.

| Việc | Mong đợi |
|---|---|
| Báo cáo KD › thẻ "Phải thu khách hàng" | Giảm đúng bằng tổng hàng khách trả lại; **khớp** "CÒN NỢ (lũy kế)" ở Dashboard |
| Phụ đề thẻ | "Bán hàng X + điều chỉnh Y − đã thu Z − khách trả hàng T" — cộng trừ ra đúng số to |
| Mục B của báo cáo | Có dòng "Hàng khách trả lại" (số âm) |
| Xuất Excel › sheet "Công nợ cuối kỳ" | Có dòng tương ứng |
| Đối chiếu ba màn | Báo cáo = Dashboard = tổng cột "Còn nợ" ở Công nợ khách hàng |

> ⚠️ **Con số báo cáo sẽ GIẢM** ~640 triệu — đó là sửa sai, không phải mất tiền: số cũ khai khống. Nếu sau khi deploy mà **vẫn còn lệch**, chạy câu chẩn đoán ở task để tìm phần còn lại (nghi: chứng từ **tên khách rỗng** bị Dashboard loại bỏ, hoặc Dashboard đang bật lọc "khách theo dõi" / lọc nhóm).

Bộ kiểm: `kiem_doanh_thu_thuan_dashboard_bao_cao.js` (+4 phép — khoá cả ba màn vào cùng một công thức). File: `routes/baocao.js` (`pm2 restart`), `module.baocao.js` (**9.86**), `index.html`.

**✅ Đã deploy 19/11 — xác nhận đúng:** Báo cáo xuống **5.942.167.454** = 9.958.021.240 + 2.640.498.608 − 6.432.511.657 − 223.840.737.

---

## 43. 🔴 Dashboard ĐANG LỌC mà không nói — thẻ "CÒN NỢ (lũy kế)" chỉ là một phần (v9.87, CHƯA deploy, không cần migration)

Sau §42, hai màn **vẫn** lệch 416.320.577 đ. Chạy `database\kiem_tra_lech_phai_thu_v986.sql` trên CSDL thật, kết quả dứt khoát:

| Phần | Kết quả |
|---|---|
| Hai công thức dựng lại từ CSDL | **cùng ra 5.942.167.454**, lệch **0,00** |
| Chứng từ tên khách rỗng (A1–A4) | **0** — không có |
| Chứng từ ngày sau 19/11 (B1–B4) | **0** — không có |
| Số khách phải ra | **174**, nhưng Dashboard hiện **142** |

⇒ **Công thức không sai.** Dashboard đang bật **"Chọn khách theo dõi"** với 142/174 khách; 32 khách còn lại ôm đúng 416.320.577 đ công nợ. Thẻ "CÒN NỢ (lũy kế)" **chịu bộ lọc** nhưng phụ đề chỉ ghi *"tính đến hiện tại, không theo kỳ"* — không một chữ nào nói nó là **một phần**. Đọc thẻ thì tưởng là tổng công nợ toàn bộ.

Đây là lỗi **nói thiếu**, không phải lỗi số: cùng loại với *"ẩn nút vì nghiệp vụ chặn mà không nói lý do"*. Giá phải trả: hai vòng truy nguyên và một lần sửa `baocao.js` (lần đó sửa đúng, nhưng chưa đủ để khớp).

**Sửa:** backend đếm thêm **tổng số khách trước mọi bộ lọc** và trả cờ `dangLocKhach` / `dangLocNhom`. Màn hình khi đang lọc:
- Băng vàng đầu màn: **"⚠️ Đang LỌC — mọi số dưới đây chỉ của phần đang xem, không phải toàn bộ. Đang theo dõi 142/174 khách. Muốn so với Báo cáo kinh doanh thì bỏ lọc trước."** kèm nút **"Bỏ lọc, xem tất cả"**.
- Thẻ **CÒN NỢ**: phụ đề đổi thành *"⚠️ CHỈ của phần đang lọc — không phải toàn bộ"*; khi **không** lọc thì ghi *"…khớp Báo cáo kinh doanh"*.
- Thẻ **Số khách**: hiện **"142 / 174"**.

| Việc | Mong đợi |
|---|---|
| Dashboard đang chọn khách theo dõi | Băng vàng hiện ngay đầu màn; thẻ Số khách "142 / 174"; thẻ CÒN NỢ có ⚠️ |
| Bấm "Bỏ lọc, xem tất cả" | Xoá danh sách theo dõi (cả máy chủ lẫn trình duyệt) + bỏ lọc nhóm, nạp lại |
| Sau khi bỏ lọc | CÒN NỢ = **5.942.167.454**, bằng đúng Báo cáo KD; phụ đề ghi "khớp Báo cáo kinh doanh" |
| Không lọc gì từ đầu | Không có băng vàng, màn hình y như cũ |

Bộ kiểm: `kiem_nhom_khach_hang.js` (+2 phép). File: `routes/dashboard.js` (`pm2 restart`), `module.dashboard.js` (**9.87**), `index.html`.

---

## 44. Nghiệm thu — "Hệ số quy đổi (số cái trong 1 ri)" ở **Chỉ định sản xuất** BẮT BUỘC và phải KHÁC 1 (v9.88, CHƯA deploy, không cần migration)

Nguyen 21/11: *"Hệ số quy đổi (số cái trong 1 ri) thêm điều kiện bắt buộc phải nhập khác 1"* — *"ở chỉ định sản xuất"*.

**Vì sao 1 không phải giá trị hợp lệ.** Từ §40 (v9.85) ô này mang **một** nghĩa: SỐ CÁI TRONG 1 RI, và Đóng gói / Kho nhập quy đổi Ri → Cái bằng chính nó. Để 1 nghĩa là *"1 ri = 1 cái"* ⇒ ô Ri bị khoá, cả dây chuyền phải gõ tay số Cái — đúng cái lỗi §40 đi chữa. Mà 1 lại là **giá trị mặc định cũ** của cột, nên "1" gần như luôn là **chưa khai** chứ không phải đã khai.

**Luật chặn (một bảng, hai nơi cài — frontend chặn sớm, backend chặn thật):**

| Nhập | Kết quả |
|---|---|
| để trống | ❌ chặn — *"Chưa nhập… VD dải 3-7 có 5 size thì nhập 5."* |
| 0, số âm, chữ | ❌ chặn — *"phải là một số lớn hơn 0"* |
| **1** (kể cả "1.0", " 1 ") | ❌ chặn — *"KHÔNG được để 1… ô Ri sẽ bị khoá"* |
| 0 < n < 1 (vd 0,5) | ❌ chặn — *"phải LỚN HƠN 1"* |
| 2, 5, 11, 1,5 | ✅ cho qua |

**Màn hình:**
- Chỉ định sản xuất: ô **bỏ `value="1"`** (mặc định cũ chính là thứ làm ai cũng bấm Lưu mà không khai), placeholder *"Bắt buộc — VD: 5"*, nhãn có dấu `*` đỏ.
- Sửa lệnh: lệnh cũ hệ số ≤ 1 thì ô **để trống** (không hiện "1") + dòng đỏ *"Lệnh này chưa khai số cái trong 1 ri…"*.
- Câu hướng dẫn cũ *"Để 1 = ô Ri bị khoá, chỉ gõ được số Cái"* đã gỡ — nay 1 là giá trị bị từ chối.
- Báo lỗi xong thì **đưa con trỏ về đúng ô**.

🔴 **Hệ quả CỐ Ý, phải biết trước khi deploy:**
1. **Lệnh CŨ đang mang hệ số mặc định 1 sẽ không lưu được ở form Sửa** cho tới khi khai số cái/1 ri. Đó là đường **duy nhất** để chữa dữ liệu cũ, nhưng nghĩa là mở Sửa một lệnh cũ chỉ để đổi *deadline* cũng phải khai hệ số. Nếu không muốn vậy thì báo — gỡ chặn ở `PUT /orders/:maDH` là một dòng.
2. **Hàng bán theo CÁI, không chia ri** (nếu có) thì hệ số đúng **là 1** — luật mới sẽ chặn oan. Chưa gặp ca nào, nhưng đây là chỗ sẽ vỡ đầu tiên.
3. Ô hệ số ở **sổ cắt** điền sẵn theo lệnh khi lệnh không tách dải. Trước đây điền 1 (vô nghĩa, ai cũng gõ đè); nay điền một số **trông như đúng**. Hai số chỉ bằng nhau khi **1 lớp = 1 ri**; lệnh nào 1 lớp ra nhiều ri (bàn hệ số 10, dải 5 size ⇒ 2 ri/lớp) thì **phải sửa tay**. Tooltip của ô đã đổi để nói thẳng điều đó.

| Việc | Mong đợi |
|---|---|
| Chỉ định SX: để trống hệ số, bấm Lưu | Chặn, báo *"Chưa nhập…"*, con trỏ nhảy về ô |
| Chỉ định SX: gõ 1, bấm Lưu | Chặn, báo *"KHÔNG được để 1…"* |
| Chỉ định SX: gõ 5, bấm Lưu | Lưu bình thường |
| Sửa một lệnh cũ (hệ số đang 1) | Ô **trống** + dòng đỏ; bấm Lưu luôn thì bị chặn |
| Sửa lệnh đó, gõ 5, Lưu | Lưu được; vào Đóng gói / Kho nhập thì **ô Ri mở**, gõ 3 Ri ra 15 Cái |
| Gọi thẳng API `POST /api/qlsx/orders` với `heSoQuyDoi: 1` | HTTP **400** (không phải 401) kèm đúng câu trên |

Bộ kiểm: **`kiem_he_so_quy_doi_bat_buoc.js` (MỚI)** — cắt hàm `loiHeSoQuyDoi()` **thật** ra khỏi **cả hai** file rồi chạy trên cùng một bảng 17 ca, và bắt buộc hai nơi **cùng kết luận** từng ca. File: `routes/qlsx.js` (`pm2 restart`), `module.qlsx.js` (**9.88**), `index.html`. Không cần migration.

---

## 45. Nghiệm thu — BỐ CỤC 2 CỘT kiểu KiotViet cho phiếu BÁN HÀNG + NHẬP KHO (v9.89, CHƯA deploy, không cần migration)

Nguyen 23/11 kèm 2 ảnh màn KiotViet: *"thay đổi lại giao diện phiếu bán hàng và nhập kho hàng hóa"*. **Phạm vi đã chốt: chỉ bố cục 2 cột** — giữ nguyên luồng lưu, giữ cách thu tiền (phiếu thu riêng).

**Vì sao không làm POS đầy đủ.** `openPhieuBanHangForm` ~900 dòng trong `module.khohang.js`, `openForm` ~740 dòng trong `module.nhapkho.js`, và **24 bộ tự kiểm** bám vào id/class/payload của hai màn bằng so chuỗi. Làm POS (tab hoá đơn, thanh toán trong phiếu) = viết lại cả hai + sửa 24 bộ kiểm, trên màn mà `banhang.js` là **nơi duy nhất ghi `XuatCai`**. Đổi bố cục bằng cách **bọc thêm div + CSS** thì rủi ro gần như bằng 0.

**Thành quả:** dòng hàng chiếm hết bên trái; bên phải là thông tin phiếu + tổng tiền (+ nút Lưu ở phiếu bán hàng). Màn hẹp (điện thoại/máy tính bảng dọc) **tự xuống 1 cột** như cũ — `flex-wrap`, không media query.

| Màn | Trái | Phải |
|---|---|---|
| Phiếu bán hàng | bảng dòng hàng + nút "+ Thêm dòng" + "📷 Quét mã vạch" | ngày · khách · SĐT · địa chỉ · shop · NVKD · gửi mẫu · ghi chú · **TỔNG CỘNG → CK NPP → TỔNG TIỀN HÀNG → THUẾ GTGT → TỔNG SAU THUẾ → bằng chữ** · nút Lưu |
| Phiếu nhập kho | tích "Tạo thẻ kho" · danh mục cho mã mới · bảng dòng hàng | số phiếu · ngày nhập · loại nhập · nguồn · số/ngày hoá đơn · ghi chú · tổng tiền (nút Lưu giữ ở chân modal) |

**Thay đổi cấu trúc THẬT SỰ duy nhất:** chân phiếu bán hàng rời khỏi `<tbody>` (vì `<tr>` không đặt ngoài `<table>` được). Đã kiểm trước khi làm: `chanPhieuHtml()` **chỉ** `veDong()` dùng — bản in dựng HTML riêng nên **mẫu in Word không đụng**; và **không bộ kiểm nào** bám vào `.bh-chan` / `chanPhieuHtml` / `#bhTongHang`. Hàm `chanPhieuHtml()` bỏ hẳn (không để hàm chết sinh 2 chỗ cùng id); ba ô `#bhCKNPP`/`#bhVAT`/`#bhApNPP` nay nối sự kiện **một lần** thay vì mỗi lần vẽ lại bảng (trước là chồng handler).

| Việc | Mong đợi |
|---|---|
| Mở Lập phiếu bán hàng trên máy bàn | 2 cột; gõ số lượng → số bên phải nhảy ngay |
| Bấm "Áp 17%" | `#bhCKNPP` = 17, mọi dòng tiền tính lại — **chỉ chạy 1 lần** |
| Thêm/xóa dòng hàng | tổng bên phải đúng; xóa hết dòng thì hiện "Chưa có dòng nào" (không văng lỗi) |
| 📷 Quét mã vạch | +1 Ri như cũ |
| **In phiếu bán hàng** | **y hệt trước** — chân phiếu vẫn đủ 6 dòng |
| Sửa phiếu đã có | số liệu nạp đúng, lưu lại tồn kho tính lại như cũ |
| Mở trên điện thoại | tự về 1 cột, không tràn ngang |
| Nhập kho: đổi Loại nhập → Tồn đầu kỳ | ô Nguồn ở cột phải đổi theo, tiền không vào công nợ (v9.66 nguyên vẹn) |

Bộ kiểm: **`kiem_bo_cuc_phieu_2_cot.js` (MỚI)** — chủ yếu kiểm cái **KHÔNG được đổi**: liệt kê đủ 24 id + 12 class của phiếu bán hàng và 13 id của phiếu nhập kho, ràng `#bhQuet` vẫn đứng ngay sau `#bhThem`, và ràng chân phiếu đã rời **dứt điểm** (không còn `.bh-chan`, không còn neo cũ). File: `module.khohang.js` (**9.89**), `module.nhapkho.js` (**9.89**), **`css/style.css` (9.89 — quên bump là người dùng ăn CSS cũ, bố cục vỡ)**, `index.html`. Không đụng backend ⇒ không cần `pm2 restart` cho mục này.

---

## 45b. Nghiệm thu — phiếu BÁN HÀNG: 2 cột CỐ ĐỊNH, cuộn riêng, ẩn 2 trường, NHIỀU TAB hoá đơn (v9.91, CHƯA deploy, không cần migration)

Nguyen 23/11 (sau khi xem §45): *"Phiếu bán hàng phom nhập lúc nào cũng cố định 2 cột giống như kiotviet tôi đã gửi. Cột thông tin khách hàng giữ nguyên không xuống dưới bất kể độ phân giải nào. Tạm thời ẩn trường shop bán lẻ và nhân viên kinh doanh đi. 2 cột cuộn lên cuộn xuống riêng nhau. Thêm đc tab khác khi đang làm phiếu."*

**① 2 cột cố định + cuộn riêng.** Class mới `.phieu-2cot.co-dinh` (chỉ phiếu bán hàng dùng; **phiếu nhập kho giữ nguyên hành vi §45** — vẫn tự về 1 cột khi hẹp). `flex-wrap: nowrap`, cột phải ghim `flex: 0 0 340px`, mỗi cột `max-height: calc(100vh - 260px); overflow-y: auto`.
🔴 **Hệ quả CỐ Ý:** màn hẹp hơn ~820px sẽ **cuộn ngang**, không xếp chồng. Đó đúng là nghĩa của "không xuống dưới bất kể độ phân giải nào" — nếu dùng trên điện thoại thấy vướng thì bỏ chữ `co-dinh` ở một chỗ duy nhất trong `module.khohang.js`.

**② Ẩn Shop bán lẻ + NVKD.** Hai thẻ `select` đổi thành `input type=hidden`, **giữ nguyên `name` và giá trị**. Không xoá hẳn vì payload v7.24 gửi `undefined` khi thiếu trường — máy chủ hiểu là "giữ nguyên", nghe an toàn nhưng **giá trị điền sẵn cho phiếu MỚI** (shop của đơn lấy tại shop, NVKD từ Đi tuyến) sẽ mất trắng ⇒ doanh số NVKD hụt âm thầm. Dòng chữ nhắc "Đơn lấy tại shop X" vẫn hiện.

**③ Nhiều tab hoá đơn** — thanh `Hoá đơn 1 ✕ | Hoá đơn 2 ✕ | ＋` như KiotViet. Mỗi tab là **một lần gọi form đầy đủ**, giữ nguyên DOM, đổi tab chỉ ẩn/hiện ⇒ dòng đang nhập, ô đang gõ, đơn khách đã gắn đều còn nguyên. Lưu một tab = **chỉ đóng tab đó**, các tab khác vẫn đang nhập dở. Đóng tab cuối = đóng cửa sổ. Đóng tab còn dòng hàng thì hỏi trước.

🔴 **Không đụng gì tới lúc lưu**: mỗi tab gọi đúng API cũ, payload cũ. Không có "lưu hàng loạt", không gom phiếu, **không giữ nháp sau khi đóng cửa sổ**.

| Việc | Mong đợi |
|---|---|
| Mở Lập phiếu bán hàng | thanh tab "Hoá đơn 1" + nút ＋; 2 cột |
| Thu nhỏ cửa sổ trình duyệt hết cỡ | cột phải **vẫn ở bên phải**, xuất hiện thanh cuộn ngang |
| Cuộn bảng hàng bên trái | cột phải **đứng yên**, và ngược lại |
| Nhập dở Hoá đơn 1 → bấm ＋ → nhập Hoá đơn 2 → quay lại tab 1 | **dòng hàng của tab 1 còn nguyên**, tổng tiền đúng |
| Lưu Hoá đơn 2 | tab 2 đóng, in phiếu; **tab 1 vẫn còn** y nguyên |
| Đóng ✕ tab đang có dòng hàng | hỏi xác nhận |
| Đóng tab cuối cùng | cửa sổ đóng |
| Sửa một phiếu cũ | mở trong tab, vẫn ＋ thêm phiếu mới được |
| **Lưu phiếu từ đơn lấy tại shop** | ShopID + NVKD **vẫn được ghi** dù ô đã ẩn (kiểm trong CSDL) |
| **In phiếu** | y hệt trước |

Bộ kiểm: `kiem_bo_cuc_phieu_2_cot.js` **(bổ sung mục 7–9, chạy lại)** — ràng `.co-dinh` chỉ ở bán hàng, hidden còn đủ `name`, cả 3 chỗ mở phiếu đều qua khung tab, đổi tab là ẩn/hiện chứ không vẽ lại, và **không có `document.getElementById` trong form** (id trùng giữa các pane sẽ bắt nhầm). File: `module.khohang.js` (**9.91**), `css/style.css` (**9.91**), `index.html`. Không đụng backend.

---

## 45c. Nghiệm thu — phiếu BÁN HÀNG: gỡ chú thích, SĐT/Địa chỉ chỉ-đọc, "+ Khách mới" dùng form Danh mục, Ghi chú ghim đáy cột trái (v9.92, CHƯA deploy, không cần migration)

Nguyen 23/11 (kèm ảnh khoanh đỏ): *"bỏ hết dòng chú thích đi, chỗ khoang đỏ. Sđt và địa chỉ khi chọn khách mới hiện ra ko nhập, khách mới lưu danh mục đầy đủ trường như thêm ở danh mục (gọi luôn form nhập ở danh mục khách hàng). Ghi chú cho 1 hàng cuối cùng cố định ở bên cột chọn hàng hóa."*

**① Gỡ chú thích.** Hai dòng bị gỡ khỏi form: *"Công nợ nhóm theo TÊN KHÁCH…"* và dòng dài dưới ô **Gửi mẫu / cho khách mượn**. Nghiệp vụ **không đổi một ly** — nội dung đó vẫn nằm trong comment mã nguồn và ở §35/§27. **GIỮ** khối nhắc *"khách này đang giữ mẫu"* (`#bhNhacMauBox`): đó là cảnh báo theo dữ liệu thật, không phải chú thích tĩnh.

**② SĐT + Địa chỉ: chỉ-đọc, chỉ hiện khi đã có khách.** Gộp vào một khối `#bhKhachTT`, mặc định ẩn; chọn khách thì hiện và điền từ danh mục. Vẫn là `<input name="sdt">` / `<input name="diaChi">` (readonly) **chứ không đổi sang chữ thường** — đổi sang `<span>` là payload mất hai trường, phiếu in trống địa chỉ. Muốn sửa số/địa chỉ thì sửa ở **Danh mục › Khách hàng** (một nguồn, không lệch giữa các phiếu).

**③ "+ Khách mới" mở ĐÚNG form của Danh mục › Khách hàng.** Trước đây là hộp "thêm nhanh" riêng chỉ 4 ô, nên khách tạo từ phiếu bán hàng **thiếu** Tên viết hóa đơn, MST, địa chỉ/email hóa đơn, % CK ký gửi, Nhóm khách hàng. Nay `module.danhmuc.js` export `moFormKhachHang(tenGoiY, callback)`; thêm trường vào khai báo danh mục là phiếu bán hàng có ngay, không phải nhớ sửa hai nơi.
- `openForm` của Danh mục nhận thêm `opts.giaTriSan` (điền sẵn tên mà **vẫn là chế độ THÊM** — truyền `row` sẽ bật chế độ SỬA và gọi `apiPut` vào bản ghi chưa tồn tại) và `opts.sauKhiLuu` (**bắt buộc** thay `render(container, currentUser)`: gọi từ phân hệ khác thì hai biến đó là `null`).
- Giữ `themKhachNhanh()` làm **đường lùi** — PWA có thể còn cache `module.danhmuc.js` cũ; lúc đó nút vẫn phải bấm được chứ không "bấm không có gì xảy ra". Hàm này còn được **Lên đơn đặt hàng** dùng nên không xóa.

**④ Ghi chú xuống cột trái, ghim đáy.** `position: sticky; bottom: 0` trong cột trái — cuộn bảng hàng dài đến đâu vẫn thấy và gõ được. 🔴 Ô cũ bên cột phải **đã gỡ**: hai ô cùng `name="ghiChu"` thì FormData lấy ô đầu tiên, gõ vào ô kia là mất trắng (đúng lỗi v6.75). Bộ kiểm đếm và ràng **đúng một** ô.

| Việc | Mong đợi |
|---|---|
| Mở phiếu mới | không còn dòng chú thích nào ở cột phải; khối SĐT·Địa chỉ **chưa hiện** |
| Chọn một khách trong danh mục | khối SĐT·Địa chỉ hiện ra, điền sẵn, **gõ không được** |
| "+ Khách mới" | mở form **đầy đủ trường** y Danh mục › Khách hàng (có MST, Nhóm khách hàng…) |
| Lưu khách mới xong | tự chọn vào phiếu, SĐT·Địa chỉ hiện theo; **không** văng lỗi; vào Danh mục thấy đủ trường vừa khai |
| Bấm Hủy ở form khách mới | quay lại phiếu, không tạo gì |
| Cuộn bảng hàng dài | ô **Ghi chú vẫn dính đáy** cột trái |
| Gõ ghi chú rồi Lưu | ghi chú vào đúng phiếu (kiểm bản in) |
| Sửa phiếu cũ đã có SĐT/địa chỉ | khối hiện sẵn, lưu lại **không mất** sdt/diaChi |

Bộ kiểm: `kiem_bo_cuc_phieu_2_cot.js` **(bổ sung mục 10–12, chạy lại)**. File: `module.khohang.js` (**9.92**), **`module.danhmuc.js` (9.92)**, `css/style.css` (**9.92**), `index.html`. Không đụng backend.

---

## 46. Nghiệm thu — THỢ MAY TỰ GHI CÔNG ĐOẠN MAY CỦA MÌNH (v9.90, CHƯA deploy, cần migration_v907)

Nguyen 23/11: *"Công đoạn may phần cập nhật nhân viên và số lượng có thể cho nhân viên tự nhập khi phân quyền... hoặc nhân viên thuộc bộ phận may nhập công đoạn của mình. Khi nhân viên tự nhập thì **chỉ hiện ra chọn công đoạn và điền số lượng**. Để cả 2 cách cập nhật."* — chốt tiếp: *"chỉ cần thuộc bộ phận May, nhưng **chỉ nhìn thấy của mình** không thấy của người khác. Thêm tick quyền cho người khác như **tổ trưởng nhìn thấy hết** của mọi người."*

**Hai đường ghi, MỘT bảng `PhanCongMay`** — lương khoán may chỉ có một nguồn:

| Đường | Ở đâu | Ai | Ghi gì |
|---|---|---|---|
| ① Ghi hộ (cũ, **giữ nguyên**) | QLSX › Ghi tiến độ › May | quản lý có quyền QLSX/tiendo | chọn nhân viên + SL cho từng công đoạn |
| ② Tự ghi (**mới**) | MYPAY › Bảng lương của tôi, mục cuối | nhân viên **thuộc bộ phận "May"** | ngày · lệnh SX · công đoạn · số lượng |

**Phân quyền:**
- **Tự ghi: KHÔNG cần tick gì** — cứ hồ sơ nhân viên thuộc bộ phận `May` là thấy mục và ghi được. Máy chủ kiểm bộ phận, không kiểm chức năng.
- **Xem của mọi người: phải tick `MYPAY/congdoanmaytatca`** (migration_v907, `MacDinhCho = 0` ⇒ mặc định TẮT). Dùng `coQuyenChucNang()` — "không có dòng cấu hình = KHÔNG có quyền", ngược hẳn `requireChucNang`. Bắt buộc opt-in vì thấy số người khác = thấy lương khoán người khác.
- **Xem ≠ sửa:** tổ trưởng xem hết nhưng **không xóa được** dòng người khác; muốn sửa số của người khác vẫn phải vào QLSX › Ghi tiến độ (có dấu vết người cập nhật).

**Chốt an toàn:** `NhanVienID` **ép = người đang đăng nhập**, route POST **không hề đọc** `nhanVienId` từ body. Công đoạn phải thuộc **đúng lệnh đang chọn** (không kiểm thì gọi thẳng API là ghi số lệnh này vào đơn giá lệnh khác, lương sai âm thầm). Ghi/xóa đều đánh dấu bảng lương tháng đó tính lại.

| Việc | Mong đợi |
|---|---|
| Thợ may đăng nhập → Bảng lương của tôi | cuối trang có mục **"Công đoạn may của tôi"** + nút "＋ Ghi công đoạn may" |
| Bấm nút → chọn lệnh → chọn công đoạn → SL → Lưu | lưu xong bảng hiện dòng mới kèm đơn giá & thành tiền; **không có ô chọn nhân viên** |
| Ô chọn lệnh | chỉ lệnh **đã khai đơn giá công đoạn may**; gõ để lọc |
| Dòng vừa ghi | hiện luôn ở **QLSX › Ghi tiến độ › May** (cùng một bảng) và ở **Lương khoán may** của chính thợ đó |
| Thợ may khác đăng nhập | **KHÔNG thấy** dòng của người kia |
| Tick `MYPAY/congdoanmaytatca` cho tổ trưởng → đăng nhập lại | thấy **cả tổ**, có cột "Nhân viên", dòng của mình ghi "(bạn)"; **không có nút Xóa** ở dòng người khác |
| Nhân viên **không** thuộc bộ phận May | không thấy mục này; gọi thẳng API → **403** nói rõ *"Hồ sơ của bạn đang thuộc bộ phận ..."* |
| Tài khoản chưa gắn nhân viên | 403 nói rõ cần quản trị gán nhân viên |
| Quản lý vào QLSX › Ghi tiến độ › May | **y như cũ**, không mất gì |

🔴 **Hai điều phải kiểm NGAY SAU khi chạy migration** (file v907 có sẵn 2 câu SELECT ở cuối):
1. **Danh sách ai sẽ tự ghi được ngay** — mọi tài khoản gắn nhân viên bộ phận "May". Có tên lạ thì sửa bộ phận ở Nhân sự **trước** khi restart.
2. **Tên bộ phận phải đúng chữ "May"**. Nếu xưởng đặt "Tổ may" / "May 1" thì **không ai tự ghi được** — báo lại để đổi luật so khớp (đừng tự đổi tên bộ phận trong CSDL: tên đó còn dùng để lọc nhân viên Cắt/May ở nhiều màn).

Bộ kiểm: **`kiem_cong_doan_may_cua_toi.js` (MỚI)** — route POST **không được** chứa chữ `nhanVienId`; các route mới **không** gắn `requireChucNang`; `DELETE` chỉ xóa dòng của chính mình và quyền "xem hết" không mở đường xóa; **không** `toISOString()`; và **đúng hai** `INSERT INTO PhanCongMay` trong toàn file.

### 46b. 🔴 v9.93 — SỬA LỖI "thợ may vào không thấy gì" + đổi theo mô tả mới của Nguyen (23/11)

Nguyen sau khi deploy v9.90: *"Nhân viên bộ phận may vào nhưng không có phần tự cập nhật của mình. Nghĩa là mọi nhân viên bộ phận may khi có lệnh ở công đoạn may sẽ hiện ra đó và chọn công đoạn và nhập số lượng... Vẫn so sánh số lượng với tổng bàn cắt như hiện tại. Phần xem tất cả mọi người hiện theo kiểu click vào 1 lệnh ra danh sách mọi người làm lệnh đó."*

**🔴 Lỗi gốc là của tôi: v9.90 ẨN MỤC MÀ KHÔNG NÓI LÝ DO** (`if (!laBoPhanMay && !xemTatCa) return ''`). Thợ may mở ra thấy trống trơn, không cách nào biết là chưa liên kết nhân viên, sai tên bộ phận, hay file chưa copy — đúng cái lỗi dự án này đã ghi thành luật và tôi vẫn mắc.

| Sửa | Nội dung |
|---|---|
| **Luôn hiện mục** | Không ghi được thì **vẫn hiện tiêu đề** + câu lý do cụ thể từ máy chủ: *"chưa liên kết hồ sơ nhân viên"* / *"CHƯA KHAI BỘ PHẬN"* / *"đang thuộc bộ phận X"* |
| **Nới khớp tên bộ phận** | v9.90 bắt **bằng đúng** `'May'`. Nay khớp **theo từ**: "Tổ may", "May 1" đều chạy. 🔴 **Giữ dấu** — bỏ dấu thì "Máy" (cơ khí/bảo trì) thành "may" và cả tổ cơ khí ghi được vào lương khoán may. Bộ kiểm cấm `boDau` trong hàm này |
| **Lệnh tự hiện** | Bỏ ô gõ tìm. Bảng liệt kê lệnh **đang đứng ở công đoạn May** (`CongDoanHienTaiID`), mỗi dòng có **Tổng bàn cắt · Cả tổ đã may · Còn lại**, bấm **＋ Ghi phần của tôi** |
| **So với tổng bàn cắt** | Chặn ở **máy chủ** (409): tổng của **một công đoạn** (cả tổ) không vượt tổng SL cắt màu chính. Dùng `getCatMauList` — **đúng hàm** màn Ghi tiến độ dùng cho `slCatTongChinh`, không tự viết SUM khác. Cắt chưa ghi sổ (tổng 0) thì **không chặn** |
| **Xem tất cả theo LỆNH** | Nút **👥 Ai đã làm** trên từng dòng lệnh → bảng mọi người làm lệnh đó (tên · công đoạn · ngày · SL · tiền), kèm tổng bàn cắt. Vẫn đòi tick `MYPAY/congdoanmaytatca` (403 nếu không có) |
| **Form rút gọn hơn nữa** | Lệnh đã chọn từ bảng ⇒ form chỉ còn **công đoạn + số lượng** (+ ngày), đúng yêu cầu |

🔴 **Chạy `database\kiem_tra_tho_may_khong_thay_muc_v993.sql` (CHỈ ĐỌC) một lần** — cột `KetLuan` nói thẳng từng tài khoản vướng điều kiện nào, và phần C cho biết hiện **có lệnh nào đang ở công đoạn May** không (không có lệnh thì bảng rỗng, màn hình cũng nói ra).

| Việc | Mong đợi |
|---|---|
| Thợ may (bộ phận "May") mở Bảng lương của tôi | thấy mục + **bảng lệnh đang ở công đoạn May** |
| Không có lệnh nào ở công đoạn May | vẫn thấy mục, ghi *"Hiện không có lệnh nào đang ở công đoạn May"* |
| Nhân viên bộ phận khác mở | thấy mục + câu *"Hồ sơ của bạn đang thuộc bộ phận X…"* (KHÔNG còn trống trơn) |
| Tài khoản chưa gắn nhân viên | câu *"chưa được liên kết… nhờ quản trị"* |
| Bấm ＋ Ghi phần của tôi | form chỉ có công đoạn + SL; lưu xong bảng cập nhật "Cả tổ đã may" |
| Nhập SL vượt tổng bàn cắt | **chặn**, báo rõ đã ghi bao nhiêu / tổng cắt bao nhiêu |
| Bộ phận tên "Tổ may" | **vẫn ghi được** (v9.90 thì không) |
| Bộ phận tên "Máy" (cơ khí) | **KHÔNG** ghi được — đúng ý |
| Tổ trưởng có tick quyền → 👥 Ai đã làm | bảng mọi người làm lệnh đó |

File: `routes/qlsx.js` (`pm2 restart`), `module.mypay.js` (**9.93**), `index.html`, `database/migration_v907.sql` (vẫn cần, cho quyền xem tất cả), `database/kiem_tra_tho_may_khong_thay_muc_v993.sql` (chỉ đọc).

### 46c. 🔴 v9.94 — ĐỦ SỐ THEO BÀN CẮT THÌ TỰ CHUYỂN CÔNG ĐOẠN

Nguyen 23/11: *"Khi cập nhật số lượng và các công đoạn đã tạo đơn giá. Nếu đủ số lượng theo bàn cắt tự chuyển công đoạn."*

**Chuyển khi và chỉ khi đủ CẢ BỐN điều kiện:**

| | Điều kiện | Không đủ thì |
|---|---|---|
| ① | Lệnh **đang đứng** ở công đoạn May | giữ nguyên (không kéo con trỏ lệnh đã đi xa hơn — luật v5.48) |
| ② | Tổng bàn cắt **> 0** | chưa ghi sổ cắt thì không có mốc nào để gọi là "đủ" |
| ③ | Lệnh có khai **ít nhất một** công đoạn may trong bảng đơn giá | không khai thì không chuyển |
| ④ | **MỌI** công đoạn đã khai đơn giá đều có tổng SL ghi **≥ tổng bàn cắt** | còn một công đoạn thiếu là chưa chuyển |

Bộ kiểm ràng điều ④ dùng `every()` — dùng `some()` thì một công đoạn xong đã đẩy cả lệnh đi.

**🔴 Ba điều phải biết trước khi dùng:**

1. **Chuyển xong, lệnh biến mất khỏi danh sách của thợ may** (danh sách lọc theo `CongDoanHienTaiID`). Gate "vượt tổng bàn cắt" ở §46b chặn trước nên gõ nhầm 1000 thay vì 100 sẽ bị từ chối chứ không đẩy lệnh đi. Muốn kéo lại: quản lý ghi tiến độ công đoạn May như cũ.
2. **SL lũy kế theo màu**: đường "Gửi" của quản lý ghi kèm `TienDoChiTietMau` — số mà Đóng gói / Kho nhập / báo cáo đọc. Tự chuyển mà bỏ trống thì khâu sau thấy May = 0. Nên khi tự chuyển, hệ thống ghi luôn, lấy **đúng số cắt theo màu** (điều kiện ④ nói May đã làm đủ bằng tổng cắt). **Không tự chia tỉ lệ, không bịa số.** Và **chỉ ghi khi công đoạn May chưa có dòng nào** — quản lý đã nhập tay thì giữ của họ.
3. **Thông báo**: người của công đoạn sau được báo y như đường "Gửi". Lỗi gửi thông báo không làm hỏng việc đã ghi.

Màn hình **nói to** khi việc này xảy ra: *"✅ Lệnh X đã may đủ N theo bàn cắt — TỰ CHUYỂN sang công đoạn Y. Lệnh này không còn trong danh sách của bạn nữa."* (toast 12 giây). Ghi được mà chuyển hỏng cũng nói ra, kèm hướng dẫn báo tổ trưởng.

🔴 **Sửa kèm lỗi của chính v9.93**: tôi gọi `getCatMauList(pool, donHangId)` **thiếu `stageId`** ở 3 chỗ ⇒ số cắt sai/rỗng. Nay cả 3 dùng `getTongSLCatForOrder()` — hàm sẵn có, cũng chính là mốc mà gate "chưa đủ số" của Kho nhập / QC / Đóng gói đang dùng. Bộ kiểm cấm gọi `getCatMauList` thiếu tham số.

| Việc | Mong đợi |
|---|---|
| Lệnh có 3 công đoạn may, mới đủ 2 | **không** chuyển, lệnh vẫn trong danh sách |
| Ghi nốt công đoạn thứ 3 cho đủ | chuyển sang công đoạn sau + **toast nói rõ**; lệnh rời danh sách |
| Vào QLSX xem lệnh đó | con trỏ đã ở công đoạn sau; **May có SL theo màu** = số cắt theo màu |
| Lệnh chưa ghi sổ cắt | ghi bao nhiêu cũng **không** tự chuyển |
| Quản lý đã nhập tay SL theo màu ở May rồi | tự chuyển **không ghi đè** số của quản lý |
| Người của công đoạn sau | nhận được thông báo |

File: `routes/qlsx.js` (`pm2 restart`), `module.mypay.js` (**9.94**), `index.html`.

### 46d. 🔴 v9.95 — cảnh báo NGAY KHI GÕ · sửa số khi lệnh còn ở May · mọi thợ may xem được của nhau

Nguyen 23/11: *"Nếu số lượng quá bàn cắt theo từng công đoạn cảnh báo luôn khi người cuối cùng nhập không cho đi, khi chưa chuyển công đoạn mọi người vẫn có thể sửa số lượng đc. Người khác cùng bộ phận may nhìn được số lượng của người khác từng công đoạn."*

**① Cảnh báo ngay lúc gõ.** Ô chọn công đoạn hiện luôn *"còn N"*; gõ số đến đâu soát đến đó. Vượt ⇒ chữ đỏ **"⛔ VƯỢT TỔNG BÀN CẮT"** nói rõ công đoạn đó đã ghi bao nhiêu, còn bao nhiêu, và **khoá nút Lưu**. Vừa khít ⇒ chữ xanh *"vừa đủ, lưu xong có thể tự chuyển công đoạn"*. Máy chủ **vẫn chặn 409** — màn hình chỉ nói sớm, không thay gác cổng.

**② Sửa / xóa số lượng — ba cổng, thiếu một là từ chối:**

| | Điều kiện | Không qua thì |
|---|---|---|
| ① | Người gọi thuộc bộ phận May | 403 nói rõ bộ phận đang khai |
| ② | **Lệnh CÒN đứng ở công đoạn May** | 409: *"Lệnh X đã chuyển khỏi công đoạn May — nhờ tổ trưởng sửa ở QLSX › Ghi tiến độ"* |
| ③ | Dòng **của mình**, HOẶC mình là **tổ trưởng** (tick `MYPAY/congdoanmaytatca`) | 403: *"Dòng này là của <tên> — nhờ tổ trưởng sửa giúp"* |

🔴 Gate vượt-bàn-cắt khi **sửa** phải **trừ chính dòng đang sửa** ra khỏi tổng cũ — không thì sửa 50 → 60 bị tính thành 50 + 60 và chặn oan. Bộ kiểm ràng `AND ID <> @id`.
🔴 Sửa/xóa dòng **của người khác** luôn **ghi nhật ký** (console: ai sửa của ai, từ bao nhiêu sang bao nhiêu) — đây là số ăn vào lương khoán của họ.
Sửa xong cũng **xét tự chuyển công đoạn** y như lúc ghi mới (§46c).

**③ Mọi thợ may xem được của nhau.** Nút **👥 Ai đã làm** nay hiện cho **mọi** thợ may, không cần tick. Bảng **gom theo CÔNG ĐOẠN**, mỗi công đoạn một dòng tổng đối chiếu tổng bàn cắt: xanh *"đủ"*, vàng *"còn thiếu N"*, đỏ *"VƯỢT N"*. Tick `MYPAY/congdoanmaytatca` từ nay **chỉ còn một tác dụng**: cho phép **sửa/xóa** dòng của người khác.

Máy chủ trả cờ `suaDuoc` cho từng dòng — màn hình **không tự đoán luật**, chỉ vẽ theo cờ.

| Việc | Mong đợi |
|---|---|
| Công đoạn còn 20, gõ 25 | chữ đỏ ngay khi gõ + **nút Lưu xám**, không bấm được |
| Gõ lại 20 | chữ xanh *"vừa đủ"*, nút Lưu mở |
| Thợ A bấm 👥 Ai đã làm | thấy **cả tổ**, gom theo công đoạn, có dòng tổng/còn thiếu |
| Thợ A bấm Sửa ở dòng của thợ B | **không có nút Sửa** (chỉ xem) |
| Tổ trưởng bấm Sửa dòng thợ B | sửa được; log máy chủ ghi lại |
| Sửa dòng 50 → 60 khi công đoạn còn chỗ | **không** bị chặn oan |
| Lệnh đã chuyển sang khâu sau | mọi nút Sửa/Xóa biến mất + dòng chữ nói lý do |
| Sửa xong vừa đủ cả tổ | tự chuyển công đoạn + toast |

File: `routes/qlsx.js` (`pm2 restart`), `module.mypay.js` (**9.95**), `index.html`.

### 46e. 🔴 v9.96 — chỉ còn DANH SÁCH LỆNH · bấm thẳng ô SL để sửa · thêm mã rập + ảnh · popup hàng mẫu

Nguyen 23/11: *"Phần này chỉ hiện danh sách lệnh. Khi click vào lệnh hiện list danh sách các công đoạn và công nhân đã cập nhật, tổ trưởng kích vào ô sl của công nhân cần sửa để sửa số lượng. Công nhân bộ phận May vẫn chưa thấy danh sách lệnh thuộc công đoạn may"* + *"Thêm mã rập và hình ảnh"* + *"phiếu bán hàng: phần thông báo hàng mẫu đang ở khách làm popup nổi lên khi chọn khách đó"*.

**🔴 Vì sao thợ may vẫn chưa thấy danh sách lệnh — lỗi của tôi ở v9.93.** Tôi lọc **cứng** `CongDoanHienTaiID = MAY`. Nhưng v9.94 vừa thêm luật **tự chuyển** (may đủ là lệnh rời May ngay), và thực tế nhiều lệnh đã bị đẩy qua khâu sau trong khi thợ may vẫn còn phải ghi ⇒ danh sách rỗng, màn hình trông như hỏng. Nay lấy **rộng hơn**: mọi lệnh **đã khai đơn giá công đoạn may** và **chưa Hoàn thành**; lệnh đang đứng ở May gắn cờ **● Đang ở May** và **xếp lên đầu**, lệnh khác ghi rõ *đang ở khâu nào*. Nút **＋ Ghi phần của tôi** chỉ hiện ở lệnh đang ở May.

| Đổi | Nội dung |
|---|---|
| **Bỏ bảng theo tháng** | Mục công đoạn may giờ **chỉ còn danh sách lệnh**. Không mất gì: tổng lương khoán may tháng đã có mục **"Lương khoán may — Tháng X"** riêng ngay trên cùng màn — giữ hai bảng cùng nói một chuyện là thừa và sớm muộn lệch nhau |
| **Thêm cột** | **Ảnh** sản phẩm (dùng `COT_ANH_SAN_LUONG` — bản công thức ảnh lệnh dùng chung) + **Mã rập** (`maRapTheoDon`, một bản công thức hai nguồn) |
| **Sửa SL bằng cách bấm vào ô** | Ô SL nào sửa được thì gạch chân nét đứt, bấm vào biến thành ô nhập ngay tại chỗ. **Enter** hoặc rời ô = lưu, **Esc** = bỏ, số không đổi thì không gọi API. 🔴 **Không dùng `prompt()`** — trên máy tính bảng ở xưởng, prompt bật bàn phím che hết bảng |
| **Tổ trưởng chỉ-có-tick** | Người **không** thuộc bộ phận May nhưng có tick nay **cũng thấy danh sách lệnh** (trước chỉ thấy tiêu đề, dưới trống trơn). Cờ `choXem` chỉ nới cho route **đọc**; route **ghi** vẫn đòi đúng bộ phận May |

**Phiếu bán hàng — nhắc hàng mẫu thành popup.** Chọn khách đang giữ mẫu ⇒ **popup nổi lên** ngay. Ở khối khách hàng chỉ còn **một dòng tóm tắt bấm được** (*"⚠️ Khách này đang giữ N hàng mẫu chưa trả — bấm xem"*) để đóng popup rồi vẫn xem lại được. Popup **chỉ bật khi chọn khách** (và khi mở form đã có sẵn khách), **không** bật lại mỗi lần đổi mã hàng — nhảy popup liên tục lúc đang nhập thì không ai chịu được. `#bhNhacMauBox` **giữ nguyên id** vì bộ kiểm hàng mẫu khác bám vào.

| Việc | Mong đợi |
|---|---|
| Thợ may mở Bảng lương của tôi | thấy **danh sách lệnh** có Ảnh · Mã rập · Đang ở · Tổng bàn cắt · Đã may · Còn lại |
| Lệnh đã sang khâu sau | **vẫn hiện**, cột "Đang ở" ghi tên khâu đó, **không** có nút ＋ |
| Bấm 👥 Ai đã làm | list **theo công đoạn**, mỗi công đoạn có dòng tổng đối chiếu bàn cắt |
| Tổ trưởng bấm vào ô SL | ô thành input ngay tại chỗ; Enter lưu; Esc trả số cũ |
| Thợ thường bấm ô SL của người khác | **không bấm được** (không gạch chân) |
| Tổ trưởng không thuộc bộ phận May | **vẫn thấy** danh sách lệnh |
| Phiếu bán hàng: chọn khách đang giữ mẫu | **popup nổi lên**; đóng rồi còn dòng tóm tắt bấm xem lại |
| Đổi mã hàng trên phiếu | **không** bật lại popup |

File: `routes/qlsx.js` (`pm2 restart`), `module.mypay.js` (**9.96**), `module.khohang.js` (**9.96**), `index.html`.

### 46f. 🔴 v9.97 — so theo TỪNG CÔNG ĐOẠN (bỏ cột "Còn lại") · cột Ghi chú · nhiều công đoạn một lần

Nguyen 23/11 kèm ảnh: *"Không cần cột còn lại. Vì số lượng so từng công đoạn chứ không so cả lệnh... Thêm cột ghi chú. Chưa đủ hiện cột ghi chú ghi công đoạn nào thiếu bao nhiêu cái. 1 người có thể chọn được nhiều công đoạn trong 1 lần cập nhật, thêm dòng."*

**🔴 Lỗi của tôi ở v9.96, ảnh chỉ thẳng ra.** Cột *"Cả tổ đã may"* cộng **mọi công đoạn** lại rồi đem trừ tổng bàn cắt ⇒ lệnh 5 công đoạn hiện *"Còn lại −5964"*. Số đó vô nghĩa. Đúng ra **mỗi công đoạn so riêng với tổng bàn cắt** (gate 409 ở §46b vốn đã làm đúng — chỉ cái cột hiển thị là sai).

| Đổi | Nội dung |
|---|---|
| **Bỏ cột "Còn lại"** | Không có khái niệm "còn lại của cả lệnh" |
| **Cột "Đã may"** | Giữ nhưng ghi rõ dưới tiêu đề *(cộng mọi công đoạn)* — để không ai đem nó đi so nữa |
| **Thêm cột Ghi chú** | Chưa đủ: *"Thiếu: Tra cổ **120** · Vắt sổ **45**"*. Đủ: *"✔ Đủ cả N công đoạn"*. Chưa ghi sổ cắt: *"không có mốc để so"* |
| **Máy chủ** | Gom theo **(lệnh × công đoạn)**, trả `Thieu[]` + cờ `DuHet` |
| **Nhiều công đoạn một lần** | Form thành **nhiều dòng** (công đoạn + SL), nút **＋ Thêm công đoạn** / **✕** bỏ dòng. POST nhận mảng `dong[]`, vẫn nhận dạng 1 dòng cũ để bản JS trong cache không gãy |

🔴 **Chốt an toàn khi gửi nhiều dòng:** tách 100 thành 2 dòng 50 trên **cùng một công đoạn** phải bị chặn y như một dòng 100. Cả **máy chủ lẫn màn hình** đều **cộng dồn các dòng cùng công đoạn** trước khi so với tổng bàn cắt. Bộ kiểm ràng cả hai.

| Việc | Mong đợi |
|---|---|
| Lệnh 5 công đoạn, bàn cắt 498 | **không** còn cột "Còn lại"; Ghi chú ghi rõ công đoạn nào thiếu bao nhiêu |
| Một công đoạn đã đủ, bốn cái chưa | Ghi chú chỉ liệt kê **bốn cái chưa** |
| Đủ cả năm | *"✔ Đủ cả 5 công đoạn"* + lệnh **tự chuyển** công đoạn (§46c) |
| Form: thêm 3 dòng, 3 công đoạn khác nhau | lưu một lần ra **3 dòng** |
| Form: 2 dòng **cùng** công đoạn, 50 + 60, công đoạn còn 100 | **chặn** — 110 > 100, không lách được bằng cách tách dòng |
| Dòng chọn công đoạn mà bỏ trống SL | báo lỗi, không lưu nửa vời |

File: `routes/qlsx.js` (`pm2 restart`), `module.mypay.js` (**9.97**), `index.html`.

### 46g. v9.98 — cột "Đã may" liệt kê TỪNG công đoạn · ẩn lệnh đã may đủ

Nguyen 23/11: *"Cột đã may ghi rõ số lượng từng công đoạn, ko ghi tổng. Lệnh đã đủ qua công đoạn may không hiện ra nữa."*

- **Cột "Đã may"** bỏ con số tổng, liệt kê từng dòng: *Tra cổ: **498*** · *Vắt sổ: **350***… Công đoạn đã đủ tô **xanh**, chưa đủ tô **cam**. Số tổng cộng chéo các công đoạn chỉ gây hiểu nhầm — đó chính là gốc của lỗi "−5964" ở §46f.
- **Lệnh đã may đủ MỌI công đoạn: mặc định ẩn.**

🔴 **Một chốt tôi thêm, không nằm trong yêu cầu:** ẩn cứng thì **bít lối sửa**. Nút **👥 Ai đã làm** là đường **duy nhất** để sửa/xóa một dòng ghi thừa, mà nút đó nằm trên chính dòng lệnh — lệnh biến mất là hết cách sửa từ MYPAY. Nên có thêm ô tích **"Hiện cả N lệnh đã may đủ (chỉ cần khi phải sửa lại số đã ghi thừa)"**, mặc định **không** tích. Lọc hết sạch thì màn hình nói ra, không để bảng trống.

| Việc | Mong đợi |
|---|---|
| Lệnh 5 công đoạn | cột Đã may hiện **5 dòng**, mỗi dòng một công đoạn |
| Công đoạn đủ / chưa đủ | xanh / cam |
| Lệnh đã đủ mọi công đoạn | **không hiện** trong danh sách |
| Tích "Hiện cả lệnh đã đủ" | hiện lại, bấm 👥 sửa được (nếu lệnh còn ở công đoạn May) |
| Mọi lệnh đều đủ | *"Tất cả N lệnh đều đã may đủ mọi công đoạn"* — không để bảng trống |

File: `routes/qlsx.js` (`pm2 restart`), `module.mypay.js` (**9.98**), `index.html`.

### 46h. v9.99 — chấm công + công đoạn may tách thành CHỨC NĂNG RIÊNG (migration_v908)

Nguyen 23/11: *"Bảng lương của tôi đang hiện bảng chấm công trên 1 trang. Sửa thành 1 chức năng bảng chấm công trong bảng lương của tôi. Vẫn auto có khi tạo user."* → tiếp: *"Tách luôn công đoạn may thành chức năng riêng trong bảng lương của tôi."*

Trước: chấm công là **cột phải** (v9.69, §29) và công đoạn may là **mục cuối** (v9.90, §45) của cùng trang phiếu lương. Nay phân hệ **Bảng lương của tôi** có **ba mục menu**:

| Mục menu | Nội dung |
|---|---|
| **Bảng lương của tôi** | phiếu lương công nhật (một cột), khoán may, lương trải vải cắt, sản lượng theo lệnh |
| **Chấm công của tôi** | ngày · thứ · mã · giờ vào · giờ ra · công · TC · ghi chú |
| **Công đoạn may của tôi** | danh sách lệnh may + ＋ Ghi phần của tôi + 👥 Ai đã làm |

Ô **Kỳ lương** dùng chung: đổi tháng ở mục nào thì vẽ lại **đúng mục đó**, không nhảy về phiếu lương. Trang phiếu lương nay bớt **hai** lượt gọi API mỗi lần mở.

🔴 **"Vẫn auto có khi tạo user" nằm ở đúng một con số**: `migration_v908.sql` khai hai dòng `ChucNang` — `MYPAY/chamcongcuatoi` và `MYPAY/congdoanmaycuatoi` — đều **`MacDinhCho = 1`** (**tick sẵn**). Đây là điểm **khác hẳn** hai dòng MYPAY trước đó (`sanluongcuatoi` v895, `congdoanmaytatca` v907) vốn là `0` ("phải tick mới có"). Lý do: hai dòng kia là quyền **mở rộng phạm vi** (xem số của người khác); còn hai dòng mới là **của chính mình** (máy chủ lọc theo `Users.NhanVienID` của phiên) nên mặc định phải có. Hệ thống không chép quyền lúc tạo tài khoản — nó đọc `ISNULL(ChucNangPermissions.CanView, ISNULL(ChucNang.MacDinhCho, 1))`, nên đặt `1` là đủ cho **cả user cũ lẫn user mới**. Muốn giấu với một nhóm: bỏ tick ở *Ma trận phân quyền → Chức năng*.

⚠️ `congdoanmaycuatoi` **chỉ là cái menu**. Ai thật sự *ghi* được vẫn do máy chủ quyết theo **bộ phận "May"** (`chanNeuKhongPhaiThoMay()` trong `routes/qlsx.js`) — đúng chốt v9.90 *"chỉ cần thuộc bộ phận May, không phải tick gì"*. Người không thuộc bộ phận May mở mục này thấy **câu lý do của máy chủ**, không phải trang trắng.

Máy chủ gác **cùng một luật** với menu cho chấm công: `GET /api/payroll/chamcong/cuatoi` thêm `requireChucNang('MYPAY','chamcongcuatoi','view')`. Dùng `requireChucNang` chứ **không** `coQuyenChucNang`: thiếu dòng cấu hình = **cho qua**, nên chưa chạy migration cũng không ai mất chức năng.

| Việc | Mong đợi |
|---|---|
| Vào phân hệ **Bảng lương của tôi** | menu con có **3 mục** |
| Mục **Chấm công của tôi** | ô chọn kỳ + tiêu đề *"Chấm công của tôi — Tháng M/YYYY"* + bảng chấm công |
| Mục **Công đoạn may của tôi** | ô chọn kỳ + danh sách lệnh may (y như phần cũ ở cuối phiếu lương) |
| Thợ may ghi/sửa/xóa xong trong mục công đoạn may | **ở nguyên mục đó**, danh sách lệnh vẽ lại — **không** nhảy về phiếu lương |
| Đổi tháng khi đang ở một mục | vẽ lại đúng mục đó |
| Mục **Bảng lương của tôi** | **không còn** bảng chấm công ở cột phải, **không còn** mục công đoạn may ở cuối |
| **User mới tạo** (chưa cấu hình quyền gì) | **thấy ngay** cả hai mục mới |
| Nhân viên **không thuộc bộ phận May** mở mục công đoạn may | thấy câu lý do, không phải trang trắng |
| Bỏ tick một chức năng cho một nhóm → đăng nhập lại | mất mục đó trên menu (chấm công còn bị chặn 403 ở máy chủ) |
| Tài khoản **chưa gắn hồ sơ nhân viên** | mục vẫn hiện, nội dung nói rõ *"chưa được liên kết… chọn Liên kết nhân viên"* |

🔴 **Một chốt tôi thêm, không nằm trong yêu cầu — nhưng chính là điều kiện để "auto có" đúng nghĩa:** luật v9.59 trong `utils/loadUserContext.js` (gắn hồ sơ nhân viên ⇒ tự mở MYPAY, vì nhóm nào từng bấm Lưu ở Ma trận phân quyền là bị `MERGE CanView = 0` hàng loạt) trước đây **ghi cứng mỗi `MYPAY:luongcuatoi`**. Không thêm hai mục mới vào đó thì ba mục cùng tính chất lại xử sự khác nhau — và với công đoạn may thì hậu quả là **thợ may mất đường tự ghi ⇒ mất lương khoán, im lặng**, đúng loại thiệt hại mà luật v9.59 sinh ra để chặn. Nay là **danh sách trắng ba mục tự phục vụ**. ⛔ **Không** đưa `sanluongcuatoi` / `congdoanmaytatca` vào — đó là năng lực `MacDinhCho = 0`, tự mở là phá đúng ý nghĩa opt-in.

File: `database/migration_v908.sql` (**MỚI**, chạy TRƯỚC restart), `routes/payroll.js`, `utils/loadUserContext.js` (cả hai cần `pm2 restart`), `module.mypay.js` (**?v=10.00** — số cache key, bản phát hành vẫn gọi là v9.99), `index.html`. Bộ kiểm: `backend\utils\kiem_mypay_cham_cong_cua_toi.js` (mục 5 · 6 · 7), `kiem_cong_doan_may_cua_toi.js` (mục 8 đã sửa theo vị trí mới) và chạy lại `kiem_mypay_mac_dinh_theo_nhan_vien.js` (vì đụng `loadUserContext.js`).

### 46i. v10.01 — ô Số công nhập được số lẻ · chức năng "Ngày nghỉ theo năm" (migration_v909)

Nguyen 23/11: *"Các trường trong bảng này có thể nhập số bất kỳ. Số công đang chỉ nhập được 1 và 0.5, có thể nhập 0.7 0.8"* + *"Thêm chức năng xem ngày nghỉ phép của nhân viên trong 1 năm. Tổng cộng bao nhiêu ngày đã nghỉ."*

**(1) Ô nhập "Thêm / sửa 1 ngày" (Tính lương › Chấm công › bấm một nhân viên).** Bốn ô `Số công`, `Giờ TC thường / chủ nhật / lễ` đang để `step="0.5"` ⇒ **trình duyệt chặn** mọi số không chia hết cho 0,5: gõ `0.7` là báo không hợp lệ và không lưu được. Đổi sang `step="any"` + `min="0"`.

🔴 **Không cần migration:** cột trong CSDL vốn đã chịu được — `ChamCongNgay.SoCong DECIMAL(4,2)`, `GioTangCa* DECIMAL(5,2)`, và máy chủ đã nhận `sql.Decimal(4,2)`. Đây thuần túy là một thuộc tính HTML chặn nhầm. Nhập `0.75` cũng lưu đúng; `0.755` sẽ được CSDL làm tròn còn 2 chữ số.

**(2) Tab mới `Tính lương › Ngày nghỉ theo năm`** — một hàng một người:

| Cột | Nội dung |
|---|---|
| T1 … T12 | số ngày **phép** từng tháng |
| Tổng phép | cả năm |
| KL · TS · TN | không lương · thai sản · tai nạn (cả năm) |
| **TỔNG đã nghỉ** | cộng cả bốn loại |

Trên đầu có dòng tổng toàn công ty; bấm một hàng ra danh sách **từng ngày nghỉ** (ngày · loại · số ngày · nguồn · ghi chú).

🔴 **Hai quyết định tôi đã chốt, nói rõ để anh bác nếu không đúng ý:**

1. **Nguồn số là `ChamCongNgay`, KHÔNG phải `PhieuNghi`.** Giấy nghỉ chỉ là *một* trong các đường ghi — máy chấm công và sửa tay cũng đặt mã P/KL/TS/TN thẳng vào chấm công, và chính `ChamCongNgay` mới là bảng mà bảng lương đọc. Đếm theo `PhieuNghi` sẽ đẻ ra con số thứ hai lệch với phiếu lương.
2. **Hiện cả bốn loại nghỉ, không chỉ phép.** Anh hỏi "ngày nghỉ phép" nhưng kết bằng "tổng cộng bao nhiêu ngày đã nghỉ" — nghỉ không lương cũng là đã nghỉ. Nên cột **Phép** là cột chính (tô xanh), ba loại kia tách riêng, và có cột TỔNG. Muốn chỉ còn phép thì nói, bỏ ba cột là xong.

**Cách đếm dùng chung một định nghĩa với bảng lương** — `soNgayNghiCuaDong()` mới tách ra trong `utils/luongCongNhat.js`: `SoCong > 0` thì lấy chính nó (**giấy nửa ngày = 0,5**), không thì **trọn 1 ngày** (phiếu nghỉ cả ngày ghi `SoCong = 0`). `gomChamCong` nay gọi chính hàm đó thay vì viết lặp biểu thức ở hai nhánh, nên số trên tab này **khớp** với dòng "Ngày phép" trên phiếu lương. Câu SQL gộp là bản sao của hàm đó — sửa một bên phải sửa cả hai (đã ghi chú ngay tại hai chỗ).

| Việc | Mong đợi |
|---|---|
| Gõ `0.7` vào Số công rồi Lưu | lưu được, bảng hiện 0,7 |
| Gõ số âm | trình duyệt chặn |
| Tab **Ngày nghỉ theo năm**, chọn năm | bảng cả công ty, có dòng TỔNG ở chân |
| Người chưa nghỉ ngày nào | **vẫn có hàng**, các ô trống (0 cũng là câu trả lời) |
| Bấm một hàng | danh sách từng ngày nghỉ + tổng |
| Người **đã nghỉ việc** có ngày nghỉ trong năm | không lên bảng, nhưng có **băng cam** nói rõ bao nhiêu ngày bị bỏ ra |
| Đối chiếu với phiếu lương | "Tổng phép" cộng 12 tháng = tổng dòng "Ngày phép" các tháng |

### 46j. v10.02 — khối tiêu đề CỐ ĐỊNH khi cuộn · tách rõ phép / không phép / nghỉ CN

Nguyen 23/11: *"Cố định phần này. Bạn lưu vào bộ nhớ khi thêm cái gì đều cố định phần tiêu đề trở lên thành 1 khối khi cuộn trang."* + *"Ngày nghỉ theo năm khi click vào 1 người hiện rõ phép, ko phép, không phép sẽ tính theo máy kéo về không chấm công nếu ko có giấy nghỉ phép. Nếu bộ phận nghỉ CN thì tính nghỉ cn."*

**(1) LUẬT CHUNG — đã ghi vào bộ nhớ, áp cho MỌI màn hình thêm mới từ nay:** cụm **ô chọn kỳ + tiêu đề + dòng tổng + ô tìm** cố định thành **một khối** khi cuộn; chỉ phần dữ liệu cuộn. Cách làm: bọc `<div class="toolbar">` để dùng đúng cơ chế sẵn có (`common.js → capNhatThanhCongCuDinh` gắn `.sticky-bar`, đo `--bar-h`, rồi `table thead th` tự dính ngay dưới). ⛔ Không tự viết `position: sticky` (thanh và tiêu đề bảng sẽ dính cùng mốc, tiêu đề mất hút — đã vấp v6.48.2) và ⚠️ không bọc bảng trong `overflow:auto` (common.js sẽ reset `--bar-h = 0` cho div đó). Ô tìm do `themOTimTuDong` sinh ra nằm ngoài khối nên được **kéo vào** sau khi gọi.

**(2) Click một người → tách rõ từng loại.** Modal nay mở đầu bằng các ô số: **Phép · Không lương · Thai sản · Tai nạn · KHÔNG PHÉP · Nghỉ CN · TỔNG**, rồi danh sách ngày **trộn chung** cả ngày không phép và nghỉ CN, sắp theo ngày, mỗi loại một màu (không phép tô **đỏ**).

🔴 **"Không phép" KHÔNG phải luật mới — dùng đúng bộ đếm của bảng lương** (`dsNgayKhongPhep()`, v9.55): ngày **làm việc** (T2…T7, trừ lễ chung) nằm trong `[max(đầu tháng, ngày vào làm), min(cuối tháng, hôm nay)]` mà **không có một dòng chấm công nào** — `x / P / KL / TS / TN / LT` đều tính là "có dòng". Chạy 12 lần (mỗi tháng một lần) nên con số tháng nào cũng **khớp cột "Không phép" trên bảng lương tháng đó**.

🔴 **Chủ nhật:** `dsNgayKhongPhep` vốn đã loại CN, nên CN **không bao giờ** thành không phép. Người có hợp đồng tích **"bộ phận nghỉ CN"** (`HopDongLaoDong.ChuyenCanTinhCN = 0`, migration_v900) thì CN được đếm riêng thành **Nghỉ CN**; người làm cả CN (`= 1`, khối sản xuất) hiện **"—"** kèm chú thích. **Nghỉ CN KHÔNG cộng vào TỔNG** — đó là ngày nghỉ theo lịch của bộ phận, không phải ngày người đó nghỉ việc riêng. Hợp đồng đổi giữa năm thì lấy bản **hiệu lực mới nhất tính đến 31/12 năm đang xem**.

| Việc | Mong đợi |
|---|---|
| Cuộn bảng xuống | khối Năm + tiêu đề + dòng tổng + ô tìm **đứng yên**; dòng tiêu đề cột dính ngay dưới |
| Cuộn **ngang** (23 cột) | khối vẫn phủ kín, không hở dải trong suốt |
| Bấm một người | 7 ô số + danh sách ngày trộn phép / không phép / nghỉ CN |
| Một ngày T3 không có dòng chấm công, không giấy nghỉ | hiện **Nghỉ KHÔNG PHÉP** (đỏ) |
| Chủ nhật, người **bộ phận nghỉ CN** | hiện **Nghỉ chủ nhật**, không tính không phép |
| Chủ nhật, người **làm cả CN** | không hiện dòng nào; cột Nghỉ CN là "—" |
| Đối chiếu một tháng | "Không phép" tháng đó = cột Không phép trên bảng lương tháng đó |

File: `routes/payroll.js`, `utils/luongCongNhat.js` (`pm2 restart`), `module.payroll.js` (**?v=10.02**), `index.html`. **Không** có migration mới ở bước này.

File (v10.01): `database/migration_v909.sql` (**MỚI**, chạy TRƯỚC restart), `routes/payroll.js`, `utils/luongCongNhat.js` (cần `pm2 restart`), `module.payroll.js`, `index.html`. Bộ kiểm **MỚI**: `backend\utils\kiem_nghi_phep_theo_nam.js` (mục 1–6, có 5b/5c cho v10.02); chạy lại `kiem_luong_cong_nhat_v945.js` + `kiem_nghi_phep_le_chuyen_can.js` (vì đụng `luongCongNhat.js`).

### 46k. v10.03 — gộp 17 migration còn thiếu vào `CAI_DAT_DAY_DU.sql`

Nguyen 24/11: *"Viết file cài đặt đầy đủ các migration mới."*

`CAI_DAT_DAY_DU.sql` — file **duy nhất** dùng dựng hệ thống trên máy mới — đang dừng ở **migration_v891**, thiếu **17 file** (v892…v909). Cài máy mới bằng file đó sẽ thiếu: lịch nghỉ lễ + phiếu nghỉ, hợp đồng mua bán + ký điện tử, sản lượng theo lệnh, CTV thiết kế, chuyên cần bậc thang, hàng ký gửi, nhóm khách hàng, và hai chức năng MYPAY/PAYROLL vừa làm.

**Chạy một lệnh:**

```
node database\tao_file_cai_dat.js --thu     (xem trước, không ghi gì)
node database\tao_file_cai_dat.js           (ghi thật)
```

🔴 **Vì sao là script chứ không phải tôi chép tay vào file:** chép ~2.500 dòng SQL vào một file 11.900 dòng mà **không có cách biên dịch lại để đối chiếu** (sandbox chết từ 10/11) là cách chắc nhất để gài một lỗi âm thầm vào đúng cái file cứu hộ. Script đọc **thẳng byte** của từng file migration nên không có rủi ro sai chính tả, và lần sau thêm migration mới chỉ việc chạy lại — hết cảnh file cài đặt tụt hậu 17 bản.

Cách script làm, cố ý bảo thủ:

- **Chỉ nối thêm, không dựng lại từ đầu.** Thứ tự chạy đọc từ chính các dòng `[n/N] tên.sql` đang có — không đoán lại. Mọi dòng SQL cũ giữ nguyên byte, chỉ con số `[n/N]` được đánh lại.
- Phần nối thêm đặt **trước** khối `=== CAI DAT XONG ===` ở cuối file (nếu không, câu "cài đặt xong" in ra giữa chừng).
- Sao lưu bản cũ ra `CAI_DAT_DAY_DU.truoc_khi_gop.sql` trước khi ghi đè (đã thêm vào `.gitignore`).
- **Tự kiểm trên file vừa ghi** (đọc lại từ đĩa): đủ 141 mục · không mục nào lặp · số thứ tự liền mạch 1..141 · **nội dung từng migration có mặt nguyên văn** · không lẫn SQL sửa/xóa dữ liệu một lần. Sai một điều là báo đỏ và in luôn cách khôi phục.
- Chạy lại nhiều lần vô hại: file nào đã có thì báo "đã có sẵn, bỏ qua".

⛔ **`migration_v906.sql` CỐ Ý KHÔNG GỘP** — luật "số size của Ri" đã bỏ ngay trong ngày (v9.82→v9.88 chốt lại dùng `DonHangSanXuat.HeSoQuyDoi`); gộp vào là dựng lại cột đã chết trên máy mới. Script in ra dòng này mỗi lần chạy để không ai tưởng nó bị quên.

⛔ Thư mục `database/` có 171 file `.sql` nhưng phần lớn là **SQL sửa dữ liệu một lần** (`sua_*`, `xoa_*`, `tinh_lai_*`, `chan_doan_*`, `import_*`). Danh sách gộp là **danh sách trắng khai tay** trong script, **không quét bừa cả thư mục** — chạy nhầm một file `sua_*` lên máy mới là sửa dữ liệu không có thật.

File: `database/tao_file_cai_dat.js` (**MỚI**), `.gitignore`, và `database/CAI_DAT_DAY_DU.sql` (do script ghi — **chạy script xong mới commit**).

### 46l. v10.04 — phiếu bán hàng dùng hết màn rộng (1657×865)

Nguyen 24/11: *"phiếu bán hàng cho rộng hơn cho kích thước 1657x865"*

1657×865 là màn **rộng nhưng thấp**, nên phải xử lý hai chiều khác nhau — không chỉ "kéo cho to ra":

| Chiều | Trước | Nay |
|---|---|---|
| Ngang | `.modal` khoá **1240px** ⇒ bỏ phí hơn 400px, bảng hàng phải cuộn ngang trong khi màn còn chỗ | `min(1700px, 100vw − 24px)` ⇒ ở 1657px được **1633px** |
| Dọc | đệm backdrop 40px trên/dưới + chừa **260px** cho hai cột ⇒ bảng hàng chỉ còn ~600px | đệm **12px**, chừa **190px** ⇒ bảng hàng ~**675px** |
| Chia cột | trái co giãn · phải 340px | phần dư **dồn hết cho cột TRÁI**; cột phải chỉ 340 → **380px** |

Phần dư cố ý không chia đều: chỗ thiếu là **bảng hàng**, còn cột phải nới rộng quá thì nhãn và ô nhập xa nhau, đọc mỏi mắt chứ không lợi gì.

🔴 **Nới cho RIÊNG phiếu bán hàng, không nới `.modal` chung** — hơn 200 cửa sổ khác đang dựa vào mốc 1240px. Cách làm: gắn class `bh-rong` lên **backdrop** (không phải `.modal`), vì cần sửa cả phần đệm của backdrop (lớp cha) lẫn bề rộng modal (lớp con) mà CSS không chọn ngược lên cha được. `openModal()` trả về chính backdrop nên gắn được bằng một dòng.

⚠️ **Gắn ở CẢ HAI đường mở form**: `moPhieuBanHangNhieuTab` (nhiều hoá đơn) và `openPhieuBanHangForm` nhánh `!khung` (mở một phiếu lẻ). Thiếu một đường là cùng một form mà hai bề ngang khác nhau — bộ kiểm đếm đúng 2 chỗ.

| Việc | Mong đợi |
|---|---|
| Mở phiếu bán hàng trên màn 1657×865 | cửa sổ rộng ~1633px, gần sát mép |
| Bảng hàng | cao thêm ~75px so với trước, bớt phải cuộn |
| Cột thông tin khách (phải) | 380px, **vẫn không xuống dưới** (luật `.co-dinh` v9.91 giữ nguyên) |
| Mở **một phiếu lẻ** (không qua tab) | rộng y hệt chế độ nhiều tab |
| Mở cửa sổ khác (nhập kho, danh mục…) | **vẫn 1240px như cũ** |

### 46m. v10.05 — cột Màu bị bóp về 0 · phiếu rộng và cao hơn nữa

Nguyen 24/11 (kèm ảnh khoanh đỏ): *"Cột mầu ko hiện ra. Cho rộng theo tên hoặc xuống dòng. Phiếu cho cao và rộng hơn nữa"*

🔴 **Gốc lỗi cột Màu — không phải thiếu chỗ, mà là đặt sai loại ràng buộc.** `<th style="width:130px">` chỉ là **gợi ý mềm**: khi tổng bề ngang các cột vượt chỗ trống, trình duyệt bóp **ô nào co được nhất**. Mọi cột số đều chứa `<input>` có bề ngang px cứng nên không co được; riêng ô Màu chứa `<select style="width:100%">` — mà `100%` của một ô đang bị bóp thì tự nó co về gần 0. Đúng cái ảnh Nguyen gửi: cột Màu còn đúng chữ "N".

Sửa: đổi sang **`min-width`** = **sàn cứng**. Thiếu chỗ thì bảng **cuộn ngang** (`#bhDong` vốn đã có `overflow-x: auto`) chứ không bóp cột nào về 0.

Hai cách Nguyen đưa ra đều làm, vì mỗi cách giải quyết một nửa:

| Cách | Áp cho |
|---|---|
| **Rộng theo tên** | `min-width` tính từ **tên màu dài nhất** trong danh mục màu của phiếu, kẹp **130…260px** — cùng công thức với cột Mã hàng (v9.56). Đây là phần cứu **ô chọn**, vì `<select>` không xuống dòng được (hạn chế của trình duyệt). |
| **Xuống dòng** | `.bh-o-mau { white-space: normal; word-break: break-word }` — áp cho dòng chữ *"khách đặt: …"* dưới ô chọn, để tên dài không đòi nới cột thêm. |

**Rộng và cao hơn nữa** (nối tiếp §46l):

| | v10.04 | v10.05 |
|---|---|---|
| Bề ngang modal | `min(1700px, 100vw − 24px)` | **`100vw − 16px`** — bỏ hẳn trần 1700px |
| Đệm backdrop | 12px | **8px** |
| Chừa chiều dọc | 190px | **150px** |

⚠️ **Không rút dưới 150px nữa**: dưới mức đó chính `.modal` phải cuộn, sinh **hai thanh cuộn lồng nhau** — khó dùng hơn là được việc. Nếu vẫn thấy chật thì cách đúng là bỏ bớt thứ chiếm chỗ dọc (thanh tab, dòng tiêu đề), nói tôi làm.

| Việc | Mong đợi |
|---|---|
| Cột **Màu** | hiện đủ ô chọn, đọc được tên màu; mã có tên màu dài thì cột tự rộng tới 260px |
| Tên màu rất dài | xuống dòng, không đẩy bảng phình ngang |
| Tổng các cột vượt chỗ | bảng **cuộn ngang**, không cột nào bị bóp về 0 |
| Bề ngang phiếu ở 1657px | **~1641px** |
| Chiều cao bảng hàng | thêm ~40px so với v10.04 |

File: `frontend/css/style.css` (**?v=10.05**), `frontend/js/module.khohang.js` (**?v=10.05**), `index.html`. Bộ kiểm: `kiem_bo_cuc_phieu_2_cot.js` (mục 7b + **7c**).

File (v10.04): `frontend/css/style.css`, `frontend/js/module.khohang.js`, `index.html`. Không đụng backend, **không có migration**.

### 46n. v10.06 — cây vải CHƯA CÓ ĐƠN GIÁ: xuất Excel → điền → tải lên cập nhật lại

Nguyen 24/11: *"Rà soát các cây vải còn chưa có giá tiền để xuất ra excel xong cập nhật lại"*

**Đã có gì trước đó:** v8.76 (10/2026) có CLI `backend/utils/gia_vai_phukien_excel.js` + `database/kiem_tra_gia_thieu.sql`, PRD lúc đó chốt *"việc làm một lần, không đáng làm giao diện"*. File mẫu của CLI gom theo **loại vải** (một giá cho mọi màu), không phải từng cây. Yêu cầu lần này là **từng cây** và kế toán tự làm được, nên làm thành chức năng trên màn hình; **CLI giữ nguyên** (vẫn dùng khi muốn điền theo mã loại / mã vải). Bộ luật an toàn của v8.76 kế thừa nguyên: không ghi đè, chặn giá thấp, báo công nợ NCC, backup, transaction.

**Chỗ bấm:** Kho vải › **Nhập kho** › nút **💰 Cây chưa có giá** (cạnh ô tìm). Không tab mới, không dòng `ChucNang` mới — đi theo chức năng Nhập kho (`KHOVAI/nhap`): ai xem được Nhập kho thì xem/xuất được, ai **sửa** được phiếu nhập mới ghi được.

**Ba bước trong một cửa sổ:**

| Bước | Làm gì | Máy chủ |
|---|---|---|
| 1 | Danh sách cây chưa giá (lọc: tất cả / còn tồn / phiếu có NCC / phiếu không NCC) + **⬇️ Xuất Excel (theo lọc)** | `GET /api/khovai/cay/chuagia`, `/cay/chuagia/excel` |
| 2 | **⬆️ Tải file đã điền giá lên** → bản **xem trước**: sẽ ghi bao nhiêu, bỏ qua bao nhiêu (chưa điền / đã có giá / trùng), dòng lỗi, và 🔴 **công nợ NCC sẽ tăng bao nhiêu theo từng NCC** | `POST /cay/chuagia/xemtruoc` — chỉ đọc, không ghi |
| 3 | Bấm **Ghi giá cho N cây** → `confirm()` nhắc lại số tiền công nợ → ghi | `POST /cay/chuagia/ghi` — quyền SỬA Kho vải |

File Excel: mỗi dòng một cây, cột **"Đơn giá điền vào"** tô vàng để trống, cột **"Giá tính theo"** (đ/kg hay đ/m — theo `PhieuNhapVai.DonViTinhGia` của phiếu chứa cây), cột **"Giá gần nhất cùng mã vải"** để tham khảo, sheet "Huong dan". Khớp lại theo **Mã cây** (có cột ID cây đối chiếu — file bị xáo dòng thì báo, không ghi). Người dùng gửi lại **chính file đó** ở bước 3 — máy chủ không giữ trạng thái giữa hai bước.

🔴 **Luật ghi (utils/giaCayVaiExcel.js — bộ kiểm chạy thật từng luật):**

| Luật | Vì sao |
|---|---|
| Cây **đã có giá > 0 thì không ghi đè**, báo riêng | Q2 v8.76 Nguyen chốt; sửa giá đã chốt phải vào Sửa phiếu nhập |
| Giá **< 10.000** bị chặn, trừ khi tick "Cho phép giá dưới 10.000" | nghi gõ thiếu số 0 (CLI v8.76 cùng ngưỡng); vải lót rẻ theo mét thì tick |
| **Công nợ phải trả NCC tăng** = Σ(số lượng × giá) của cây thuộc phiếu **có NCC** — in theo từng NCC ở bản xem trước và trong `confirm()` | `congNoNCC()` đọc `VaiCay.DonGiaNhap` qua `bieuThucTienCay`; nợ phát sinh theo **ngày phiếu nhập**, không liên quan cây đã xuất hay chưa. Cây "(không gắn NCC)" (tồn đầu kỳ nhập bằng CLI) không đụng công nợ |
| Số lượng ở đơn vị tính giá = 0 (phiếu Mét mà cây không có mét…) ⇒ ghi vẫn ghi nhưng **cảnh báo** thành tiền 0 | cùng luật `laTienNghiNgo` v7.62 |
| Trước khi ghi: `backend/backup/gia_cay_truoc_khi_sua_<giờ>.json` + `hoan_tac_gia_cay_<giờ>.sql` | hoàn tác = chạy file .sql |
| Ghi trong **một transaction**, câu UPDATE kèm `AND ISNULL(DonGiaNhap,0) = 0` | cây vừa được ai đó điền tay giữa hai bước không bị đè; số "đã ghi" lệch với xem trước thì màn hình nói |
| **Không** đụng `PhiVanChuyenDonGia` | v9.36: phí là cột riêng, không bao giờ cộng vào `DonGiaNhap` |
| Nhật ký `pm2 logs`: `[v10.06] <ai> ĐIỀN GIÁ n cây … công nợ NCC tăng … hoàn tác: <file>` | số này đổi công nợ + giá thành |

**Hệ quả khi ghi (cố ý, phải biết trước):** (1) **Tổng tiền phiếu nhập** và **công nợ phải trả NCC** của phiếu đó tăng — kỳ theo ngày phiếu nhập, nên sổ công nợ các tháng cũ đổi theo; (2) **giá thành** các lệnh đã dùng cây đó tính lại theo giá mới (`tinhGiaThanh` đọc `DonGiaNhap + PhiVanChuyenDonGia` lúc xem); (3) giá trị tồn kho vải trong báo cáo tăng.

| Việc | Mong đợi |
|---|---|
| Nhập kho › 💰 Cây chưa có giá | cửa sổ: tóm tắt *N cây — X thuộc phiếu CÓ NCC, Y không NCC, Z còn tồn*, bảng ≤ 400 dòng đầu, khối tiêu đề + nút **đứng yên** khi cuộn |
| Đổi lọc | bảng + link Xuất Excel đổi theo |
| ⬇️ Xuất Excel | file `cay_vai_chua_gia_<lọc>_<ngày>.xlsx`, cột "Đơn giá điền vào" vàng, dòng 1 đóng băng, sheet "Huong dan" |
| Điền vài dòng, để trống phần còn lại, tải lên | xem trước: *Sẽ ghi n cây*, *Bỏ qua m dòng chưa điền*; dòng đã có giá → "Đã có giá …, không ghi đè"; nếu có cây thuộc phiếu có NCC → dòng đỏ **công nợ sẽ TĂNG …** theo từng NCC |
| Gõ 85 thay vì 85000 | dòng lỗi "quá thấp … nghi gõ thiếu số 0", không ghi dòng đó; tick "Cho phép giá dưới 10.000" rồi tải lại thì nhận |
| Tải file không có cột Mã cây | báo lỗi kèm **tiêu đề thật** thấy trong file |
| Bấm Ghi | `confirm()` nhắc số cây + số tiền công nợ tăng → *Đã cập nhật đơn giá cho n cây*, đường dẫn file hoàn tác; danh sách còn lại rút đúng n; tab Nhập kho vẽ lại, cột **Tổng tiền** của các phiếu liên quan tăng |
| Mở Công nợ NCC | nợ NCC tăng đúng số đã báo (cùng kỳ với ngày phiếu nhập) |
| Tải lại CHÍNH file đó lần nữa | mọi cây đã ghi → "Đã có giá …, không ghi đè"; nút Ghi không hiện vì 0 cây |
| Tài khoản chỉ có quyền xem Kho vải | xem + xuất + xem trước được; chỗ nút Ghi hiện chữ *"cần quyền SỬA Kho vải để ghi"* |

⚠️ **Điền theo mã loại / mã vải (một giá cho nhiều cây):** vẫn dùng CLI v8.76 trên máy chủ — chức năng này cố ý chỉ nhận theo từng cây để không áp nhầm giá hàng loạt.

File: `backend/utils/giaCayVaiExcel.js` (**MỚI**), `backend/routes/khovai.js` (4 route + multer bộ nhớ — **pm2 restart**), `frontend/js/module.khovai.js` (**?v=10.06**), `index.html`. **Không có migration.** Bộ kiểm: `backend/utils/kiem_cay_vai_chua_gia_excel.js` (**MỚI**, chạy thật phanLoai / vòng xuất→đọc / ghiGia với mssql giả).

### 46o. v10.07 — phiếu NHẬP KHO hàng hóa cùng kích thước phiếu bán hàng

Nguyen 24/11: *"Phiếu nhập hàng hóa cũng cho kích thước bằng phiếu bán hàng"*

Dùng lại **đúng class `bh-rong`** của phiếu bán hàng (v10.04/v10.05) gắn lên backdrop ở `openForm` của `module.nhapkho.js` — không đặt class mới, để hai phiếu không bao giờ lệch nhau khi sau này nới/thu một bên. Chỉ form **lập/sửa** nới rộng; cửa sổ **xem** phiếu giữ 1240px (bán hàng cũng vậy).

Khác bán hàng ở chiều dọc: phiếu nhập kho vẫn là bố cục 2 cột **thường** (tự về 1 cột khi hẹp — quyết định v9.89/v9.91, bộ kiểm khoá), nên không chia chiều cao theo cột mà cho **bảng dòng hàng** (`#nkfBang`) ăn phần dọc còn dư. Gốc của việc "cửa sổ to mà bảng vẫn bé": bảng ghim `max-height:340px` **ngay trong HTML** — inline thắng mọi rule CSS. Nay HTML không đặt nữa, CSS quyết: mặc định 340px, trong cửa sổ rộng `calc(100vh − 300px)` (300 = thanh kéo + tiêu đề + thanh mục + dòng danh mục + dòng gợi ý + nút Hủy/Lưu + đệm). Cột phải 340 → **380px** như bán hàng.

| Việc | Mong đợi |
|---|---|
| Nhập kho hàng hóa › Lập phiếu (màn 1657×865) | cửa sổ rộng ~1641px, sát mép như phiếu bán hàng |
| Bảng dòng hàng | cao ~565px (trước 340px), cuộn trong bảng khi dài hơn |
| Cột thông tin phiếu (phải) | 380px; màn hẹp vẫn **xuống dưới** như cũ (không đổi luật 2 cột thường) |
| Xem phiếu (nút Xem) | **vẫn 1240px** |
| Phiếu bán hàng | không đổi gì |

File: `frontend/js/module.nhapkho.js` (**?v=10.07**), `frontend/css/style.css` (**?v=10.07**), `index.html`. Không đụng backend, không migration. Bộ kiểm: `kiem_bo_cuc_phieu_2_cot.js` mục **7d**.

### 46p. 🔴 v10.08 — công đoạn SAU CẮT không được ghi quá sổ cắt của bàn đó

Nguyen 24/11: *"Thêm điều kiện các công đoạn sau công đoạn cắt không được nhập quá số lượng tổng sổ cắt của bàn đó."*

**Trước bản này là CẢNH BÁO, không phải điều kiện.** v8.74 chốt Q3 "cảnh báo thôi, vì ghi bù / hàng làm thêm là có thật" ⇒ `confirm('… Vẫn ghi?')`, bấm OK là số vượt vào thẳng CSDL. Và cảnh báo đó chỉ có ở **ba** công đoạn (Kho nhập v7.56 — bản chép riêng; QC + Đóng gói v8.74); **May / Là / Nhận gia công không kiểm gì**. Máy chủ thì không có lớp chặn nào. Nay đảo lại: **điều kiện cứng, chặn ở máy chủ**.

**Trần = "sổ cắt của bàn đó"** — tính y hệt con số ô *"Còn lại"* đang hiện trên màn hình (`slCatCuaDong`/`slCatCuaMau`):

| Lệnh | Trần của một dòng nhập |
|---|---|
| Không tách dải | SL đã cắt của **màu** đó |
| Tách **DẢI size** | `số lớp × hệ số của dải` — mỗi dải một trần riêng |
| Tách **MẪU** (in chó / in thỏ, cắt chung một bàn) | trần **GỘP THEO MÀU** = max các dải; SL đã ghi và SL đang nhập cũng gộp theo màu |

Cái cuối là bẫy v9.23 đã trả giá: so từng mẫu với trần chung 108 thì ghi 108 cho mẫu 1 và 108 cho mẫu 2 đều "không vượt", tổng 216 cái cho một bàn 108 cái mà hệ thống im lặng.

**"Đã ghi" so với cái gì** (chỗ đẻ ra lỗi *"còn lại −5964"* nếu gom sai):

| Trường hợp | Số đem so với trần |
|---|---|
| Công đoạn **cộng dồn** (KN/QC/DG) | đã ghi + lần này |
| Công đoạn **không cộng dồn** (May, Là…) — bản ghi mới thay luỹ kế cũ | chỉ lần này |
| **Sửa một đợt** (PUT) | đã ghi của các đợt KHÁC + số mới của đợt này |

⛔ Không bao giờ cộng SL của **nhiều công đoạn** rồi trừ tổng sổ cắt — trần là của **từng** công đoạn.

**Ba đường ghi đều phải qua gate** (thiếu một đường là "Gửi số nhỏ rồi Sửa thành số to" đi vòng được): `POST /orders/:maDH/tiendo` · `PUT …/ghinhanmay/:tienDoId` · `PUT …/ghinhandot/:ma/:tienDoId` (+ đường cũ `/ghinhankhonhap/:tienDoId`). Trả **409** kèm danh sách dòng vượt. Gate của POST đặt **trước lệnh INSERT đầu tiên** — chặn sau khi đã ghi là phải đi gỡ ra khỏi nhiều bảng.

**KHÔNG chặn khi:** công đoạn Cắt hoặc trước Cắt · lệnh **chưa ghi sổ cắt nào** (không có mốc để so — giữ đúng tiền lệ v7.57) · lần ghi không gửi số lượng theo màu (Giao/Nhận in thêu, Giao gia công…) · màu không có trong sổ cắt · sửa một đợt **không nằm trong số đang được tính** (sửa nó không đổi tổng nào).

| Việc | Mong đợi |
|---|---|
| Kho nhập: màu Đỏ cắt 108, đã nhập 100, gõ thêm 9 | **Chặn**: *"KHÔNG ghi được — vượt sổ cắt của bàn đó · Đỏ: nhập 9 / chỉ còn 8"*; máy chủ cũng chặn (409) nếu gọi thẳng API |
| Gõ thêm 8 (vừa đủ 108) | ghi bình thường |
| **May**: cắt 108, gõ 150 | **Chặn** (trước đây May không kiểm gì) |
| Lệnh tách dải: dải 8-12 trần 90 | dải 8-12 gõ 91 → chặn; dải 2-7 vẫn gõ tới 108 bình thường, không bị dải kia kéo theo |
| Lệnh tách **mẫu**: bàn 108, mẫu 1 ghi 108 rồi mẫu 2 ghi 108 | **Chặn** ở mẫu 2 (gộp theo màu = 216 > 108) |
| Sửa một đợt Kho nhập từ 50 → 50 | **không** bị chặn (đã trừ chính đợt đó ra) |
| Sửa đợt 50 → 500 | **Chặn** |
| Lệnh **chưa ghi sổ cắt** | không chặn gì, ghi như cũ |
| Công đoạn Kỹ thuật / Giao gia công / Giao-Nhận in thêu | không đụng tới |

⚠️ Hệ quả có thật phải biết: hàng **làm bù / làm thêm** nay **không ghi vượt được nữa** — phải ghi thêm sổ cắt cho bàn đó trước (câu báo lỗi nói đúng điều này). Nếu thực tế cần một lối thoát (ví dụ tick "cho phép vượt" dành riêng cho quản lý), nói tôi thêm — tôi cố ý **không** tự mở, vì mở là quay lại đúng cái cảnh báo bấm-OK-là-qua của v8.74.

#### 46p-2. Dọn số đã ghi vượt từ TRƯỚC (CLI `ra_soat_vuot_so_cat.js`)

Nguyen 24/11: *"Viết câu lệnh rà soát lại các lệnh mà có công đoạn nhập số lượng lớn hơn sổ cắt, điều chỉnh về theo số lượng sổ cắt. Nhất là công đoạn QC để tính lương."*

Gate §46p chỉ chặn **từ nay**; số đã vượt trước đó vẫn nằm trong CSDL. CLI đi dọn, chạy trong `backend`:

```
node utils/ra_soat_vuot_so_cat.js                 # XEM TRƯỚC, không ghi gì (mặc định)
node utils/ra_soat_vuot_so_cat.js --qc            # chỉ công đoạn QC (ăn vào lương)
node utils/ra_soat_vuot_so_cat.js --chi-tiet      # in từng đợt sẽ sửa (TienDoChiTietMau.ID, cũ → mới)
node utils/ra_soat_vuot_so_cat.js --lenh DH2609111
node utils/ra_soat_vuot_so_cat.js --ghi           # 🔴 GHI THẬT (backup + transaction)
```

| Nguyên tắc | Vì sao |
|---|---|
| Không `--ghi` ⇒ **tuyệt đối không đụng CSDL** | cùng khuôn với CLI v8.76 Nguyen đang dùng |
| Đo bằng **đúng hàm của phần mềm** (`routes/qlsx.js → __raSoat`) + `utils/tranSauCat.js` | viết lại bằng SQL là chép tay công thức sổ cắt (lọc cây chính, hệ số từng bàn, "đợt nào đang được tính") — đã sai 3 lần khi bị chép |
| **Chỉ giảm**, cắt phần thừa từ **đợt mới nhất lùi dần** | đợt mới nhất là lần gõ thừa gần nhất; chia tỉ lệ sẽ sửa cả những đợt đúng |
| ⛔ Lệnh tách **MẪU**: chỉ liệt kê, **không tự sửa** | trần là của cả màu, dùng chung giữa các mẫu ⇒ chia bớt mẫu nào là quyết định nghiệp vụ |
| Backup `.json` + `.sql` hoàn tác trước khi ghi; toàn bộ trong 1 transaction | sai thì chạy file `.sql` là về như cũ |
| `UPDATE … AND SoLuongLuyKe = @cu` | ai vừa sửa dòng đó giữa lúc xem trước và lúc ghi thì bỏ qua, không ghi đè số của họ; số lệch được báo ở cuối |

🔴 **Ảnh hưởng — đọc trước khi `--ghi`:** QC giảm ⇒ "SL hoàn thành", **giá thành và lương khoán đọc theo số đó sẽ đổi**; tháng lương **đã chốt** thì bản in cũ không tự sửa theo — dọn xong phải rà lại bảng lương các tháng liên quan. Đóng gói/Kho nhập chỉ đổi báo cáo sản lượng (Kho nhập của QLSX **không** ghi tồn kho — v6.91 — nên tồn kho không bị đụng). May: lương khoán may tính theo `PhanCongMay`, **không** bị CLI này đụng.

⏸ **Tôi chưa chạy gì cả** — đây là sửa dữ liệu không đảo ngược được bằng giao diện. Nguyen chạy bước xem trước, gửi tôi console, rồi `--ghi` khi đã xem số.

File: `backend/utils/tranSauCat.js` (**MỚI** — bộ tính thuần), `backend/utils/ra_soat_vuot_so_cat.js` (**MỚI** — CLI dọn dữ liệu cũ), `backend/routes/qlsx.js` (gate 3 đường ghi + `timTienDoMay` trả thêm StageID + export `__raSoat` — **pm2 restart**), `frontend/js/module.qlsx.js` (**?v=10.08**), `index.html`. **Không có migration.** Bộ kiểm: `kiem_tran_sau_cat.js` (**MỚI**, chạy thật bộ tính với dữ liệu giả, mục 7 khoá CLI) + `kiem_kho_nhap_nhieu_dot.js` mục 6 đã cập nhật theo chốt mới.

---

### 46q. v10.09 — danh sách lệnh SX: bấm số phiếu nhập kho để xem chi tiết

Nguyen 24/11: *"Danh sách lệnh sản xuất cột phiếu nhập kho, click vào phiếu nhập kho xem chi tiết."*

**Cột đã có sẵn từ v7.87** (`SoPhieuNhapKho` / `NgayNhapKho` trong `GET /orders`) — tôi suýt thêm một truy vấn thứ hai cho cùng con số, phát hiện kịp và **đã bỏ**, chỉ để lại ghi chú ở chỗ đó. Việc mới duy nhất là **cái popup**.

| Việc | Mong đợi |
|---|---|
| Vào QLSX › Lệnh sản xuất, tìm lệnh đã nhập kho | Ô *Phiếu nhập kho* hiện số phiếu dạng **link gạch chân** (lệnh chưa nhập kho vẫn để trống như cũ) |
| Bấm vào số phiếu | Popup *"Phiếu nhập kho của lệnh …"*: mỗi phiếu một khối — **số phiếu · ngày nhập · loại nhập · người lập · số dòng · tổng SL**, dưới là bảng mã hàng / tên hàng / màu / số lượng / đơn vị / ghi chú |
| Lệnh có **nhiều** phiếu (nhập làm nhiều đợt) | Hiện **tất cả**, phiếu mới nhất lên đầu, kèm dòng tổng cộng của cả lệnh so với *Tổng SL lệnh* |
| Phiếu **đã hủy** | Vẫn hiện, **gạch ngang** và **không** cộng vào tổng — ẩn đi thì người dùng thấy "đã lập phiếu" mà mở ra trống, không hiểu vì sao |
| Người tổ sản xuất mở popup | Thấy đủ số lượng, **không** thấy đơn giá / thành tiền |

🔴 **Hai luật đã theo:** route nằm trong **chính phân hệ QLSX** (`GET /orders/:maDH/phieunhapkho`, gác `requirePermission('QLSX','view')` + `requireChucNang('QLSX','orders')`) chứ không mượn route của phân hệ Kho (bài học v9.11); và route literal đặt **TRƯỚC** `/orders/:maDH` (bài học v5.59) — đặt sau thì Express coi `phieunhapkho` là `:maDH` và luôn trả *"Không tìm thấy đơn hàng"*. Truy vấn **cố ý không** `SELECT` `DonGia`/`ThanhTien`: lọc ở màn hình thì dữ liệu vẫn đi qua mạng, ai mở F12 là đọc được.

File: `backend/routes/qlsx.js` (route mới — **pm2 restart**), `frontend/js/module.qlsx.js` (**?v=10.09**), `index.html`. **Không có migration.**

---

### 46r. v10.10 — BẢNG LƯƠNG TỔNG HỢP cả công ty + file chuyển khoản mẫu Techcombank

Nguyen 24/11: *"Thêm bảng lương tổng hợp của cả công ty bỏ qua GC/in thêu, CTV thiết kế. Xuất ra file CK theo mẫu của Techcombank (tên người thụ hưởng không dấu)."*

Tab mới: **Tính lương › Lương tổng hợp**.

#### Gồm đúng BỐN khoản (Nguyen chốt 24/11)

| Cột | Lấy từ | Ghi chú |
|---|---|---|
| Lương công nhật | `BangLuongChiTiet.ThucLinh` của bảng lương tháng đó | **thực lĩnh** — đã trừ BH / thuế / tạm ứng, đã cộng điều chỉnh tay |
| Khoán may | đúng loader của tab *Lương khoán may* | tiền chưa trừ gì |
| Là / đóng gói | đúng loader của tab *Lương là / đóng gói* | tiền chưa trừ gì |
| Trải vải cắt | đúng loader của tab *Lương trải vải cắt* | tiền chưa trừ gì |
| **TỔNG PHẢI TRẢ** | cộng bốn cột trên | = số chuyển cho người lao động trong tháng |

⛔ **Không** gồm *Lương GC / In thêu* và *Lương CTV thiết kế*: hai khoản đó trả cho nhà gia công / nhà in / cộng tác viên — **không phải nhân viên công ty**; gộp vào file chuyển lương là chuyển nhầm đối tượng. Hai tab đó giữ nguyên, xem riêng.

🔴 **Không có cột "theo sản phẩm" (SL × đơn giá)** — Nguyen đề nghị rồi tự rút: *"tôi nhầm, vậy bỏ qua"*. Lý do kỹ thuật: thưởng sản phẩm **đã nằm trong cột Thưởng của lương công nhật** từ v9.67 (`thuongSanPham` trong `tinhBangLuongThang`) ⇒ cộng thêm một cột nữa là **trả gấp đôi**. Ai định thêm lại thì đọc dòng này trước.

Màn hình **không tự cộng con số nào** — mọi số do `loadLuongTongHop` trên máy chủ trả, dùng lại **đúng loader của từng tab** thay vì chép câu SQL thứ hai (bài học "ba màn chép tay ba câu SQL" làm báo cáo khai khống 640 triệu).

#### Nghiệm thu bảng

| Việc | Mong đợi |
|---|---|
| Mở tab, chọn kỳ lương | Khối *kỳ lương + 4 nút* **đứng yên khi cuộn**, dòng tiêu đề bảng dính ngay dưới; ô tìm nằm trong cùng khối |
| Tháng **chưa bấm "Tính lương"** công nhật | Băng đỏ: *"chưa tính bảng lương công nhật — cột Lương công nhật đang là 0 cho mọi người"*. Không im lặng trả 0 |
| Người chỉ có lương khoán, không có trong bảng công nhật | Vẫn hiện, số tài khoản đọc bù từ hồ sơ nhân sự |
| Người **không có khoản nào** trong tháng (cả 4 cột = 0) | **Không** liệt kê (tổ Cắt ai không có giờ công nào cũng rơi vào đây) — số người bị bỏ ghi ở chú thích cuối bảng |
| Người có tổng **âm** (tạm ứng nhiều hơn lương) | **Vẫn hiện**, tô nền hồng, ghi chú nói rõ — đây là việc phải xử lý |

#### File CK Techcombank — đúng 8 cột của mẫu

| Cột | Nội dung | Bẫy |
|---|---|---|
| A Reference number | *Số tham chiếu* — cấu hình (mẫu ghi `AX04`) | |
| B From Account | tài khoản chuyển tiền của công ty — cấu hình | ép **chuỗi** |
| C Amount (VND) | TỔNG PHẢI TRẢ, làm tròn đến đồng | kiểu **số**, không định dạng tiền tệ |
| D Beneficiary name | 🔴 **tên không dấu, chữ thường** | yêu cầu của Nguyen + của ngân hàng |
| E Beneficiary Account | số tài khoản người nhận | 🔴 ép **chuỗi** — số TK bắt đầu bằng `0` mà để kiểu số là **mất số 0 đầu** ⇒ sai tài khoản |
| F Description | *Diễn giải* — cấu hình; để trống = `T<tháng>`; dùng được `{thang}` `{nam}` | |
| G Beneficiary Bank code | mã ngân hàng hưởng 8 số | 🔴 ép **chuỗi** vì cùng lý do |
| H Beneficiary Bank name | tên ngân hàng hưởng | không bắt buộc |

🔴 **Dòng nào thiếu thông tin thì file tự nói ra** (bài học v9.32): ngay dưới bảng dữ liệu, trong **chính file**, có khối cảnh báo kèm lý do từng người. Ba lý do: **tổng ≤ 0** · **chưa khai số tài khoản** · **chưa khai mã ngân hàng**.

> ⚠️ **§46s (v10.11) đã đổi hai điểm của mục này:** phần mềm **không còn tự loại ai** khỏi file (người dùng tick ai thì xuất người đó), và **không còn chặn** khi thiếu cấu hình. Đọc §46s trước khi nghiệm thu.

⛔ **File CK cũ** (`/bangluong/ck`, mẫu ngân hàng khác, có cột Validation/Province/Branch) **giữ nguyên, không đè** — hai ngân hàng hai mẫu.

#### Phải khai trước khi xuất được file

1. Nút **⚙️ Cấu hình chuyển khoản**: *Số tham chiếu* + *Tài khoản chuyển tiền của công ty* (+ diễn giải, tùy chọn). Thiếu một trong hai thì **v10.11 vẫn xuất** (hai ô đó để trống, có cảnh báo trên màn + trong file) — v10.10 chặn hẳn, nay bỏ theo yêu cầu "không ràng buộc".
2. Nút **🏷️ Mã ngân hàng**: hồ sơ nhân viên chỉ có **tên** ngân hàng tự gõ ("MB", "Quân đội", "MBBank"), mẫu đòi **mã 8 số**. Khai một lần, dùng mãi; khớp theo tên đã chuẩn hoá (bỏ dấu, thường hoá, bỏ khoảng trắng/ký tự lạ) nên ba cách gõ trên khai một dòng là đủ.
   - Nhanh nhất: **📄 Đọc từ file CK cũ** → chọn chính file mẫu kế toán đang dùng → phần mềm đọc **đúng hai cột G + H** của file đó và điền sẵn, ghép theo viết tắt trong ngoặc (BIDV, VCB, MB…). **Chỉ điền sẵn, chưa lưu** — ghép nhầm ngân hàng là chuyển tiền sai nên bắt buộc có người nhìn rồi bấm **Lưu**.
   - ⛔ Migration **cố ý không nạp sẵn mã nào**: mã Citad là dữ liệu của ngân hàng, phần mềm không tự điền vào CSDL thật và không đoán.
   - Ngân hàng đang dùng trong hồ sơ mà chưa có mã được **thêm sẵn dòng trống** (nền vàng) kèm số nhân viên — đó chính là việc còn phải làm.

#### Nghiệm thu file

| Việc | Mong đợi |
|---|---|
| Bấm **🏦 File CK Techcombank** khi chưa khai cấu hình | Báo lỗi nói rõ thiếu *Số tham chiếu* / *Tài khoản chuyển tiền*, **không** tải file |
| Khai đủ rồi bấm lại | Tải `CK_Techcombank_T<tháng>_<năm>.xlsx`; mở ra: tiêu đề 8 cột y mẫu ở **dòng 1**, dữ liệu từ **dòng 2** |
| Mở cột E / G bằng Excel | Số tài khoản và mã ngân hàng **còn nguyên số 0 đầu** (ô căn trái, kiểu text) |
| Cột D | *"nguyen thi huong do"* — không dấu, chữ thường |
| Cuối file | Khối đỏ liệt kê người không chuyển khoản + lý do (nếu có) |
| Nút **⬇️ Xuất Excel** | File đối chiếu nội bộ (có cột Ghi chú/lý do) — **không phải** file gửi ngân hàng |

#### Quyền

Dòng `ChucNang` `PAYROLL/luongtonghop` với **`MacDinhCho = 1`** — ai đã được cấp phân hệ *Tính lương* thì thấy ngay sau khi chạy migration, khỏi đi tick thêm (đúng cách của `PAYROLL/nghiphepnam` v909). Vẫn phải có dòng này để còn chỗ **bỏ** tick cho người không được xem bảng tổng hợp.

File: `database/migration_v910.sql` (**MỚI** — bảng `DanhMucMaNganHang` + 3 cột CK trên `CauHinhLuong` + dòng `ChucNang`; chạy **TRƯỚC** pm2 restart), `backend/routes/payroll.js` (khối v10.10: `khoaNganHang` · `canhBaoCK` · `dongCKTechcombank` · `loadLuongTongHop` + 8 route — **pm2 restart**), `frontend/js/module.payroll.js` (**?v=10.11**), `index.html`. Bộ kiểm: `kiem_luong_tong_hop_ck.js` (**MỚI** — chạy thật các hàm thuần với dữ liệu giả: 8 cột đúng thứ tự, cột D không dấu, cột E/G giữ chuỗi, ba cảnh báo).

---

### 46s. 🔴 v10.11 — CHỌN NGƯỜI xuất file CK · nhóm *chuyển khoản / tiền mặt* · bổ sung thông tin tại chỗ

Nguyen 24/11, ngay sau khi xem v10.10: *"Xuất file CK chọn người xuất file chứ không xuất hết. Tạo được nhóm người kiểu trả lương tài khoản hay tiền mặt. Chọn người và bổ sung thông tin. **Không ràng buộc**."*

#### Đổi gì so với v10.10

| v10.10 | v10.11 |
|---|---|
| Xuất **tất cả** người đủ điều kiện | Mỗi dòng một **ô tick**; file CK xuất **đúng người đã tick** |
| Phần mềm **tự loại** 3 nhóm (tổng ≤ 0 · thiếu số TK · thiếu mã NH) | **Không loại ai.** Ba thứ đó thành **cảnh báo**; tick thì vẫn xuất, ô thiếu để trống |
| Thiếu cấu hình CK ⇒ **chặn 400**, không xuất | **Vẫn xuất**, hai ô để trống + cảnh báo trên màn và trong file |
| Không biết ai nhận tiền mặt | Cột **Hình thức** (Chuyển khoản / Tiền mặt / chưa khai) + bộ lọc + đặt **hàng loạt** |
| Thiếu số tài khoản ⇒ sang Nhân sự sửa rồi quay lại | Bấm ô **Số tài khoản** ngay trên dòng để bổ sung |

🔴 **Giả định tôi đang theo — anh bác nếu sai:** *"nhóm người"* = **một cột trên hồ sơ nhân viên** (`NhanVien.HinhThucTraLuong`: `CK` / `TM` / NULL), đặt được hàng loạt cho những người đang tick. Tôi **không** tạo bảng nhóm riêng vì mỗi người chỉ nhận lương theo một hình thức. Nếu anh cần nhiều nhóm tự đặt tên (*"CK Techcombank"*, *"CK Vietcombank"*, *"Tiền mặt tổ cắt"*…) thì nói, tôi đổi sang bảng nhóm — việc đó cần thêm một màn quản lý nhóm nên tôi không tự làm.

#### Nghiệm thu

| Việc | Mong đợi |
|---|---|
| Mở tab, chọn kỳ lương | Mỗi dòng có ô tick. **Tick sẵn**: mọi người **trừ** người ghi *Tiền mặt* và người có tổng ≤ 0. Dòng tóm tắt: *"Đã chọn n/N người — tổng x đ"*; nút hiện **File CK Techcombank (n)** |
| Bỏ tick vài người rồi bấm **File CK** | File chỉ có **đúng** những người còn tick; cuối file ghi *"Đã xuất n người · tổng x đ"* |
| Bấm **File CK** khi chưa tick ai | Báo *"Chưa tick người nào"*, không tải file |
| Tick một người **thiếu số tài khoản** rồi xuất | Hỏi một câu (liệt kê tên + lý do) → bấm OK là **vẫn xuất**: dòng đó có trong file, ô tài khoản **trống**, chữ **đỏ**, và được liệt kê ở cuối file |
| Chưa khai cấu hình CK, bấm xuất | Hỏi *"hai ô cột A/B sẽ TRỐNG — vẫn xuất?"* → OK là xuất. Không chặn |
| Gõ tìm "Hương" rồi bấm ô tick ở **tiêu đề** | Chỉ tick **những dòng đang nhìn thấy** (qua cả ô tìm lẫn bộ lọc hình thức), không tick cả 47 người |
| Lọc **Tiền mặt** | Chỉ hiện người nhóm đó; dòng tổng đổi tên thành **TỔNG ĐANG LỌC** để khỏi tưởng lọc chưa ăn |
| Tick 5 người → **👥 Hình thức trả lương** → *Tiền mặt* | Lưu vào hồ sơ nhân sự, bảng vẽ lại, 5 người đó hiện *Tiền mặt* (màu cam) và **bị bỏ tick** ở lần tải sau |
| Bấm **↩️ Bỏ, về "chưa khai"** | Gỡ được hình thức đã đặt — đường lùi khi lỡ đặt nhầm cả nhóm |
| Bấm ô **Số tài khoản** (hoặc chữ **(bổ sung)** đỏ) | Popup sửa **4 ô**: số tài khoản · ngân hàng · chi nhánh · hình thức. Lưu vào **hồ sơ nhân sự** nên tháng sau dùng lại |
| Đổi kỳ lương | Tick **đặt lại** theo gợi ý (giữ tick của kỳ cũ là chuyển nhầm người) |
| Đổi bộ lọc / vừa sửa thông tin | **Giữ nguyên** tick đang làm dở |

#### Ranh giới cố ý

- Popup bổ sung thông tin chỉ ghi **đúng 4 cột** chuyển lương. ⛔ Không đụng lương, bộ phận, trạng thái lao động — người làm lương không nên sửa được hợp đồng của người khác chỉ vì đang đứng ở màn này.
- ⛔ **Không kiểm định dạng số tài khoản** (không bắt toàn số, không bắt đủ n chữ số): vài ngân hàng có chữ/gạch trong số TK, chặn ở đây là lại không nhập được. Sai thì cột Ghi chú và file CK báo.
- `migration_v911` cố ý **không** `DEFAULT`, **không** `CHECK` — không ép ai phải khai hình thức.
- Chưa chạy `migration_v911` thì bảng **vẫn xem được** (cột Hình thức hiện *"— chưa khai"*); bấm đặt hình thức sẽ báo thẳng tên file migration thay vì im lặng.

File: `database/migration_v911.sql` (**MỚI** — `NhanVien.HinhThucTraLuong`; chạy **TRƯỚC** pm2 restart), `backend/routes/payroll.js` (**COPY LẠI** — bản v10.10 đã đổi: `canhBaoCK` thay `lyDoKhongCK`, thêm `tenHinhThuc`, `?ids=`, 2 route mới `/tonghop/hinhthuc` + `/tonghop/nhanvien/:id`), `frontend/js/module.payroll.js` (**COPY LẠI**, **?v=10.12**), `index.html`. Bộ kiểm: `kiem_luong_tong_hop_ck.js` (**COPY LẠI** — thêm mục 3b + mục 8).

---

### 46t. 🔴 v10.12 — bấm ô STK để khai **ĐỦ** một tài khoản nhận lương, lưu vào hồ sơ của họ

Nguyen 24/11: *"Cột STK nếu thiếu có thể click vào để bổ sung luôn và lưu vào danh mục của họ. **Lưu đủ các trường yêu cầu của tài khoản**."*

Việc "bấm vào để bổ sung" đã có ở §46s. v10.12 làm nốt vế **"đủ các trường"**: hồ sơ nhân viên tới trước bản này chỉ có **ba** ô ngân hàng (`SoTaiKhoanNH`, `TenNganHang`, `ChiNhanhNH`) — thiếu đúng những thứ ngân hàng đòi.

| Ô mới (`migration_v912`) | Vào đâu | Vì sao cần |
|---|---|---|
| **Tên chủ tài khoản** | **cột D** của file CK | 🔴 Nặng nhất. Tới nay cột D lấy `HoTen` bỏ dấu, nhưng tên trên **tài khoản** hay khác tên hồ sơ (đổi tên sau khi lấy chồng, tên gọi khác giấy tờ, nhận lương qua tài khoản người thân). **Sai tên là ngân hàng trả về dòng đó.** Để trống thì vẫn lấy `HoTen` như cũ |
| **Mã ngân hàng 8 số (riêng người này)** | **cột G** | Đè lên mã tra theo tên ngân hàng. Ai gõ tên ngân hàng lạ quá thì khai thẳng mã cho người đó, khỏi đi sửa danh mục |
| **Tỉnh / thành phố** | cột *Province* của mẫu CK **cũ** | Mẫu cũ (`/bangluong/ck`) có cột này và từ trước tới nay xuất ra **trống** vì không chỗ nào khai |

Popup đổi tên thành **"Tài khoản nhận lương"**, có đủ **7 ô**: tên chủ TK · số TK · ngân hàng · mã 8 số · chi nhánh · tỉnh/TP · hình thức trả lương. **Mỗi ô ghi rõ nó đi vào cột nào** của file CK, và có dòng **xem trước** *"Tên in vào file CK: nguyen thi huong do"* cập nhật ngay khi gõ — khỏi phải xuất file ra mới biết tên bị bỏ dấu thế nào.

#### Nghiệm thu

| Việc | Mong đợi |
|---|---|
| Bấm ô **Số tài khoản** của một dòng | Popup *"Tài khoản nhận lương — <tên>"* với 7 ô, điền sẵn những gì đã có |
| Gõ *"Trần Thị Bích Ngà"* vào **Tên chủ tài khoản** | Dòng xem trước đổi thành `tran thi bich nga` ngay lúc gõ |
| Lưu, xuất file CK | Cột D của dòng đó là `tran thi bich nga` (**không** phải tên trong hồ sơ) |
| Để trống Tên chủ tài khoản | Cột D vẫn là họ tên bỏ dấu như cũ — không ai phải đi khai lại 47 người |
| Khai **mã 8 số riêng** cho một người | Cột G lấy mã đó; bảng ghi *"mã …"*, nhãn trong popup nói mã đang tra ra từ đâu (danh mục hay khai riêng) |
| Tên chủ TK **khác** họ tên | Bảng hiện thêm dòng nhỏ *"TK: Trần Thị Bích Ngà"* dưới số tài khoản |
| Bấm **⬇️ Xuất Excel** | Có thêm cột *"Tên thụ hưởng (in vào file CK)"* và *"Chi nhánh"* để soát trước khi gửi ngân hàng |
| Chạy v911 mà **chưa** v912 (hoặc ngược lại) | Bảng **vẫn xem được**, vẫn lưu được phần cột đã có; ô nào chưa lưu được thì báo **thẳng tên file migration** còn thiếu |

#### Ghi chú kỹ thuật

- Thay try/catch hai câu SELECT của v10.11 bằng **dò cột có thật** (`cotCoThat()` đọc `INFORMATION_SCHEMA.COLUMNS`, nhớ trong phiên pm2). Danh sách cột là **hằng số trong mã** (`COT_NH_TUY_CHON`), không nhận từ người dùng, nên ghép vào SQL là an toàn. Nhờ vậy chạy v911 trước hay v912 trước đều không vỡ.
- Popup dùng `boDau()` **có sẵn trong common.js** (lọc theo **mã ký tự** 0x300–0x36F) — ⛔ không tự viết regex chứa ký tự dấu, vì file lưu lại bằng bảng mã khác là lớp dấu thành rác và hàm im lặng trả sai.
- ⛔ Vẫn **không** kiểm định dạng số tài khoản, vẫn **không** đụng lương / bộ phận / trạng thái lao động.

🔶 **Hai thứ tôi CỐ Ý chưa làm, anh bảo thì làm tiếp:** (1) form **Hồ sơ nhân sự** chưa có ba ô mới này — khai ở màn lương, hồ sơ nhân sự vẫn khai được ba ô cũ; (2) mẫu CK **cũ** `/bangluong/ck` vẫn lấy `HoTen` và vẫn để trống Province/Branch — nó đang chạy cho ngân hàng khác, tôi không tự đổi file đang dùng được.

File: `database/migration_v912.sql` (**MỚI** — 3 cột trên `NhanVien`; chạy **sau** v911, **TRƯỚC** pm2 restart), `backend/routes/payroll.js` (**COPY LẠI** — `cotCoThat` · `tenThuHuong` · ưu tiên mã riêng · Excel thêm 2 cột), `frontend/js/module.payroll.js` (**COPY LẠI**, **?v=10.12**), `index.html`. Bộ kiểm: `kiem_luong_tong_hop_ck.js` (**COPY LẠI** — thêm mục 9).

---

### 46u. 🔴 v10.13 — tiền "Chuyển thẳng" KHÔNG còn chui vào Quỹ tiền mặt

Nguyen 25/11: *"Phiếu thu tiền hình thức chuyển khoản thẳng không qua quỹ, nhưng hiện tại đang vào quỹ tiền mặt. Cái này cho vào quỹ tk chung hoặc quỹ ck thẳng."*

**Anh báo đúng — và đây là lỗi thật.** Hình thức **'Chuyển thẳng'** (v6.54: khách trả **thẳng** cho nhà cung cấp, hoặc trả hộ chi phí — tiền không hề vào két hay tài khoản nào của công ty) đang rơi hết vào **Quỹ tiền mặt**, vì điều kiện trong `congno.js` chỉ hỏi *"có phải 'Chuyển khoản' không"*:

```js
const laTM = h => String(h || '').trim() !== 'Chuyển khoản';   // 'Chuyển thẳng' lọt vào đây
```

🔴 **`baocao.js` đã vá chuyện này từ v7.94** (hàm `quaQuy`) **nhưng màn Sổ quỹ thì chưa** — lại đúng cái bẫy *"một công thức, nhiều màn chép tay"* đã làm báo cáo khai khống 640 triệu ở v9.86. Hai màn cùng nói về một đồng tiền mà ra hai con số.

#### Vì sao trước giờ không ai thấy

Cặp phiếu thu–chi của chuyển thẳng **triệt tiêu nhau** nên **số dư vẫn đúng**; chỉ hai cột *Tổng thu* / *Tổng chi* (và số phiếu) bị thổi phồng. **Nhưng** phiếu thu chuyển thẳng **mồ côi** — ghi khi CSDL chưa chạy `migration_v675` nên không sinh phiếu chi đi kèm — thì làm **số dư Quỹ tiền mặt SAI** đúng bằng khoản đó.

⚠️ **Hệ quả khi deploy: số trên màn Sổ quỹ sẽ KHÁC bản cũ** (cột Tổng thu/Tổng chi của Quỹ tiền mặt giảm; nếu có phiếu mồ côi thì cả số dư cũng đổi). Đó là số **đúng**, không phải lỗi mới — y như lần v7.94 đã làm với báo cáo tài chính.

#### Chọn phương án nào trong hai phương án anh nêu

⛔ **Không** gom vào *"quỹ tk chung"* (dòng *"Chuyển khoản (chưa gán tài khoản)"*): tiền chuyển thẳng **không nằm trong tài khoản ngân hàng nào** của công ty — gom vào đó là **khai khống số dư ngân hàng**, sai nặng hơn cái đang sai.

✅ Làm theo vế thứ hai: **dòng riêng "Chuyển thẳng (không qua quỹ)"**, mang cờ `khongVaoTong` nên **không cộng** vào *"Tổng tiền đang có"*. Giống hệt cách báo cáo tài chính đang làm, nên ba màn khớp nhau.

#### Nghiệm thu

| Việc | Mong đợi |
|---|---|
| Công nợ › **Sổ quỹ** | Thẻ **💵 Quỹ tiền mặt** không còn cộng tiền chuyển thẳng; *Tổng thu / Tổng chi* của nó giảm đúng bằng phần chuyển thẳng |
| Có phát sinh chuyển thẳng | Hiện thêm thẻ **↪️ Chuyển thẳng (không qua quỹ)** nền xám, ghi rõ *"khách trả thẳng cho nhà cung cấp — không vào két, không vào tài khoản"* |
| Dòng **TỔNG TIỀN ĐANG CÓ** | **Không** gồm dòng chuyển thẳng (cột Số dư của nó ghi *"không vào tổng"*) |
| Vế thu và vế chi của chuyển thẳng **lệch nhau** | Thẻ hiện *"⚠️ Lệch X đ — có phiếu thu chưa có phiếu chi đi kèm, cần rà lại"* |
| Bấm vào thẻ / dòng đó | Mở sổ chi tiết *"Chuyển thẳng — không qua quỹ"*, liệt kê từng phiếu, lọc được theo kỳ, **xuất Excel** được |
| Bấm **💵 Quỹ tiền mặt** | Sổ chi tiết **không còn** phiếu chuyển thẳng — khớp đúng con số trên thẻ |
| **Dashboard** → dải thẻ *"Tiền đang có (sổ quỹ)"* | Con số tổng **không** gồm tiền chuyển thẳng; thẻ của nó hiện riêng, nét đứt, ghi *"không cộng vào tiền đang có"* |
| Báo cáo tài chính mục A | Giữ nguyên như v7.94 — giờ **khớp** với Sổ quỹ |

#### Ghi chú kỹ thuật

- Hai hàm thuần `laChuyenThang()` + `laQuyTienMat()` đặt ở đầu `congno.js`, export qua `__kiemThu` để bộ kiểm chạy thật. Hình thức **rỗng / NULL / chữ lạ** vẫn tính là **tiền mặt** — không để đồng nào rơi ra ngoài mọi quỹ rồi biến mất khỏi "Tổng tiền đang có".
- `duLieuSoQuy()` (dùng **chung** cho màn xem và file Excel) được thêm `'ChuyenThang'` vào **danh sách trắng** — quên bước này thì `?quy=ChuyenThang` rơi vào nhánh mặc định và bấm ra… sổ quỹ tiền mặt (đúng bẫy đã mắc ở v8.72).
- **Không có migration** — chỉ sửa cách đọc, không đụng một dòng dữ liệu nào.

🔴 **Hai chỗ cộng tổng, không phải một.** Màn Sổ quỹ và dải thẻ *"Tiền đang có"* trên Dashboard **cùng** gọi `/api/congno/soquy` nhưng **mỗi bên tự cộng tổng** — sửa một bên thì bên kia vẫn thổi phồng. Đã sửa cả hai; bộ kiểm khoá cả hai (mục 6 + mục 7).

File: `backend/routes/congno.js` (`laChuyenThang`/`laQuyTienMat` · `tinhSoQuy` · `duLieuSoQuy` — **pm2 restart**), `frontend/js/module.congno.js` (**?v=10.13**), `frontend/js/module.dashboard.js` (**?v=10.13**), `index.html`. Bộ kiểm: `kiem_so_quy_chuyen_thang.js` (**MỚI** — chạy thật 2 hàm phân loại, khoá cả ba màn cùng một luật + cả hai chỗ cộng tổng). **Không có migration.**

---

### 46v. v10.14 — phiếu bán hàng trên ĐIỆN THOẠI: một cột + mỗi dòng hàng là một thẻ

Nguyen 26/11: *"Có thể thay đổi giao diện ở mobile phần lập phiếu bán hàng để hiển thị hết được các trường thông tin không."*

v9.91 chốt *"2 cột CỐ ĐỊNH, cột khách không xuống dưới bất kể độ phân giải"* và đã ghi sẵn lối thoát: *"nếu sau này thấy khó dùng trên điện thoại thì bỏ class co-dinh"*. Nay đúng lúc đó — nhưng **không gỡ class trong JS** (máy bàn vẫn phải 2 cột), mà **chặn bằng media query**: chỉ màn hẹp mới đổi.

**Vì sao ≤ 860px:** cột trái tối thiểu 460 + cột phải 340 + khe 14 ≈ 814px. Hẹp hơn là hai cột không thể cùng nằm ngang ⇒ phải cuộn ngang mới thấy hết. Máy tính bảng **ngang** (1024px) giữ nguyên 2 cột như cũ.

🔴 **Bảng dòng hàng 10 cột ≈ 940px** — trên điện thoại 390px là cuộn ngang gấp 2,4 lần, đúng cái anh gặp. Ở màn hẹp nó đổi sang **thẻ**: mỗi dòng hàng một ô vuông, mỗi trường một dòng có **nhãn** (lấy từ `data-nhan` mà `module.khohang.js` gắn vào từng `<td>`).

| Việc (mở trên điện thoại) | Mong đợi |
|---|---|
| Lập phiếu bán hàng | Cột **bảng hàng** nằm trên, cột **khách hàng + tổng tiền** nằm dưới — **không** còn cuộn ngang |
| Một dòng hàng | Một thẻ có viền, bên trong: *Dòng · Mã hàng · Màu · Số lượng · Quy đổi · Giá bán lẻ · % CK shop · Giá bán · Thành tiền*, mỗi trường một dòng kèm nhãn; ô chọn/ô nhập rộng hết dòng |
| Cuộn xuống cuối | Nút **Lưu** ghim ở đáy màn, không phải vuốt ngược lên |
| Ghi chú | Thôi ghim đáy (cột không còn tự cuộn) — nằm đúng cuối danh sách hàng |
| Mở trên máy bàn / tablet ngang | **Không đổi gì** so với v10.05 |

⚠️ Thêm cột mới vào bảng dòng hàng thì **nhớ gắn `data-nhan`**, không thì trên điện thoại ô đó không có tên. Bộ kiểm khoá đủ 9 nhãn.

---

### 46w. 🔴 v10.15 — quét mã vạch: máy tính bảng không đọc được, điện thoại lúc được lúc không

Nguyen 26/11: *"Phần quét mã vạch tôi đưa camera máy tính bảng nhưng không quét được, ở điện thoại thì cái quét được cái không."*

Camera **mở được** mà **không ra mã** là bài toán khác hẳn "không mở được camera". Bốn nguyên nhân thật, đã xử cả bốn:

| # | Nguyên nhân | Sửa |
|---|---|---|
| 1 | **Bộ giải mã**: thư viện mặc định dùng ZXing viết bằng JS — chậm, kén ảnh với mã vạch 1D | Bật **BarcodeDetector** có sẵn trong Chrome/Android/Edge (chạy bằng mã máy): `experimentalFeatures.useBarCodeDetectorIfSupported`. **Đây là thay đổi ăn tiền nhất**, nhất là trên máy tính bảng yếu |
| 2 | **Độ phân giải**: không xin gì thì trình duyệt hay trả 640×480; vạch trên tem nhỏ không đủ điểm ảnh | Xin `ideal 1920×1080` |
| 3 | **Lấy nét**: camera máy tính bảng hay nét cố định / nét xa | Xin `focusMode: continuous` |
| 4 | **Nhầm ống kính**: tablet có 2–3 camera, `environment` có thể rơi vào ống góc rộng (nét kém khi để gần) | Cho **chọn ống kính** và **nhớ** lựa chọn đó |

Thêm ba thứ cầm tay: **🔍 thanh phóng to**, **💡 đèn flash** (chỉ hiện khi thiết bị hỗ trợ thật — hỏi `getRunningTrackCapabilities`), và **⌨️ Nhập tay** (gõ dãy số in dưới mã vạch) làm lối thoát cuối.

⚠️ Một sửa nhỏ nhưng quan trọng: `facingMode` đổi từ chuỗi `'environment'` sang `{ ideal: 'environment' }`. Dạng chuỗi bị vài trình duyệt hiểu là **exact** ⇒ máy chỉ có camera trước thì **không mở được gì cả**; dạng `ideal` thì mở camera trước còn hơn không mở.

| Việc | Mong đợi |
|---|---|
| Quét trên máy tính bảng | Đọc được mã ở khoảng cách bình thường; nếu vẫn khó, kéo **🔍** phóng to hoặc đổi **ống kính** ở ô chọn ngay dưới khung camera |
| Tem in mờ / phòng tối | Bấm **💡 Đèn** (máy nào có đèn mới hiện nút) |
| Vẫn không đọc nổi | **⌨️ Nhập tay** — gõ số dưới mã vạch, vẫn cộng 1 Ri như quét |
| Đổi ống kính giữa chừng | Camera mở lại ngay trong cửa sổ đó, **không mất** các tem đã quét trên phiếu |
| Máy chỉ có camera trước | Vẫn mở được (trước đây có thể lỗi `OverconstrainedError`) |
| Mọi chỗ quét QR cũ (cây vải, xuất kho…) | Chạy như cũ, chỉ nhanh hơn — `continuous` / `quetLai` / `truocKhiDong` giữ nguyên |

🔴 **Nếu vẫn không mở được camera** thì khả năng cao là chuyện khác: trang phải chạy **https** (hoặc localhost) mới được cấp camera — phần mềm đã chặn sớm và báo đúng nguyên nhân từ v5.71. Máy tính bảng mới dùng lần đầu thường thiếu bước **cài rootCA.pem** (Bước 2.7 trong `HUONG_DAN_CAI_DAT.md`).

File: `frontend/js/common.js` (**?v=10.15** — `openQrScanner`), `frontend/css/style.css` (**?v=10.14**), `frontend/js/module.khohang.js` (**?v=10.14**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (**MỚI**). **Không có migration, không đụng backend** — không cần pm2 restart cho hai mục này (vẫn phải restart vì các mục khác trong đợt).

---

### 46x. 🔴 v10.16 — iPad: *"Safari không thể mở trang · Returned response is null"*

Nguyen 26/11 gửi ảnh chụp iPad: địa chỉ `192.168.1.66`, Safari báo

> Đã xảy ra lỗi: "FetchEvent.respondWith received an error: Returned response is null."

**Đây là lỗi của `frontend/sw.js`, không phải mạng / firewall / chứng chỉ.** Bản v5.67 viết:

```js
event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
```

`caches.match()` trả về **`undefined`** khi không có trong cache. `respondWith(Promise<undefined>)` là **vi phạm chuẩn** ⇒ WebKit dựng đúng màn hình lỗi trên. Chrome/Android báo nhẹ hơn nên lỗi nằm im nhiều tháng; iPad (và **mọi** trình duyệt trên iOS — đều chạy WebKit) mới lộ ra.

🔴 **Tác hại thật sự không phải cái câu khó hiểu, mà là nó CHE MẤT nguyên nhân gốc.** Thiết bị không gọi được tới máy chủ, lẽ ra phải thấy "không kết nối được" rồi đi kiểm mạng/cổng — thay vào đó thấy một câu về service worker và đi tìm sai hướng (chúng tôi đã mất một vòng đi kiểm firewall).

#### Ba thứ phải sửa, không phải một

| # | Sửa | Vì sao |
|---|---|---|
| 1 | Nhánh `catch` **luôn** trả về một `Response` thật | Không bao giờ trả `undefined`/`null` nữa |
| 2 | `caches.match(req, { ignoreSearch: true })` | Mọi file JS/CSS mang `?v=10.xx` và số đó **đổi mỗi lần deploy** — không bỏ qua phần `?…` thì cache coi như rỗng ngay sau khi bump, fallback vô dụng |
| 3 | Mất mạng + điều hướng trang ⇒ trả `/index.html` đã cache; không có thì trả **trang 503 nói rõ nguyên nhân** | `"/"` **không** tự khớp `"/index.html"`. Trang 503 in luôn địa chỉ đang gọi + nhắc kiểm Wi-Fi / **đúng cổng `:3443`** / IP máy chủ |

`CACHE_NAME` đổi `qlnoibo-shell-v2` → **v3** để `activate` dọn sạch cache của bản lỗi.

#### Nguyên nhân gốc trên iPad (suy ra từ chính tấm ảnh)

Thanh địa chỉ hiện `192.168.1.66` **không có `:3443`**. Service worker chỉ chạy trên secure context, và **origin gồm cả cổng** — nghĩa là iPad đang giữ một service worker đăng ký cho `https://192.168.1.66` (**cổng 443**), trong khi máy chủ nay nghe ở **3443**. Máy tính vào được vì gõ đủ `:3443`; iPad mở biểu tượng/tab cũ trỏ cổng 443 ⇒ không ai trả lời ⇒ SW trả `null` ⇒ màn hình lỗi.

#### Gỡ ngay trên iPad

1. *Cài đặt → Safari → Nâng cao → Dữ liệu trang web* → tìm `192.168.1.66` → **Xoá** (xoá luôn service worker hỏng).
2. Mở Safari, gõ **đủ**: `https://192.168.1.66:3443`.
3. Xoá biểu tượng PWA cũ ngoài màn hình chính rồi *Chia sẻ → Thêm vào MH chính* lại từ địa chỉ có `:3443`.

#### Nghiệm thu

| Việc | Mong đợi |
|---|---|
| iPad mở `https://192.168.1.66:3443` sau khi xoá dữ liệu trang | Vào được bình thường |
| Rút mạng rồi mở lại phần mềm | Hiện **trang đã lưu** (index.html trong cache), không còn câu lỗi service worker |
| Rút mạng, xoá cache, mở lại | Trang 503 *"Không nối được tới máy chủ"* in rõ địa chỉ + nhắc kiểm Wi-Fi/cổng/IP — **không** phải câu lỗi của trình duyệt |
| Có mạng | Luôn lấy bản mới từ máy chủ (network-first, không hiện tồn kho/đơn hàng cũ) |

File: `frontend/sw.js`. Bộ kiểm: `kiem_service_worker.js` (**MỚI** — nạp `sw.js` vào môi trường giả lập và **chạy thật** bộ xử lý `fetch` cho 6 tình huống; khẳng định không bao giờ trả `null`). **Không có migration, không đụng backend.**

---

### 46y. 🔴 v10.17 — *"Không mở được camera (không rõ loại lỗi)"* — lỗi do chính v10.15 gây ra

Nguyen 26/11 gửi ảnh chụp **máy tính** (Chrome, `https://192.168.1.66:3443`): bấm **📷 Quét mã vạch** ra toast đỏ *"Không mở được camera (không rõ loại lỗi). Kiểm tra quyền truy cập camera của trình duyệt."*

**Đây là hồi quy do v10.15.** Bản đó nhét ràng buộc nâng cao vào **tham số thứ nhất** của `qr.start()`:

```js
{ facingMode: { ideal: 'environment' }, width: {...}, height: {...}, advanced: [...] }
```

Tham số đó của html5-qrcode **không phải** `MediaTrackConstraints` tự do — thư viện tự kiểm và chỉ nhận: chuỗi `deviceId`, `{ deviceId: { exact } }`, hoặc `{ facingMode: 'user'|'environment' }`. Gặp `{ ideal: … }` hay khoá lạ là nó **`throw` một CHUỖI**, không phải `Error`.

🔴 **Hệ quả kép — và cái thứ hai mới tai hại:**
1. Camera không mở.
2. `err.name` và `err.message` đều `undefined` ⇒ phần mềm in *"không rõ loại lỗi"* và **không in gì thêm** — nuốt sạch manh mối, đẩy người đọc đi nghi quyền camera.

#### Sửa ba thứ

| # | Sửa |
|---|---|
| 1 | Tham số 1 trở lại dạng đơn giản: `deviceId` (chuỗi) hoặc `{ facingMode: 'environment' }` — đúng như bản v5.x vẫn chạy tốt |
| 2 | Ràng buộc nâng cao (1920×1080, `focusMode: continuous`, ống kính đã chọn) chuyển vào **`videoConstraints`** trong config thứ hai — chỗ được truyền thẳng xuống `getUserMedia`, nên `{ ideal }` và `advanced` đều hợp lệ |
| 3 | **Hai lần thử**: cấu hình đầy đủ hỏng ⇒ tự lùi về **cấu hình tối thiểu** rồi mới báo lỗi. Tính năng mới không được phép làm chết chức năng đang chạy |

Và chỗ báo lỗi nay in được **cả lỗi dạng chuỗi** (`typeof err === 'string'`), kèm lỗi của lần thử đầy đủ, cộng gợi ý dùng **máy quét cầm tay USB** khi máy không có camera.

| Việc | Mong đợi |
|---|---|
| Bấm **📷 Quét mã vạch** trên máy có camera | Camera mở bình thường (trước đó chết hẳn từ v10.15) |
| Máy **không** có camera | Vẫn báo lỗi, nhưng **in đúng câu thư viện/trình duyệt nói** + nhắc dùng máy quét USB — không còn "không rõ loại lỗi" trống trơn |
| Máy nuốt không nổi 1920×1080 | Tự lùi cấu hình tối thiểu, camera **vẫn mở** (xem `console` có dòng cảnh báo) |

⚠️ **Bài học ghi lại:** đợt v10.15 tôi thêm bốn cải tiến cùng lúc cho một API bên thứ ba mà **không có đường lùi** — một tham số sai là mất trắng chức năng. Từ nay mọi thay đổi với thư viện ngoài phải có nhánh lùi về cấu hình cũ.

File: `frontend/js/common.js` (**?v=10.17**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (mục 4 đã cập nhật). **Không migration, không đụng backend.**

---

### 46z. v10.18 — "Công đoạn may của tôi": cột Ghi chú mỗi công đoạn một dòng

Nguyen 26/11 (ảnh khoanh đỏ): *"Mỗi công đoạn 1 dòng như cột đã may"*.

Cột **Ghi chú** đang nối tất cả công đoạn còn thiếu bằng dấu `·` thành một đoạn văn — lệnh 17 công đoạn (như DH2611145 trong ảnh) thành một khối chữ không dò nổi, trong khi cột **Đã may** ngay bên cạnh đã xuống dòng từng công đoạn.

Nay dùng **đúng khuôn `<div>` của cột "Đã may"**: một dòng tiêu đề *"Còn thiếu:"* rồi mỗi công đoạn một dòng `tên: số`. Hai cột đọc ngang hàng nhau, dò mắt theo chiều dọc là thấy ngay công đoạn nào lệch.

File: `frontend/js/module.mypay.js` (**?v=10.18**), `index.html`. **Không migration, không đụng backend.**

---

### 46aa. 🔴 v10.19 — iPad: camera mở nhưng khung XÁM, ô chọn ghi "Camera trước"

Nguyen 26/11 gửi hai ảnh iPad: cửa sổ quét đã mở, thanh điều khiển v10.15 hiện đủ (ô chọn camera · 🔍 · 💡 Đèn · ⌨️ Nhập tay), địa chỉ đúng `192.168.1.66:3443` — **nhưng khung camera chỉ là mảng xám** và ô chọn ghi *"Camera trước"*.

Camera đang chạy là **camera trước** — nó úp lên trần nhà nên ra đúng mảng xám đó. Hai lỗi của bản v10.15, cả hai đều của tôi:

| # | Lỗi | Sửa |
|---|---|---|
| 1 | Ô chọn đánh `selected` theo **localStorage**. Chưa tự chọn lần nào ⇒ **không option nào** được chọn ⇒ trình duyệt hiện **option đầu danh sách** (iPad trả camera trước lên đầu). Người dùng tưởng đang chạy camera trước, mà chỉ cần chạm vào ô là **đổi sang camera trước thật** | Hỏi `getRunningTrackSettings()` xem track **đang chạy** là camera nào rồi đánh dấu đúng cái đó |
| 2 | `facingMode: 'environment'` chỉ là **mong muốn** — Safari/iPadOS có lúc vẫn trả camera trước | Phát hiện đang chạy camera trước **và** người dùng chưa từng tự chọn ⇒ **tự đổi sang ống kính có nhãn "sau/back/rear"**, đúng **một lần** (cờ `daTuDoiCam` chặn vòng lặp) |

Thêm nút **🔄 Đổi camera** — trên máy tính bảng bấm một nút dễ hơn mở ô chọn rồi dò nhãn. Lần tự đổi **không** ghi `localStorage` (để lần sau vẫn tự dò lại); chỉ khi người dùng **tự** chọn mới nhớ.

| Việc | Mong đợi |
|---|---|
| Mở quét trên iPad | Thấy hình **camera sau**, ô chọn ghi đúng tên camera đang chạy |
| Máy lỡ mở camera trước | Tự đổi sang camera sau sau ~1 giây, dòng trạng thái báo *"Đang đổi sang camera sau…"* |
| Bấm **🔄 Đổi camera** | Chuyển sang ống kính kế tiếp và **nhớ** lựa chọn đó |
| Đã từng chọn nhầm camera trước | Bấm 🔄 để chọn lại — lựa chọn mới ghi đè cái đã nhớ |

⚠️ Nếu sau khi đổi sang camera sau mà **vẫn** không đọc được mã: iPad/Safari **không có** BarcodeDetector nên chỉ còn ZXing-JS. Khi đó hướng tiếp theo là **máy quét cầm tay USB/Bluetooth** (bấm vào ô mã rồi quét — không cần camera, không cần https), hoặc chụp ảnh tem rồi giải mã từ ảnh.

File: `frontend/js/common.js` (**?v=10.19**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (mục 4 bổ sung). **Không migration, không đụng backend.**

> ⛔ **v10.20 đã GỠ toàn bộ phần chọn camera mô tả ở §46aa** (ô chọn, nút 🔄, tự đổi, nhớ lựa chọn). Giữ mục này làm hồ sơ lý do, đừng làm theo. Xem §46ab.

---

### 46ab. 🔴 v10.20 — Bỏ hết lựa chọn camera, chỉ dùng camera sau

Nguyen 26/11, sau v10.19: *"Vẫn lỗi như cũ. **Trắng tinh**. Bỏ hết lựa chọn nhiều camera đi, **chỉ dùng camera sau** thôi."*

**Nhận lỗi trước:** tôi làm chuyện này phức tạp dần qua ba bản — v10.15 thêm ô chọn ống kính + nhớ lựa chọn, v10.17 vá lỗi do chính v10.15 gây ra, v10.19 thêm tự đổi + nút đổi. Mỗi tầng là thêm một chỗ hỏng, mà màn hình người dùng vẫn trắng. Yêu cầu của Nguyen đúng hướng: **cắt hết**.

**Đã gỡ:** ô chọn camera · nút 🔄 Đổi camera · nhớ lựa chọn trong `localStorage` · tự đổi theo nhãn · `Html5Qrcode.getCameras()`. Thanh điều khiển nay chỉ còn 🔍 phóng to · 💡 Đèn · ⌨️ Nhập tay.

**Thay bằng BA BẬC, thử lần lượt, bậc sau đơn giản hơn bậc trước** — bậc cuối giống **hệt** bản v5.x đã chạy tốt nhiều tháng, nên dù hai bậc trên hỏng vì máy lạ thì vẫn mở được camera:

| Bậc | Xin gì | Dành cho |
|---|---|---|
| 1 | **ÉP** camera sau (`facingMode: { exact: 'environment' }`) + ảnh 1920×1080 | điện thoại / máy tính bảng |
| 2 | **ưu tiên** camera sau (`facingMode: 'environment'`), không ràng buộc gì thêm | máy Safari kén ràng buộc |
| 3 | camera nào cũng được (`'user'`) | laptop / máy bàn chỉ có webcam trước |

⛔ **Đã bỏ `advanced: [{ focusMode: 'continuous' }]`** — iOS/Safari không nhận, và đó là **nghi phạm số một** của màn hình "trắng tinh" (track mở được nhưng không ra khung hình).

**Hai lưới an toàn mới:**

1. `qr.start()` được bọc **try/catch** — html5-qrcode có thể `throw` **đồng bộ** (và ném **chuỗi**); khi đó không có Promise nào để `.catch`, lỗi bay thẳng ra ngoài và cửa sổ quét đứng im không báo gì.
2. 🔴 **Bắt "trắng tinh"**: `qr.start()` thành công mà khung vẫn trắng thì trước đây phần mềm **im lặng**. Nay sau 3,5 giây đọc `video.videoWidth` — còn 0 nghĩa là camera mở nhưng **không ra khung hình**, và nói thẳng ra màn hình kèm ba đường đi tiếp.

Thêm dòng trạng thái **📷 camera sau · 1920×1080** ngay trên thanh điều khiển — iPad không mở được console, đây là manh mối chẩn đoán duy nhất nhìn thấy được.

| Việc | Mong đợi |
|---|---|
| Mở quét trên iPad / điện thoại | Ra **camera sau** ngay, **không còn** ô chọn và nút 🔄 |
| Nhìn thanh điều khiển | Có dòng `📷 camera sau · <rộng>×<cao>` |
| Máy bàn chỉ có webcam trước | Vẫn mở được (lùi xuống bậc 3), không báo lỗi |
| Khung vẫn **trắng** sau ~3,5 giây | Hiện dòng đỏ: đóng app đang giữ camera → tải lại trang → nếu vẫn trắng thì dùng **máy quét cầm tay USB/Bluetooth** |
| Cả ba bậc cùng hỏng | Thông báo **liệt kê từng bậc đã thử và lỗi của nó** (không còn "không rõ loại lỗi" trống trơn) |

⚠️ Vẫn giữ nguyên cảnh báo đã nói ở §46aa: iPad/Safari **không có** BarcodeDetector nên chỉ còn ZXing-JS chạy bằng JS — chậm và kén ảnh với mã vạch 1D. Nếu có hình camera sau rõ nét mà **vẫn** không đọc ra mã, thì vấn đề không nằm ở camera nữa, và hướng chắc ăn là **máy quét cầm tay USB/Bluetooth** (cắm vào là gõ ra số như bàn phím — không cần camera, không cần https). Nói tôi, tôi thêm ô nhận mã cho máy quét.

File: `frontend/js/common.js` (**?v=10.20**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (mục 4 **viết lại**). **Không migration, không đụng backend.**

✅ **Nguyen xác nhận 26/11: đã quét được trên iPad** (ảnh: `📷 camera sau · 1920×1080`, quét ra `AD26ZLONG002`, hiện 4 màu để bấm).

---

### 46ac. v10.21 — Thu khung quét cho vừa màn hình iPad

Nguyen 26/11, ngay sau khi v10.20 chạy: *"điều chỉnh độ phân giải màn hình quét cho vừa màn hình iPad đang to quá."*

Trên ảnh anh gửi, khung xem trước cao gần hết màn — hàng nút **chọn màu** và phần tóm tắt bị đẩy xuống dưới, phải cuộn mới bấm được màu trong khi một tay đang cầm tem.

**Đã làm:** khung xem trước nay **không cao quá 40% chiều cao màn hình**. Cao hơn thì tự thu lại đúng tỉ lệ; máy nào khung đã vừa (điện thoại) thì **không đụng tới**. Xoay ngang/dọc máy là tính lại.

**Hai điều cố ý KHÔNG làm, vì làm là hỏng:**

| Không làm | Lý do |
|---|---|
| ⛔ Hạ độ phân giải camera xuống cho "nhẹ" | 1920×1080 **chính là** thứ giúp đọc được mã vạch nhỏ trên tem. 640×480 không đủ điểm ảnh cho một vạch — hạ xuống là quay lại đúng lỗi "camera mở mà không quét được". Ảnh vẫn lấy 1920×1080, chỉ **hiển thị** nhỏ đi |
| ⛔ Bóp riêng chiều cao thẻ video (hoặc dùng CSS `zoom`) | Thư viện cắt vùng giải mã theo tỉ lệ `độ phân giải ÷ cỡ hiển thị` so với vùng đã tính **lúc bắt đầu**. Bóp lệch tỉ lệ ⇒ khung viền một đằng, chỗ thật sự được giải mã một nẻo — đúng cái bẫy v5.7 từng vấp |

Cách dùng: thu **cả hộp** bằng `transform: scale()`. Số đo layout không đổi nên phép cắt của thư viện **y nguyên từng pixel**, mà video và khung viền thu nhỏ cùng nhau.

| Việc | Mong đợi |
|---|---|
| Mở quét trên iPad | Khung camera chỉ chiếm ~40% màn; **thấy ngay** hàng nút chọn màu và phần tóm tắt, không phải cuộn |
| Quét một tem | Vẫn đọc ra mã như v10.20 — **không chậm đi, không kém nhạy đi** |
| Mở quét trên điện thoại | Như cũ, khung không bị thu thêm |
| Xoay ngang iPad | Khung tự tính lại cho vừa |

File: `frontend/js/common.js` (**?v=10.21**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (mục 4 bổ sung). **Không migration, không đụng backend.**

> ⛔ **Trần 40% của v10.21 là SAI — xem §46ad.** Nguyen thử xong: khung bé quá, không quét được.

---

### 46ad. 🔴 v10.22 — Khung quét to gấp đôi · trả độ phân giải về nguyên bản của camera

Nguyen 26/11, sau khi thử v10.21: *"Để độ phân giải của camera theo nguyên của camera, khung quét để **to gấp đôi** hiện tại. Để như bây giờ **không quét được**."*

**Tôi sai ở đâu (v10.21):** tôi chặn khung theo **chiều cao** (40% màn hình). Cách đó chỉ an toàn khi ảnh camera **nằm ngang**. Trên iPad cầm **dọc**, camera trả ảnh **dọc** (~9:16) — chặn chiều cao kéo luôn **bề ngang** xuống còn khoảng **¼**. Khung quét mã vạch là một dải **ngang**, bề ngang teo lại thì không còn gì để ngắm tem vào. Đúng như anh thấy.

**Đã sửa:**

| | v10.21 | v10.22 |
|---|---|---|
| Trần chiều cao khung | 40% màn hình | **80% màn hình** (gấp đôi) |
| Độ phân giải camera | phần mềm xin `1920×1080` | **không xin gì — để camera dùng cỡ gốc của nó** |

Trần nay khai **đúng một chỗ** trong `common.js` (`const TRAN_CAO_KHUNG = 0.8`) — muốn to/nhỏ hơn chỉ đổi một số.

Dòng trạng thái dưới khung vẫn in **cỡ ảnh thật đang chạy** (`📷 camera sau · 1280×720` chẳng hạn). Sau khi deploy anh liếc dòng đó một lần: nếu máy tự chọn cỡ nhỏ (640×480) mà đọc mã vạch kém đi, nói tôi — khi đó mới cần xin cỡ lớn hơn, nhưng xin **thông minh** (ưu tiên, không ép).

💡 **Mẹo không tốn gì, nên thử trước:** **xoay iPad nằm ngang** rồi mở quét. Ảnh thành ngang ⇒ khung quét **rộng mà vẫn thấp** — vừa dễ ngắm tem, vừa không phải cuộn xuống bấm màu. Đây là cách duy nhất giải quyết được cả hai yêu cầu cùng lúc; cầm dọc thì khung rộng **bắt buộc** đi kèm khung cao.

| Việc | Mong đợi |
|---|---|
| Mở quét trên iPad cầm dọc | Khung to gấp đôi v10.21, canh tem được |
| Xoay iPad nằm ngang | Khung rộng, thấp — thấy luôn hàng nút chọn màu |
| Nhìn dòng dưới khung | `📷 camera sau · <cỡ thật camera cấp>` |
| Quét tem | Đọc ra mã như v10.20 |

File: `frontend/js/common.js` (**?v=10.22**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (mục 4 sửa 2 chỗ). **Không migration, không đụng backend.**

> ⛔ **v10.22 bị thay ngay bởi v10.23** — Nguyen chốt lại cả hai số. Chỉ copy bản v10.23, đừng copy v10.22.

---

### 46ae. v10.23 — Chốt: 1920×1080 · trần khung 60%

Nguyen 26/11: *"Điều chỉnh lại độ phân giải camera lên 1920×1080. Trần chiều cao khung giảm còn 60%."*

| | v10.21 | v10.22 | **v10.23 (chốt)** |
|---|---|---|---|
| Độ phân giải xin | 1920×1080 | không xin | **1920×1080** |
| Trần chiều cao khung | 40% | 80% | **60%** |

Xin độ phân giải theo kiểu **ưu tiên** (`ideal`), không ép — máy nào không có đúng cỡ đó thì trình duyệt tự chọn cỡ gần nhất, camera vẫn mở. Và xin qua `videoConstraints`, không phải tham số thứ nhất (nhét vào đó là thư viện ném lỗi, camera chết — lỗi v10.15).

Trần vẫn khai **đúng một dòng** trong `common.js`: `const TRAN_CAO_KHUNG = 0.6`.

| Việc | Mong đợi |
|---|---|
| Mở quét trên iPad | Khung chiếm ~60% chiều cao màn — nhỏ hơn v10.22, to hơn v10.21 |
| Dòng dưới khung | `📷 camera sau · 1920×1080` (hoặc cỡ gần nhất máy cấp được) |
| Quét tem | Đọc ra mã |

File: `frontend/js/common.js` (**?v=10.23**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js`. **Không migration, không đụng backend.**

> Bộ kiểm **không ghim cứng** con số 0.6 — chỉ bắt nó phải khai một chỗ và nằm trong khoảng 0.5–1.0. Anh đổi số sau này không làm đỏ bộ kiểm.

---

### 46af. v10.24 — Ô VUÔNG: khung hiển thị **cắt** thay vì **thu** · ô quét vuông quét được cả QR

Nguyen 26/11: *"Để phần hiển thị lên giữa màn hoặc làm ô vuông. Hiện tại kích thước ô quét là bao nhiêu"* → *"Làm ô vuông vì còn quét QR nữa."*

**Trả lời câu hỏi trước:** ô quét không phải số cố định, nó tính theo bề ngang khung video. Từ v10.24 phần mềm **in thẳng số thật** lên dòng dưới khung:

> `📷 camera sau · ảnh 1920×1080 · ô quét 602×602`

Khỏi phải suy từ công thức.

**Hai thay đổi:**

**1. Khung hiển thị: CẮT chứ không THU.** v10.21–10.23 thu nhỏ cả khung (`transform: scale`) — đúng về toán nhưng ảnh bé đi. Nay khung là một **ô vuông**, video **giữ nguyên cỡ**, chỉ bị cắt bớt trên/dưới và lấy phần **GIỮA**. Ảnh nét như cũ, chỉ mất phần trên/dưới vốn không dùng để quét.

⛔ **Không bao giờ cắt bề ngang.** Mã vạch nằm ngang — cắt hai bên là mất hai đầu vạch (bẫy v5.7). Nên cạnh ô vuông lấy theo **bề ngang**, và chỉ cắt theo chiều cao. Hệ quả: ảnh vốn đã **nằm ngang** (iPad xoay ngang, máy tính) thì khung **không** bị ép thành vuông — giữ nguyên, vì ép vuông ở đó là phải cắt ngang.

**2. Ô quét: VUÔNG, cạnh 86% bề ngang** — một công thức cho cả mã vạch lẫn QR.

| Bản | Ô quét | Vấn đề |
|---|---|---|
| v5.7 | vuông 70% cạnh **ngắn** | khung dọc ⇒ chỉ 70% bề ngang, **hẹp hơn mã vạch** ⇒ cụt hai đầu vạch |
| v9.50 | ngang 86% × 32% | đọc được mã vạch, **thấp quá cho QR** |
| **v10.24** | **vuông 86% bề ngang** | giữ nguyên bề ngang của v9.50 (không lặp lỗi v5.7) mà **cao hơn hẳn** ⇒ quét được **cả QR** |

Ô quét còn bị kẹp bởi cả hai cạnh khung video **và** trần chiều cao, nên không bao giờ lòi ra ngoài vùng nhìn thấy.

| Việc | Mong đợi |
|---|---|
| Mở quét trên iPad cầm dọc | Khung là **ô vuông**, hình nằm giữa, nét như trước |
| Nhìn dòng dưới khung | `📷 camera sau · ảnh 1920×1080 · ô quét <số>×<số>` |
| Quét **mã vạch** trên tem | Như v10.20 — bề ngang ô quét không đổi |
| Quét **mã QR** (cây vải) | Nay quét được ở màn này luôn |
| Xoay iPad nằm ngang | Khung giữ tỉ lệ ngang (không ép vuông) — đúng chủ đích |

File: `frontend/js/common.js` (**?v=10.24**), `index.html`. Bộ kiểm: `kiem_banhang_mobile_quet.js` (mục 4 sửa). **Không migration, không đụng backend.**

---

## 47. 🆕 v10.25 — CHAT NỘI BỘ THỜI GIAN THỰC

Nguyen 26/11/2026: chat 1-1 và chat nhóm bộ phận cho văn phòng / kho / xưởng, có đính kèm ảnh, gắn thẻ `#MaDon` / `#MaHang`, đẩy thông báo khi người nhận không mở phần mềm.

### 47.1 Hai chỗ tôi làm KHÁC yêu cầu — anh bác thì nói

**(a) Dùng SSE, không dùng socket.io.** Lý do, không phải sở thích:

| | socket.io | SSE (đã làm) |
|---|---|---|
| Cài đặt | `npm install socket.io` **trên máy chạy thật** | không cần gì |
| Gắn vào server | phải gắn vào **cả 3** listener (3000 / 80 / 3443). Thiếu một cái → vào bằng cổng đó không có chat mà **không báo lỗi gì** | không đụng tới cách tạo server |
| Rớt mạng | tự nối lại | tự nối lại (chuẩn trình duyệt) |
| Rủi ro | sửa `server.js` của hệ thống đang chạy, tôi **không thử được** | chỉ thêm 1 dòng `app.use`, có `try/catch` bọc |

Đánh đổi: mỗi tab mở chat giữ một kết nối HTTP. 50 người × 2 tab = 100 kết nối chờ — Node chịu thoải mái, và đã có **trần 6 tab/người** để một máy treo vòng lặp không làm cạn kết nối của cả công ty.

⚠️ Một điều kiện phải biết: trạng thái online nằm trong RAM của **một** tiến trình Node. Hiện pm2 chạy 1 tiến trình nên đúng. **Nếu sau này bật pm2 cluster, chat sẽ vỡ** (người ở tiến trình này không thấy người ở tiến trình kia) — lúc đó phải chuyển `chatBus.js` sang Redis hoặc bảng CSDL.

Muốn đổi về socket.io: chỉ phải viết lại `backend/utils/chatBus.js` + hàm `moDuong()` trong `frontend/js/chat.js`. **CSDL và toàn bộ giao diện giữ nguyên.**

**(b) File đính kèm KHÔNG để trong `/uploads`.** Thư mục `/uploads` của phần mềm là **công khai, không cần đăng nhập** (`server.js:174`) — ảnh hàng lỗi, phiếu kho, mẫu vải mà nằm trong đó thì ai có link cũng xem được, kể cả người ngoài. File chat nằm ở `backend/uploads/chat/` và chỉ ra qua `GET /api/chat/file/:ten`, có kiểm tra: **đã đăng nhập** VÀ **đang ở trong phòng chứa file đó**.

### 47.2 Những gì đã làm

| Phần | File | Nội dung |
|---|---|---|
| CSDL | `database/migration_v913.sql` | `ChatRooms` · `ChatMembers` · `ChatMessages` + index |
| Đường truyền | `backend/utils/chatBus.js` (MỚI) | SSE, đếm online, trần kết nối, nhịp tim 25s |
| API | `backend/routes/chat.js` (MỚI) | 13 route: phòng · danh bạ · tin nhắn · đã xem · đang gõ · đính kèm · stream |
| Gắn vào server | `backend/server.js` | 1 dòng `app.use('/api/chat', …)` bọc `try/catch` |
| Giao diện | `frontend/js/chat.js` (MỚI, **?v=10.25**) | bong bóng chat nổi, badge đỏ, tạo nhóm, đính kèm, thẻ #Mã |
| Nạp | `frontend/index.html` | thêm 1 dòng `<script>` |
| Tự kiểm | `backend/utils/kiem_chat_noi_bo.js` (MỚI) | 8 mục, chạy THẬT chatBus trong `vm` |

**Không cài thêm thư viện nào.** Web Push dùng lại đúng hạ tầng đã có (`utils/webpush.js`, bảng `PushSubscription`, listener trong `sw.js`).

### 47.3 Chống hai lỗi kinh điển của chat

1. **Hai phòng 1-1 song song.** Hai người cùng bấm chat với nhau trong cùng một giây → sinh ra hai phòng, về sau mỗi người nhắn vào một phòng và không ai thấy ai. Chặn bằng cột `KhoaCap` (`u7-u23`, id nhỏ trước) + **UNIQUE index**: người thua cuộc bắt lỗi 2601/2627 rồi dùng phòng của người thắng — với người dùng thì **không có gì xảy ra cả**.
2. **Thu hồi tin làm lệch số chưa đọc.** Thu hồi = đặt `DaXoa=1`, **không xoá dòng** — `LastReadMessageID` của người khác vẫn trỏ tới `MessageID` đó.

### 47.4 Anh chạy (theo đúng thứ tự)

1. **SQL trước**: chạy `database\migration_v913.sql` — in ra `SoBangDaTao` phải **= 3**.
2. `node --check backend\utils\chatBus.js` · `backend\routes\chat.js` · `backend\server.js` · `frontend\js\chat.js`
3. `node backend\utils\kiem_chat_noi_bo.js` — không cần CSDL.
4. Copy sang `D:\QLSX`: `backend\utils\chatBus.js`, `backend\routes\chat.js`, `backend\server.js`, `frontend\js\chat.js`, `frontend\index.html`, `backend\utils\kiem_chat_noi_bo.js`.
5. `pm2 restart` (có sửa `server.js`).
6. Đăng nhập **bằng hai máy / hai tài khoản** rồi thử bảng dưới.

| Việc | Mong đợi |
|---|---|
| Đăng nhập | Góc phải dưới có nút 💬 |
| Gõ tên một người ở ô tìm → bấm | Mở khung chat 1-1, chấm xanh nếu người đó đang mở phần mềm |
| Máy A gửi tin | Máy B thấy **ngay**, không phải tải lại trang |
| Máy B đang gõ | Máy A thấy dòng "… đang gõ…" |
| Máy B đóng phần mềm, máy A gửi tin | Máy B **nhảy thông báo** lên Windows/iPhone; bấm vào mở thẳng phòng đó |
| Bấm 📎 gửi ảnh hàng lỗi | Ảnh hiện trong khung chat, bấm vào xem to |
| 🔴 Copy link ảnh, dán vào trình duyệt **chưa đăng nhập** | **Bị từ chối** — đúng như thiết kế |
| Gõ `#DH2609084` rồi gửi | Mã hiện thành thẻ vàng, bấm vào nhảy sang QLSX và chép mã |
| Bấm `＋ Nhóm`, đặt tên "Nhóm Kho", chọn người | Nhóm hiện ở danh sách của mọi thành viên |
| Mở trên điện thoại | Chat chiếm cả màn, nút ✕ đóng về nút tròn |
| 🔴 Đang nhập phiếu bán hàng rồi mở chat (máy tính) | Khung chat **đè góc phải**, bảng hàng **không bị đẩy** |

### 47.4b 🔴 "Chưa thấy bong bóng chat" — ba phép thử, 1 phút

Mở trình duyệt **trên máy đã đăng nhập**, thử lần lượt. Phép thử nào đỏ thì dừng ở đó, không cần thử tiếp.

| # | Làm gì | Ra gì = OK | Ra gì = kẹt | Cách chữa |
|---|---|---|---|---|
| 1 | Mở `https://192.168.1.66:3443/js/chat.js?v=10.26` | Hiện code JavaScript | **404 / trang trắng** | Chưa copy `frontend\js\chat.js` sang `D:\QLSX` |
| 2 | Mở `https://192.168.1.66:3443/api/chat/unread` | `{"success":true,"tong":0}` | `Cannot GET /api/chat/unread` | Chưa copy `backend\routes\chat.js` + `server.js`, **hoặc chưa `pm2 restart`** |
| | | | `Invalid object name 'ChatMembers'` | **Chưa chạy `migration_v913.sql`** |
| 3 | F12 → Console, gõ `typeof ChatNoiBo` | `"object"` | `"undefined"` | `index.html` trên `D:\QLSX` chưa có dòng nạp `chat.js` — copy lại `frontend\index.html` |

**Nhớ Ctrl+F5** sau khi copy: `?v=` đổi thì PWA tự nạp lại, nhưng tab đang mở vẫn giữ bản cũ.

**Gặp `Cannot GET /api/chat/unread` (hoặc 404 ở Console) — chạy ba lệnh này trên máy chủ:**

```bat
dir D:\QLSX\backend\routes\chat.js
dir D:\QLSX\backend\utils\chatBus.js
findstr /C:"/api/chat" D:\QLSX\backend\server.js
```

| Kết quả | Nghĩa là | Chữa |
|---|---|---|
| Lệnh 1 hoặc 2 báo **File Not Found** | thiếu file backend | Copy file còn thiếu rồi `pm2 restart` |
| Lệnh 3 **không in ra gì** | `server.js` trên `D:\` vẫn là bản cũ | Copy `backend\server.js` rồi `pm2 restart` |
| Cả ba đều có | file đủ rồi → **chưa `pm2 restart`**, hoặc nạp module lỗi | `pm2 restart` → nếu vẫn 404, xem `pm2 logs --lines 50`, tìm dòng `[chat]` |

> ⚠️ **Lỗi thiết kế thứ hai của tôi, sửa ở v10.27.** `server.js` bọc `try/catch` quanh `require('./routes/chat')` nhưng chỉ `console.error` — ai không mở `pm2 logs` thì chỉ thấy `Cannot GET`, một câu **không nói được nguyên nhân** (thiếu file? chưa restart? lỗi cú pháp?). Từ **v10.27**: nạp hỏng thì `/api/chat` **vẫn được gắn**, trả **503 kèm lý do thật** — mở địa chỉ đó trên trình duyệt là đọc được ngay phải làm gì. Hay gặp nhất: copy `routes\chat.js` mà **quên `utils\chatBus.js`**.

> ⚠️ **Lỗi thiết kế của tôi ở v10.25, đã sửa ở v10.26.** Bản đầu bắt lỗi rồi `return` trơn — chưa chạy migration hay chưa restart thì bong bóng **không hiện và không nói gì**, đúng kiểu "nút biến mất" mà sổ tay đã cấm. Từ **v10.26**: hỏng gì thì nút **vẫn hiện, màu cam, có dấu ⚠️**, bấm vào nói thẳng kẹt ở đâu và phải làm gì. Chỉ `CHAT_BAT=0` (cố ý tắt) mới không dựng nút.

### 47.4c 🔴 v10.27 — "Trang cứ báo có bản cập nhật mới, tải lại liên tục"

Nguyen gặp ngay sau khi copy v10.26. **Lỗi của tôi**, và là một cái bẫy đáng ghi lại.

**Cơ chế đang có** (app.js, v8.98): cứ khi quay lại app hoặc 10 phút một lần, phần mềm tải `index.html` mới rồi so **"dấu vân phiên bản"** — tập tất cả `?v=` của script/css — với dấu vân của **trang đang chạy** (`document.querySelectorAll`). Khác nhau ⇒ "có bản cập nhật mới".

**Tôi đặt `<script src="/js/chat.js">` SAU `app.js`.** Script đồng bộ **chặn parser**: lúc `app.js` thực thi, mọi thẻ `<script>` đứng sau nó **chưa vào DOM**. Nên:

- dấu vân **trang đang chạy** = …`module.mypay.js` *(thiếu chat.js)*
- dấu vân **index.html tải về** = …`module.mypay.js|chat.js` *(có đủ)*

Hai bên **không bao giờ khớp** ⇒ báo cập nhật mãi, tải lại xong vẫn khác ⇒ **vòng lặp**.

Trớ trêu là chính comment trong `app.js:276` đã cảnh báo đúng cái bẫy này — *"Script/CSS chèn lúc chạy không tính — nếu tính, trang đang chạy luôn khác index.html ⇒ tải lại vô tận"* — tôi vẫn tạo ra biến thể của nó: script khai **tĩnh** nhưng đặt **sau** chỗ đo.

**Chữa:** chuyển `chat.js` lên **trước `app.js`** (vẫn sau `common.js` vì cần `apiGet`/`toast`/`escapeHtml`/`openModal`). Một dòng, không đụng `app.js`.

> 📌 **LUẬT từ nay:** thêm script nào vào `index.html` cũng phải đặt **TRƯỚC `app.js`**. Đặt sau là tải lại vô tận. Bộ kiểm `kiem_chat_noi_bo.js` nay bắt luôn thứ tự này.

**Anh làm:** copy lại `frontend\index.html` + `frontend\js\chat.js` (`?v=10.27`) → Ctrl+F5. Vòng lặp dừng ngay, không cần restart.

### 47.4d 🔴 v10.28 — Tin mới không tự hiện · Web Push chưa nhảy · Thêm xoá / thu hồi

Nguyen 26/11: *"đã chat được, nhưng đang trong cuộc nói chuyện không cập nhật tin mới, phải quay ra mới báo tin nhắn. Chưa hiện [thông báo đẩy]"* + *"thêm chức năng xóa, thu hồi tin nhắn"*.

**(1) 🔴 Tin mới không tự hiện — LỖI CỦA TÔI, đã sửa.**

Trong route `/api/chat/stream` tôi gọi `res.flushHeaders()` **trước** `bus.themKetNoi()`. `flushHeaders()` đẩy header đi **ngay** với các giá trị **mặc định** — tức `Content-Type: text/html`, không phải `text/event-stream`. Ngay sau đó `themKetNoi()` gọi `res.writeHead(...)` thì header đã gửi rồi ⇒ Node ném `ERR_HTTP_HEADERS_SENT` ⇒ route chết ⇒ trình duyệt nhận sai kiểu nội dung, `EventSource` lỗi và nối lại vô ích mỗi 4 giây.

Hệ quả đúng như anh thấy: gửi tin thì được (POST thường), nhưng **không có gì được đẩy xuống** — phải quay ra danh sách (gọi lại API) mới thấy.

Đã **gỡ `flushHeaders()`**, để `themKetNoi()` tự `writeHead` đúng kiểu. Bộ kiểm nay cấm gọi lại.

Kèm theo: đường truyền hỏng **không còn im lặng** — sau 6 giây chưa nối được thì khung chat hiện dòng đỏ *"⚠️ Chưa nối được máy chủ — tin mới không tự hiện"*.

**(2) Web Push chưa nhảy — chưa chắc là lỗi, kiểm bằng một địa chỉ.**

Mở `https://192.168.1.66:3443/api/chat/trangthai`, xem khối `push`:

| Thấy gì | Nghĩa là | Làm gì |
|---|---|---|
| `"sanSang": false` | chưa `npm install web-push`, **hoặc** thiếu `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` trong `.env` | `cd backend && npm install web-push` → `node utils/taoVapidKeys.js` → chép 2 khoá vào `.env` → `pm2 restart` |
| `"thietBiDaDangKyCuaToi": 0` | máy này **chưa bấm** "🔔 Bật trên máy này" | Mở khung 🔔 (chuông trên thanh đầu) → bấm **🔔 Bật trên máy này** → cho phép thông báo |
| `"thietBiDaDangKyCuaToi": -1` | chưa có bảng `PushSubscription` | chạy `migration_v659.sql` |
| Cả hai đều ổn mà vẫn không nhảy | người nhận đang **online trên chat** | Push cố ý **chỉ gửi khi người nhận không mở phần mềm** — đóng hẳn tab/app của máy kia rồi thử lại |

**(3) Thêm xoá / thu hồi tin nhắn — hai mức, cố ý khác nhau.**

Bấm nút **⋯** ở góc tin **của mình**:

| | Người khác thấy gì | Lấy lại được? |
|---|---|---|
| ↩️ **Thu hồi** | ô xám *"Tin nhắn đã thu hồi"* | không, nhưng còn **dấu vết** là đã có tin bị rút |
| 🗑 **Xoá hẳn** | tin **biến mất**, không dấu vết; ảnh/tệp bị xoá luôn khỏi máy chủ | **không** — nên có hộp xác nhận |

Chỉ gỡ được tin **của chính mình**. Xoá hẳn còn tính lại "tin cuối" của phòng và dọn tệp trên đĩa nếu không còn tin nào dùng.

**Anh làm:** copy `backend\routes\chat.js` + `frontend\js\chat.js` (`?v=10.28`) + `frontend\index.html` → **`pm2 restart`** (có sửa backend) → Ctrl+F5.

### 47.4e 🔴 v10.29 — Danh bạ + nhiều cửa sổ · Thông báo Windows · Giờ lệch +7 · Nút gỡ tin

Nguyen 27/11: *"Khi mở chat lên hiện danh bạ. Click vào người cần chat mở cửa sổ chat mới. Mở được nhiều cửa sổ 1 lúc. Có thể cho hiện thông báo ra Windows luôn khi có tin mới."* · *"thời gian đang bị sai"* · *"chưa thấy lựa chọn xóa, thu hồi tin nhắn"*.

**(1) Bố cục mới — kiểu Zalo PC.**

| | Trước (v10.25–10.28) | Nay (v10.29) |
|---|---|---|
| Mở chat | danh sách cuộc trò chuyện | **DANH BẠ**: nhóm của mình ở trên, rồi **toàn bộ nhân viên**, ai đang mở phần mềm có chấm xanh (xếp lên trước) |
| Bấm một người | thay nội dung khung | **mở một CỬA SỔ RIÊNG** |
| Cùng lúc | 1 khung | **3 cửa sổ** trên máy tính, xếp sang trái khung danh bạ · 1 cửa sổ trên điện thoại |
| Mỗi cửa sổ | — | thu gọn (bấm thanh tiêu đề) · đóng · chấm online của người đối diện |

Hết chỗ thì cửa sổ **cũ nhất** tự đóng, không từ chối cửa sổ mới.

**(2) Thông báo ra Windows — cái này khác Web Push.**

| | Web Push (đã có từ v10.25) | `Notification` (mới, v10.29) |
|---|---|---|
| Khi nào hiện | người nhận **không mở** phần mềm | **kể cả đang mở** phần mềm, miễn là không đang nhìn đúng cửa sổ đó |
| Cần | `npm install web-push` + khoá VAPID + bấm 🔔 | chỉ cần **cho phép thông báo** một lần |

Lần đầu mở danh bạ sẽ có dải vàng *"Bật thông báo…"* — bấm **Bật** rồi chọn Cho phép. Cố ý **không** tự bật hộp xin quyền lúc nạp trang: bật bất ngờ thì người ta bấm "Chặn" theo phản xạ, mà chặn rồi rất khó mở lại.

Kèm: tiêu đề tab **nhấp nháy** `(3) …` khi còn tin chưa đọc.

⚠️ iPhone/iPad Safari không có `Notification` ngoài chế độ PWA — ở đó vẫn trông vào Web Push.

**(3) 🔴 Giờ lệch đúng +7 — LỖI THẬT, đã sửa ở nguồn.**

Tin gửi lúc **00:15** hiện ra **07:15**. `CreatedAt` là `DATETIME2`, `SYSDATETIME()` ghi **giờ máy chủ** (giờ VN, không kèm múi giờ). Driver `tedious` (mặc định `useUTC: true`) dựng `Date` với giá trị nằm ở phần **UTC**; `res.json()` serialize ra `"...T00:15:00.000Z"`; trình duyệt ở VN đọc thấy `Z` nên **cộng 7 tiếng**.

Chữa ở **nguồn**: máy chủ trả chuỗi **không có `Z`** (`2026-11-27T00:15:00`) — trình duyệt hiểu là giờ địa phương, hiện đúng. ⛔ Không dùng `toISOString()` (thêm `Z` lại), ⛔ không cộng/trừ 7 bằng tay (chết khi đổi múi giờ). Frontend giữ thêm một lưới an toàn: gặp chuỗi còn `Z` thì cắt bỏ.

> 📌 Đây là **cùng một bẫy** đã ghi ở v9.46–47 ("giờ máy chủ trả CHUỖI, `fmtDateTime` lệch +7"). Màn nào mới đụng tới `DATETIME2` cũng phải nhớ.

**(4) Nút gỡ tin — làm cho nhìn thấy được.**

v10.28 để dấu `⋯` xám nhạt lẫn vào dòng giờ nên không ai thấy. Nay nút có **chữ "⋮ Gỡ"**, có viền, nằm cạnh giờ trong bong bóng **của mình**. Thêm hai lối tắt quen tay: **nhấp đúp** hoặc **bấm giữ ~0,5 giây** vào bong bóng cũng ra menu ↩️ Thu hồi / 🗑 Xoá hẳn.

**Anh làm:** copy `backend\routes\chat.js` + `frontend\js\chat.js` (`?v=10.29`) + `frontend\index.html` → **`pm2 restart`** → Ctrl+F5.

> ⚠️ Giờ của những tin **đã gửi trước đây** cũng hiện đúng sau khi sửa — vì dữ liệu trong CSDL vốn vẫn đúng, chỉ cách truyền ra là sai. Không phải sửa dữ liệu cũ.

### 47.4f v10.30 — 10 cửa sổ · tin mới tự bật · con trỏ vào ô chat · gỡ #MaDon · thông báo ở mọi đường dẫn

Nguyen 27/11: *"khi click vào người cần chat con trỏ chuột nhảy vào ô chat luôn"* · *"xóa #madon để gắn link"* · *"khi có tin nhắn mới nhảy ra cửa sổ mới luôn. ưu tiên cửa sổ đang gõ ở lại. tối đa hiển thị 10 cửa sổ chat"* · *"thông báo có thể chạy bất kỳ đường dẫn nào"*.

| Việc | Đã làm |
|---|---|
| Con trỏ vào ô chat | Bấm một người → cửa sổ mở và **con trỏ sẵn trong ô soạn**. Chỉ trên máy tính — trên điện thoại focus là bật bàn phím ảo che nửa màn |
| Gỡ `#MaDon` | Bỏ hẳn phần nhận diện và gắn thẻ. Nội dung tin chỉ qua `escapeHtml` (chống XSS vẫn nguyên). Hai cột `RefType`/`RefCode` giữ trong CSDL, chỉ là không ai ghi nữa — **không cần migration** |
| Tin mới tự bật cửa sổ | Có. Nhưng **không cướp con trỏ** khỏi ô anh đang gõ |
| Ưu tiên cửa sổ đang gõ | Khi hết chỗ, cửa sổ bị đóng/thu là cửa sổ **cũ nhất KHÔNG đang gõ dở**. Nếu mọi cửa sổ đều đang gõ dở thì tin mới **không** bật thêm cửa sổ — chỉ badge + thông báo |
| Tối đa 10 cửa sổ | Có. 10 cửa sổ **mở** × 348px = 3480px, không màn hình nào chứa nổi, nên cái nào hết chỗ sẽ **tự thu gọn** thành thanh tiêu đề 180px — vẫn thấy tên, bấm là mở lại |

**🔴 "Thông báo chạy ở bất kỳ đường dẫn nào" — nói thẳng chỗ làm được và chỗ không.**

Thông báo **ra màn hình Windows** (`Notification` / Web Push) **bắt buộc https** hoặc `localhost`. Đó là luật của chính trình duyệt, **không có dòng mã nào bỏ qua được** — vào bằng `http://192.168.1.66:3000` thì Chrome/Edge chặn, không phải phần mềm từ chối.

Nhưng **có báo hay không thì nay luôn chạy, ở mọi đường dẫn** — chỉ khác mức độ:

| Hoàn cảnh | Báo thế nào |
|---|---|
| https + đã cho phép | hộp thông báo **ra màn hình Windows** — thấy cả khi trình duyệt thu nhỏ |
| http, hoặc chưa cho phép, hoặc Safari iOS | **dải nổi ngay trong trang** (góc phải dưới) + badge đỏ + tiêu đề tab nhấp nháy. Bấm vào dải là mở đúng cửa sổ chat |

Kèm theo: câu cũ trong khung 🔔 ghi *"vào bằng địa chỉ https:// (tên miền công ty)"* là **mơ hồ** — công ty không có tên miền, chỉ có IP nội bộ. Nay nó in **đúng địa chỉ cần mở** (`https://<IP>:3443`) và có luôn **nút "🔒 Mở lại bằng https"** bấm là sang.

**Anh làm:** copy `frontend\js\chat.js` (`?v=10.30`) + `frontend\js\common.js` (`?v=10.30`) + `frontend\index.html` → Ctrl+F5. **Không cần `pm2 restart`** (không sửa backend ở bản này).

### 47.4g v10.31 — Trạng thái "Đã gửi / Đã xem"

Nguyen 27/11: *"chưa có trạng thái đã xem, chưa xem trong tin nhắn"*.

Backend vốn đã lưu `LastReadMessageID` và phát sự kiện `da-xem` từ v10.25, nhưng **chưa đưa ra màn hình** — làm nửa đường thì coi như chưa làm. Nay:

| Phòng | Hiện gì dưới tin cuối của mình |
|---|---|
| 1-1 | `✓ Đã gửi` → `✓✓ Đã xem` |
| Nhóm | `✓ Đã gửi` → `✓✓ 2/5 đã xem` → `✓✓ Mọi người đã xem` (rê chuột thấy tên ai đã xem) |

Chỉ vẽ **một dòng dưới tin cuối cùng của mình**, không dán vào từng bong bóng: các tin trước đó đương nhiên cũng đã xem rồi, lặp lại chỉ rối mắt. Tin của người khác không hiện gì — mình đang đọc thì hiển nhiên đã xem.

Hai điều kỹ thuật đáng ghi:

1. Máy chủ trả **mốc đọc của từng người** (`docCua`), không phải một con số gộp — nhờ vậy phòng nhóm đếm được *bao nhiêu người* đã xem, chứ không chỉ biết có/không.
2. Sự kiện `da-xem` nay phát lại **mốc thật trong CSDL**, không phát lại con số client gửi lên. Client có thể gửi `0` (nghĩa là "đọc hết"), phát `0` đi thì bên kia tính ra "chưa ai xem" và dấu ✓✓ **không bao giờ hiện**.

**Anh làm:** copy `backend\routes\chat.js` + `frontend\js\chat.js` (`?v=10.31`) + `frontend\index.html` → **`pm2 restart`** → Ctrl+F5.

### 47.4h v10.32 — Kéo bong bóng chat đi khắp màn hình

Nút 💬 nay **kéo thả được** và **nhớ chỗ đặt** (riêng từng máy). Khung danh bạ và các cửa sổ chat **neo theo nút**: nút ở nửa phải thì mở sang trái, nửa trái thì mở sang phải; nút ở nửa dưới thì mở lên trên, nửa trên thì mở xuống.

Hai chi tiết nhỏ nhưng quyết định "dùng được hay không":

- **Phân biệt kéo với bấm** bằng quãng đường — dưới 5px coi là một cú bấm. Thiếu mốc này thì bấm mà tay hơi rê một chút là cửa sổ không mở, người dùng tưởng nút hỏng.
- Vị trí lưu lại luôn được **kẹp trong màn hình** lúc dựng. Đổi độ phân giải hay xoay máy thì nút vẫn còn trên màn, không văng ra ngoài rồi không bao giờ lấy lại được.

---

## 48. 🆕 v10.33 — BẢN DI ĐỘNG tại `/m` (kiểu `m.facebook.com`)

Nguyen 27/11: *"Làm riêng giao diện cho mobile kiểu đường dẫn như m.192.168.1.66"* → *"giống như này m.facebook.com là phiên bản trang web di động chính thức, được tối ưu cho màn hình điện thoại"*. Chốt: **`/m` trên cùng địa chỉ**, phạm vi **đủ các chức năng**.

### 48.1 Vì sao không phải `m.192.168.1.66`

Tiền tố `m.` chỉ gắn được với **tên miền** (`m.facebook.com`), **không gắn vào địa chỉ IP** — `m.192.168.1.66` không phải tên hợp lệ, trình duyệt không phân giải được. Muốn gõ `m.<gì đó>` thì phải khai **DNS nội bộ** trên router/máy chủ DNS công ty. Đó là việc hạ tầng.

Nay dùng: **`https://192.168.1.66:3443/m`** — chạy được ngay, không đụng gì tới mạng. Ghim ra màn hình chính điện thoại là thành một app riêng.

### 48.2 🔴 Cách làm — điều quan trọng nhất của mục này

**Bản di động KHÔNG phải phần mềm thứ hai.** Nó dùng **nguyên xi** `app.js` và cả 20 file `module.*.js` — không sửa một dòng nghiệp vụ nào.

Làm được vậy vì `m.html` giữ **y nguyên mọi `id`** mà `app.js` cần (`#sidebar`, `#navMenu`, `#content`, `#pageTitle`, `#userInfo`, chuông thông báo…). Với `app.js` thì nó là cùng một trang; chỉ có vỏ là khác.

Khác biệt gói gọn trong **hai file**:

| File | Làm gì |
|---|---|
| `css/mobile.css` | một cột · menu trượt · **bảng → thẻ** · nút cao ≥44px · ô nhập 16px (dưới 16px là iOS tự phóng to trang) · cửa sổ chiếm cả màn · chừa vùng an toàn iPhone |
| `js/m.js` | gắn `data-nhan` cho mọi `<td>` (đọc từ `<thead>`) + thanh phím tắt dưới đáy |

**Mẹo chính:** `m.js` duyệt mọi bảng vừa vẽ, đọc hàng tiêu đề rồi gắn nhãn cho từng ô; `mobile.css` in nhãn đó ra trước mỗi ô. Nhờ vậy **mọi bảng của mọi phân hệ** đọc được trên điện thoại mà **không phải sửa 20 file module** — đó là lý do "đủ chức năng" mà không nhân đôi công bảo trì. Chạy lại sau mỗi lần vẽ (MutationObserver), vì các màn vẽ lại bảng liên tục khi lọc/tìm.

### 48.3 🔴 Luật phải nhớ mãi

> **Thêm/bớt `<script>` ở `index.html` thì PHẢI thêm/bớt y hệt ở `m.html`, cùng số `?v=`.**
> Lệch là bản di động **thiếu hẳn một phân hệ** hoặc **chạy mã cũ** — mà không báo lỗi gì, chỉ là "bấm vào không thấy đâu". Bộ kiểm `kiem_mobile_m.js` **mục 2** so hai danh sách này và báo đỏ nếu khác. Đây là mục quan trọng nhất của bộ kiểm đó.

Và: trong `m.html`, `app.js` phải đứng **cuối cùng** — đặt script sau nó là tải lại vô tận (§47.4c).

### 48.4 Anh làm

1. `node --check frontend\js\m.js` · `backend\server.js`
2. `node backend\utils\kiem_mobile_m.js` (mới) · `node backend\utils\kiem_chat_noi_bo.js`
3. Copy: `frontend\m.html` · `frontend\css\mobile.css` · `frontend\js\m.js` · `frontend\js\chat.js` (`?v=10.32`) · `frontend\index.html` · `backend\server.js`
4. **`pm2 restart`** (có sửa backend)
5. Trên điện thoại mở **`https://192.168.1.66:3443/m`** → Chia sẻ → **Thêm vào màn hình chính**

| Việc | Mong đợi |
|---|---|
| Mở `/m` | Một cột, thanh phím tắt dưới đáy (Bán hàng · Lệnh SX · Lương · Tổng quan · Chat) |
| Bấm ☰ | Menu phân hệ trượt ra từ trái, **đủ mọi phân hệ** như bản máy tính |
| Mở một bảng bất kỳ (tồn kho, công nợ…) | Mỗi dòng là **một thẻ**, mỗi ô một dòng **có nhãn cột**, không phải cuộn ngang |
| Mở một cửa sổ nhập liệu | Chiếm **cả màn**, nút Lưu/Hủy ghim đáy |
| Chạm vào ô nhập | **Không bị phóng to trang** |
| Bấm 💬 ở thanh đáy | Mở danh bạ chat |
| Bấm "🖥️ Sang bản máy tính" trong menu | Về `/` như cũ |

### 48.5 Còn thô, sẽ chỉnh sau khi anh thử

Bản này làm **vỏ chung** cho mọi màn. Màn nào đặc thù (phiếu bán hàng nhiều cột, bảng lương rộng) có thể vẫn chưa thật gọn — anh thử rồi chỉ cho tôi **màn nào khó dùng nhất**, tôi chỉnh riêng màn đó. Chỉnh vỏ thì không đụng nghiệp vụ, rủi ro thấp.

### 48.6 🔴 v10.34 — "giao diện mobile khác gì nhau đâu, vẫn như cũ" (Nguyen 27/11)

Báo cáo ngắn một câu, nhưng có **hai nguyên nhân chồng lên nhau** — chữa một cái vẫn thấy "như cũ".

**Nguyên nhân 1 — chưa deploy.** `backend\server.js` chưa copy sang `D:\QLSX` ⇒ route `/m` không tồn tại ⇒ `app.get('*')` nuốt ⇒ trả về **`index.html`**. Bộ kiểm đã nói đúng từ đầu: mục 6 đỏ cả 3 dòng. **Mục 6 đỏ = `/m` trên máy chạy thật đang là bản máy tính**, không cần đoán gì thêm.

**Nguyên nhân 2 — lỗi trong chính `mobile.css` (của tôi).** Ba chỗ:

| Chỗ sai | Hậu quả |
|---|---|
| `style.css` @media(max-width:900px) đặt `table { min-width: 640px }` (và `.lap-table { min-width: 720px }`), `mobile.css` chỉ đặt `width:100%` mà **không đặt `min-width`** | Thẻ vẫn rộng 640px ⇒ **vẫn cuộn ngang** ⇒ trông y hệt bản cũ |
| CSS thẻ-hoá bám `.m-body .content …` | **Bảng trong cửa sổ (modal) không bao giờ thành thẻ** — mà phần lớn dữ liệu của phần mềm này xem trong modal |
| `style.css:392` `.content { overflow-x: auto }` và `.lap-wrap{max-height:62vh}` còn nguyên | Vẫn cuộn ngang; thẻ (cao hơn hàng bảng nhiều lần) bị nhốt trong ô 62vh |

Điều làm hai lỗi này **nhìn giống hệt nhau**: `style.css` **vốn đã** có `@media(max-width:900px)` dựng sidebar trượt + hamburger. Nghĩa là bản máy tính mở trên điện thoại **đã trông "mobile" sẵn**. Khác biệt thật của `/m` chỉ còn **thanh phím tắt dưới đáy** và **bảng → thẻ**. Mất phần bảng→thẻ thì hai bản gần như không phân biệt được — đúng câu anh nói.

**Cách chữa (v10.34):** để `m.js` gắn class **`m-the`** lên đúng bảng được thẻ-hoá, `mobile.css` bám class đó thay vì bám `.content`.

- Phủ được cả bảng trong modal (không còn ràng buộc `#content`).
- `min-width: 0 !important` cho `table.m-the` ⇒ vô hiệu trần ngang của `style.css`.
- JS giữ quyền quyết định: **không** thẻ-hoá `.phieu-form` / `.phieu-ke` / `.phieu-tong` / `.phieu-xem` / `.lap-table` / `#bhDong` (xé bố cục phiếu ra là mất nghĩa; `#bhDong` v10.14 đã có bố cục thẻ làm tay), và có lối thoát `data-khong-the` cho module nào về sau muốn tự lo.
- `position: static !important` cho ô trong thẻ — huỷ `sticky` của dòng tổng / cột dính, vô nghĩa khi đã là thẻ.

**Bài học ghi lại:** vỏ mới đè lên CSS cũ thì **phải đọc CSS cũ xem nó đã đặt gì ở cùng vùng `@media`**. `width:100%` không huỷ được `min-width`. Bộ kiểm nay **đọc thẳng `style.css`**, tìm mọi khối có `table` + `min-width: <số>px`, và bắt đỏ nếu `mobile.css` không có dòng vô hiệu hoá — nên `style.css` sau này thêm trần ngang ở đâu cũng bị bắt, **không ghim con số 640/720**.

#### Anh làm (v10.34)

1. `node --check frontend\js\m.js` *(chạy ở `D:\QLSX`, không phải trong `backend\`)*
2. `node backend\utils\kiem_mobile_m.js` — **mục 6 phải xanh**, nếu còn đỏ là `server.js` chưa copy
3. Copy lại: `backend\server.js` · `frontend\m.html` · `frontend\css\mobile.css` (**`?v=10.34`**) · `frontend\js\m.js` (**`?v=10.34`**)
4. **`pm2 restart`**
5. Trên điện thoại mở `https://192.168.1.66:3443/m` rồi **tải lại cứng** (xoá dữ liệu trang / tắt mở lại tab)

| Dấu hiệu nhận biết đã đúng | |
|---|---|
| Có **thanh phím tắt dưới đáy** | nếu không có → vẫn đang là `index.html`, tức `server.js` chưa restart |
| Mở một bảng (tồn kho, công nợ…): **mỗi dòng là một thẻ, có nhãn cột, không cuộn ngang** | nếu vẫn là bảng cuộn ngang → `mobile.css` chưa copy hoặc trình duyệt còn giữ bản cũ |
| Mở một cửa sổ có bảng bên trong: **bảng đó cũng thành thẻ** | đây là phần `/m.html` cũ **không** làm được |

Phép thử phân biệt nhanh, không cần restart: mở `https://192.168.1.66:3443/m.html` (**có `.html`**). Địa chỉ này đi thẳng qua file tĩnh nên **luôn** ra bản di động. Nếu `/m.html` khác mà `/m` không khác ⇒ chắc chắn chỉ thiếu route, tức `server.js`.

### 48.7 🔴 v10.35 — "phím tắt ở dưới chỉ có Chat hoạt động" (Nguyen 27/11)

**Nguyên nhân:** nút phím tắt cũ là thẻ `<a href="#KHOHANG/banhang">`, tức **chỉ đổi hash**. Mà `app.js` **không hề nghe `hashchange`** — nó đọc hash đúng **một lần** lúc khởi động (`parseModuleHash` trong `init()`), rồi từ đó dùng `history.replaceState` để *phản ánh* trạng thái lên URL. Đổi hash sau đó là vô nghĩa: thanh địa chỉ đổi, màn hình đứng yên. Chat chạy vì nó gọi thẳng `ChatNoiBo.moDanhBa()`, không qua hash.

**Cách chữa — không đụng `app.js`:** nút phím tắt **bấm hộ** đúng cái link trong `#navMenu` mà người dùng vẫn bấm. `app.js` dựng những link đó (`a.nav-fn[data-code][data-tab]`, `a.nav-mod[data-code]`) và tự gắn handler gọi `switchModule()`. Đi đúng con đường cũ ⇒ `app.js` đổi gì thì bản di động theo nấy, không móc vào biến nội bộ.

Ba hệ quả tốt kèm theo:

- **Quyền khỏi tự tính.** `#navMenu` đã được `app.js` lọc theo quyền thật; link nào không có nghĩa là người này không được vào ⇒ nút tương ứng không dựng. Bỏ hẳn lượt gọi `/api/auth/session` và việc đọc `user.permissions` — hai bản không còn hai cách hiểu quyền.
- **Sai tên tab vẫn vào được phân hệ.** Tìm theo thứ tự: `nav-fn` đúng `data-tab` → `nav-fn` bất kỳ của phân hệ đó → `nav-mod`. Thà lệch tab còn hơn nút chết, vì nút chết thì không ai biết vì sao.
- **Chờ menu vẽ xong mới dựng thanh đáy** (`MutationObserver` trên `#navMenu`, bỏ theo dõi sau 20 giây). Dựng sớm thì mọi nút đều không tìm thấy link và biến mất hết.

**Bài học:** trước khi dùng URL/hash để điều hướng trong một SPA viết tay, **kiểm xem nó có nghe `hashchange` không**. `replaceState` + đọc-hash-một-lần là kiểu rất phổ biến, và nó làm mọi link `#…` trông như chạy được mà thực ra không. Bộ kiểm nay **đọc thẳng `app.js`**: chừng nào `app.js` chưa nghe `hashchange` thì `m.js` bắt buộc phải bấm hộ link; ngày nào `app.js` thêm `hashchange` thì mục đó tự nhường.

#### Anh làm (v10.35)

1. `cd /d D:\QLSX` rồi `node --check frontend\js\m.js`
2. Copy lại: `frontend\js\m.js` (**`?v=10.35`**) · `frontend\m.html` · `backend\utils\kiem_mobile_m.js`
3. `node backend\utils\kiem_mobile_m.js`
4. Tải lại cứng trên điện thoại, bấm thử từng nút ở thanh đáy

### 48.8 🔴 Mục 6 báo đỏ BA LẦN trong khi `server.js` hoàn toàn đúng — lỗi của bộ kiểm

`findstr /C:"m.html" D:\QLSX\backend\server.js` in ra đúng dòng `app.get(['/m', '/m/*'], …)`. File trên máy chạy thật **đã đúng từ đầu**. Ba dòng đỏ ở mục 6 là **đỏ oan**, và tôi đã bắt Nguyen copy lại `server.js` ba lần vô ích.

**Nguyên nhân:** `boComment()` xoá comment bằng regex `/\/\*[\s\S]*?\*\//`. Chuỗi route `'/m/*'` chứa hai ký tự `/` `*` liền nhau — **đúng bằng dấu mở comment khối**. Regex không biết đâu là chuỗi, nên nó ăn từ **giữa dòng** `app.get(['/m', '/m/*'], …)` đến `*/` của comment kế tiếp, xoá luôn cả khối code phía sau. Mục 6 tìm route trong phần đã bị ăn mất ⇒ đỏ.

Cùng họ với bẫy `accept="image/*"` đã ghi trước đây — `boComment` có vá riêng cho `image/*` nhưng không cho route wildcard, và sẽ còn `'/api/*'`, glob `'*/*'`…

**Chữa:** thêm `boCommentJs()` — quét từng ký tự, gặp dấu nháy (`'` `"` `` ` ``) thì chép nguyên cả chuỗi, chỉ bỏ comment thật. Mục 6 dùng hàm này. Kèm **một assertion tự kiểm đặt NGAY TRƯỚC ba dòng đó**: nếu hàm bỏ comment lại ăn mất dòng route thì nói thẳng là lỗi bộ kiểm, thay vì để ba dòng dưới kết luận "không có route" — một kết luận sai hoàn toàn về nguyên nhân, và là loại sai đắt nhất vì nó chỉ người ta đi sửa nhầm chỗ.

**Bài học quy trình:** bộ kiểm đỏ **ba lần liền** cùng một mục trong khi người dùng nói đã copy ⇒ **nghi bộ kiểm trước**. Đáng lẽ phải bắt `findstr` chứng minh ngay từ lần thứ hai, chứ không bảo copy lại lần ba. Quy tắc: *đỏ lặp lại + người dùng khẳng định đã làm = yêu cầu bằng chứng trên file thật, đừng lặp lại chỉ dẫn cũ.*

#### Anh làm

1. Copy `backend\utils\kiem_mobile_m.js`
2. `node backend\utils\kiem_mobile_m.js` — mong đợi **62 đạt, 0 sai** (mục 6 xanh, không phải copy gì thêm)
3. `pm2 restart all` — bước này **vẫn cần**, vì `server.js` tuy đã nằm trên D:\ nhưng tiến trình đang chạy là bản nạp từ trước
4. Mở `https://192.168.1.66:3443/m`

### 47.5 Còn thiếu / sẽ làm sau

| Việc | Vì sao chưa làm |
|---|---|
| ~~Bấm `#MaDon` mở thẳng chi tiết~~ | ⛔ **ĐÃ GỠ HẲN ở v10.30** (Nguyen 27/11: *"xóa #madon để gắn link"*). Nó mới làm được một nửa — bấm thẻ chỉ chuyển màn + chép mã chứ không mở thẳng chi tiết, nên dùng thì vướng mà không được việc. Muốn làm lại cho tử tế thì phải export `moTheKhoTheoMa` / `xemPhieuXuatCuaDon` ra khỏi IIFE trước |
| Phân quyền ai được chat với ai | Hiện **mọi tài khoản đang hoạt động** đều chat được với nhau. Tắt toàn bộ chat bằng `CHAT_BAT=0` trong `.env` |
| Dọn file đính kèm cũ | Chưa có. File nằm ở `backend\uploads\chat\`, cần theo dõi dung lượng |
| Tìm trong lịch sử chat | Chưa có |

---

## 49. 🆕 v10.36 — ZALO BÁN HÀNG: Zalo cá nhân của từng sale ngay trong QLNoiBo

Nguyen 27/11: *"Kết nối Zalo cá nhân cho từng User Sale… chat làm việc tay 1-1, tra cứu thẻ kho và lên đơn trực tiếp (không chạy bot gửi tin hàng loạt)."* Chốt qua hỏi-đáp: lên đơn = **đơn đặt** của khách (gõ mã hàng → gợi ý + khả dụng từng màu → gửi sang đơn đặt → báo khách chốt tên hàng/màu/số lượng qua Zalo) → **kết thúc đơn đặt** mở đúng phiếu bán hàng có sẵn với khách điền sẵn; đồng bộ khách Zalo vào danh mục; đẩy tin qua **SSE có sẵn** (không socket.io).

### 49.1 🔴 Đọc trước khi cho ai nối

| | |
|---|---|
| **Rủi ro khoá tài khoản** | `zca-js` giả lập Zalo Web, **không chính thức**; tác giả tự ghi *"could get your account locked or banned"*. Tài khoản bị khoá là mất kênh với khách của người đó, không kiện được ai. **Cổng kiểm soát = quyền chức năng `KHOHANG › Zalo bán hàng`**: cấp cho MỘT người dùng tài khoản phụ, chạy 1–2 tuần, không sao mới cấp cho đội sale. |
| **Không mở Zalo Web song song** | Zalo chỉ cho **một** phiên web mỗi tài khoản. Sale mở `chat.zalo.me` trên máy tính là kết nối trong QLNoiBo rớt (mã 3000) — phần mềm hiện *"Bị đè bởi Zalo Web"*, tự thử nối lại sau 2 phút. Điện thoại dùng bình thường. |
| **Cookie Zalo nằm trong CSDL công ty** | = toàn quyền tài khoản cá nhân của nhân viên. Luôn mã hoá AES-256-GCM bằng `ZALO_SESSION_KEY` trong `backend\.env` (**anh tự gõ, không qua chat**). Không màn nào đọc được bản rõ, kể cả Admin. Nhân viên tự bấm **Ngắt kết nối** được — ngắt là xoá cookie. Nên nói rõ với từng người trước khi họ quét. |
| **Lịch sử tin** | Chỉ từ lúc nối trở đi (Zalo không cho kéo tin cũ qua đường này). Tin cũ xem trên điện thoại. |
| **Một tiến trình** | Phiên Zalo sống trong RAM — cùng ràng buộc với chat nội bộ: **pm2 cluster là vỡ**. |

### 49.2 Vì sao KHÔNG nhúng Zalo Web (iframe) như anh gợi ý

Anh viết *"nhúng giao diện web của zalo vào, tương tự như dùng bản web"*. Không đi được: (1) `chat.zalo.me` gần như chắc chắn chặn nhúng (`X-Frame-Options`); (2) kể cả nhúng được, iframe là **hộp đen** — QLNoiBo không đọc được tin, không gửi được "chốt đơn" vào đúng hội thoại, không gắn được khách — tức là mất đúng ba việc anh yêu cầu ở câu trả lời thứ hai. Nên làm **giao diện giống Zalo Web** bằng dữ liệu đi qua `zca-js`. Phần "restart không đăng nhập lại" vẫn có: cookie mã hoá + tự nối lại.

### 49.3 Kiến trúc — bám vào cái có sẵn

| Lớp | File | Làm gì |
|---|---|---|
| CSDL | `database/migration_v914.sql` | `UserZaloSessions` (cookie mã hoá, trạng thái) · `UserZaloThreads` (hội thoại, tin cuối, chưa đọc) · `UserZaloMessages` (tin, UNIQUE theo MsgID) · `KhachHangZalo` (Zalo UID ↔ `KhachHang`, dùng chung toàn công ty) · ChucNang `KHOHANG/zalo` |
| Phiên | `backend/utils/zaloCaNhan.js` | Quét QR · mã hoá/giải mã · `khoiPhuc()` khi pm2 restart (từng người cách 3s) · listener → lưu tin → đẩy SSE `zalo-tin-moi` qua **`chatBus`** · rớt thì lùi dần 1→5→15→30 phút · mã 3003 (bị đăng xuất) → "Cần quét lại" · gửi tin/ảnh/tệp · **mỗi người bọc try/catch riêng, lỗi ghi `LoiCuoi`, không ném ra server.js** · `zca-js` nạp lười: chưa `npm install` thì phần mềm vẫn chạy |
| API | `backend/routes/zalocanhan.js` (`/api/zalocanhan` — `/api/zalo` đã là OA webhook) | Mọi route qua `requireAuth + KHOHANG + chức năng zalo`, theo `userId` của phiên. Ảnh từ CDN Zalo đi qua `GET /anh?u=` **chỉ cho host `zdn.vn / zadn.vn / zalo.me`**; tệp mình gửi ở `backend\zalo_files\<userId>\` (không phải `/uploads` công khai) |
| Lên đơn | `backend/routes/khohang.js` `POST /orders` | Thêm `nguonDat: 'Zalo'` (danh sách trắng, dò cột) + trả `donIDs`. **Vẫn một route, một luồng** (DMS v7.25 cũng đi đường này) |
| Màn | `frontend/js/module.zalo.js` (tab `KHOHANG/zalo`) | 3 cột: hội thoại · chat · thẻ kho + đơn đặt. Nghe SSE qua `ChatNoiBo.nghe()` (chat.js v10.36) — **không mở EventSource thứ hai**. Bản di động: 3 nút Hội thoại / Chat / Đơn |
| Phiếu BH | `frontend/js/module.khohang.js` | Export `moPhieuTuDon(tenKhach, sauKhiLuu)` → `openChonDonModal()` → phiếu nhiều tab có sẵn. Lưu xong gọi `sauKhiLuu` (về lại cuộc chat, **không** in) thay vì nhảy tab + in |

Luồng của sale: chọn hội thoại → **gắn khách** (gợi ý theo SĐT Zalo khớp `KhachHang.SDT`, hoặc tạo mới bằng ĐÚNG form Danh mục › Khách hàng) → gõ mã hàng ở cột phải → bảng màu + khả dụng (`TonCai − DangGiu`, đơn vị chính) → ＋ vào "Đơn đặt đang gom" → **Gửi sang đơn đặt của khách** (`POST /api/khohang/orders`, hàng được giữ) → hộp soạn tin "chốt đơn" dựng từ CSDL (`GET /dondat/tomtat`), sale xem lại rồi **Gửi qua Zalo** → khi giao: **Kết thúc đơn đặt → lên phiếu bán hàng** → lưu xong hộp soạn tin "đã lập phiếu số…".

### 49.4 Anh làm — theo đúng thứ tự

1. **Trên máy chủ**, cài gói duy nhất phải cài thêm (zca-js 2.3.0: Node ≥ 18, không module native; `sharp`/`multer` đã có):
   ```bat
   cd /d D:\QLSX\backend
   node -v                       (phải ≥ 18)
   npm install zca-js
   ```
2. Tạo khoá và **tự gõ** vào `backend\.env` (không gửi qua chat):
   ```bat
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   → thêm dòng `ZALO_SESSION_KEY=<64 ký tự hex vừa in>`.
3. Chạy `database\migration_v914.sql` (gác IF, chạy lại an toàn).
4. `node --check` (ở `D:\QLSX`): `backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `backend\routes\khohang.js` · `backend\server.js` · `frontend\js\module.zalo.js` · `frontend\js\module.khohang.js` · `frontend\js\chat.js`
5. Copy: `backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `backend\routes\khohang.js` · `backend\server.js` · `backend\utils\kiem_zalo_ca_nhan.js` · `frontend\js\module.zalo.js` · `frontend\js\module.khohang.js` (`?v=10.36`) · `frontend\js\chat.js` (`?v=10.36`) · `frontend\index.html` · `frontend\m.html`
6. `node backend\utils\kiem_zalo_ca_nhan.js` — mong đợi **0 sai** (không cần CSDL, không cần zca-js)
7. `pm2 restart all`
8. **Phân quyền › KHOHANG › "Zalo bán hàng"** cho **một** người (tài khoản Zalo phụ) + người đó cần có sẵn quyền *Thẻ kho / Tồn kho*, *Đơn khách đặt hàng*, *Phiếu bán hàng* (màn này gọi đúng các route đó).

| Thử | Mong đợi |
|---|---|
| Thẻ kho hàng hóa › tab **Zalo bán hàng** → *Kết nối Zalo* | Hiện QR; Zalo điện thoại → biểu tượng QR → quét → *Đăng nhập* trên điện thoại → thanh trên hiện 🟢 tên Zalo · Đang nối |
| Nhắn từ một máy khác vào Zalo này | Hội thoại hiện bên trái **ngay**, chưa đọc tăng; mở → tin hiện; trả lời → khách nhận |
| Gửi ảnh từ điện thoại của **chính** sale | Cũng hiện trong QLNoiBo (selfListen) |
| `pm2 restart all` | Sau ~10 giây thanh trên lại 🟢 **mà không quét QR** |
| Mở `chat.zalo.me` trên máy tính rồi tắt | Trạng thái *Bị đè bởi Zalo Web* → sau 2 phút tự nối lại (hoặc bấm *Nối lại*) |
| Gắn khách → gõ mã hàng → ＋ màu → *Gửi sang đơn đặt* | Tab **Đơn khách đặt hàng** có dòng mới nguồn Zalo, hàng được giữ; hộp soạn "Em xác nhận đơn đặt…" → Gửi → khách nhận đúng tên hàng, màu, SL |
| *Kết thúc đơn đặt → lên phiếu bán hàng* | Mở đúng hộp "Chọn đơn khách đặt" với khách chọn sẵn → phiếu BH như thường → lưu xong **quay lại cuộc chat**, không in, hộp soạn "đã lập phiếu số…" |
| Gõ `#MãHàng` trong chat (mã có thật) | Chữ bấm được → cột phải nhảy sang đúng mã, hiện khả dụng từng màu |
| Gõ `#PX26001` (số phiếu BH, Nguyen chốt 27/11: *"#MaDon là số phiếu BH"*) | Chữ xanh lá bấm được → hộp Khách / Ngày / Tổng / Trạng thái → **Xem phiếu** (đúng popup của tab Phiếu bán hàng) hoặc **Gửi ảnh phiếu qua Zalo** |
| *Gửi ảnh phiếu* | Khách nhận **một ảnh PNG** đúng khuôn bản in (đầu phiếu công ty, bảng hàng, tiền bằng chữ, ô ký) kèm dòng "Phiếu bán hàng số … — tổng …". Ảnh dựng ở trình duyệt bằng html2canvas (cdnjs), **không** dựng Chrome trên máy chủ |
| Lưu phiếu từ *Kết thúc đơn đặt* | Hộp soạn tin có ô **"Gửi kèm ảnh phiếu bán hàng"** (mặc định tích) — gửi chữ xong gửi ảnh |
| Bấm *Ngắt kết nối* | Về "Đã ngắt"; `UserZaloSessions.DuLieuMaHoa` = NULL; lịch sử tin còn |
| `pm2 logs` | Không có stack trace nào của zalo-ca-nhan làm sập tiến trình; lỗi (nếu có) nằm trong `LoiCuoi` và hiện ở thanh trạng thái |

### 49.5 Chưa làm / biết trước

| Việc | Ghi chú |
|---|---|
| ~~`#MaDon` + gửi ảnh phiếu~~ | ✅ Đã làm (Nguyen chốt 27/11: #MaDon = số phiếu BH). `GET /api/zalocanhan/phieubh/tim?so=` (thêm quyền chức năng *banhang*); ảnh dựng từ **đúng HTML bản in** — `module.khohang.js` tách `htmlPhieuBanHang()` + `STYLE_IN_PHIEU_BH` khỏi `printPhieuBanHang()`, export `htmlPhieuBanHangDayDu` / `moXemPhieuBanHang`; html2canvas 1.4.1 nạp lười từ cdnjs. Máy không ra Internet thì nút này báo rõ lý do, chữ vẫn gửi được |
| ~~Thu hồi / xoá tin~~ · ~~bong bóng + thông báo~~ · ~~từng màu trong gợi ý~~ | ✅ v10.37 — xem §49.6 |
| Đã xem / đang gõ | Chưa đẩy `seen` về Zalo — đọc trong QLNoiBo thì điện thoại vẫn báo chưa đọc |
| Tìm trong tin, ghim, sticker | Chưa |
| ~~Nhóm Zalo~~ | ✅ v10.40 — nhóm gắn được khách (nhóm = đúng MỘT khách) ⇒ lên đơn, chốt đơn, phiếu + ảnh phiếu gửi vào nhóm. Xem §49.9 |
| Nhiều sale cùng một khách | `KhachHangZalo` dùng chung nên ai gắn trước, người sau thấy luôn |
| Dọn `backend\zalo_files\` | Chưa có lịch dọn |

### 49.6 🆕 v10.37 — bốn yêu cầu sau khi chạy thử thành công (Nguyen 27/11)

Anh gửi ảnh màn hình: đã nối, đã chat, đã lên đơn đặt #34761, đã lập phiếu PX261083 và gửi ảnh phiếu — tức v10.36 chạy thật. Bốn việc tiếp theo, **ba việc làm được, một việc chỉ làm được một nửa — nói rõ**:

| Yêu cầu | Làm gì | Giới hạn thật |
|---|---|---|
| **"Đồng bộ tin nhắn Zalo từ điện thoại"** | v10.37 mới làm phần **từ máy chủ Zalo** (`requestOldMessages` — tin ≤ 2 tuần Zalo giữ cho web, thiếu nhiều). | ⛔ Dòng cũ ở đây ghi "không có API" — **SAI**, xem **§49.7**: zca-js 2.4.0 có `syncMessages`, v10.38 đã làm đúng nút "Đồng bộ tin nhắn" của Zalo. |
| **"Bong bóng Zalo như chat nội bộ, thông báo tin đến"** | Bong bóng **Z** góc phải (trên bong bóng chat nội bộ), chấm xanh = đang nối / đỏ = rớt, số đỏ = chưa đọc; bấm = vào tab Zalo (bấm hộ link menu — app.js không nghe hashchange). **Thông báo Windows** khi tin đến mà không đang nhìn vào đúng cuộc chat (quyền xin lúc bấm bong bóng lần đầu); **Web Push** khi người đó không mở QLNoiBo (cùng hạ tầng chat nội bộ — cần VAPID trong `.env` + bật "Thông báo đẩy" ở chuông). Bấm thông báo → mở đúng hội thoại (`#KHOHANG/zalo/<thread>`). | Chỉ hiện cho người có quyền `KHOHANG/zalo` (nhìn `#navMenu`, không gọi thêm API). |
| **"Thu hồi, xoá tin nhắn"** | Dấu **⋮** trên mỗi tin (hiện khi rê chuột; điện thoại luôn hiện) → **Thu hồi** (chỉ tin mình, gỡ cả phía khách) · **Xoá phía tôi** (tin nào cũng được, khách vẫn thấy). Hỏi lại một câu rồi mới gọi Zalo; Zalo từ chối (thu hồi quá hạn) thì báo nguyên văn. | Thu hồi cần `cliMsgId` — Zalo cấp lúc gửi và **không trả về** qua API. Hai đường lấy: (a) tin chữ mình gửi từ QLNoiBo: ghim `Date.now` đúng trong phần đồng bộ của `sendMessage` (zca-js đặt `clientId = Date.now()` trước await đầu tiên) ⇒ biết trước; (b) tin Zalo vọng lại (selfListen) mang `cliMsgId` ⇒ ghi bù vào dòng đã có. Tin cũ trước v10.37 / ảnh thì thử bằng `msgId` — Zalo nhận hay không là do Zalo. |
| **"Tra thẻ kho: đánh mã hiện list rõ từng màu số lượng còn"** | Mỗi dòng gợi ý có thêm dải **từng màu + khả dụng** (`TonCai − DangGiu`, đơn vị chính); màu hết gạch xám. Bấm vẫn mở bảng màu để chọn SL/ĐVT. | — |

**CSDL:** `migration_v915.sql` — `UserZaloMessages` thêm `CliMsgID`, `DaXoa` (gác `COL_LENGTH`; chưa chạy v915 thì chat vẫn chạy, chỉ thu hồi/xoá báo "chưa chạy migration_v915").

**Anh làm:** chạy `database\migration_v915.sql` → `node --check` `backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `frontend\js\module.zalo.js` → copy 3 file đó + `backend\utils\kiem_zalo_ca_nhan.js` + `frontend\index.html` + `frontend\m.html` (`module.zalo.js` → **`?v=10.37`**) → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5.

| Thử | Mong đợi |
|---|---|
| Vào bất kỳ màn nào (không phải tab Zalo) | Bong bóng **Z** góc phải trên bong bóng chat, chấm xanh |
| Khách nhắn khi anh đang ở màn Lệnh SX | Số đỏ trên bong bóng +1 · thông báo Windows "Zalo: <tên>" · bấm thông báo → tab Zalo mở đúng cuộc chat, số đỏ về 0 |
| Đóng hẳn QLNoiBo (đã bật Thông báo đẩy ở chuông), khách nhắn | Thông báo đẩy của trình duyệt; bấm → mở QLNoiBo đúng cuộc chat |
| Rê chuột vào tin mình vừa gửi → ⋮ → Thu hồi | Tin thành "đã được thu hồi" ở QLNoiBo **và** mất ở điện thoại khách |
| ⋮ → Xoá phía tôi (tin của khách) | Mất ở QLNoiBo và ở Zalo của sale; khách vẫn thấy |
| Gõ `046` ở Tra thẻ kho | Dòng gợi ý hiện `BD26C046 …` kèm `Hồng đào 1 · Xanh 2 …` (số theo ĐVT chính) |
| ↻ Đồng bộ lại | Vài giây sau danh sách hội thoại/tin cập nhật; tin cũ hơn mức Zalo giữ cho web thì **không** xuất hiện (đúng như ghi trên nút) |

### 49.7 🆕 v10.38 — ĐỒNG BỘ TỪ ĐIỆN THOẠI (tôi đã nói sai ở §49.6, sửa lại) + dấu ⋮ đỏ

Ở §49.6 tôi ghi *"không có API cho việc đó"*. **Sai.** Anh gửi ảnh nút "Đồng bộ tin nhắn" của Zalo và tôi tra lại: Zalo **Web** có chức năng này, và **zca-js 2.4.0** (phát hành 23/11/2026, PR #403 "Feat/sync messages") đã làm đúng giao thức đó: `api.syncMessages({ from, deviceName, confirmTimeout, onProgress })` → máy chủ gửi yêu cầu → **điện thoại hiện hộp xác nhận** mang tên thiết bị → bấm Xác nhận → điện thoại đẩy hội thoại + tin nhắn (protobuf nén zstd, mã hoá riêng cho phiên) → thư viện giải mã, tra lại ID thật của người/nhóm → trả về. Đã đọc nguồn (`src/apis/syncMessages.ts`, `src/sync/proto.ts`) trước khi viết; bản 2.3.0 cài hôm trước **không có** hàm này.

| Việc | Làm gì |
|---|---|
| Nút **🔄 Đồng bộ** (thanh công cụ) | Hộp hai phần: **📱 Từ điện thoại** (chọn 7/14/30/90 ngày/1 năm → *Gửi yêu cầu tới điện thoại* → tiến độ: "mở Zalo trên điện thoại và bấm XÁC NHẬN…" → "điện thoại gửi N hội thoại" → "đã nhận N tin (k/n)" → "đang lưu" → "xong: nhận N, lưu mới M") và **☁️ Từ máy chủ Zalo** (cái cũ của v10.37). Tiến độ về qua SSE `zalo-dong-bo`; đóng hộp rồi mở lại vẫn thấy tiến độ đang chạy |
| Tên thiết bị trên điện thoại | **"QLNoiBo (máy chủ)"** — để sale biết đang xác nhận cho cái gì |
| Lưu | Qua `luuTin()` như tin thường: chống trùng theo MsgID; tin điện thoại không có mã toàn cục thì khoá `c<cliMsgId>` (như thư viện); **không** cộng chưa đọc; **không** đẩy từng tin — xong mới bảo màn hình tải lại. Đính kèm nằm ở `meta.attachs[]`; tin kiểu khác là chuỗi JSON → sticker/ảnh/tệp nhận dạng theo trường có thật |
| Người gửi | Giao thức trả ID đã "làm nhiễu", thư viện tra lại; tra không ra thì tin bỏ qua (đếm vào "bỏ"), người gửi không ra thì dựa trạng thái *Sent* để biết tin của mình |
| Dấu ⋮ thu hồi/xoá | **Màu đỏ**, nằm **ngay cạnh giờ** của tin (Nguyen 27/11), luôn hiện |

**Cần trên máy chủ (bắt buộc, không có là nút báo ngay lý do):**
```bat
cd /d D:\QLSX\backend
npm install zca-js@latest
npm ls zca-js            (phải là 2.4.0 trở lên)
pm2 restart all
```

**Anh làm:** lệnh trên → `node --check` 3 file (`backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `frontend\js\module.zalo.js`) → copy 3 file + `backend\utils\kiem_zalo_ca_nhan.js` + `index.html` + `m.html` (`module.zalo.js` → **`?v=10.38`**) → bộ kiểm → `pm2 restart all` → Ctrl+F5. (Nếu v10.37 chưa copy thì làm gộp: thêm `migration_v915.sql` trước.)

| Thử | Mong đợi |
|---|---|
| 🔄 Đồng bộ → 📱 *Gửi yêu cầu tới điện thoại* | Trong vài giây **điện thoại** hiện hộp "QLNoiBo (máy chủ) muốn đồng bộ tin nhắn" (hoặc thông báo của Zalo) → bấm Xác nhận |
| Trong lúc chờ | Hộp trên QLNoiBo ghi "📱 Mở Zalo trên điện thoại và bấm XÁC NHẬN đồng bộ (trong 2 phút)…" |
| Sau xác nhận | Tiến độ chạy; xong → danh sách hội thoại có thêm người cũ, mở một người → thấy tin từ *14 ngày trước* (hoặc khoảng đã chọn) đúng thứ tự thời gian, tin của mình nằm bên phải |
| Không xác nhận trong 2 phút / bấm Từ chối | Hộp báo lỗi nguyên văn của Zalo, không treo |
| Máy chủ còn zca-js 2.3.0 | Bấm nút → báo *"zca-js trên máy chủ chưa có syncMessages (cần bản ≥ 2.4.0)…"* kèm lệnh cài |
| Bấm ⋮ đỏ cạnh giờ | Hộp Thu hồi / Xoá phía tôi như v10.37 |

### 49.8 🆕 v10.39 — Phân quyền gắn/tạo khách cho sale + ảnh khách gửi lưu máy chủ (Nguyen 28/11)

**Vì sao "chỉ admin gắn được":** hộp *Gắn khách* lấy danh sách qua `/api/danhmuc/khachhang` — route đó đòi quyền **DANHMUC**. Sale không có ⇒ máy chủ trả 403 ⇒ mã v10.36 **nuốt lỗi** (`.catch(() => [])`) ⇒ ô chọn trống, chỉ còn mấy nút gợi ý theo SĐT. Admin có mọi quyền nên thấy đủ. Lỗi của tôi: nuốt lỗi thay vì nói (bài học "nút không có gì xảy ra").

**Chữa:** `danhmuc.js` tách cấu hình CRUD khách hàng thành hằng `KHACH_HANG_CRUD` (export); `zalocanhan.js` dựng **đúng bộ CRUD đó** ở `/api/zalocanhan/khachhang` dưới quyền **KHOHANG** + chức năng *zalo*, **chỉ GET + POST** (PUT/DELETE trả 405 — sửa/xoá khách vẫn ở Danh mục). Cùng cột, cùng kiểm trùng tên — không có form tạo khách thứ hai. Màn Zalo: danh sách lấy từ đó, lỗi thì hiện lý do ngay trên hộp; *Tạo khách mới*: có quyền DANHMUC thì mở form đầy đủ của Danh mục, không thì form gọn 5 ô (tên, SĐT, địa chỉ, email, ghi chú — thông tin hoá đơn bổ sung sau).

**Phân quyền cho một sale — chốt lại (Phân quyền › Thẻ kho hàng hóa):**

| Sale muốn | Cần |
|---|---|
| Nối Zalo, chat, tra thẻ kho, **gắn khách** (chọn trong danh mục) | KHOHANG **Xem** + chức năng *Zalo bán hàng* + *Thẻ kho / Tồn kho* |
| Lên đơn đặt, **tạo khách mới từ Zalo** | + KHOHANG **Thêm** + chức năng *Đơn khách đặt hàng* |
| Kết thúc đơn đặt → phiếu bán hàng, xem phiếu, gửi ảnh phiếu | + chức năng *Phiếu bán hàng* |
| Sửa / xoá khách, khai MST, nhóm khách | Danh mục › Khách hàng (quyền **DANHMUC**) — không mở ở màn Zalo |

Không cần cấp DANHMUC cho sale nữa.

**Ảnh/tệp khách gửi — lưu máy chủ** (anh chốt: *"ảnh khách gửi cũng lưu server, tôi tự dọn dẹp"*): tin **đến** có đính kèm → xếp hàng tải về `backend\zalo_files\<userId>\nhan_<ID>.<đuôi>` (ảnh kèm `nhan_<ID>_t.<đuôi>` cho ảnh nhỏ), tải xong đổi link trong CSDL sang đường nội bộ và đổi ngay trên màn đang mở. Tuần tự một tệp một lúc, trần 25 MB/tệp, chỉ host của Zalo; lỗi thì **giữ link CDN** (không mất tin). Tin đồng bộ từ điện thoại cũng đi đường này (nhiều ảnh thì tải dần vài phút). Tắt: `ZALO_LUU_DINH_KEM=0` trong `.env`. **Dọn:** xoá file trong thư mục đó (theo ngày sửa); tin tương ứng hiện "không còn tệp này trên máy chủ". Dung lượng: ảnh Zalo nén còn vài trăm KB/ảnh — 1.000 ảnh ≈ 300 MB.

**Anh làm:** `node --check` 4 file (`backend\routes\danhmuc.js` · `backend\routes\zalocanhan.js` · `backend\utils\zaloCaNhan.js` · `frontend\js\module.zalo.js`) → copy 4 file + `backend\utils\kiem_zalo_ca_nhan.js` + `index.html` + `m.html` (`module.zalo.js` → **`?v=10.39`**) → bộ kiểm → `pm2 restart all` → Ctrl+F5.

| Thử | Mong đợi |
|---|---|
| Tài khoản sale (không có DANHMUC) → Zalo bán hàng → *gắn khách* | Ô chọn **có đủ danh sách khách**, gắn được; có KHOHANG Thêm thì thấy nút *+ Tạo khách mới từ Zalo* → form gọn → Lưu & gắn |
| Sale tạo khách trùng tên | Báo đúng câu của Danh mục ("đã có khách… dùng bản ghi đó") — cùng một kiểm trùng |
| Admin → *+ Tạo khách mới* | Mở form đầy đủ của Danh mục như cũ |
| Khách gửi ảnh | Ảnh hiện ngay (link CDN), vài giây sau link đổi sang `/api/zalocanhan/file/nhan_…` (F12 → Network); file xuất hiện trong `backend\zalo_files\<userId>\` |
| Xoá file đó trên đĩa | Tin hiện ảnh vỡ / "không còn tệp này trên máy chủ" — chữ của tin vẫn còn |

### 49.9 🆕 v10.40 — Nhóm Zalo gắn được khách ⇒ chốt đơn + ảnh phiếu BH gửi vào nhóm (Nguyen 30/11)

Anh báo: *"Zalo bán hàng không gửi chốt đặt hàng với ảnh pbh vào nhóm được."*

**Vì sao:** v10.36 tôi **cố ý** chặn nhóm — "đơn là của một khách, nhóm thì nhiều người" (§49.5 có ghi). Chặn ở **bốn chỗ**: hàm `ganKhach()` thoát ngay khi `ht.LaNhom`; đầu cuộc chat và cột phải không vẽ link *gắn khách* cho nhóm; `GET /hoithoai` JOIN `KhachHangZalo` kèm `AND t.LaNhom = 0`. Không gắn được khách ⇒ cột phải khoá cả *Gửi sang đơn đặt* lẫn *Kết thúc đơn đặt → phiếu BH* (ảnh phiếu đi kèm bước này) với dòng "Chưa gắn khách — cần gắn mới lên được đơn đặt" mà không có cách nào gắn. Riêng gõ `#PX…` trong nhóm rồi bấm *Gửi ảnh phiếu* thì vẫn chạy từ trước — chỉ luồng chốt đơn bị khoá. Giả định cũ sai với thực tế của anh: khách sỉ thường có **một nhóm Zalo riêng** (sale + người của khách), chốt đơn và phiếu gửi vào đó chứ không gửi 1-1.

**Chữa (không đổi bảng, không migration):** nhóm gắn với **đúng một** khách — `KhachHangZalo.ZaloUID` giữ mã nhóm như mã người. *Giả định (chưa có tài liệu Zalo xác nhận):* mã nhóm và mã người không trùng nhau; nếu trùng thì hậu quả chỉ là nhóm hiện nhãn khách của người đó — gỡ bằng *đổi* khách, không hỏng dữ liệu. Bỏ lọc `LaNhom = 0` ở JOIN; mở `ganKhach()` + hai link *gắn* cho nhóm; hộp gắn nói rõ "nhóm = đúng một khách — nhóm nội bộ công ty thì đừng gắn". Gợi ý khách cho nhóm: **không** hỏi Zalo thông tin người (mã nhóm không phải mã người — tránh một cú gọi lạ trên tài khoản không chính thức), thay bằng (a) khách **đã gắn với thành viên từng nhắn trong nhóm** (tra `UserZaloMessages.NguoiGuiUID` ↔ `KhachHangZalo`, nhãn *✓thành viên nhóm*, nổi bật) và (b) tên nhóm khớp tên khách. Hộp soạn tin ghi rõ "gửi vào NHÓM … (mọi người trong nhóm đều thấy)". Gửi chữ / ảnh phiếu vào nhóm vẫn qua `guiTin` với `laNhom` (ThreadType.Group) như từ v10.36.

Một khách có thể gắn với **nhiều** hội thoại (1-1 với người mua + nhóm): *Đơn chờ xuất của khách* lọc theo khách nên mở nhóm vẫn thấy đơn lên từ chat 1-1 ⇒ *Kết thúc đơn đặt* trong nhóm là phiếu + ảnh vào nhóm. Nhóm có **hai** khách (hiếm) thì không gắn — chốt ở chat 1-1.

**Anh làm:** `cd /d D:\QLSX` → `node --check backend\routes\zalocanhan.js` + `node --check frontend\js\module.zalo.js` → copy 2 file đó + `backend\utils\kiem_zalo_ca_nhan.js` + `frontend\index.html` + `frontend\m.html` (`module.zalo.js` → **`?v=10.40`**) → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5.

| Thử | Mong đợi |
|---|---|
| Mở một nhóm Zalo có khách | Đầu cuộc chat có link *gắn khách*; cột phải khối 🏷️ có *gắn* |
| Bấm *gắn khách* trong nhóm | Hộp "Gắn nhóm … với khách hàng" + dòng cảnh báo "đúng một khách"; nếu người của khách đã gắn ở chat 1-1 thì có nút gợi ý *✓thành viên nhóm* |
| Gắn xong | Danh sách trái hiện 🏷️ tên khách dưới tên nhóm; cột phải mở *Gửi sang đơn đặt*; *Đơn chờ xuất* liệt kê đơn của khách (kể cả lên từ chat 1-1) |
| *Gửi sang đơn đặt* → Gửi qua Zalo | Tin chốt vào **nhóm**, điện thoại của anh thấy trong nhóm |
| *Kết thúc đơn đặt* → lưu phiếu → hộp soạn tích "Gửi kèm ảnh phiếu" → Gửi | Chữ rồi ảnh phiếu vào nhóm |
| Nhóm nội bộ (không gắn) | Như cũ — chat được, không lên đơn |

### 49.10 🆕 v10.41 — Đơn đặt LUÔN đồng bộ sang Zalo · giỏ gom theo từng hội thoại · ô tìm ghim đầu danh sách (Nguyen 30/11)

Anh yêu cầu: *"khi đặt hàng hay xóa ở Đơn khách đặt hàng đều cập nhật sang Zalo bán hàng luôn. Luôn luôn đồng bộ đơn đặt. Khi hoàn thành đơn đặt sang PBH thì ở Zalo bán hàng không còn hiện ở Đơn chờ xuất của khách / Đơn đặt đang gom. Ô tìm kiếm hội thoại, khách chuyển sang ngay đầu list danh sách khách, ghim cố định."*

**Vì sao trước đây lệch:** màn Zalo chỉ tải "Đơn chờ xuất" lúc mở hội thoại và sau chính thao tác của nó (gửi đơn, kết thúc đơn). Đơn đặt / xoá ở tab *Đơn khách đặt hàng*, phiếu BH lập từ tab *Phiếu bán hàng*, khách tự đặt trên web, hay một sale khác làm — màn Zalo không biết, cứ hiện số cũ cho tới khi đổi hội thoại. Thêm một lỗi thật tôi tìm ra khi rà: giỏ **"Đơn đặt đang gom" dùng chung một giỏ cho mọi hội thoại** — gom dòng cho khách A, bấm sang chat khách B thì dòng đó vẫn nằm đó, bấm *Gửi sang đơn đặt* là đơn của A ghi cho B. v10.41 sửa cả hai.

**Cách làm — canh CSDL, không chen vào chỗ ghi:** `DonKhachDatHang` được ghi từ ít nhất BỐN file (`khohang.js` đặt/sửa/xác nhận/xoá, `banhang.js` lưu/sửa/xoá phiếu, `public.js` khách tự đặt, `dms.js` đi tuyến) — mười mấy chỗ, toàn đường ghi của bán hàng thật. Chen "báo đổi" vào từng chỗ là mười mấy cơ hội làm hỏng phiếu chỉ để có thông báo, quên một chỗ là lại "vẫn như cũ". Thay vào đó `utils/canhDonDat.js` cứ **5 giây** (chỉ khi có người đang mở phần mềm) lấy **dấu vết** của đúng tập đơn mà "Đơn chờ xuất" hiển thị (COUNT + SUM(DonID) + MAX + CHECKSUM_AGG trên trạng thái/mã hàng/màu/số lượng/khách — cùng WHERE với `GET /api/banhang/donchoxuat`); dấu vết đổi ⇒ đẩy SSE `don-dat-doi` cho mọi người online. Màn Zalo nghe sự kiện ⇒ tải lại *Đơn chờ xuất* + khả dụng từng màu (DangGiu đổi theo đơn), gộp nhiều sự kiện dồn dập thành một lần; đang gõ số lượng ở cột phải thì đợi, không xoá mất số đang nhập. Lưới an toàn: tab ẩn / máy ngủ xong hiện lại cũng tải lại một lần. Bộ canh khởi động từ `routes/zalocanhan.js` — **không sửa `server.js`**. Đánh đổi đã chọn: trễ tối đa 5 giây + một câu COUNT/CHECKSUM nhẹ mỗi 5 giây, đổi lấy việc không đụng bốn file bán hàng và bắt được cả đơn sửa tay bằng SQL. Nếu sau này cần tức thì (<1 s) thì chuyển sang gọi `bus.guiToi` ở từng chỗ ghi — sự kiện và phía trình duyệt giữ nguyên.

Phiếu BH lập từ Zalo vẫn tải lại ngay như cũ (callback `sauKhiLuuPhieu`), không chờ 5 giây. *Đơn chờ xuất* lọc theo **khách đã gắn** nên đơn lên từ chat 1-1 hay từ nhóm của cùng khách đều hiện, hoàn thành ở đâu cũng biến mất ở mọi nơi.

**Giỏ "Đơn đặt đang gom" theo từng hội thoại:** đổi chat là đổi giỏ; quay lại chat cũ thì giỏ cũ còn nguyên (chưa gửi). Gửi xong giỏ của hội thoại đó rỗng. Giỏ nằm trong trình duyệt, tải lại trang là mất — như trước.

**Ô tìm:** chuyển từ thanh công cụ xuống **ngay đầu cột danh sách hội thoại**, đứng yên khi cuộn danh sách (cột là flex dọc, ô tìm `flex:none`, chỉ danh sách cuộn — không `position:sticky`). Đang tìm thì hội thoại khớp **tên / khách đã gắn** xếp lên đầu (bắt đầu bằng từ khoá trước, chứa từ khoá sau), khớp theo nội dung tin cuối xếp dưới; không tìm thì theo tin mới nhất như cũ. Trên điện thoại ô tìm nằm trong màn "Hội thoại".

*Giả định của tôi về câu "khách chuyển sang ngay đầu list danh sách khách, ghim cố định":* ô tìm nằm ngay đầu danh sách và cố định — nếu anh muốn thêm nút **ghim** từng hội thoại lên đầu (như Zalo), nói tôi, làm thêm một cột `GhimLuc` ở `UserZaloThreads` (migration nhỏ).

**Anh làm:** `cd /d D:\QLSX` → `node --check backend\utils\canhDonDat.js` · `node --check backend\routes\zalocanhan.js` · `node --check frontend\js\module.zalo.js` → copy **6 file**: `backend\utils\canhDonDat.js` (MỚI) · `backend\routes\zalocanhan.js` · `frontend\js\module.zalo.js` · `backend\utils\kiem_zalo_ca_nhan.js` · `frontend\index.html` · `frontend\m.html` (`module.zalo.js` → **`?v=10.41`**; nếu chưa copy v10.40 thì bản này đã gồm cả v10.40) → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5.

| Thử | Mong đợi |
|---|---|
| Mở Zalo bán hàng, gắn khách, để nguyên; ở tab *Đơn khách đặt hàng* (hoặc máy khác) đặt một đơn cho khách đó | Trong ≤ 5 giây *Đơn chờ xuất của khách* có đơn mới, khả dụng màu đó giảm |
| Xoá / huỷ đơn đó ở tab *Đơn khách đặt hàng* | ≤ 5 giây biến mất khỏi *Đơn chờ xuất*, khả dụng trả lại |
| Lập phiếu BH từ đơn ở tab *Phiếu bán hàng* | ≤ 5 giây *Đơn chờ xuất* không còn đơn đó |
| *Kết thúc đơn đặt* ngay trong Zalo | Biến mất ngay (như cũ) |
| Gom 2 dòng cho khách A → bấm sang chat khách B | *Đơn đặt đang gom* của B rỗng; quay lại A thấy 2 dòng |
| Cuộn danh sách hội thoại | Ô tìm đứng yên ở đầu cột |
| Gõ "hateco" | Hội thoại tên/khách bắt đầu bằng "hateco" lên đầu, sau đó hội thoại có chữ đó trong tên, cuối cùng hội thoại chỉ có chữ đó trong tin cuối |
| `pm2 logs` sau restart | Không có dòng `[canh-don-dat]` (có là CSDL lỗi câu dấu vết — gửi tôi dòng đó) |

### 49.11 🆕 v10.43 — Cuộc gọi hiện "sendBubbleMessage" · Công nợ hiện tại cạnh khách · Gửi file công nợ qua Zalo (Nguyen 1/12)

**(1) Cuộc gọi đi/đến hiện chữ "sendBubbleMessage".** Zalo đẩy sự kiện cuộc gọi như một tin mà `content` mang **tên hành động** (`TAttachmentContent` của zca-js có `action`/`params`; có khi content là chuỗi đúng bằng tên đó). v10.36 lấy `c.title` ⇒ in ra tên hành động. Tôi đã tra `src/models/Message.ts` + `listen.ts` của zca-js (1/12): **không có tài liệu cấu trúc `params` của cuộc gọi** ⇒ v10.43 dò MỀM: nhận ra cuộc gọi (msgType có `call`, hoặc content/action/title = `sendBubbleMessage`), in **"📞 Cuộc gọi thoại"** / **"📹 Cuộc gọi video"** + thời lượng + trạng thái (nhỡ / từ chối / bận) *nếu* đoán được từ tên khoá trong `params`; không đoán được thì chỉ "📞 Cuộc gọi thoại". **Không ghi chiều đi/đến vào chữ** — ảnh anh gửi cho thấy cả hai chiều nằm cùng một bên, tức `isSelf` của tin cuộc gọi chưa chắc là "ai gọi". Tin cũ đã lưu chữ "sendBubbleMessage" được đổi lúc vẽ (không sửa CSDL). Bong bóng cuộc gọi xám, nét đứt, nghiêng.

🔴 **Việc anh cần làm để tôi làm đúng lần sau:** máy chủ nay ghi **mẫu thô** của mọi tin cuộc gọi / tin kiểu chưa biết vào `D:\QLSX\backend\zalo_files\mau_tin_la.jsonl` (tối đa 5 mẫu mỗi loại, 200 dòng). Sau vài cuộc gọi (một đi, một đến, một nhỡ), mở file đó bằng Notepad, gửi tôi các dòng `"lyDo":"cuoc-goi"` — tôi sẽ đọc đúng trường để hiện chiều gọi, thời lượng, nhỡ hay không, và sửa bên bong bóng nếu Zalo đặt người gửi khác với người gọi. File chỉ có mã người dùng Zalo + nội dung sự kiện, không có cookie.

**(2) Công nợ hiện tại cạnh khách hàng.** Đầu cuộc chat và khối 🏷️ Khách hàng ở cột phải hiện `💰 Công nợ hiện tại: X đ` (đỏ = khách nợ, xanh = khách trả dư), rê chuột thấy *bán + điều chỉnh − đã thu − hàng trả lại · số chứng từ · ngày chứng từ gần nhất*, ↻ tính lại. Số lấy qua `GET /api/zalocanhan/hoithoai/:tid/congno` → **`congno.js` `soChiTietKH()`** — đúng sổ của phân hệ Công nợ, khớp theo TÊN khách như mọi màn; **không chép công thức thành bản thứ tư** (bài học 640 triệu 19/11). Cache 2 phút theo hội thoại; tải lại khi mở hội thoại, gắn/đổi khách, lập phiếu BH từ Zalo. Quyền: như mọi route màn Zalo (KHOHANG + chức năng *Zalo bán hàng*) — sale thấy nợ của khách mình đang chat, **không cần quyền CONGNO** (giả định theo yêu cầu của anh; muốn khoá thì nói).

**(3) Gửi file công nợ cho khách ngay trong chat** (anh: *"xuất file công nợ đến ngày, chọn chi tiết hay tổng hợp rồi gửi file luôn, không phải lưu ra"*): nút **📊 Gửi file công nợ** (cột phải) / link *📊 gửi file* (đầu chat) → hộp: **Tính đến ngày** (mặc định hôm nay) · **Tổng hợp** (một trang: tổng tiền hàng, điều chỉnh, đã thanh toán, hàng trả lại, **CÒN NỢ ĐẾN NGÀY** + bảng diễn biến theo tháng) hay **Chi tiết** (sổ chi tiết công nợ mẫu sổ kế toán — đúng sheet của nút "Xuất sổ" ở Công nợ — + từng dòng hàng của phiếu bán + từng phiếu thu, cả ba lọc tới ngày) · lời nhắn (tự soạn sẵn, sửa được) → **📨 Gửi cho khách qua Zalo**: máy chủ dựng Excel trong bộ nhớ (`congno.js` `fileCongNoKhach`) và gửi thẳng như một tệp (`guiTin`), không lưu `/uploads`, bản sao nằm ở `zalo_files\<userId>\` như mọi tệp đã gửi. Có thêm **⬇️ Tải về xem** nếu muốn xem trước. Nhóm thì file vào nhóm (mọi người tải được) — hộp nói rõ.

**Anh làm:** `cd /d D:\QLSX` → `node --check backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `backend\routes\congno.js` · `frontend\js\module.zalo.js` → copy 4 file đó + `backend\utils\kiem_zalo_ca_nhan.js` + `frontend\index.html` + `frontend\m.html` (`module.zalo.js` → **`?v=10.43`**) → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5. ⚠️ `congno.js` là file của phân hệ Công nợ đang chạy thật — chỉ **thêm** hàm và tham số tuỳ chọn, mọi nút cũ không đổi; `node --check` xong mới copy.

| Thử | Mong đợi |
|---|---|
| Gọi Zalo cho khách / khách gọi lại | Bong bóng xám "📞 Cuộc gọi thoại" (có thể kèm thời lượng); không còn "sendBubbleMessage"; tin cũ cũng đổi |
| `backend\zalo_files\mau_tin_la.jsonl` | Có dòng `"lyDo":"cuoc-goi"` sau cuộc gọi — gửi tôi |
| Mở hội thoại đã gắn khách | Đầu chat + cột phải có "💰 Công nợ hiện tại: … đ" khớp số *Còn nợ* ở Công nợ › Công nợ khách hàng |
| 📊 Gửi file công nợ → Tổng hợp → Gửi | Khách nhận file `cong_no_tong_hop_<ten>_den_<ngày>.xlsx`; toast báo còn nợ đến ngày + số chứng từ; file hiện trong chat |
| Chi tiết, đến ngày 31/10 | 3 sheet, sổ chi tiết có "Dư cuối kỳ" = còn nợ đến 31/10; phiếu sau 31/10 không có trong file |
| Chưa copy `congno.js` mới | Hộp báo 503 "copy lại backend\routes\congno.js" — không sập gì |

### 49.12 🆕 v10.44 — Tên như trên điện thoại · tab Ưu tiên/Khác · link mở được · cuộc gọi đọc đúng · tệp gửi không hiện · nhóm không nhận ảnh · ↩️ Nhập lại hàng từ Zalo (Nguyen 1/12)

**Cần `database\migration_v917.sql`** (4 cột mới ở `UserZaloThreads`: `TenZalo`, `LaBanBe`, `PhanLoai`, `NhanAnh` + dọn tin "chat.undo" lưu nhầm). Chưa chạy thì mọi thứ cũ vẫn chạy, chỉ các tính năng (1)(2)(6) báo "chưa chạy migration_v917" khi bấm.

**(1) "Tên đang không đồng bộ với Zalo trên điện thoại."** Điện thoại hiện **biệt danh** (tên gợi nhớ) anh đặt cho từng người; QLNoiBo chỉ có **tên Zalo** của họ (`dName` của tin / `getUserInfo` / `getAllFriends`). zca-js có `api.getAliasList()` (đọc theo trang 100 người) ⇒ máy chủ nạp bản đồ *userId → biệt danh* vào RAM, **ghi đè `TenHienThi`** của hội thoại 1-1 bằng biệt danh, tên Zalo gốc giữ ở cột `TenZalo` (tìm được theo cả hai; bỏ biệt danh trên điện thoại thì trả về tên Zalo). Chạy: 12 giây sau khi nối, sau "Đồng bộ", sau đồng bộ điện thoại, và mỗi 6 giờ; hoặc bấm **🔄 Đồng bộ → 🏷️ Đồng bộ tên ngay**. Tên người gửi trong nhóm, danh bạ "Nhắn người mới", thông báo đẩy cũng theo biệt danh; khi biệt danh khác tên Zalo, danh sách hiện dòng nhỏ "Zalo: …". Tên **nhóm** vẫn là tên nhóm (như điện thoại).

**(2) Tab Ưu tiên / Khác** (anh: *"phân loại như ở Zalo mobile"*, ảnh 15:14): hai tab ngay dưới ô tìm. **Ưu tiên** = nhóm + người trong danh bạ Zalo; **Khác** = người lạ (`LaBanBe` đồng bộ từ `getAllFriends`, theo lô 500 mã). Chưa biết (chưa đồng bộ / chưa chạy v917) thì xếp Ưu tiên — không giấu ai. Đầu cuộc chat có link *📤 chuyển sang Khác* / *📥 chuyển sang Ưu tiên* (`PhanLoai` tay — thắng máy). Đang gõ ô tìm thì tìm trong **cả hai** tab. Mỗi tab có bong bóng số hội thoại chưa đọc. Tab đang chọn nhớ ở trình duyệt.

**(3) "Khách gửi link nhưng không mở được."** Hai dạng trong ảnh anh gửi: (a) URL gõ trong chữ (facebook.com/…) — nay **tự thành link** mở tab mới (`rel="noopener noreferrer"`, chỉ `http(s)://`, dấu câu cuối không ăn vào link); (b) **thẻ link** Zalo (Shopee…) — máy chủ đã lưu `href` ở `DinhKemUrl` nhưng màn chỉ vẽ tiêu đề; nay vẽ thành **thẻ bấm được** (ảnh xem trước chỉ khi ảnh nằm trên host Zalo — proxy từ chối host khác). Tin cũ vẽ y hệt, không sửa CSDL. ⚠️ Không dùng lookbehind trong regex — iPad/Safari cũ ném lỗi lúc parse là **sập cả file**.

**(4) Cuộc gọi đọc đúng — nhờ `mau_tin_la.jsonl` anh gửi (10 mẫu).** Cấu trúc thật: `msgType "chat.recommended"`, `content.title "sendBubbleMessage"`, `action "recommened.calltime"` (có nói chuyện) | `"recommened.misscall"` (nhỡ) — Zalo viết sai chính tả, tôi so cả hai dạng; `params` là chuỗi JSON `{duration (GIÂY), isCaller (1 = tài khoản này gọi), reason, calltype (0 thoại / 1 video)}`. Chữ theo đúng Zalo điện thoại: **"📞 Cuộc gọi thoại đi · 1:27"**, **"📞 Cuộc gọi thoại đến · 0:14"**, **"📞 Cuộc gọi nhỡ (không trả lời)"**, **"📹 Cuộc gọi video nhỡ"**, gọi đi không thành: **"📞 Cuộc gọi thoại đi · không thành (bị từ chối)"**. 🔶 *Giả định từ 5 mẫu nhỡ, chưa có tài liệu Zalo:* `reason` 2 = không trả lời (thấy ở cuộc gọi đến anh không bắt), 3 = bị từ chối, 4 = người gọi huỷ (thấy ở cuộc gọi đi); `calltype 1` = video (1 mẫu). Mã lạ in "mã N" và vẫn ghi mẫu thô (`lyDo: cuoc-goi-ly-do-la`) — gặp thì gửi tôi. Chiều đi/đến lấy từ `isCaller`, không từ `isSelf`. Tin cuộc gọi cũ (trước v10.44) giữ chữ cũ.

**(5) `chat.undo`** (3 mẫu "kieu-chua-biet" trong file anh gửi) là **thông báo thu hồi** của Zalo (`content.globalMsgId` = tin bị thu hồi), tới qua cả `message`/`old_messages`/đồng bộ chứ không chỉ sự kiện `undo` — từng bị lưu thành tin "[chat.undo]". Nay: đánh dấu `DaThuHoi` cho tin bị thu hồi (khớp `MsgID`, hoặc `CliMsgID` / `c<cliMsgId>` với tin đồng bộ), không lưu dòng mới; migration_v917 ẩn các dòng lưu nhầm; màn cũng không vẽ loại này.

**(6) "Tải file lên không hiện lên."** Tôi không có F12 của anh nên vá **ba chỗ có thể gây ra**: (a) tin mình gửi qua API mà Zalo **vọng lại trước** (selfListen) ⇒ `luuTin` thấy trùng, trước đây trả `null` ⇒ màn không có gì để vẽ — nay trả đúng dòng đã có, và link **nội bộ** (`/api/zalocanhan/file/…`, không hết hạn) luôn thắng link CDN bất kể bên nào tới trước; (b) **chữ + tệp không phải ảnh** (chính là file công nợ v10.43!) zca-js gửi thành **hai tin Zalo** ⇒ trước đây lưu một dòng mang msgId của tin chữ, tin tệp vọng lại không khớp ⇒ hiện lệch/thiếu — nay lưu hai dòng đúng hai msgId; (c) màn: mọi đường gửi tệp (📎, ảnh phiếu BH, ảnh phiếu nhập lại) đi qua một hàm `guiTepLenHoiThoai` — thay/chèn tin trả về, **không có tin thì tải lại 40 tin cuối**, lỗi nói rõ "Không gửi được tệp: …", tệp sai loại chặn ngay ở trình duyệt. **Nếu sau bản này vẫn không hiện:** F12 → Network → bấm dòng `tep` → gửi tôi tab Response (và `pm2 logs` dòng `[zalo-ca-nhan]`).

**(7) Nhóm "không nhận ảnh"** (anh: *"mặc định là nhận ảnh, có lựa chọn không nhận ảnh"*): đầu cuộc chat của **nhóm** có *🖼️ nhận ảnh* / *🚫 không nhận ảnh* (hỏi lại khi tắt). Tắt ⇒ ảnh/video nhóm đó **không tải về máy chủ** (đỡ đầy đĩa với nhóm hay rải ảnh), khung chat chỉ hiện dòng "🖼️ Ảnh (nhóm tắt nhận ảnh — bấm để xem)" mở link Zalo (có hạn), không tải qua proxy cho tới khi bấm; tệp PDF/Excel vẫn nhận bình thường; ảnh đã tải trước khi tắt vẫn hiện. Theo từng sale (cột ở `UserZaloThreads` của người đó). Bật lại bất cứ lúc nào (ảnh trong lúc tắt không tải lại).

**(8) ↩️ Nhập lại hàng (khách trả) → gửi ảnh phiếu** (anh: *"gọi nguyên luồng phiếu nhập lại, khi xong gửi ảnh cho khách"*): nút ở khối 🏷️ Khách hàng (cột phải, khi đã gắn khách). Bấm ⇒ mở **đúng form** của Thẻ kho › Nhập lại (`module.nhaplai.js openForm`) với **khách chọn sẵn + phiếu xuất của khách đã nạp**; lưu ⇒ backend `nhaplai.js` ghi tồn + trừ công nợ như mọi khi ⇒ màn Zalo đọc lại phiếu, dựng ảnh từ **đúng HTML bản in** (`htmlPhieuNhapLaiDayDu` — bản in và ảnh dùng chung một thân) và gửi vào hội thoại kèm chữ "Phiếu nhập lại hàng (khách trả) số NL… — trừ công nợ … đ", rồi tính lại 💰 công nợ. Không có HTML phiếu thứ hai trong `module.zalo.js`. **Quyền:** cần quyền *Thêm* ở chức năng **Nhập lại** (KHOHANG/nhaplai) — thiếu thì nút vẫn hiện nhưng khoá và nói lý do (backend `/api/nhaplai` vẫn kiểm). Khách chưa có phiếu bán nào ⇒ form báo rõ, không đóng im. Chuyển hội thoại trong lúc lập phiếu ⇒ phiếu vẫn lưu, ảnh KHÔNG gửi (toast nói rõ, gửi tay sau).

**Anh làm:** `sqlcmd … -i database\migration_v917.sql` (hoặc SSMS; chạy lại an toàn) → `cd /d D:\QLSX` → `node --check backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `frontend\js\module.zalo.js` · `frontend\js\module.nhaplai.js` → copy 4 file đó + `backend\utils\kiem_zalo_ca_nhan.js` + `frontend\index.html` + `frontend\m.html` (`module.zalo.js` và `module.nhaplai.js` → **`?v=10.44`**, cả hai file HTML) → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5. Tên theo điện thoại tự đồng bộ ~12 giây sau khi Zalo nối lại (hoặc bấm Đồng bộ tên ngay).

| Thử | Mong đợi |
|---|---|
| Nối Zalo, đợi 15 giây | Danh sách hội thoại hiện đúng tên như điện thoại; người có biệt danh khác tên Zalo có dòng nhỏ "Zalo: …"; tìm theo tên Zalo cũ vẫn ra |
| Tab Khác | Chỉ người lạ (không trong danh bạ); nhóm luôn ở Ưu tiên; chuyển tay ở đầu chat thì sang tab kia ngay |
| Khách gửi link Facebook / thẻ Shopee | Bấm mở tab mới đúng trang |
| Gọi đi 14 giây / khách gọi đến / nhỡ | "📞 Cuộc gọi thoại đi · 0:14" / "… đến · m:ss" / "📞 Cuộc gọi nhỡ (không trả lời)" |
| Khách thu hồi một tin | Tin đó đổi thành "Tin nhắn đã được thu hồi"; KHÔNG có bong bóng "[chat.undo]" |
| 📎 gửi xlsx / 📊 gửi file công nợ kèm lời nhắn | Hiện lời nhắn + tệp (hai bong bóng), không mất, không nhân đôi |
| Nhóm: 🚫 không nhận ảnh → thành viên gửi ảnh | Dòng "🖼️ Ảnh (nhóm tắt nhận ảnh — bấm để xem)", `zalo_files\<uid>\` không có file mới |
| ↩️ Nhập lại hàng → lưu | Toast "Đã lưu phiếu NL…", ảnh phiếu nhập lại xuất hiện trong chat, 💰 công nợ giảm đúng số |
| Chưa chạy v917, bấm 🚫 / chuyển tab | Toast "Chưa chạy database\migration_v917.sql" — không sập |

🔶 **Chưa làm / biết trước (giả định của tôi):** tên **nhóm** không có biệt danh (Zalo không có); `getAliasList` có từ zca-js nào tôi chưa tra được phiên bản chính xác — thư viện cũ không có hàm thì bỏ qua (tên như cũ), **không lỗi**; "Khác" của Zalo còn gồm cả tin từ người lạ mà anh đã *trả lời* (Zalo vẫn để Khác cho tới khi kết bạn) — ở đây cũng vậy; quy tắc "không nhận ảnh" chỉ chặn ảnh/video, không chặn sticker/tệp.

### 49.13 🆕 v10.45 — ĐỒNG BỘ TRẠNG THÁI NGUYÊN BẢN TỪ ZALO ĐIỆN THOẠI (Nguyen 1/12)

Anh: *"Nên đồng bộ các trạng thái nguyên bản từ Zalo mobile như tắt thông báo, tên, phân loại ưu tiên hay khác. Khi Zalo mobile như nào đồng bộ sang như thế."*

**Cần `database\migration_v919.sql`** (6 cột ở `UserZaloThreads`). Tôi tra `zca-js/src/apis.ts` (1/12) — **bốn trạng thái này Zalo CHO ĐỌC thật**, không phải đoán:

| Trạng thái trên điện thoại | Hàm zca-js | QLNoiBo làm gì |
|---|---|---|
| **Tên gợi nhớ (biệt danh)** | `getAliasList` | đã làm ở v10.44 (§49.12) |
| **🔕 Tắt thông báo** (cả "tắt vĩnh viễn" lẫn "tắt tới giờ X") | `getMute` | biểu tượng 🔕 cạnh tên + **QLNoiBo cũng không báo**: không thông báo Windows, không Web Push. Tin vẫn về, vẫn cộng số chưa đọc (xám) |
| **📌 Ghim hội thoại** | `getPinConversations` | ghim lên **đầu danh sách** (máy chủ `ORDER BY DaGhim DESC`) |
| **Phân loại (nhãn)** — Khách hàng / Gia đình / Trả lời sau… | `getLabels` | chip màu + emoji **đúng màu Zalo** dưới tên, ở cả danh sách lẫn đầu cuộc chat |
| **🗄️ Lưu trữ** | `getArchivedChatList` | ẩn khỏi danh sách như Zalo; cuối danh sách có link *"🗄️ Hiện N hội thoại đã lưu trữ"* |

🔴 **MỘT CHIỀU — Zalo điện thoại → QLNoiBo.** Thư viện *có* `setMute` / `setPinnedConversations` / `updateLabels` nhưng tôi **cố ý không dùng**: mỗi lệnh ghi lên tài khoản Zalo cá nhân là thêm rủi ro bị khoá, trong khi đổi trên điện thoại vừa nhanh vừa an toàn. Anh đổi trên điện thoại ⇒ QLNoiBo chép sang (tự động: 20 giây sau khi nối, mỗi 6 giờ, và khi bấm **🔄 Đồng bộ → 🏷️ Đồng bộ tên + trạng thái ngay**).

**Về "Ưu tiên / Khác":** Zalo **không công bố** cách nó chia hai tab đó qua API nào (tôi đã rà hết 160 hàm của zca-js). Nên tab Ưu tiên/Khác vẫn theo luật v10.44 — nhóm + người trong danh bạ = Ưu tiên, người lạ = Khác, chuyển tay thì nhớ — chứ **không phải** chép từ điện thoại. Nếu anh thấy một hội thoại nằm khác với điện thoại thì bấm *📤 chuyển sang Khác* / *📥 chuyển sang Ưu tiên*, QLNoiBo nhớ theo người đó.

**Chắc chắn / chưa chắc:** `getMute` **không có tài liệu đơn vị thời gian** (giây hay mili-giây) ⇒ tôi **không đoán**: so hạn bằng chính `currentTime`/`systemTime` mà Zalo trả trong cùng bản ghi, rồi mới quy ra mili-giây để lưu — sai đơn vị cũng không tính nhầm "còn tắt hay hết hạn". `getArchivedChatList` thì chính zca-js ghi *"items: unknown[] — @TODO check type"* ⇒ tôi chỉ nhận dạng đã biết (chuỗi id / `id` / `threadId` / `conversationId`); gặp dạng lạ thì **bỏ qua + ghi mẫu** vào `zalo_files\mau_tin_la.jsonl` (`"lyDo":"luu-tru-dang-la"`) — gặp thì gửi tôi. Thư viện cũ thiếu hàm nào thì **ba mục kia vẫn đồng bộ**, mục thiếu giữ nguyên giá trị cũ và nói ra ở toast.

**Anh làm:** chạy `database\migration_v919.sql` (**-d QLNoiBo**) → `node --check backend\utils\zaloCaNhan.js` · `backend\routes\zalocanhan.js` · `frontend\js\module.zalo.js` → copy 3 file đó + `backend\utils\kiem_zalo_ca_nhan.js` + `frontend\index.html` + `frontend\m.html` (`module.zalo.js` → **`?v=10.45`**, cả hai HTML) → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5. Làm **cùng đợt với v917/v10.44** cũng được (cùng bộ file).

| Thử | Mong đợi |
|---|---|
| Trên điện thoại: tắt thông báo một nhóm → đợi 6 giờ hoặc bấm Đồng bộ | Nhóm đó có 🔕; có tin mới thì **không** bật thông báo Windows, số chưa đọc vẫn tăng (màu xám) |
| Ghim 2 hội thoại trên điện thoại | Hai hội thoại đó lên **đầu** danh sách, có 📌 |
| Phân loại "Khách hàng" cho vài người | Chip màu đúng màu Zalo hiện dưới tên |
| Lưu trữ một hội thoại | Biến khỏi danh sách; cuối danh sách có "🗄️ Hiện 1 hội thoại đã lưu trữ" |
| Bỏ tắt thông báo trên điện thoại → Đồng bộ | 🔕 mất, thông báo chạy lại |
| zca-js cũ (thiếu getLabels) | Toast nói rõ "Phần chưa lấy được: phân loại: …", ba mục kia vẫn đồng bộ |
| Chưa chạy v919 | Toast "trạng thái: chưa chạy migration_v919"; mọi thứ khác như cũ |
| Đang mở màn Zalo, máy chủ tự đồng bộ (20 giây sau khi nối) | Danh sách **tự** đổi theo (ghim/🔕/nhãn) — không phải F5 |

---

## 50. 🆕 v10.42 — QUỸ PHÉP NĂM · ĐƠN XIN NGHỈ TỰ PHỤC VỤ CÓ DUYỆT · PHÉP CÓ LƯƠNG (Nguyen 30/11/2026)

Anh yêu cầu: *"Sửa nghỉ phép được hưởng nguyên lương cơ bản nếu vẫn còn phép năm. Khi làm đơn nghỉ phép check số phép năm còn được nghỉ. Viết chức năng tính nghỉ phép từng người. Mỗi năm tính lại phép không cộng dồn năm nay sang năm khác. Tính tự động & Cronjob … 1 ngày/tháng làm việc, tự động cộng dồn vào đầu mỗi tháng và tự khởi tạo quỹ phép đầu năm mới. Nhập tay & Điều chỉnh … Tích hợp Đơn xin nghỉ & Bảng lương."* Phiếu hỏi 30/11 anh chốt: mốc = **hết thử việc + 1** · vào giữa tháng ⇒ **tính từ tháng sau** · số dư ban đầu **HR nhập "còn X đến hết tháng T"** · duyệt = **HR hoặc quản lý trực tiếp** · vượt quỹ **cho gửi, ngày vượt không lương** · thâm niên **máy tự cộng đầu năm**.

### 50.1 Luật (một chỗ: `backend/utils/phepNam.js`)

| Việc | Luật |
|---|---|
| Mốc bắt đầu tính phép | `NgayHetThuViec` (hợp đồng, sớm nhất) + 1 → không có: hợp đồng loại *Thử việc* có Đến ngày + 1 → không có: `NhanVien.NgayVao` → không có gì: **không tính**, màn hình ⚠️ "khai Ngày vào" |
| Tích luỹ | **1 ngày / tháng làm việc**, cộng **đầu tháng**. Tháng m được tính khi mốc ≤ ngày 1 tháng m (vào 16/3 ⇒ tháng 4 mới có; chính thức đúng 1/3 ⇒ tháng 3 có) và còn làm việc ngày 1 tháng m |
| Thâm niên | Đủ mỗi **5 năm** làm việc (từ Ngày vào, kể cả thử việc) tính đến **1/1** ⇒ +1 ngày, cộng đầu năm (BLLĐ 2019 Đ.114). Vào 2/1/2021 ⇒ 1/1/2026 chưa tròn 5 ⇒ 2027 mới có |
| Năm mới | Tính lại từ đầu — **không cộng dồn** phép chưa nghỉ sang năm sau |
| Đầu kỳ (khi mới áp dụng) | HR nhập "còn **X** ngày đến hết tháng **T**" ⇒ máy chỉ cộng tháng từ T+1, chỉ trừ phép đã nghỉ từ T+1, **không cộng thâm niên năm đó** (coi như đã trong X). Mỗi người mỗi năm **một** dòng, nhập lại = ghi đè |
| Thưởng / điều chỉnh | HR cộng phép thưởng (+) hoặc điều chỉnh (±) có lý do; tính vào năm ghi trên dòng, kể từ tháng ghi |
| Đã dùng | Số ngày mã **P** trong `ChamCongNgay` — nguồn bảng lương đang đọc (giấy HR, đơn đã duyệt, sửa tay chấm công đều vào đây; cùng cách đếm `soNgayNghiCuaDong`: giấy nửa ngày 0,5) |
| Vượt quỹ | Ngày P vượt tự thành **không lương** trên bảng lương; **thứ tự tháng** (tháng trước dùng trước) |
| Bảng lương | Phép **trong quỹ** = lương CB ngày (kiểu Tháng: lương CB ÷ công chuẩn; kiểu Ngày: đơn giá ngày) × số ngày, **cộng vào "Lương theo ngày công"**. Lương cố định tháng: không cộng thêm. Chuyên cần / xăng / ăn ca / tỷ lệ công **không đổi** — phép vẫn là ngày nghỉ (luật v9.72–v9.79) |

**Không có bảng lưu "số phép còn lại".** Mọi con số là hàm của (mốc, năm, tháng, bảng điều chỉnh, chấm công) ⇒ sửa ngày vào / ngày hết thử việc / giấy nghỉ là số đúng lại ngay, không có số chết. "Cron đầu tháng" anh yêu cầu vì vậy **không phải nơi sinh số**: lịch 00:15 ngày 1 hằng tháng (node-cron, giờ VN, khởi động từ `routes/payroll.js` — không sửa `server.js`) chỉ ghi log *"cộng phép tháng m cho N người"* và gửi thông báo trong phần mềm cho từng nhân viên có tài khoản ("Tháng m bạn được cộng 1 ngày phép — còn X"; tháng 1 nói thêm thâm niên và nhắc phép năm cũ không chuyển). pm2 restart giữa chừng, máy tắt ngày 1 — quỹ vẫn đúng.

*Cách khác tôi đã cân nhắc và bỏ:* (a) bảng sổ cái cộng dồn từng tháng bằng cron — số lệch khi sửa ngày vào/hết thử việc lùi ngày, cron lỡ chạy là thiếu phép, phải viết thêm "tính lại sổ"; (b) trừ phép ngay lúc duyệt đơn vào một cột `PhepConLai` — sinh con số thứ hai lệch với chấm công (bài học v10.02: nguồn số là `ChamCongNgay`), sửa tay chấm công là lệch mà không ai biết.

### 50.2 Đơn xin nghỉ tự phục vụ (MYPAY › **Nghỉ phép của tôi**, tab mới, tick sẵn)

- Nhân viên thấy quỹ năm (được hưởng / đã nghỉ / còn / vượt, từng tháng, cách tính), gửi đơn **P** hoặc **KL** (TS/TN do HR lập), từ hôm nay trở đi, nửa ngày được; màn hình báo trước *"xin 3 ngày, quỹ còn 2 — 1 ngày vượt sẽ KHÔNG lương"* nhưng **vẫn gửi được**; rút đơn khi còn *Chờ duyệt*. Trùng khoảng với giấy đang chờ/đã duyệt thì chặn.
- Đơn gửi = `PhieuNghi` trạng thái **Chờ duyệt**, `NguonTao = NV` — **chưa vào chấm công**. `apDungPhieuNghiThang` chỉ áp phiếu **Đã duyệt** (giấy HR tạo như cũ = Đã duyệt ngay; mọi giấy cũ nhận mặc định này nên không đổi nghĩa).
- **Ai duyệt:** (1) HR = quyền **sửa** phân hệ Tính lương + chức năng *Giấy nghỉ phép* không bị tắt — thấy mọi đơn (ở tab *Giấy nghỉ phép* khối "đơn chờ duyệt", và ở MYPAY); (2) **quản lý trực tiếp** = người có tài khoản gắn hồ sơ nhân viên được khai ở **Nhân sự › Hồ sơ › Quản lý trực tiếp (duyệt đơn nghỉ)** (cột `NhanVien.QuanLyID` mới) — thấy đơn của người dưới quyền ở MYPAY. Máy chủ kiểm cả hai ở `quyenDuyetDon`.
- Duyệt ⇒ kiểm quỹ lúc duyệt (số có thể đã đổi), ghi vào chấm công (`apVaDanhDauPhieuNghi` — máy thắng giấy như cũ, bảng lương tự tính lại), báo nhân viên (thông báo trong phần mềm + Web Push) kèm *"vượt quỹ x ngày — phần vượt không lương"* nếu có. Từ chối bắt buộc lý do, nhân viên thấy lý do. Gửi đơn thì quản lý trực tiếp được báo.
- Đường **route** mới (`routes/payroll.js`, literal trước `:param`): `GET/POST /chamcong/phepnam[/cuatoi|/:nhanVienId|/dieuchinh]`, `GET/POST /chamcong/phieunghi/cuatoi`, `DELETE /chamcong/phieunghi/cuatoi/:id`, `GET /chamcong/phieunghi/choduyet`, `POST /chamcong/phieunghi/:id/duyet|tuchoi`.

### 50.3 Màn HR

- **Tính lương › Ngày nghỉ theo năm**: thêm 3 cột **Được hưởng / Còn lại / Vượt** (+ tổng), ⚠️ ai chưa có mốc; bấm số *Được hưởng* ⇒ hộp quỹ phép: từng khoản cấu thành, phép từng tháng (tháng trước mốc đầu kỳ xám), danh sách dòng đã nhập, form **Số dư đầu kỳ / Phép thưởng / Điều chỉnh** (quyền sửa). Ghi xong bảng lương tháng này được đánh dấu tính lại.
- **Tính lương › Giấy nghỉ phép**: khối vàng "đơn nhân viên gửi đang chờ duyệt" (mọi tháng) với Duyệt / Từ chối; cột **Trạng thái** (HR tạo / NV gửi, người duyệt, lý do từ chối). Lưu giấy P báo luôn quỹ còn / vượt.
- **Bảng lương**: cột Phép ghi *"3 (CL 2)"* + rê chuột thấy tiền; phiếu lương tách *Ngày phép có lương (trong quỹ năm)* / *Ngày phép không lương (vượt quỹ)* và dòng *trong đó: lương ngày phép có lương*; bản in cột Phép ghi "(CL x)". Excel 29 cột **không đổi** (tiền phép đã nằm trong cột Lương). Cột `BangLuongChiTiet.SoPhepCoLuong / LuongPhep` là ảnh chụp; bảng tính trước v916 in như cũ.

### 50.4 Quyền

| Ai | Cần |
|---|---|
| Nhân viên xem quỹ, gửi/rút đơn | tài khoản **gắn hồ sơ nhân viên** (MYPAY tự mở; chức năng *Nghỉ phép của tôi* tick sẵn, nằm trong danh sách trắng `loadUserContext.js`) |
| Quản lý trực tiếp duyệt | như trên + được khai là *Quản lý trực tiếp* trên hồ sơ của nhân viên đó |
| HR duyệt, tạo giấy, nhập đầu kỳ / thưởng | Tính lương **sửa** + chức năng *Giấy nghỉ phép* / *Ngày nghỉ theo năm* |

### 50.5 Anh làm

1. `database\migration_v916.sql` (tạo `PhepNamDieuChinh`; `PhieuNghi` + TrangThai/NguoiDuyetID/DuyetLuc/LyDoTuChoi/NguonTao; `NhanVien.QuanLyID`; `BangLuongChiTiet.SoPhepCoLuong/LuongPhep`; ChucNang `MYPAY/nghiphepcuatoi`). Không sửa dữ liệu cũ. Cuối file có câu liệt kê **người chưa có mốc** — HR khai Ngày vào cho họ.
2. `cd /d D:\QLSX` → `node --check` 10 file: `backend\utils\phepNam.js` · `backend\utils\nghiPhep.js` · `backend\utils\luongCongNhat.js` · `backend\utils\loadUserContext.js` · `backend\routes\payroll.js` · `backend\routes\hrm.js` · `frontend\js\module.payroll.js` · `frontend\js\module.mypay.js` · `frontend\js\module.hrm.js` · `backend\utils\kiem_phep_nam.js`.
   ⚠️ **`backend\routes\hrm.js` bản trên C: có MỘT byte NUL** (ripgrep báo "binary file", có từ TRƯỚC khi sửa hôm nay — không phải do lần sửa này). V8 chấp nhận NUL trong chuỗi/comment, ngoài đó là lỗi cú pháp. Nếu `node --check` đỏ: tìm và xoá bằng PowerShell  `$b=[IO.File]::ReadAllBytes('backend\routes\hrm.js'); $i=[Array]::IndexOf($b,[byte]0); $i; [Text.Encoding]::UTF8.GetString($b[([Math]::Max(0,$i-120))..($i+40)])`  (in vị trí + ngữ cảnh) rồi  `[IO.File]::WriteAllBytes('backend\routes\hrm.js',[byte[]]($b|?{$_ -ne 0}))`. `kiem_phep_nam.js` cũng in ⚠️ số byte NUL của từng file (chỉ báo, không tính sai).
3. Copy 10 file trên + `frontend\index.html` + `frontend\m.html` (`module.payroll.js` / `module.mypay.js` / `module.hrm.js` → **`?v=10.42`**) + `database\tao_file_cai_dat.js` (thêm v910–v916 vào danh sách gộp).
4. `node backend\utils\kiem_phep_nam.js` → `pm2 restart all` (mọi người đăng nhập lại để thấy tab MYPAY mới) → Ctrl+F5.
5. HR: **Nhân sự › Hồ sơ** khai *Quản lý trực tiếp* cho từng người (hoặc để trống = chỉ HR duyệt); **Tính lương › Ngày nghỉ theo năm › bấm số Được hưởng** nhập *số dư đầu kỳ* "còn X đến hết tháng 11" cho người đang có phép tồn theo sổ cũ (năm 2026). Không nhập = máy tính thuần từ mốc (người cũ sẽ ra 11 ngày cho 2026 tới tháng 11 trừ P đã nghỉ cả năm).

| Thử | Mong đợi |
|---|---|
| Ngày nghỉ theo năm 2026 | Người chính thức 16/3/2026, tới tháng 11: Được hưởng **8** (T4…T11); người vào 1/1/2021 có thêm thâm niên +1 |
| Nhập đầu kỳ "còn 5 đến hết tháng 10" | Được hưởng = 5 + 1 (T11); Đã dùng chỉ đếm P tháng 11 |
| Tài khoản nhân viên → MYPAY › Nghỉ phép của tôi → gửi đơn P 3 ngày khi còn 2 | Gửi được, báo "1 ngày vượt sẽ không lương"; đơn *Chờ duyệt*; chưa thấy P trong chấm công |
| Quản lý trực tiếp (đã khai) đăng nhập → MYPAY › Nghỉ phép của tôi | Thấy khối "Đơn chờ tôi duyệt" → Duyệt → nhân viên nhận thông báo; chấm công có P; bảng lương tháng đó tự tính lại |
| Bảng lương tháng có 3 P, quỹ còn 2 trước tháng | Cột Phép "3 (CL 2)"; Lương = lương CB/26 × (công + 2); phiếu lương 2 có lương / 1 không lương |
| Chưa chạy v916 | Bảng lương cảnh báo "CHƯA chạy migration_v916 — phép không lương như cũ"; MYPAY báo chưa gửi đơn được; không có gì sập |

### 50.6 Giả định của tôi (anh bác nếu sai)

- Tháng nghỉ việc: tính nếu còn làm ngày 1 tháng đó (đối xứng với luật "vào giữa tháng tính tháng sau"). Phép chưa nghỉ khi thôi việc **không** thanh toán tiền ở đây (ngoài phạm vi).
- Thâm niên tính từ `NgayVao` (kể cả thử việc) — luật tính "thời gian làm việc cho một NSDLĐ".
- Người vào giữa tháng nhưng thử việc 2 tháng: mốc = ngày hết thử việc + 1; tháng chứa mốc có tính nếu mốc đúng ngày 1.
- Đơn tự gửi chỉ cho ngày **từ hôm nay**; ngày đã qua HR tạo giấy (giữ kỷ luật chấm công như v9.55).

**Chưa làm:** thanh toán phép tồn khi nghỉ việc · phép theo hợp đồng dưới 12 tháng (prorate ngoài luật tháng) · lịch tự động "cảnh báo sắp hết năm còn X ngày".

---

## 51. 🆕 v10.44 — ẢNH THEO MÀU CỦA LỆNH · MÃ/TÊN SẢN PHẨM ĐẶT Ở ĐƠN GIÁ CÔNG ĐOẠN MAY · NHẬP KHO / THẺ KHO TỰ NHẢY THEO LỆNH (Nguyen 1/12/2026)

Anh yêu cầu (ba câu, 1/12): *"Ghi sản lượng theo lệnh: trường cập nhật ảnh thêm dấu +, thêm màu và tải ảnh theo từng màu lên, thêm được nhiều màu, tự tính số màu tải lên"* · *"Đơn giá công đoạn may thêm trường mã sản phẩm và tên sản phẩm — để áp dụng khi tạo thẻ kho lấy tên và mã SP ở đây luôn"* · *"Phiếu nhập kho hàng hóa khi gắn với lệnh sẽ tự nhảy tên SP, mã SP và ảnh sang theo màu, không phải tìm ảnh tải lên nữa; nếu thẻ kho chưa có mã vẫn tạo mã mới như luồng cũ."* Ba điều anh chốt khi tôi hỏi: **bảng mới `DonHangAnhMau`** (không chèn dòng vải rỗng vào `DonHangChiTietVai`); hai ô ở Đơn giá công đoạn may là **Tên sản phẩm trên tem** (`TenSanPhamTem`, lúc ra lệnh chưa đặt vì còn in/thêu) + **Mã sản phẩm** (`MaSanPham`) — **ghi ngược vào lệnh**, mã hàng thẻ kho = mã sản phẩm; nhập kho **SL để trống**, chỉ nhảy tên/mã/ảnh.

**Cần `database\migration_v918.sql`** (bảng `DonHangAnhMau(DonHangID, MauSacID, LinkAnh, ThuTu)`, UNIQUE theo lệnh+màu, xoá lệnh thì xoá theo). Chưa chạy: mọi màn vẫn chạy, chỉ phần "ảnh theo màu" báo "chưa chạy migration_v918"; nhập kho/thẻ kho vẫn lấy được ảnh ở dòng vải cũ.

### 51.1 Một công thức ảnh màu của lệnh — `backend/utils/anhMauLenh.js`
Màu + ảnh của một lệnh = **HỢP hai nguồn**: `DonHangAnhMau` (ảnh sản phẩm theo màu, ghi từ màn Ghi sản lượng — ƯU TIÊN) ∪ `DonHangChiTietVai.AnhMau` của dòng vải **Chính** (ảnh ở form Ra lệnh SX, v5.2 — dự phòng). Màu có ở dòng vải mà chưa có ảnh vẫn liệt kê (để tải). Ba chỗ dùng: Ghi sản lượng (`GET/PUT /api/qlsx/donhang/:id/anhmau`), phiếu nhập kho (`GET /api/nhapkho/donhang/:id/goiy`), form thẻ kho (`GET /api/khohang/donhang/:id/goiy`, đã có từ v5.0 — nay màu kèm ảnh). Cột "Ảnh" của bảng sản lượng / lương CTV (`utils/anhLenhSX.js`) thêm bậc giữa: ảnh đại diện thẻ kho → **ảnh màu đầu tiên của lệnh** → ảnh lệnh.

### 51.2 Ghi sản lượng theo lệnh — khối "🖼️ Ảnh sản phẩm theo màu của lệnh"
Hiện khi đã chọn lệnh (ẩn khi tích "Làm lại mã cũ"). Mỗi màu một dòng: tên màu · ảnh nhỏ · ô chọn ảnh · ✕. **＋ Thêm màu** = dòng gõ tên màu (gợi ý từ danh mục, gõ tên mới thì máy chủ tạo màu, mã màu = chính tên — như phiếu nhập kho). Ảnh **tải lên ngay khi chọn** (nén 1600px như mọi ảnh), **bấm Lưu mới ghi vào lệnh** — ghi ảnh TRƯỚC, rồi mới ghi dòng sản lượng (ảnh là của lệnh, không phải của dòng sản lượng; lỗi ảnh thì dừng, chưa ghi sản lượng). Dòng chữ "— N màu có ảnh / M màu" = *"tự tính số màu tải lên"*. ✕ ở màu của dòng vải = bỏ ảnh (màu vẫn là màu của lệnh); ✕ ở màu thêm tay = bỏ dòng. Đổi lệnh khi đang sửa dở thì hỏi; huỷ thì quay lại lệnh cũ (không bao giờ ghi ảnh lệnh A vào lệnh B — có lưới chặn lần cuối lúc Lưu). Form "Sản lượng của tôi" ở MYPAY (thợ) **không** có khối này (giả định: ảnh là việc của người ghi sản lượng ở QLSX).

### 51.3 Đơn giá công đoạn may **và Đơn giá giao gia công** — BA ô mới ở đầu hộp
*(v10.44b: "thêm trường tên VAT, đồng bộ trường với danh mục hàng hóa" · v10.44c: "viết thêm sang đơn giá gia công vì lệnh sản xuất đi cả 2 bên")*

🔴 **Khai ở hộp nào cũng được, cùng một chỗ lưu.** Lệnh may nội bộ thì khai ở **Đơn giá công đoạn may**, lệnh thuê ngoài thì khai ở **Đơn giá giao gia công** — cả hai ghi vào **cùng ba cột của lệnh**, mở hộp kia là thấy ngay. Backend dùng **một hàm** `ghiMaTenSPVaoLenh()` cho cả hai route (một nghiệp vụ = một luồng), frontend dùng **một khối ô** `oMaTenSPHtml()` — sửa luật sau này chỉ sửa một chỗ, hai hộp không bao giờ lệch nhau.

Đúng **ba ô đầu của Danh mục › Hàng hóa (mã hàng)**, nhãn lấy y nguyên của danh mục để hai nơi không lệch chữ:

| Ô ở Đơn giá công đoạn may | Lưu vào lệnh | Sang thẻ kho thành |
|---|---|---|
| **Mã hàng** (mã sản phẩm — tự viết hoa) | `DonHangSanXuat.MaSanPham` | `TheKhoHangHoa.MaHang` |
| **Tên hàng (nội bộ)** = tên sản phẩm trên tem | `TenSanPhamTem` | `TenHang` (trống = tên lệnh) |
| **Tên viết hóa đơn** (VAT — trống = lấy Tên hàng) | `TenHoaDonSP` *(cột mới, migration_v918)* | `TenHoaDon` (luật v7.46) |

Bấm 💾 Lưu là ghi ngược vào lệnh — Danh sách lệnh, bản in, tem đều thấy ngay. Chỉ ghi ô nào hộp có gửi (bản JS cũ trong cache không gửi thì không đụng); gửi rỗng = xoá. **Mã trùng với lệnh khác KHÔNG chặn** (sản xuất lại cùng mã là chuyện thật — tồn cộng vào cùng thẻ kho là đúng), chỉ nhắc đỏ "mã này cũng là mã của lệnh X". Chưa chạy migration_v918 thì ô **Tên viết hóa đơn** bị khoá và nói rõ lý do, hai ô kia vẫn lưu bình thường. Khi nhập kho / tạo thẻ kho: mã **đã có** thẻ kho thì tên VAT **giữ của thẻ kho** (luật v6.99 — phiếu nhập không sửa mã đã có), mã mới thì lấy của lệnh.

⚠️ Cột đặt tên `TenHoaDonSP` chứ không phải `TenHoaDon`: `TheKhoHangHoa` và `KhachHang` đều đã có cột tên đó, trùng tên là mọi câu JOIN không ghi bí danh thành "ambiguous column".

### 51.4 Phiếu nhập kho hàng hóa — chọn lệnh là nhảy
Loại nhập "Từ sản xuất" → chọn lệnh ⇒ **mỗi màu của lệnh một dòng**: mã hàng = Mã sản phẩm, tên = tên trên tem (thiếu thì tên lệnh), **ảnh màu** từ lệnh, ảnh đại diện = ảnh màu đầu tiên, **số lượng trống**. Thẻ kho đã có mã đó (hoặc thẻ kho đã gắn lệnh) ⇒ dùng ngay mã/tên/ĐVT/tỷ lệ của thẻ kho, ảnh màu đang có trong thẻ kho ưu tiên hơn ảnh lệnh (không ghi đè ảnh người ta đã chỉnh). Mã chưa có ⇒ dòng khai ĐVT/tỷ lệ mở như cũ, lưu phiếu **sinh mã như luồng cũ** (`timHoacTaoMaHang` không đổi). Lệnh chưa có Mã sản phẩm ⇒ báo rõ "đặt ở Đơn giá công đoạn may", gõ mã ở một dòng là các dòng còn lại theo. Chỉ khi **lập mới**; đang có dòng gõ dở thì hỏi trước khi thay. Form thẻ kho (＋ Tạo thẻ kho mới → chọn lệnh) cũng lấy mã = Mã sản phẩm (khi có), tên trên tem, và **màu kèm ảnh** điền sẵn.

### 51.5 Anh làm
🔴 **copy lại `database\migration_v918.sql`** (bản 1/12 lúc 16h — thêm cột `DonHangSanXuat.TenHoaDonSP` cho ô tên VAT; chạy lại an toàn nếu anh đã chạy bản trước). ⚠️ `backend\routes\tailieukythuat.js` và `frontend\js\module.tailieukythuat.js` cũng có bản mới hơn bản tôi đưa lúc đầu (v10.44c — thêm ba ô sang hộp **Đơn giá giao gia công**) ⇒ **copy lại hai file đó**; `backend\utils\kiem_don_gia_theo_giao_gia_cong.js` cũng sửa (bỏ ghim `?v=8.99` — nó sẽ báo đỏ oan).
`sqlcmd … -d QLNoiBo -i database\migration_v918.sql` (nhớ **-d QLNoiBo** / chọn đúng CSDL — xem lỗi v914 anh gặp 1/12) → `cd /d D:\QLSX` → `node --check` 10 file: `backend\utils\anhMauLenh.js` · `backend\utils\anhLenhSX.js` · `backend\routes\qlsx.js` · `backend\routes\nhapkho.js` · `backend\routes\khohang.js` · `backend\routes\tailieukythuat.js` · `frontend\js\module.qlsx.js` · `frontend\js\module.nhapkho.js` · `frontend\js\module.khohang.js` · `frontend\js\module.tailieukythuat.js` → copy 10 file đó + `backend\utils\kiem_anh_mau_lenh.js` + `frontend\index.html` + `frontend\m.html` (bốn module → **`?v=10.44`**, cả hai file HTML) → `node backend\utils\kiem_anh_mau_lenh.js` → `pm2 restart all` → Ctrl+F5. ⚠️ `khohang.js`, `qlsx.js`, `nhapkho.js` là file đang chạy thật — chỉ **thêm** route/nhánh, luồng ghi tồn/giá không đổi; `node --check` xong mới copy.

| Thử | Mong đợi |
|---|---|
| Ghi sản lượng → chọn lệnh có 2 màu vải | Khối ảnh hiện 2 dòng màu (ảnh dòng vải nếu có), "0 màu có ảnh / 2 màu" |
| Tải ảnh cho 1 màu, ＋ Thêm màu "Hồng phấn" + ảnh, Lưu | Toast "…Ảnh theo màu: 2 màu."; mở lại lệnh thấy 2 ảnh; bảng sản lượng cột Ảnh hiện ảnh màu đầu |
| Tài liệu KT › Đơn giá công đoạn may → gõ **Mã hàng** `BB1234`, **Tên hàng (nội bộ)**, **Tên viết hóa đơn**, Lưu | Danh sách lệnh / bản in lệnh hiện Mã hàng BB1234; gõ mã của lệnh khác thì vẫn lưu + nhắc đỏ |
| Mở **Đơn giá giao gia công** của chính lệnh đó | Ba ô **đã điền sẵn** y như vừa gõ; sửa ở đây rồi mở lại hộp May cũng thấy (một chỗ lưu) |
| Lệnh thuê ngoài: khai ba ô ở **Đơn giá giao gia công** rồi lập phiếu nhập kho | Nhảy mã/tên/tên VAT/ảnh y như lệnh may nội bộ |
| Phiếu nhập kho → Từ sản xuất → chọn lệnh đó | 2 dòng, mã BB1234 (dòng khai ĐVT nếu mã mới), tên tem, **tên viết hóa đơn** điền sẵn, ảnh màu đã có, SL trống; điền SL, Lưu ⇒ thẻ kho BB1234 có 2 màu + ảnh + tên VAT |
| Thẻ kho đã khai tên VAT khác với lệnh | Nhập kho / form thẻ kho giữ **tên VAT của thẻ kho** (mã đã có không bị lệnh ghi đè) |
| Lệnh chưa có Mã SP | Toast đỏ "đặt ở Tài liệu KT › Đơn giá công đoạn may"; gõ mã ở dòng 1 ⇒ dòng 2 theo |
| Chưa chạy v918 | Khối ảnh báo đỏ "Chưa chạy migration_v918", ghi sản lượng vẫn lưu; nhập kho vẫn nhảy mã/tên + ảnh dòng vải |

### 51.6 Giả định của tôi (anh bác nếu sai)
- Ảnh theo màu chỉ ghi từ màn **Ghi sản lượng** (QLSX); form Ra lệnh SX vẫn giữ ảnh dòng vải riêng, không đồng bộ ngược.
- "Số màu tải lên" chỉ **hiện** trên form, không lưu thành cột.
- Nhập kho: ảnh thẻ kho đang có thắng ảnh lệnh; SL trống (anh chọn).
- Mã sản phẩm viết hoa (như mã hàng thẻ kho `timHoacTaoMaHang` vẫn `toUpperCase`).

---

## 52. 🆕 GỘP v910–v919 VÀO `CAI_DAT_DAY_DU.sql` + ĐẨY MÃ NGUỒN LÊN GITHUB (Nguyen 2/12/2026)

Anh yêu cầu: *"viết các migration mới vào bản cài đặt đầy đủ và push lên github"*.

### 52.1 Tình trạng hiện tại
`database\CAI_DAT_DAY_DU.sql` — file **duy nhất** dựng lại được hệ thống trên máy mới — đang dừng ở **`[141/141] migration_v909.sql`**. Thiếu **10 file**: v910…v919 (tức là máy mới sẽ **không có**: chat nội bộ, Zalo bán hàng và toàn bộ trạng thái Zalo, quỹ phép năm, ảnh theo màu của lệnh + `TenHoaDonSP`). `migration_v906` và `migration_v528_rollback` **cố ý không gộp**.

Danh sách `BO_SUNG` trong `database\tao_file_cai_dat.js` đã được bổ sung v910–v916 từ 30/11 **nhưng script chưa chạy lại** nên file vẫn ở v909 — và không có gì kêu lên cả. Bản 2/12 thêm lưới chặn chuyện đó tái diễn (52.3).

### 52.2 🔴 Vì sao tôi không tự ghi vào file
Hai việc này đều cần **cửa sổ lệnh trên máy anh**, mà phiên này không có (sandbox Linux của tôi hỏng mount cả phiên; `git push` còn cần thông tin đăng nhập GitHub trong Windows Credential Manager của máy anh). Tôi **không** chép tay 10 file SQL vào file 13.000 dòng — đó đúng là việc mà `tao_file_cai_dat.js` sinh ra để tránh (một lỗi âm thầm trong file cứu hộ thì chỉ phát hiện lúc cần dựng lại máy). Nên tôi gói lại thành **một file bấm đôi**.

### 52.3 Sửa trong `database\tao_file_cai_dat.js`
- `BO_SUNG` += `migration_v917/v918/v919` (sau v916 — thứ tự bắt buộc: **v917 trước v919**, hai bản cùng thêm cột vào `UserZaloThreads`).
- `LOAI_BO_CO_Y` += `migration_v528_rollback.sql` (file **gỡ** của v528 — chạy trên máy mới là phá đúng thứ vừa dựng).
- **MỚI — mục 0 "migration bơ vơ":** quét `database\migration_*.sql`, file nào **không** nằm trong `BO_SUNG`, **không** có sẵn trong file cài đặt, **không** được khai `LOAI_BO_CO_Y` ⇒ **dừng trước khi ghi** và nói rõ hai cách khai. Đây chính là lỗi vừa xảy ra. Muốn bỏ qua một lần: `--bo-qua-la`.
- Mốc giờ ở đầu file gộp: bỏ `toISOString()` (trả giờ UTC, lệch 7 tiếng) → ghi theo giờ máy = giờ VN.

### 52.3b 🔴 Rà soát chéo bắt được: suýt đẩy dữ liệu Zalo thật lên GitHub
`backend\mau_tin_la.jsonl` — 15 mẫu tin anh gửi 1/12 để tôi đọc đúng cấu trúc cuộc gọi — **chưa bị `.gitignore` chặn**, nên `git add -A` sẽ đẩy nó lên kho. Trong đó có `uidFrom`/`idTo` thật, tên khách thật, `callId` + thời lượng cuộc gọi thật. **GitHub giữ mãi trong lịch sử; xoá file sau cũng vô ích.** Đã thêm `*.jsonl` vào `.gitignore` (kèm lý do). Kho là Private, nhưng dữ liệu khách không có lý do gì để nằm ở đó.
⚠️ Nếu bước 2 của `.bat` **vẫn** hiện `mau_tin_la.jsonl` thì nghĩa là nó đã bị commit từ lần trước — **gõ phím khác để huỷ** và báo tôi, đừng push.

### 52.4 Anh làm — bấm đôi `CAP_NHAT_CAI_DAT_VA_PUSH.bat` (ở thư mục gốc `QLNoiBo`)
File `.bat` làm 3 bước, **dừng ngay nếu bước trước hỏng**: (1) `node database\tao_file_cai_dat.js`; (2) `git add -A` rồi **hiện `git status --short` cho anh soát** (không được có `.env`, `node_modules`, `uploads`, `zalo_files`, `*.bak`) — gõ `c` + Enter mới đi tiếp; (3) `git commit` + `git push`. Không có dấu tiếng Việt trong `.bat` (bài học v6.74.5 — cmd.exe đọc `.bat` theo bảng mã cũ).

Làm tay cũng được: `node database\tao_file_cai_dat.js` → `git add -A` → `git status --porcelain` → `git commit -m "..."` → push bằng GitHub Desktop.

| Thử | Mong đợi |
|---|---|
| Chạy xong bước 1 | `File hiện tại: 141 mục, mục cuối = migration_v909.sql` → `Sẽ nối thêm 10 file` → `✅ XONG, 151 mục` |
| Mở `CAI_DAT_DAY_DU.sql`, tìm cuối file | Có `[151/151]  migration_v919.sql`; dòng `=== CAI DAT XONG` vẫn ở **cuối cùng** |
| Tự kiểm của script | Đủ 151 mục · không lặp · `[n/N]` liền mạch 1..151 · nội dung từng migration **nguyên văn** · v906 không bị gộp |
| Cố tình thêm `migration_v920.sql` rồi chạy | Dừng với `❌ 1 file migration chưa được khai ở đâu cả`, **không ghi gì** |
| Sau khi push | GitHub `nvquangil/qlnoibo` nhánh `main` có commit mới; `CAI_DAT_DAY_DU.truoc_khi_gop.sql` **không** lên kho (đã `.gitignore`) |

⚠️ Gộp vào file cài đặt **không** chạm vào CSDL đang chạy. Các migration v915 → v919 vẫn phải chạy tay trên `D:\QLSX` (`-d QLNoiBo`) theo §49.12, §49.13, §50.5, §51.5.

**File đổi (3): `CAP_NHAT_CAI_DAT_VA_PUSH.bat` (MỚI, thư mục gốc) · `database\tao_file_cai_dat.js` · `.gitignore`.** Cả ba là **công cụ của máy làm việc (C:)** — **KHÔNG cần copy sang `D:\QLSX`**. File `database\CAI_DAT_DAY_DU.sql` do script tự ghi.

✅ **2/12 anh đã chạy xong + push** — `CAI_DAT_DAY_DU.sql` nay 151 mục, mục cuối `migration_v919.sql`; `main` = `origin/main` = `f8943bc`.

---

## 53. 🆕 v10.46 — PHIẾU LƯƠNG TỔNG HỢP (bấm vào tên) · BẢO HIỂM CỦA THỢ MAY · KIỂU LƯƠNG **KHOÁN** (Nguyen 2/12/2026)

Anh yêu cầu: *"Lương tổng hợp, click vào từng người để ra phiếu lương. Công nhân may hiện tại chỉ có lương khoán may vậy họ đóng BHXH thì cấu hình ở đâu, hay như nào để trừ tiền họ."* → *"Thợ may họ chỉ có chuyên cần, lương khoán may không có lương ngày công hay cơ bản. Ký hợp đồng đang bắt buộc phải chọn kiểu lương."* → *"Họ vẫn chấm công để tính chuyên cần."*

### 53.1 Trả lời: BẢO HIỂM cấu hình ở ĐÂU (cơ chế đã có sẵn, không phải viết mới)
Hai chỗ, và **tiền BH tính trên mức đóng riêng — KHÔNG trên lương**:

| Khai ở | Ô | Cột |
|---|---|---|
| Tính lương › **⚙️ Cấu hình lương** | BHXH 8% · BHYT 1,5% · BHTN 1% (NLĐ) | `CauHinhLuong.BhxhNld/BhytNld/BhtnNld` |
| Nhân sự › **Hợp đồng lao động** | **Mức đóng BHXH (đ/tháng, trống = không đóng)** | `HopDongLaoDong.MucDongBH` |

`BH = MucDongBH × 10,5%` (`utils/luongCongNhat.js`), trừ vào **dòng lương công nhật**. Thợ may 0 công ⇒ `ThucLinh` **âm đúng bằng tiền BH** ⇒ màn **Lương tổng hợp** cộng `công nhật + khoán may + …` nên **cột TỔNG PHẢI TRẢ đã trừ BH rồi**. Điều kiện: người đó phải **có hợp đồng còn Hiệu lực** (không thì không có dòng lương công nhật ⇒ không có gì để trừ).

### 53.2 Kiểu lương thứ ba — **Khoán** (`migration_v920`)
Trước đây hợp đồng chỉ có Tháng / Ngày ⇒ thợ may buộc phải chọn một kiểu sai: khai lương cơ bản thì **trả thừa mỗi tháng**, để trống thì bảng lương réo "thiếu lương cơ bản" cho hàng chục người (báo động giả che mất cảnh báo thật).
Nay chọn **Khoán**: bảng lương công nhật **KHÔNG** tính lương cơ bản / đơn giá ngày / lương cố định (ba ô bị làm mờ trên form, vẫn sửa/xoá được), **vẫn chấm công** nên **vẫn tính**: chuyên cần bậc thang, phụ cấp, thưởng, **bảo hiểm**, thuế, tạm ứng. Tiền may nằm ở màn Lương khoán may và cộng vào TỔNG PHẢI TRẢ.
Hợp đồng kiểu Khoán mà **vẫn còn số** ở ba ô lương ⇒ bảng lương **cảnh báo tên người đó** (ô bị bỏ qua, không được im lặng).

### 53.3 Phiếu lương tổng hợp — bấm vào **tên** ở Lương tổng hợp
Một trang: **A. THU NHẬP** (4 khoản + điều chỉnh + làm tròn) − **B. CÁC KHOẢN TRỪ** (bảo hiểm có ghi rõ *10,5% × mức đóng*, thuế, tạm ứng) = **TỔNG THỰC NHẬN** (đúng bằng cột TỔNG PHẢI TRẢ). Có nút 🖨️ In.
Thân phiếu là **một hàm chung** `phieuLuongTongHopHtml` ở `frontend/js/common.js` — dùng cho **cả** PAYROLL › Lương tổng hợp **và** MYPAY › Lương của tôi (thợ may mở điện thoại thấy ngay "tháng này tôi được bao nhiêu", trước đây chỉ thấy bảng khoán may). Bản **in** ẩn cảnh báo nội bộ; route `/tonghop/cuatoi` cũng **xoá** cảnh báo trước khi trả về cho người lao động.

### 53.4 Hai chỗ "sai im lặng" của bảo hiểm — nay réo lên
- Có khoán may / là-đóng gói / trải vải nhưng **không có dòng lương công nhật** ⇒ "CHƯA trừ bảo hiểm (xem hợp đồng còn hiệu lực?)".
- Có dòng nhưng **chưa khai Mức đóng BHXH** ⇒ "không trừ bảo hiểm". *Chỉ réo cho người có tiền sản xuất* — "trống = không đóng" là trạng thái hợp lệ với thử việc, réo cả bảng là báo động giả.
- Dòng thực lĩnh **âm mà không có tạm ứng** không còn bị gọi nhầm là "Tạm ứng nhiều hơn lương".

### 53.5 🔴 Rà chéo bắt được (đã sửa): làm tròn nghìn rò vào phiếu
`CauHinhLuong.LamTronThucLinh` mặc định **1.000** ⇒ `ThucLinh` là số **đã làm tròn**. Bản đầu dựng ngược "trước khấu trừ = ThucLinh + BH + thuế + tạm ứng − điều chỉnh" ⇒ phần làm tròn δ (±500) dính vào đó: thợ may khoán 0 công in ra **"Chuyên cần + phụ cấp: −350 đ"**. Nay thu nhập gốc lấy thẳng `TnChiuThue + TnMienThue` (cột đã lưu từ v610) và δ tách thành **dòng "Làm tròn"** riêng ⇒ phiếu vừa đúng vừa khép kín.

### 53.6 Anh làm
`sqlcmd … **-d QLNoiBo** -i database\migration_v920.sql` → `node --check` 6 file: `backend\routes\payroll.js` · `backend\routes\hrm.js` · `backend\utils\luongCongNhat.js` · `frontend\js\common.js` · `frontend\js\module.payroll.js` · `frontend\js\module.mypay.js` · `frontend\js\module.hrm.js` → copy 7 file đó + `backend\utils\kiem_phieu_luong_tong_hop.js` + `frontend\index.html` + `frontend\m.html` (**`?v=10.46`** cho common.js / module.hrm.js / module.payroll.js / module.mypay.js, **cả hai** file HTML) → `node backend\utils\kiem_phieu_luong_tong_hop.js` → `pm2 restart all` → Ctrl+F5.
Rồi: Nhân sự › Hợp đồng lao động → thợ may đổi **Kiểu lương = Khoán**, khai **Mức đóng BHXH**, xoá ô Lương cơ bản → Tính lương lại tháng đang làm.
⚠️ `payroll.js`, `hrm.js`, `luongCongNhat.js` là file **đang chạy thật** — `node --check` xong mới copy. `hrm.js` có byte NUL cũ (bình thường).

| Thử | Mong đợi |
|---|---|
| Lương tổng hợp → bấm vào **tên** một người công nhật | Phiếu 1 trang; Cộng thu nhập − Cộng khoản trừ = **TỔNG THỰC NHẬN** = đúng cột TỔNG PHẢI TRẢ của dòng đó |
| Bấm 🖨️ In | Ra bản in không có dòng cảnh báo nội bộ, có ô ký NGƯỜI LẬP / NGƯỜI NHẬN |
| Thợ may kiểu **Khoán**, có khoán may, đã khai mức đóng BH | Dòng đầu phiếu ghi **"Chuyên cần + phụ cấp"** (không gọi là lương công nhật); có dòng Bảo hiểm; TỔNG = khoán may + chuyên cần − BH |
| Cùng người đó, xem cột *Lương công nhật* trên bảng | Số **âm**, rê chuột hiện "đây chính là tiền bảo hiểm phải trừ, đã bù sang cột TỔNG" |
| Thợ may **chưa khai Mức đóng BHXH** | Băng cam "🛡️ n người chưa bị trừ bảo hiểm" + cột Ghi chú ghi lý do |
| Thợ may **không có hợp đồng hiệu lực** | Cảnh báo "Không có dòng lương công nhật ⇒ CHƯA trừ bảo hiểm" |
| Hợp đồng: chọn **Khoán** | Ba ô Lương cơ bản / Đơn giá ngày / Lương cố định **mờ đi**, dòng giải thích đổi theo; lưu xong mở lại vẫn là Khoán |
| Hợp đồng Khoán mà còn số ở ô lương | Tính lương xong có cảnh báo tên người đó |
| MYPAY › Lương của tôi (tài khoản thợ may) | Phiếu tổng hợp nằm **trên cùng**, dưới vẫn là các bảng chi tiết; có nút In |
| Chưa chạy v920, chọn Khoán | Lưu hợp đồng **lỗi** (CSDL chặn) — chạy migration trước |

### 53.8 🔴 Vá: ảnh phiếu nhập lại gửi Zalo **bị lỗi cột**
Anh gửi 2 ảnh (ảnh Zalo vs bản in) 2/12: bảng đầu phiếu trong **ảnh** bị cắt cột nhãn còn một nét (`S`, `Đ`, `I`…), bản in thì đúng.

**Nguyên nhân** (`module.zalo.js`, hộp dựng ảnh `.zl-anhphieu`):
```css
.zl-anhphieu table{ … table-layout:fixed; }   /* thêm để TÊN HÀNG dài xuống dòng */
```
`table-layout:fixed` đè **mọi** bảng trong hộp, kể cả bảng đầu phiếu. Mà `.phieu-form th` (style.css) khai `width:1%` + `white-space:nowrap` — mẹo "co đúng bề rộng chữ" **chỉ chạy với `table-layout:auto`**. Dính `fixed` thì 1% là **1% thật của 794px ≈ 7px**, `nowrap` hết tác dụng nới ⇒ nhãn bị cắt. Bản in không có `fixed` nên không dính.

**Sửa:** trả riêng `.phieu-form` về `table-layout:auto` (bảng chi tiết **vẫn giữ** `fixed`), **và** huỷ luật `@media (max-width:760px) { .phieu-form th,td { display:block } }` của style.css bên trong hộp dựng ảnh — hộp luôn rộng 794px, không liên quan bề rộng cửa sổ; để nguyên thì sale ngồi màn hẹp (hoặc bản `/m`) gửi ra ảnh **xếp dọc + mất viền**, một lỗi thứ hai chưa ai gặp.

Phiếu **bán hàng** không dùng `.phieu-form` nên ảnh của nó không đổi gì. File: `frontend\js\module.zalo.js` (**`?v=10.46`**, cả `index.html` + `m.html`) + 3 mục kiểm mới trong `backend\utils\kiem_zalo_ca_nhan.js`.

#### 🔴 Bản vá đầu tiên của tôi làm SẬP màn Zalo — bài học sắc hơn về backtick
Bản 2/12 lần đầu tôi viết chú thích tiếng Việt có **dấu backtick** (``​`table-layout:fixed`​``) ngay trong khối CSS đó. Khối CSS này nằm trong **phần VĂN BẢN của một template literal** (`st.textContent = \`…\``, dòng 81→195) — ở đó `/* */` **không phải comment, chỉ là chữ**, nên backtick đóng chuỗi lại giữa chừng, câu tiếng Việt thành mã JS ⇒ cả file không parse ⇒ màn Zalo báo *"Chưa nạp module.zalo.js"*. Đã viết lại khối đó **không dấu, không backtick**, kèm cảnh báo tại chỗ.

**Sửa lại luật cho đúng** (luật cũ nói chung chung "đừng đặt backtick trong comment trong template literal"):
- Vùng **chết người** = comment nằm trong **phần văn bản** của template literal — khối CSS, khối HTML. Ở đó không có comment JS, mọi ký tự đều là chữ, một backtick là sập.
- `${/* chú thích */''}` **KHÔNG nguy hiểm**: bên trong `${ }` là ngữ cảnh JS thật, comment là comment thật, backtick ở đó vô hại.
- Comment ở **cấp câu lệnh** (ngoài mọi chuỗi) cũng vô hại.
⇒ Rà soát chéo sau đó quét cả 7 file của v10.46 theo đúng luật này: **không còn file nào không parse được**.

| Thử | Mong đợi |
|---|---|
| Zalo bán hàng → ↩️ Nhập lại hàng → lưu | Ảnh gửi khách có bảng đầu phiếu **đủ nhãn** "Số phiếu / Khách hàng / Địa chỉ / Phiếu xuất gốc / Ghi chú / Ngày nhập lại / Điện thoại / Lý do trả / Người lập" |
| So ảnh với bản in (nút In phiếu) | Giống nhau, chỉ khác ảnh có logo ở đầu |
| Tên hàng dài (như "Quần dài cotton BG đính nơ size 2-7 Ri6") | Vẫn **xuống dòng** trong ô, bảng không bị kéo giãn |
| Thu hẹp cửa sổ trình duyệt < 760px rồi gửi lại | Ảnh **không** đổi (vẫn 4 cột, đủ viền) |

### 53.7 Giả định của tôi (anh bác nếu sai)
- **Phép năm của thợ may Khoán = 0 đồng** (không có mức lương ngày nào để quy đổi). Muốn trả thì phải chốt một mức riêng — **chưa làm**.
- Tăng ca theo giờ của kiểu Khoán = 0 (làm thêm đã nằm trong sản phẩm).
- **Bản in HỢP ĐỒNG mục 3.1 CHƯA sửa cho kiểu Khoán**: nó vẫn in `{{LuongCoBan}}`, với thợ may sẽ ra "…………… đồng/tháng" và câu "mức lương này làm căn cứ đóng BHXH" không đúng (căn cứ thật là Mức đóng BHXH). Đây là **văn bản pháp lý** nên tôi không tự đổi — anh chốt câu chữ rồi tôi sửa.
- Chuyên cần của thợ may vẫn theo **bậc thang số ngày nghỉ** như mọi người (không có luật riêng).

---

## 54. 🆕 v10.47 — THIẾT KẾ & IN TEM NHÃN (kiểu BarTender) · migration_v921 (Nguyen 2/12/2026)

Anh gửi ảnh con tem thật + yêu cầu dựng phân hệ Label Designer & Printing.

### 54.1 Ba sự thật tìm được trước khi viết
1. **Con tem trong ảnh KHÔNG do QLNoiBo in.** Chuỗi `<Empty>` không có ở bất kỳ dòng mã nào trong repo — đó là chữ BarTender hiển thị khi data source rỗng. Phân hệ này vì vậy là **làm mới**, và luật số 1 của nó là: dữ liệu trống thì in **chuỗi rỗng hoặc giá trị mặc định của khối**, không bao giờ in `<Empty>`.
2. Đã có **một** trình in tem — nhưng cho **cây vải** (KHOVAI › In tem theo ngày nhập), in **QR** qua `quickchart.io`, bố cục **hard-code hai bản** (frontend + backend) phải đồng bộ tay. **Không có JsBarcode, không có EAN-13, không có checksum** ở đâu cả.
3. Bốn trường trên tem chưa có trong CSDL: **Size** (kho thành phẩm không có chiều size), **Thành phần vải**, **Năm SX**, và tên/địa chỉ công ty (hard-code trong `common.js`).

### 54.2 Nguyen chốt (4 câu hỏi)
- Điểm vào in tem = **MỘT LỆNH SẢN XUẤT**. Mã SP / Tên SP lấy từ hộp *Đơn giá công đoạn may* / *Đơn giá giao gia công* — **thêm ô Thành phần** vào đúng khối đó.
- **BỎ Size** khỏi tem (size đã nằm trong tên sản phẩm).
- **Màu** lấy từ danh sách màu của lệnh (đúng danh sách màn *Ghi sản lượng*).
- Mã hàng chưa có mã vạch ⇒ **sinh EAN-13 theo dải GS1** của công ty.
- Phạm vi: **làm cả kéo-thả ngay**.

### 54.3 Làm gì
- **CSDL (`migration_v921`)**: bảng **`LabelTemplates`** (khổ mm, bo góc, lề/gap, số tem/hàng, `DuLieuJson` có `CHECK ISJSON`) · cột **`DonHangSanXuat.ThanhPhanVai`** · **`ChucNang QLSX/temnhan`** · khoá `CauHinh['TEM_GS1']` (tiền tố **để trống**, phải tự khai) · **chỉ mục UNIQUE lọc** chặn trùng mã vạch 13 số.
- **`backend/utils/temNhan.js`** — toàn bộ luật: checksum EAN-13, chuẩn hoá mẫu (kẹp toạ độ + cảnh báo khối tràn khung), dữ liệu tem từ lệnh, cấp mã vạch, mẫu mặc định. Màu **gọi lại `anhMauLenh.anhMauCuaLenh`** của màn Ghi sản lượng, không viết câu SQL màu thứ hai.
- **`backend/routes/temnhan.js`** — chỉ kiểm quyền → gọi hàm → trả JSON, không có công thức nào.
- **`frontend/js/module.temnhan.js`** — tab QLSX › **Tem nhãn**, ba màn: *In tem theo lệnh* · *Thiết kế mẫu* (kéo-thả canvas, bám lưới 0,5mm, bảng thuộc tính) · *Dải mã vạch GS1*. **Một hàm `veTemHtml`** dùng cho xem trước, canvas thiết kế và bản in — không thể lệch nhau.
- Mẫu mặc định dựng đúng bố cục ảnh (70×50mm): mã SP + màu góc trái, EAN-13 góc phải, tên SP giữa, giá, thành phần, nơi SX, **dấu hợp quy CR vẽ bằng SVG**, TQC 7858, năm SX.

### 54.4 🔴 Rà chéo bắt 6 lỗi chặn — đã sửa hết
| # | Lỗi | Hậu quả nếu không sửa |
|---|---|---|
| 1 | `String(NgayDat).slice(0,4)` — `NgayDat` là DATE, driver trả **đối tượng Date** | Mọi con tem in **"Năm sx: Mon "** |
| 2 | `printHtml` chia lại thân theo khổ A4 rồi gắn **"Trang k / n"** | Cuộn tem 70×50 đẻ nhãn rác + rót cả thẻ `<style>` ra như phần tử thường ⇒ dùng `extraStyle` + `khongSoTrang` |
| 3 | Tra mã lệnh lấy `|| rows[0]` khi không khớp | Gõ sai một ký tự ⇒ **in tem của sản phẩm khác**, và cấp mã vạch cho nhầm mã hàng ⇒ thay bằng route `/tra-lenh` khớp chính xác |
| 4 | Mã 13 số **sai checksum** không lọt điều kiện UPDATE | Nút "Sinh EAN-13" **chết vĩnh viễn**, bấm bao nhiêu lần cũng trả về mã hỏng ⇒ khoá lạc quan theo giá trị cũ |
| 5 | Hai mã hàng cấp cùng lúc cùng đọc `MAX` | **Trùng mã vạch** trên hai sản phẩm — bán ra rồi không gỡ lại được ⇒ transaction + `UPDLOCK/HOLDLOCK` + chỉ mục UNIQUE |
| 6 | Khối Tên SP (cao 8.5) **đè** khối hợp quy | Tên sản phẩm chạm dấu CR trên tem thật ⇒ 7.5 |

**🔴 Lỗi thứ 7, gặp lúc chạy thật (2/12):** `Msg 10735 — Incorrect WHERE clause for filtered index`. SQL Server **cấm gọi hàm** trong `WHERE` của filtered index, nên `WHERE MaBarcode IS NOT NULL AND LEN(MaBarcode) = 13` không hợp lệ. Thay bằng **cột tính sẵn** `TheKhoHangHoa.MaVachDuyNhat AS (CASE WHEN … LEN(…)=13 THEN mã ELSE '#'+MaHangID END) PERSISTED` + `UNIQUE INDEX UX_TheKhoHangHoa_MaVach` thường — chỉ mã vạch THẬT mới đụng nhau, giá trị tự do cũ và dòng chưa khai không bao giờ coi là trùng. (Tiền lệ cột tính sẵn trong schema: `TheKhoChiTietMau.TonCai`.) Nếu trong bảng **đã có mã trùng sẵn** thì migration **liệt kê ra** rồi bỏ qua chỉ mục, không ném Msg khó hiểu.

Thêm: route `/mavach` đổi sang quyền **KHOHANG edit** (nó ghi `TheKhoHangHoa.MaBarcode` — dữ liệu kho, không phải sản xuất); hạ trần in **300 tem/lần** và dựng SVG mã vạch **một lần** rồi dùng lại (cả lô cùng một mã); mẫu mặc định bị ngừng dùng thì **dùng lại dòng cũ** thay vì INSERT trùng tên (UNIQUE sẽ chặn và màn hỏng vĩnh viễn).

### 54.5 Anh làm
`sqlcmd … **-d QLNoiBo** -i database\migration_v921.sql` → `node --check` 6 file: `backend\utils\temNhan.js` · `backend\routes\temnhan.js` · `backend\server.js` · `backend\routes\tailieukythuat.js` · `frontend\js\module.temnhan.js` · `frontend\js\module.qlsx.js` · `frontend\js\module.tailieukythuat.js` → copy 7 file đó + `backend\utils\kiem_tem_nhan.js` + `backend\utils\kiem_anh_mau_lenh.js` + `database\tao_file_cai_dat.js` + `frontend\index.html` + `frontend\m.html` → `node backend\utils\kiem_tem_nhan.js` → `pm2 restart all` → Ctrl+F5.
Rồi: QLSX › **Tem nhãn** › **⚙️ Dải mã vạch GS1** → khai tiền tố GS1 **thật của công ty** + bật → Tài liệu KT › Đơn giá công đoạn may → khai **Thành phần vải** cho lệnh → QLSX › Tem nhãn › In tem theo lệnh.

| Thử | Mong đợi |
|---|---|
| Mở tab Tem nhãn lần đầu | Tự có **mẫu mặc định** (máy chủ dựng từ mã, không seed SQL) |
| Gõ mã lệnh có thật → Nạp lệnh | Hiện mã SP / tên trên tem / thành phần / giá / mã vạch + **danh sách màu của lệnh** để nhập số tem |
| Gõ sai mã lệnh | Báo "Không thấy lệnh …" — **không** nạp lệnh khác |
| Mã hàng chưa có mã vạch → Sinh EAN-13 | Ra mã 13 số bắt đầu bằng tiền tố đã khai, ghi vào Thẻ kho; bấm lại → "đã có mã vạch", không sinh thêm |
| Nhập 5 tem màu A, 3 tem màu B → Xem trước | 8 tem, đúng tỷ lệ thật, **không có chữ `<Empty>`** ở đâu |
| In | Mỗi tem một trang đúng khổ mm, mã vạch sắc nét, **không có dòng "Trang 1/N"** |
| Thiết kế mẫu: kéo một khối ra ngoài mép | Bị chặn ở mép tem; lưu mẫu thì cảnh báo khối tràn khung |
| Chưa khai dải GS1 mà bấm Sinh mã | Báo rõ "Chưa bật / chưa khai dải GS1" |
| Chưa chạy v921 | Tab Tem nhãn báo cần chạy migration; ô Thành phần ở hộp đơn giá bị khoá và nói rõ |

### 54.7 🆕 v10.48 — đợt 2 (Nguyen 3/12/2026, `migration_v922`)
Năm yêu cầu, bốn trong số đó **không cần đụng CSDL**:

| Yêu cầu | Làm thế nào |
|---|---|
| *"Lệnh sản xuất list từ danh sách lệnh SX, cái nào in rồi tự đánh dấu đã in, vẫn có thể in lại"* | **Bỏ hẳn ô gõ mã lệnh** → bảng chọn có ô tìm + cột **Tem** ("✅ đã in N lần · ngày" / "chưa in") + lọc **"Chỉ lệnh chưa in tem"**. In xong tự gọi `POST /lenh/:id/da-in`. **Dấu vết, KHÔNG phải khoá** — in lại bao nhiêu lần cũng được, chỉ cộng thêm. Route riêng `GET /temnhan/lenh` (nhẹ, có ô tìm) chứ không mượn `/api/qlsx/orders` |
| *"Thêm dải size nếu cần đưa vào"* | Đọc **`DonHangDaiSize`** (đã có từ v859) của lệnh. Có dải thì hiện tick **"Tách tem theo dải size"** → lưới **Màu × Size** để nhập số tem từng ô + cột Cộng. Bỏ tick thì khối Size in **rỗng**. Thêm nguồn dữ liệu `Size` vào trình thiết kế |
| *"Copy mẫu tem"* | Nút **⧉ Nhân bản mẫu**: bỏ `MauTemID`, thêm " (bản sao)" vào tên (tránh `UQ_LabelTemplates_Ten`), mẫu gốc nguyên vẹn vì chưa lưu gì lên nó |
| *"Mã vạch sinh ra check với mã hiện tại … không được trùng"* | Số kế tiếp theo `MAX` **chưa đủ** — có thể có mã **nhập tay** đúng bằng số sắp cấp. Nay mỗi số ứng viên đều **đối chiếu toàn bộ `TheKhoHangHoa.MaBarcode`** (có cắt khoảng trắng), trùng thì **nhảy số tiếp**, tối đa 50 lần rồi báo rõ. Vẫn nằm trong transaction + `UPDLOCK` + chỉ mục UNIQUE của v921 |
| *"Ảnh dấu hợp quy tải ảnh lên"* | Khối **Dấu hợp quy** và khối **Ảnh** đều có ô **tải ảnh** (dùng `uploadFile` của `common.js` — cùng đường với ảnh sản phẩm, tự resize/nén). **Có ảnh thì dùng ảnh, không có thì vẫn tự vẽ SVG** ⇒ mẫu cũ không phải khai lại |

**🔴 Rà chéo đợt 2 bắt 6 lỗi chặn — đã sửa hết:**

| # | Lỗi | Hậu quả |
|---|---|---|
| 1 | **`DonHangDaiSize` không chỉ chứa dải size** — từ v9.23 nó có cột `LoaiTach IN ('DAI','MAU')`, dòng `MAU` là **tách MẪU** ("Mẫu 1 in chó") | Tem in ra **"Size: Mẫu 2 in thỏ"** ⇒ lọc `ISNULL(LoaiTach,'DAI')='DAI'` |
| 2 | `TemInLuc` trả về **đối tượng Date** | Màn in hiện `2026-12-03T13:00:00.000Z`, và ngày **nhảy sang hôm sau sau 17h** (driver gắn nhãn UTC) ⇒ `CONVERT(varchar(19), …, 120)` ngay trong SQL, cả hai câu |
| 3 | Bấm In rồi **Huỷ** ở hộp thoại in vẫn bị đánh dấu "đã in" | Chrome bắn `afterprint` cho cả in lẫn huỷ ⇒ nay **hỏi lại một câu** rồi mới đánh dấu |
| 4 | Route `/tra-lenh` thành **mã chết** sau khi bỏ ô gõ mã | Bộ kiểm đỏ vì hai assertion mâu thuẫn ⇒ xoá route + xoá assertion |
| 5 | `migration_v922` đếm thẳng `DonHangDaiSize` ở câu kiểm cuối | Máy chưa chạy v859 ⇒ **Msg 208** nuốt luôn dòng PRINT cuối, người cài tưởng hỏng ⇒ dò bằng `OBJECT_ID` |
| 6 | `danhDauDaInTem` chỉ dò cột `TemInLuc` | Migration chạy nửa chừng ⇒ UPDATE ném lỗi ⇒ dò **cả ba cột** |

Thêm: cảnh báo **"mẫu tem chưa có khối Size"** ngay cạnh ô tick tách size (tách số lượng mà tem giống hệt nhau thì xưởng không phân biệt được chồng tem); cột **Cộng** của lưới Màu × Size cập nhật ngay khi gõ; mẫu **chưa lưu** hiện thành một dòng riêng trong ô chọn (trước đó hiện tên mẫu gốc, dễ lưu đè nhầm).

**CSDL (`migration_v922`)**: chỉ ba cột `DonHangSanXuat.TemInLuc / TemInSoLan / TemInBoi`.
**Anh làm**: `sqlcmd … **-d QLNoiBo** -i database\migration_v922.sql` → `node --check` `backend\utils\temNhan.js` · `backend\routes\temnhan.js` · `frontend\js\module.temnhan.js` → copy 3 file đó + `backend\utils\kiem_tem_nhan.js` + `database\tao_file_cai_dat.js` + `index.html` + `m.html` (**`module.temnhan.js?v=10.48`**, cả hai) → `node backend\utils\kiem_tem_nhan.js` → `pm2 restart all` → Ctrl+F5.

| Thử | Mong đợi |
|---|---|
| Mở tab Tem nhãn | Hiện **60 lệnh mới nhất**, mỗi dòng có nút Chọn + cột Tem |
| In tem cho một lệnh rồi quay lại danh sách | Dòng đó thành "✅ đã in 1 lần · ngày"; tick "Chỉ lệnh chưa in tem" thì nó biến mất |
| Chọn lại chính lệnh đó, in tiếp | Vẫn in được; sau đó thành "đã in 2 lần" |
| Lệnh **có** dải size → tick "Tách tem theo dải size" | Bảng đổi thành lưới Màu × Size, mỗi ô một số tem, có cột Cộng |
| Bỏ tick | Về bảng theo màu; tem in ra khối Size **rỗng** |
| Thiết kế → ⧉ Nhân bản mẫu → đổi khổ → Lưu | Ra **mẫu mới**, mẫu gốc giữ nguyên |
| Khối Dấu hợp quy → tải ảnh lên | Canvas đổi sang ảnh ngay; bỏ ảnh thì quay về dấu CR vẽ bằng SVG |
| Sinh mã vạch khi số kế tiếp đã bị một mã hàng khác dùng | Tự nhảy sang số tiếp theo, không bao giờ cấp trùng |
| Chưa chạy v922 | Vẫn in được bình thường, chỉ báo một dòng "chưa lưu được dấu vết đã in" |

---

## 55. 🆕 v10.49 — CÔNG ĐOẠN MAY CHỈ BỘ PHẬN MAY · THẺ KHO THÊM CỘT GIÁ VỐN · GHI SẢN LƯỢNG TỰ ĐIỀN NHÂN VIÊN · THÔNG TIN SẢN PHẨM + GIÁ BÁN LẺ (Nguyen 3/12/2026, `migration_v923`)

### 55.1 "Công đoạn may của tôi" — chỉ bộ phận May mới thấy
Anh: *"hiện tại tất cả các user đều có, tôi yêu cầu ban đầu là chỉ user thuộc bộ phận may mặc định có."*
**Vì sao trước nay ai cũng thấy:** `module.mypay.js getTabs()` đẩy tab **vô điều kiện**, và `loadUserContext.js` có **danh sách trắng tự mở menu** cho mọi user đã gắn hồ sơ nhân viên. Máy chủ vẫn chặn GHI, nhưng cái **menu** thì ai cũng có — mở vào mới thấy báo đỏ.
**Nay:** `congdoanmaycuatoi` ra khỏi danh sách tự mở vô điều kiện; chỉ tự mở cho người mà **hồ sơ nhân viên** thuộc bộ phận May, còn lại **ẩn hẳn tab**. Quản trị tick tay cho ai thì vẫn tôn trọng (chỉ đổi MẶC ĐỊNH).

🔴 **Dọn một mâu thuẫn cũ**: luật "bộ phận May" trước đây có **HAI bản khác nhau** — `qlsx.js` khớp theo TỪ ("Tổ may" ✓), `payroll.js` so bằng nhau tuyệt đối ("Tổ may" ✗). Cùng một thợ, màn Công đoạn may cho tự ghi mà màn Lương khoán may lại ẩn mục đi. Nay cả ba nơi dùng chung **`backend/utils/boPhanMay.js`** (khớp theo từ, **giữ dấu** — bỏ dấu thì "Máy" của tổ cơ khí lọt vào lương khoán may).
⚠️ Bộ phận lấy từ **`NhanVien.BoPhanID`**, KHÔNG phải `Users.BoPhanID` — hai cột khác nhau.

### 55.2 Thẻ kho hàng hóa — thêm cột **Giá vốn**
Giá vốn **không** ở `TheKhoHangHoa` mà ở bảng riêng **`GiaVonHangHoa`** (migration_v672), được nạp từ phiếu nhập NCC / lệnh SX / khai tay — đúng nguồn mà màn **Báo cáo › Giá vốn** đang đọc. Dùng lại, không chế công thức thứ hai.
- Chỉ JOIN khi `?nguon=1` (chỉ tab Thẻ kho gửi cờ đó) — endpoint `/items` nuôi ~9 màn khác.
- `GiaVon = NULL` là **CHƯA KHAI**, khác hẳn khai bằng 0 ⇒ hiện "— chưa khai —", **không in 0**.
- Tiêu đề ghi **"(1 Cái)"**: `GiaVonHangHoa` lưu giá một đơn vị gốc; mã bán theo Ri mà để trần là người đọc nhân nhầm hệ số. Sửa giá vốn vẫn ở Báo cáo › Giá vốn.
- Chưa chạy migration_v672 ⇒ cột tự ẩn, màn vẫn chạy.

### 55.3 Ghi sản lượng theo lệnh — ô Nhân viên **tự điền**
Anh: *"chỗ nhân viên chỉ hiện nhân viên theo user của mình, không phải chọn."*
- Người thường: **không còn ô chọn** — hiện tên mình (ô ẩn giữ ID để phần lọc lệnh và lúc Lưu đọc như cũ).
- **Admin / người có `QLSX/xemtatca`** vẫn giữ ô chọn — đường quản lý **ghi hộ** là có thật, không cắt.
- **Sửa một dòng đã có** thì giữ nguyên nhân viên của dòng đó, không ép về người đang đăng nhập (không thì mở ra sửa ghi chú là đổi luôn chủ của dòng — và đổi cả tiền công).
- Chưa gắn hồ sơ nhân viên ⇒ **nói rõ** câu chỉ đường, không để ô trống im lặng.
- 🔴 **Lưới thật ở máy chủ**: `POST /api/qlsx/sanluong` **ghi đè** `nhanVienId` bằng nhân viên của phiên khi người đó không được ghi hộ — màn hình bỏ ô chọn chỉ là giao diện.

### 55.4 Thông tin sản phẩm + **Giá bán lẻ** — chuyển sang Tem nhãn
Anh hỏi: *"khi in tem chưa có nhập kho nên chưa có giá, vậy giá bán lẻ đang lấy ở đâu?"* — đúng là lỗ của v10.47: giá lấy từ `TheKhoHangHoa.GiaBan`, mà tem in **trước** khi nhập kho.
Rồi anh chốt: *"tách khỏi hộp Đơn giá công đoạn may ... hoặc đưa vào luôn chức năng tem nhãn"* ⇒ **đưa vào Tem nhãn** (màn đó đã list lệnh SX sẵn, và năm trường ấy chính là dữ liệu của tem — bớt một tab, một chức năng, một file).

- Tab con mới **Tem nhãn › 📝 Thông tin sản phẩm**: list lệnh (ô tìm + lọc **"chỉ lệnh chưa khai đủ"**), nhập thẳng trên bảng **Mã hàng · Tên hàng (nội bộ) · Tên viết hóa đơn · Thành phần vải · Giá bán lẻ**, **Lưu từng dòng**.
- Cột mới `DonHangSanXuat.GiaBanLe` (`migration_v923`).
- **Giá trên tem**: `THẺ KHO (nếu đã khai GiaBan)` › `GIÁ CỦA LỆNH` — đúng luật v6.99 "thẻ kho thắng lệnh". Hai giá khác nhau thì **cảnh báo** và in theo thẻ kho.
- Hộp **Đơn giá công đoạn may / giao gia công**: năm ô đã **bỏ đi**, thay bằng một dòng chỉ đường. Backend `ghiMaTenSPVaoLenh` giữ lại nhưng **uỷ quyền** cho `utils/thongTinSanPham.js` (một đường ghi duy nhất) — bản JS cũ còn trong cache của ai đó gửi lên thì vẫn lưu đúng.

### 55.5 Anh làm
`sqlcmd … **-d QLNoiBo** -i database\migration_v923.sql` → `node --check` 8 file: `backend\utils\boPhanMay.js` · `backend\utils\thongTinSanPham.js` · `backend\utils\loadUserContext.js` · `backend\utils\temNhan.js` · `backend\routes\qlsx.js` · `backend\routes\payroll.js` · `backend\routes\khohang.js` · `backend\routes\temnhan.js` · `backend\routes\tailieukythuat.js` · `frontend\js\module.qlsx.js` · `frontend\js\module.khohang.js` · `frontend\js\module.tailieukythuat.js` · `frontend\js\module.temnhan.js` → copy 13 file đó + `database\tao_file_cai_dat.js` + `frontend\index.html` + `frontend\m.html` (**`?v=10.49`** cho qlsx / khohang / tailieukythuat / temnhan, **cả hai** HTML) → `pm2 restart all` → **đăng xuất rồi đăng nhập lại** (quyền nạp lúc đăng nhập) → Ctrl+F5.

| Thử | Mong đợi |
|---|---|
| User **không** thuộc bộ phận May, MYPAY | **Không còn** tab "Công đoạn may của tôi" |
| User bộ phận "Tổ may" / "May 1" | **Vẫn có** tab, và màn Lương khoán may cũng hiện (hai màn nay cùng một luật) |
| Quản trị tick tay MYPAY/congdoanmaycuatoi cho một user khác | User đó vẫn thấy tab (tick tay thắng mặc định) |
| Thẻ kho hàng hóa | Có cột **Giá vốn (1 Cái)**; mã chưa khai hiện "— chưa khai —", không phải 0 |
| Ghi sản lượng (user thường) | Ô Nhân viên là **tên mình**, không chọn được |
| Ghi sản lượng (admin) | Vẫn là ô chọn, mặc định là chính mình |
| User chưa gắn nhân viên bấm Ghi sản lượng | Báo rõ "chưa được liên kết… Quản lý User → Liên kết nhân viên" |
| Tem nhãn › 📝 Thông tin sản phẩm | List lệnh, nhập 5 ô, Lưu từng dòng; tick "chỉ lệnh chưa khai đủ" lọc đúng |
| Khai Giá bán lẻ rồi in tem cho mã **chưa có thẻ kho** | Tem in đúng giá đó |
| Mã **đã có** thẻ kho với giá khác | Tem in giá **thẻ kho** + cảnh báo hai giá khác nhau |
| Mở hộp Đơn giá công đoạn may | Không còn 5 ô, có dòng chỉ sang Tem nhãn › Thông tin sản phẩm |

### 55.6 Giả định của tôi (anh bác nếu sai)
- "Được ghi hộ sản lượng" = **admin hoặc `QLSX/xemtatca`**. Nếu anh muốn một nhóm khác (vd tổ trưởng) thì nói, tôi đổi điều kiện.
- Cột Giá vốn ở Thẻ kho **chỉ xem**, sửa vẫn ở Báo cáo › Giá vốn.
- Năm ô thông tin sản phẩm **bỏ hẳn** khỏi hộp đơn giá. Muốn giữ cả hai chỗ thì nói, một dòng là trả lại.
- Chưa rà chéo subagent cho v10.49 (đang viết liền mạch theo yêu cầu) — **nên chạy rà chéo trước khi copy lên máy thật**.

---

## 56. 🆕 v10.50 — TEM NHÃN: HOÀN TÁC · KÉO CO DÃN KHỐI · TÊN MẪU TỰ DO · Ô TÌM GÕ ĐẾN ĐÂU LỌC ĐẾN ĐÓ (Nguyen 3/12/2026, **không có migration**)

Nguyen 3/12: *"Tem nhãn: thêm nút undo trong thiết kế mẫu tem để trở lùi lại lệnh vừa làm. Các khối có thể kéo co dãn kích thước khi click vào khối đó. Tên mẫu đặt tên tự do. Tìm lệnh (mã lệnh / tên / mã SP) khi gõ lọc ra lệnh luôn ko cần enter. **Bạn nên lưu những cái chung cho mọi chỗ như này**."*

### 56.1 Ô tìm "gõ đến đâu lọc đến đó" — viết MỘT lần ở `common.js`

Câu cuối của anh là phần quan trọng nhất, nên tôi làm đúng như vậy: hàm **`ganTimSong(oTim, chay, tuyChon)`** nằm ở `frontend/js/common.js`, cạnh `themOTim` / `wireTableSearch` đã có. Từ nay màn nào có ô tìm **phải gọi máy chủ** chỉ cần một dòng:

```js
ganTimSong('tnTim', (gt, conMoi) => napDsLenh(gt, conMoi));
```

Ô tìm **lọc trên bảng đã vẽ** thì vẫn dùng `themOTim` như cũ — hai loại khác nhau, đừng trộn.

Gọi máy chủ theo từng phím gõ có **ba cái bẫy**; viết tay ở từng màn thì mỗi màn sẽ dính một cái khác nhau, nên đóng cả ba ở một chỗ:

| Bẫy | Hậu quả nếu không đóng | Cách đóng |
|---|---|---|
| Gõ 8 ký tự = 8 lượt gọi | Máy chủ gánh vô ích, danh sách giật | Đợi im phím **320 ms** mới gọi |
| Trả lời về **lộn thứ tự** | Lượt "đon" gọi trước có thể về **sau** lượt "đon hang" ⇒ kết quả **cũ đè lên kết quả mới**, danh sách không khớp chữ đang gõ và không ai hiểu vì sao | Mỗi lượt mang **số thứ tự**; nơi gọi hỏi `conMoi()` **sau mỗi `await`**, sai thì vứt kết quả |
| Bộ gõ tiếng Việt | Unikey/bàn phím điện thoại bắn `input` khi chữ chưa thành ("tie" của "tiếng") ⇒ gọi máy chủ bằng chuỗi rác | Bỏ qua lúc đang ghép chữ, ghép xong mới gọi |

Enter vẫn chạy **ngay** (không đợi 320 ms) và bị chặn submit; **Esc** = xoá ô và trả danh sách đầy đủ.

Áp vào **cả hai** ô tìm của Tem nhãn: *In tem theo lệnh* và *Thông tin sản phẩm*. Bảng đang có dữ liệu thì chỉ **làm mờ** trong lúc tải chứ không biến mất — gõ mỗi phím mà bảng nhấp nháy thì không đọc được gì.

### 56.2 Nút **↶ Hoàn tác** (và Ctrl+Z) trong trình thiết kế

- Ghi nhớ **trước khi sửa**, tối đa 60 bước; nút hiện số bước còn lại, hết bước thì mờ đi.
- **Một thao tác kéo = một bước**, không phải mỗi lần nhích chuột một bước. Bấm chọn khối mà không kéo thì không đẻ ra bước rỗng.
- Hoàn tác được: thêm khối, xoá khối, kéo dịch chỗ, kéo co dãn, đổi mọi thuộc tính khối, đổi khổ tem / bo góc / viền / tên mẫu.
- **Ctrl+Z** chỉ ăn khi con trỏ **không** ở trong ô nhập — trong ô nhập, Ctrl+Z vẫn là hoàn tác **chữ** của trình duyệt.
- 🔴 Đổi sang mẫu khác, ＋ Mẫu mới, ⧉ Nhân bản, hoặc 💾 Lưu xong đều **xoá ngăn xếp**. Lý do: các bước cũ mang `MauTemID` của mẫu khác — lùi về một bước cũ rồi bấm Lưu là **ghi đè lên mẫu khác**, đúng thứ mà Nhân bản sinh ra để tránh.

### 56.3 Kéo co dãn kích thước khối

Bấm vào khối ⇒ khối hiện **8 ô vuông xanh** (4 góc + 4 cạnh), kéo để co dãn. Bám lưới 0,5 mm, nhỏ nhất 2 mm, không tràn ra ngoài khổ tem; kéo mép trái/trên thì X/Y chạy theo đúng như mọi trình thiết kế.

Ba chỗ dễ sai đã xử:
- 🔴 **Móc gắn ở `veCanvas()`, không nằm trong `veTemHtml()`** — `veTemHtml` dùng chung với **bản in**, nhét móc vào đó là tem in ra giấy có 8 ô vuông xanh ở mép. Đây là **luật số 5** vừa ghi vào đầu `module.temnhan.js`.
- 🔴 Trong lúc đang kéo **không gọi `veCanvas()`** — vẽ lại `innerHTML` là xoá luôn con móc đang giữ con trỏ ⇒ kéo đứt đoạn. Buông tay mới vẽ lại cả canvas (để mã vạch dựng lại SVG theo khổ mới).
- Bấm chọn khối cũng đổi viền xanh **bằng tay** chứ không vẽ lại canvas, vì lý do y hệt. (Tiện thể sửa luôn lỗi cũ: trước v10.50 bấm sang khối khác thì viền xanh vẫn đứng ở khối cũ.)

### 56.4 Tên mẫu đặt tự do

Có **hai** thứ cản, sửa cả hai:
1. Khung "Khổ tem" và khung "Khối" trước đây chung một `innerHTML`, mà **mỗi lần kéo khối hay đổi một thuộc tính là vẽ lại cả hai** ⇒ đang gõ dở tên mẫu là chữ bay mất. Nay **tách làm hai khung**; ô Tên mẫu nhận **từng phím** vào bộ nhớ nên gõ xong bấm thẳng 💾 Lưu cũng không mất chữ.
2. CSDL bắt **mỗi mẫu một tên** (`UQ_LabelTemplates_Ten`). Trước đây trùng tên thì máy chủ ném nguyên câu `Violation of UNIQUE KEY constraint...`. Nay: trình thiết kế bắt trùng **trước khi gửi** và hỏi *"Đã có mẫu tem tên «X» — lưu thành «X (2)»?"*; ＋ Mẫu mới và ⧉ Nhân bản cũng tự tránh tên đã dùng; máy chủ **cũng** dịch lỗi 2627/2601 sang tiếng Việt (hai người cùng lưu một lúc vẫn rơi vào đó).

### 56.5 Anh làm

**Không có migration.** Chỉ copy file:

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check backend\utils\temNhan.js` · `node --check backend\utils\kiem_tem_nhan.js` · `node --check frontend\js\common.js` · `node --check frontend\js\module.temnhan.js` |
| 2 | Copy 6 file: `backend\utils\temNhan.js`, `backend\utils\kiem_tem_nhan.js`, `frontend\js\common.js`, `frontend\js\module.temnhan.js`, `frontend\index.html`, `frontend\m.html` |
| 3 | `node backend\utils\kiem_tem_nhan.js` (chạy từ thư mục gốc QLNoiBo) |
| 4 | `pm2 restart all` rồi **Ctrl+F5** |

🔴 `common.js` lên `?v=10.50` ⇒ **mọi màn** đều tải lại file dùng chung. Nếu bỏ sót một trong hai `index.html` / `m.html` thì trang báo "có bản cập nhật" và tải lại vô tận — copy **cả hai**.

| Việc | Mong đợi |
|---|---|
| Tem nhãn › In tem theo lệnh, gõ dần `BC27` vào ô tìm | Danh sách **tự lọc** sau mỗi lần ngừng gõ ~0,3 giây, **không cần Enter**; bảng mờ đi trong lúc tải chứ không biến mất |
| Gõ nhanh rồi xoá bớt | Danh sách cuối cùng **luôn khớp** với chữ đang hiện trong ô |
| Gõ tiếng Việt có dấu | Không gọi máy chủ bằng chữ chưa thành |
| Bấm Esc trong ô tìm | Xoá ô, trả lại 60 lệnh mới nhất |
| Thiết kế mẫu tem: bấm một khối | Hiện viền xanh **và 8 ô vuông xanh** ở mép khối đó; bấm khối khác thì viền + móc chuyển sang khối mới |
| Kéo ô vuông góc dưới-phải | Khối to/nhỏ theo, bám 0,5 mm, không ra ngoài tem; buông tay thì mã vạch vẽ lại đúng khổ mới |
| Kéo ô vuông mép trái | Mép trái chạy, mép phải **đứng yên** |
| Kéo giữa khối | Vẫn dịch chỗ như cũ (không co dãn) |
| Xoá một khối rồi bấm **↶ Hoàn tác** | Khối quay lại nguyên vị trí, nút hiện số bước giảm dần |
| Kéo một khối đi xa rồi Ctrl+Z | Về đúng chỗ cũ bằng **một** lần bấm (không phải bấm 30 lần) |
| Ctrl+Z khi con trỏ đang trong ô "Tên mẫu" | Hoàn tác **chữ** như bình thường, không lùi thiết kế |
| Đổi sang mẫu khác | Nút Hoàn tác mờ đi (bắt đầu đếm lại) |
| Gõ tên mẫu rồi bấm thẳng 💾 Lưu | Lưu đúng tên vừa gõ |
| Đặt trùng tên mẫu đã có | Hỏi *"lưu thành «… (2)»?"* — OK thì lưu, Huỷ thì con trỏ về ô tên |
| ＋ Mẫu mới bấm hai lần liên tiếp | Tên lần hai là "Mẫu mới (2)", không đụng nhau |

### 56.6 Giả định của tôi (anh bác nếu sai)
- Thời gian chờ **320 ms** sau phím cuối. Thấy chậm/nhanh quá thì nói, đổi một số.
- Co dãn **không giữ tỷ lệ** khi kéo góc (không ép khung). Ảnh và dấu hợp quy đang để `object-fit:contain` nên vẫn không méo.
- Cỡ chữ **không tự to nhỏ theo khung** — kéo khung rộng ra thì chữ vẫn cỡ cũ, muốn to thì sửa ô "Cỡ chữ (pt)".
- Khối **xoay** (`xoay`) chưa có giao diện nên móc co dãn chưa tính góc xoay.
- Ngăn xếp hoàn tác nằm trong bộ nhớ trình duyệt: **tải lại trang là mất**. Muốn giữ qua lần mở sau thì phải lưu vào CSDL — nói nếu cần.
- Chưa rà chéo subagent cho v10.50 (viết liền mạch như v10.49) — gộp rà chéo chung với v10.49 thì gọn hơn.

---

## 57. 🆕 v10.51 — MÃ VẠCH GHÉP /SỐ MÀU · CỠ CHỮ CO THEO KHUNG · CTRL CHỌN NHIỀU KHỐI (Nguyen 3/12/2026, **không có migration**)

### 57.1 🔴 Mã vạch ghép số màu — đọc kỹ chỗ này trước khi in hàng loạt

Anh viết: *"Mã vạch công ty đăng ký mặc định 9 ký tự, có thể ghép thêm mầu vào sau đuôi theo số thứ tự mầu: 8936241693263/1, /2, /3"*.

**Một sự thật kỹ thuật không lách được: EAN-13 là đúng 13 CHỮ SỐ.** Dấu `/` không mã hoá được vào EAN-13 — không phải phần mềm không chịu làm, mà bộ ký tự của chuẩn EAN-13 chỉ có chữ số. Vậy `8936241693263/1` có hai cách tồn tại, và chúng cho kết quả khác hẳn nhau ở máy quét:

| Kiểu mã | Vạch mã hoá cái gì | Chữ in dưới vạch | Máy quét đọc ra | Dùng được ở đâu |
|---|---|---|---|---|
| **EAN-13 + ghép số màu** (mặc định) | `8936241693263` (13 số) | `8936241693263/1` | `8936241693263` — **không phân biệt màu** | Mọi nơi: POS siêu thị, sàn TMĐT. Số màu để **người** đọc |
| **Code 128** | `8936241693263/1` (cả dấu /) | `8936241693263/1` | `8936241693263/1` — **phân biệt được màu** | Quét nội bộ (kho, kiểm hàng). **Không phải mã bán lẻ GS1**, POS siêu thị thường không nhận |

Cả hai đã làm sẵn, chọn ở **Thiết kế mẫu tem → bấm khối mã vạch**: tick *"Ghép /số thứ tự màu vào đuôi"*, rồi chọn *Kiểu mã*. Chọn kiểu nào màn hình cũng hiện ngay một dòng vàng nói rõ hậu quả — vì in sai vài nghìn con tem rồi mới biết thì không gỡ được.

**Cách GS1 làm đúng chuẩn** (nếu sau này cần máy POS phân biệt màu): mỗi màu là một **GTIN riêng**, tức một mã EAN-13 khác nhau. Tiền tố của anh 9 chữ số ⇒ còn 3 chữ số cho số thứ tự sản phẩm ⇒ **999 mã**. Mỗi màu ăn một mã thì 999 mã đó hết nhanh hơn nhiều. Nói nếu anh muốn đi hướng này, tôi sửa bộ sinh mã để cấp mã theo *mã hàng × màu* thay vì theo mã hàng.

Thêm hai nguồn dữ liệu gắn được vào khối chữ: **Số thứ tự màu** và **Mã vạch + số màu** (in ra chữ `…3263/1` ở bất kỳ đâu trên tem).

⚠️ **Số thứ tự màu lấy ở đâu**: đúng vị trí màu đang hiện ở bảng nhập số tem — cột **STT màu** mới thêm, thấy sao in vậy. Thứ tự đó do danh sách màu của lệnh quyết định (màu *có ảnh* xếp trước theo thứ tự ảnh, còn lại theo tên). **Thêm/bớt màu của lệnh, hoặc tải ảnh cho một màu chưa có ảnh, là thứ tự đổi** ⇒ đợt tem in sau có thể đánh số khác đợt trước. Muốn **khoá cứng** số màu thì phải lưu nó xuống CSDL — một migration nhỏ, nói là tôi làm.

### 57.2 Cỡ chữ co theo khung

Kéo co dãn một khối chữ thì cỡ chữ đi theo. Quy tắc: **đi theo chiều CAO của khung** — kéo rộng ra thì chữ giữ nguyên cỡ (đúng mong đợi: hộp rộng hơn để chứa chữ dài hơn), kéo cao lên thì chữ to lên theo. Cỡ chữ đổi **ngay trong lúc kéo**, không đợi buông tay. Giới hạn 3–72 pt, làm tròn 0,5 pt.

Tắt riêng cho từng khối bằng ô tích **"Cỡ chữ co theo khung"** (mặc định bật; mẫu cũ cũng mặc định bật).

### 57.3 Ctrl chọn nhiều khối

Giữ **Ctrl** (hoặc ⌘ / Shift) rồi bấm để thêm/bớt khối khỏi nhóm. Nhóm có khung nét đứt bao quanh:
- **Kéo** một khối bất kỳ trong nhóm ⇒ cả nhóm đi cùng một đoạn.
- **Co dãn**: 8 ô vuông xanh chuyển sang nằm trên **khung bao**. Kéo thì tính khung bao mới rồi **chiếu tỷ lệ** xuống từng khối — khoảng cách tương đối giữa các khối giữ nguyên, không bị dính vào nhau hay tách ra.
- Cả nhóm dừng cùng lúc ở mép tem (chặn theo khung bao, không chặn từng khối — nếu không thì khối chạm mép trước sẽ "dồn toa" lại gần khối khác).
- Bảng thuộc tính bên phải vẫn sửa **một khối** (khối bấm sau cùng) — có dòng xanh nói rõ. Nút 🗑️ đổi thành **"Xoá N khối đang chọn"**.
- Bấm vào chỗ trống của tem = bỏ chọn hết.

🔴 Ghi chú kỹ thuật: con móc nay gắn trên **khung phủ** (`data-khungchon`) chứ không nằm trong từng khối. Chọn một khối thì khung bao = chính khối đó, nên một đường mã chạy cho cả hai trường hợp. Khung phủ `pointer-events:none` để bấm xuyên qua xuống khối, riêng 8 con móc bật lại `auto`.

### 57.4 Anh làm

**Không có migration.**

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check backend\utils\temNhan.js` · `node --check backend\utils\kiem_tem_nhan.js` · `node --check frontend\js\module.temnhan.js` |
| 2 | Copy 4 file: `backend\utils\temNhan.js`, `backend\utils\kiem_tem_nhan.js`, `frontend\js\module.temnhan.js`, và **cả hai** `frontend\index.html` + `frontend\m.html` (`?v=10.51`) |
| 3 | `node backend\utils\kiem_tem_nhan.js` |
| 4 | `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Thiết kế mẫu → bấm khối mã vạch → tick "Ghép /số thứ tự màu" | Hiện ngay dòng vàng cảnh báo; xem trước thấy chữ dưới vạch thành `8936241693263/1` còn **vạch không đổi** |
| Đổi Kiểu mã sang Code 128 | Vạch đổi hẳn hình dạng; dòng vàng đổi sang cảnh báo "không phải mã bán lẻ GS1" |
| In tem lệnh có 3 màu, 1 tem mỗi màu | Ba con tem có `/1`, `/2`, `/3` đúng thứ tự cột **STT màu** ở bảng nhập số tem |
| Lưu mẫu rồi mở lại | Tick "Ghép số màu" và Kiểu mã **vẫn còn** (không mất khi lưu) |
| Kéo mép **dưới** một khối chữ xuống | Chữ to lên theo; kéo lên thì nhỏ lại |
| Kéo mép **phải** khối chữ | Khung rộng ra, **chữ giữ nguyên cỡ** |
| Bỏ tick "Cỡ chữ co theo khung" rồi kéo mép dưới | Khung cao lên, chữ giữ nguyên |
| Ctrl + bấm 3 khối | Cả 3 có viền xanh, có khung nét đứt bao quanh, panel ghi "Đang chọn 3 khối" |
| Kéo một trong 3 khối | Cả 3 đi cùng nhau, khoảng cách giữ nguyên |
| Kéo ô vuông góc của khung bao | Cả 3 khối co/dãn theo tỷ lệ, không chồng lên nhau |
| Ctrl + bấm lại một khối đã chọn | Khối đó rời nhóm, còn 2 |
| Bấm chỗ trống trong tem | Bỏ chọn hết, khung bao biến mất |
| ↶ Hoàn tác sau khi kéo nhóm | Cả nhóm về đúng chỗ cũ bằng **một** lần bấm |

### 57.5 Giả định của tôi (anh bác nếu sai)
- **Mặc định là EAN-13 + chữ `/n`** chứ không phải Code 128 — vì tem này dán lên hàng bán ra. Nếu thực tế chỉ quét nội bộ thì nói, tôi đổi mặc định.
- Số thứ tự màu **chưa khoá cứng** (xem cảnh báo ở §57.1) — cần migration mới khoá được.
- Cỡ chữ theo **chiều cao**. Muốn theo đường chéo (kéo góc thì chữ to theo cả hai chiều) thì nói.
- Ctrl+bấm **không** có khung chọn bằng cách rê chuột quét một vùng (marquee) — chưa làm, thêm được nếu cần.
- Nhóm nhiều khối chỉ **kéo và co dãn** chung; sửa thuộc tính (cỡ chữ, căn lề, nguồn) vẫn từng khối một. Muốn sửa hàng loạt thì nói.
- Chưa rà chéo subagent cho v10.51.

---

## 58. 🆕 v10.52 — KHAI DANH SÁCH MÀU CỦA LỆNH Ở THÔNG TIN SẢN PHẨM (Nguyen 3/12/2026, `migration_v924`)

Nguyen 3/12: *"Thông tin sản phẩm thêm trường nhập tên mầu: có thể thêm mầu. Ghi sản lượng khi chọn lệnh sx sẽ chọn mầu theo từ list tên mầu ở thông tin sản phẩm để tải ảnh lên. Nhập kho hàng hóa khi chọn lệnh sx hiện ra thông tin sp luôn hiện ra các mầu chỉ nhập số lượng."*

### 58.1 Việc thứ ba đã có sẵn — không làm gì thêm

**Phiếu nhập kho hàng hoá chọn lệnh SX đã tự điền mã / tên / tên VAT / ảnh và đẻ mỗi màu một dòng, số lượng để trống** — đó là v10.44 (`module.nhapkho.js`, hàm `apLenhVaoDong`). Anh đã xác nhận đúng ý, nên v10.52 **không đụng vào màn nhập kho**. Nó chỉ hưởng lợi: danh sách màu từ nay có thêm màu khai tay.

### 58.2 Một danh sách màu cho cả ba màn

Khai ở **Tem nhãn › 📝 Thông tin sản phẩm → nút 🎨 Màu** của từng lệnh. Danh sách đó dùng chung cho:

| Màn | Dùng danh sách màu để làm gì |
|---|---|
| Ghi sản lượng theo lệnh | Hiện sẵn từng màu để **tải ảnh** lên |
| Phiếu nhập kho hàng hoá | Mỗi màu **một dòng**, chỉ nhập số lượng |
| In tem nhãn | Nhập số tem theo màu; thứ tự ở đây = **số thứ tự màu** in lên tem (…/1, …/2) |

🔴 **Không có bảng màu thứ hai.** Vẫn là `DonHangAnhMau` (migration_v918) — chỉ cần `migration_v924` cho `LinkAnh` nhận NULL để khai **màu trước, ảnh sau**. Mọi màn đọc qua đúng một hàm `anhMauCuaLenh` của `utils/anhMauLenh.js`.

Màu của lệnh vẫn là **hợp hai nguồn**: màu khai tay ở đây **∪** màu ở dòng vải của form Ra lệnh SX. Màu đến từ dòng vải hiện khoá 🔒 — gỡ phải sửa ở form Ra lệnh SX, vì xoá dòng vải là hỏng giá thành / tỷ lệ vải.

### 58.3 ⚠️ ĐỔI MỘT HÀNH VI CŨ — anh đã chốt

Ở **Ghi sản lượng**, nút ✕ cũ làm hai việc tuỳ hoàn cảnh. Nay tách hẳn:

| Nút | Làm gì |
|---|---|
| **🖼️✕** | Bỏ **ảnh** — màu **vẫn là màu của lệnh** |
| **✕ màu** | Gỡ hẳn **màu** khỏi lệnh (có hỏi lại) |

Trước v10.52, bỏ ảnh là **mất luôn màu**: màn hình chỉ gửi lên những dòng *có ảnh*, máy chủ xoá sạch phần còn lại. Nay gửi **mọi dòng có màu**, kể cả chưa có ảnh.

Hệ quả phụ (tốt): lần đầu chạm vào khối ảnh của một lệnh, mọi màu của lệnh — kể cả màu chỉ có ở dòng vải — được ghi thành dòng `DonHangAnhMau` có `ThuTu` rõ ràng. **Điều đó khoá luôn số thứ tự màu** mà §57.1 đang cảnh báo là chưa ổn định.

### 58.4 Anh làm

| Bước | Lệnh / việc |
|---|---|
| 1 | `sqlcmd -S . -E -d QLNoiBo -i database\migration_v924.sql` — 🔴 **phải có `-d QLNoiBo`** |
| 2 | `node --check` 4 file: `backend\utils\anhMauLenh.js`, `backend\routes\temnhan.js`, `frontend\js\module.temnhan.js`, `frontend\js\module.qlsx.js` |
| 3 | Copy 8 file: 4 file trên + `backend\utils\kiem_anh_mau_lenh.js`, `database\tao_file_cai_dat.js`, **cả hai** `frontend\index.html` + `frontend\m.html` (`?v=10.52` cho qlsx + temnhan) |
| 4 | `node backend\utils\kiem_anh_mau_lenh.js` · `node backend\utils\kiem_tem_nhan.js` |
| 5 | `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Tem nhãn › Thông tin sản phẩm → 🎨 Màu một lệnh | Hộp hiện danh sách màu hiện có, có STT, có ảnh (nếu đã tải), cột Nguồn ghi "dòng vải của lệnh" hay "khai tay ở đây" |
| Gõ "Hồng phấn" → ＋ Thêm màu | Màu vào cuối danh sách; chưa có trong danh mục thì tự tạo |
| Thêm lại đúng tên đó | Báo "đã có sẵn", **không** đẻ dòng thứ hai |
| ✕ một màu khai tay | Hỏi lại → gỡ khỏi danh sách |
| ✕ một màu đến từ dòng vải | Nút khoá 🔒, không bấm được (có tooltip giải thích) |
| Ghi sản lượng → chọn đúng lệnh đó | Khối ảnh hiện **đủ** các màu vừa khai, kể cả màu chưa có ảnh |
| Tải ảnh cho một màu → **Lưu** | Ảnh vào đúng màu; các màu khác **vẫn còn** |
| Bấm **🖼️✕** rồi Lưu rồi mở lại | Ảnh mất, **màu vẫn còn** trong danh sách |
| Bấm **✕ màu** rồi Lưu rồi mở lại | Màu mất hẳn (trừ khi nó còn ở dòng vải — khi đó hiện lại, đúng như cảnh báo) |
| Phiếu nhập kho hàng hoá → chọn lệnh đó | Mỗi màu (kể cả màu khai tay) một dòng, số lượng để trống |
| In tem lệnh đó | Cột STT màu khớp thứ tự ở hộp 🎨 Màu |

### 58.5 Giả định của tôi (anh bác nếu sai)
- Khai màu đặt ở **Thông tin sản phẩm** (Tem nhãn) đúng như anh nói, **không** đặt thêm ở form Ra lệnh SX.
- Màu đến từ **dòng vải** không gỡ được ở đây (khoá 🔒). Muốn gỡ được luôn thì phải cho phép sửa dòng vải từ màn này — tôi không tự làm vì đụng giá thành.
- **Chưa làm đổi thứ tự màu** (kéo thả để đánh lại /1, /2, /3). Thứ tự hiện theo lúc thêm. Cần thì nói.
- Gỡ màu **không** kiểm tra màu đó đã có sản lượng / đã nhập kho hay chưa — chỉ gỡ khỏi danh sách màu, số liệu cũ nguyên vẹn.
- Chưa rà chéo subagent cho v10.52.

---

## 59. 🆕 v10.53 — CỠ CHỮ **TỰ VỪA KHUNG** · ẢNH LỆNH KHI RÊ CHUỘT VÀO Ô MÃ LỆNH (Nguyen 3/12/2026, **không có migration**)

### 59.1 Cỡ chữ tự vừa khung — làm lại cho đúng

Nguyen 3/12: *"Khi kéo co dãn ô thì cỡ chữ (pt) cũng thay đổi **để vừa với** kích thước ô."*

v10.51 mới **nhân cỡ chữ theo tỷ lệ chiều cao**. Nghĩa là kéo khung **rộng** ra thì chữ giữ nguyên, và **chữ đang bị cắt vẫn cứ bị cắt** — không phải "vừa với ô". Nay làm đúng:

- **Đo thật**: đặt thử một cỡ, đọc `scrollWidth` / `scrollHeight` của chữ, nhân hệ số `min(rộng/đo-rộng, cao/đo-cao)`, lặp tối đa **4 vòng**. Kết quả là cỡ **lớn nhất mà chữ còn nằm gọn trong khung**, tính cả bề rộng (chữ xuống dòng).
- **Ô "Cỡ chữ (pt)" đổi NGAY trong lúc kéo**, không đợi buông tay. (Không giật mất ô nếu anh đang gõ vào chính ô đó.)
- **Gõ thẳng số vào Rộng / Cao** cũng tự vừa khung y như kéo — hai đường cho ra hai kết quả khác nhau là thứ không ai đoán được.
- Ô tích đổi tên: **"Cỡ chữ tự vừa khung"** (mặc định bật, tắt được từng khối). Giới hạn 3–72 pt, bước 0,5.

🔴 Vì sao đo trên canvas đang phóng to ×2–×8 vẫn đúng: cỡ chữ **và** kích thước khung đều nhân cùng một hệ số, nên tỷ lệ chữ/khung y hệt bản in.

⚠️ **Giới hạn phải biết**: đo theo **chữ mẫu** đang hiện trên canvas. Tem thật có tên sản phẩm dài hơn thì **vẫn có thể tràn** — vẫn phải Xem trước trước khi in cả lô. Muốn tem thật tự thu chữ cho vừa thì phải đo lúc in, nói nếu anh cần.

Hai chỗ chặn lỗi: khối **chưa có chữ** thì không đo (đo ra 0 ⇒ hệ số vô cực ⇒ chữ nhảy lên 72 pt); và chặn 4 vòng lặp vì mỗi vòng là một lần trình duyệt tính lại bố cục, mà `pointermove` bắn ~60 lần/giây.

### 59.2 Rê chuột vào ô Mã lệnh → hiện ảnh của lệnh

Ở **Tem nhãn › 📝 Thông tin sản phẩm**, ô Mã lệnh nay có một ảnh nhỏ 34px; **rê chuột vào là hiện bản to**, bấm vào mở ảnh gốc.

Không viết đường rê-chuột-phóng-to thứ hai: `common.js` đã bắt ở tầng trang từ v9.47 (§11) cho mọi ảnh nhỏ có class `thumb`, nên chỉ cần vẽ ảnh ra là có ngay.

Ảnh lấy bằng **`anhLenhSX.COT_ANH_LENH`** — đúng biểu thức mà danh sách lệnh SX đang dùng: **thẻ kho › ảnh theo màu của lệnh › `AnhSanPham`**. Một công thức ảnh lệnh cho mọi màn.

### 59.3 Anh làm

**Không có migration.**

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check backend\utils\thongTinSanPham.js` · `node --check backend\utils\kiem_tem_nhan.js` · `node --check frontend\js\module.temnhan.js` |
| 2 | Copy 5 file: `backend\utils\thongTinSanPham.js`, `backend\utils\kiem_tem_nhan.js`, `frontend\js\module.temnhan.js`, **cả hai** `frontend\index.html` + `frontend\m.html` (`?v=10.53`) |
| 3 | `node backend\utils\kiem_tem_nhan.js` |
| 4 | `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Thiết kế mẫu → chọn khối "Tên sản phẩm" → kéo mép **phải** rộng ra | Chữ **to lên** cho vừa khung; ô **Cỡ chữ (pt)** đổi số ngay trong lúc kéo |
| Kéo mép **dưới** xuống | Chữ to lên theo |
| Kéo khung nhỏ lại đến mức chữ không vừa | Chữ nhỏ dần, dừng ở 3 pt |
| Gõ "40" vào ô **Rộng (mm)** | Cỡ chữ tự đổi theo y như lúc kéo |
| Bỏ tích **"Cỡ chữ tự vừa khung"** rồi kéo | Khung đổi, chữ **giữ nguyên** cỡ |
| Kéo một khối **Mã vạch** hoặc **Ảnh** | Không đụng gì tới cỡ chữ |
| Chọn nhiều khối chữ bằng Ctrl rồi kéo khung bao | Từng khối tự vừa khung của nó |
| Thông tin sản phẩm: rê chuột vào ô **Mã lệnh** | Hiện ảnh to của lệnh bên cạnh; rời chuột là mất |
| Lệnh chưa có ảnh nào | Ô Mã lệnh không có ảnh nhỏ, không hiện khung vỡ |

### 59.4 Giả định của tôi (anh bác nếu sai)
- "Vừa với ô" = **lớn nhất mà không tràn**, không phải "giữ nguyên tỷ lệ cũ". Nghĩa là kéo khung to ra thì chữ **to lên** chứ không chỉ có chỗ trống.
- Đo theo **chữ mẫu**, không theo tem thật (xem cảnh báo §59.1).
- Ảnh lệnh ở ô Mã lệnh là **ảnh đại diện của lệnh** (thẻ kho › ảnh màu đầu tiên › ảnh sản phẩm), không phải ảnh từng màu.
- Chưa rà chéo subagent cho v10.53.

---

## 60. 🆕 v10.54 — DẢI SIZE HIỆN **TỪNG SIZE** (2, 3, 4, 5) (Nguyen 3/12/2026, **không có migration**)

Nguyen 3/12: *"Dải size (nếu in tách theo size) chỗ này hiện lên từng size, ví dụ: 2,3,4,5."*

### 60.1 Vì sao phải tách

Bảng `DonHangDaiSize` chỉ lưu **tên dải** ("2-7", "8-12") và `HeSo` = số cái trong một ri — **không có bảng từng size**. Nhưng con tem dán lên **một** sản phẩm có **một** size, nên in "Size: 2-7" lên tem là sai.

Nay màn in tem tự tách tên dải ra. Luật tách để riêng ở **`backend/utils/daiSize.js`** — vì đây là một luật đọc dữ liệu, bảng kê BTP hay phiếu giao hàng sau này cần tách y hệt; hai bản tách khác nhau là hai màn in ra hai danh sách size khác nhau cho cùng một lệnh.

| Tên dải | Tách ra | Ghi chú |
|---|---|---|
| `2-7` | 2, 3, 4, 5, 6, 7 | số nguyên liên tiếp |
| `2,3,4,5` | 2, 3, 4, 5 | đã liệt kê sẵn, giữ nguyên |
| `S-XL` | `S-XL` (một cột) | không đọc được từng size → giữ nguyên như trước v10.54 |
| `1-9999` | `1-9999` (một cột) | chặn > 60 size một dải, không để màn hình đẻ nghìn cột |

🔴 **Không đoán bước nhảy.** Dải `2-7` mà thực tế chỉ có size chẵn (2, 4, 6) thì tách ra 6 size trong khi ri chỉ 3 cái — phần mềm **cảnh báo** chứ không tự sửa: đoán sai là in thừa cả nghìn con tem cho size không tồn tại. Cảnh báo hiện ngay đầu màn in cùng các cảnh báo khác của lệnh.

Hai dải chồng nhau (`2-4` và `4-6`) thì size 4 chỉ **một cột** — hai cột cùng tên là người nhập không biết gõ vào cột nào.

### 60.2 Những gì đổi trên màn hình

- Ô tích đổi tên: **"Tách tem theo size"**, và nói cả hai: *"lệnh có 2 dải: 2-7, 8-12 → **12 size:** 2, 3, 4, …"*.
- Lưới **Màu × Size**: mỗi cột là một size (rê chuột vào tiêu đề cột hiện "thuộc dải 2-7").
- Khối **Size** trên tem in ra `3` thay vì `2-7`. Nguồn dữ liệu đổi nhãn thành **"Size (2, 3, 4… — khi in tách theo size)"**.
- Máy chủ **chưa copy** `daiSize.js` thì màn hình lùi về cách cũ (mỗi dải một cột) chứ không để trắng lưới.

### 60.3 Anh làm

**Không có migration.**

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check backend\utils\daiSize.js` · `node --check backend\utils\temNhan.js` · `node --check backend\utils\kiem_tem_nhan.js` · `node --check frontend\js\module.temnhan.js` |
| 2 | Copy 5 file: `backend\utils\daiSize.js` (**mới**), `backend\utils\temNhan.js`, `backend\utils\kiem_tem_nhan.js`, `frontend\js\module.temnhan.js`, **cả hai** `index.html` + `m.html` (`?v=10.54`) |
| 3 | `node backend\utils\kiem_tem_nhan.js` |
| 4 | `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Chọn lệnh có dải `2-7` → tick **Tách tem theo size** | Lưới có **6 cột**: 2, 3, 4, 5, 6, 7 |
| Nhãn cạnh ô tích | "lệnh có 1 dải: 2-7 → **6 size:** 2, 3, 4, 5, 6, 7" |
| Gõ 10 vào cột "3" của màu Hồng → Xem trước | Tem của màu Hồng in **Size: 3** |
| Lệnh có dải `2-7` nhưng hệ số ri = 3 | Đầu màn hiện cảnh báo vàng "tách ra 6 size nhưng hệ số ri là 3 — kiểm tra lại dải" |
| Lệnh có dải chữ `S-XL` | Vẫn một cột `S-XL` như trước, kèm một dòng ghi chú |
| Lệnh có 2 dải `2-4` và `4-6` | 5 cột: 2, 3, 4, 5, 6 (size 4 không bị lặp) |
| Bỏ tick Tách tem theo size | Như cũ: mỗi màu một dòng, khối Size trên tem in rỗng |

### 60.4 Giả định của tôi (anh bác nếu sai)
- `2-7` nghĩa là **liên tiếp** 2,3,4,5,6,7. Nếu công ty dùng dải nhảy cách (2,4,6) thì gõ thẳng `2,4,6` vào tên dải — phần mềm hiểu ngay.
- Chỉ **màn in tem** tách; Ghi sản lượng / Bảng kê BTP vẫn làm việc theo **dải** như cũ. Muốn đổi thì nói, hàm đã dùng chung sẵn.
- Chưa có nơi khai **số lượng theo từng size** của lệnh — số tem mỗi size vẫn gõ tay. Muốn tự điền theo kế hoạch cắt thì phải lấy từ sổ cắt, nói nếu cần.
- Chưa rà chéo subagent cho v10.54.

---

## 61. 🔴 v10.55 — VÁ LỖI THẬT: `Cannot insert the value NULL into column 'LinkAnh'` (Nguyen 4/12/2026)

### 61.1 Chuyện gì đã xảy ra

Nguyen 4/12 báo lỗi khi thêm màu ở **Thông tin sản phẩm**:

```
Lỗi máy chủ: Cannot insert the value NULL into column 'LinkAnh',
table 'QLNoiBo.dbo.DonHangAnhMau'; column does not allow nulls. INSERT fails.
```

**Nguyên nhân:** mã v10.52 đã copy lên máy chạy nhưng **`migration_v924.sql` chưa chạy**, nên cột `LinkAnh` vẫn còn `NOT NULL`.

**Cách chữa ngay — chạy migration là hết:**
```
sqlcmd -S . -E -d QLNoiBo -i database\migration_v924.sql
```

### 61.2 Nhưng câu lỗi đó là lỗi của tôi

Luật của dự án: **chưa chạy migration thì KHOÁ chức năng và nói rõ phải chạy file nào** — đúng cách màn Thông tin sản phẩm đang làm với 5 ô kia ("Cần chạy migration_v918 mới lưu được ô này"). Riêng chức năng thêm màu tôi viết thẳng câu `INSERT … NULL` mà không gác, nên để SQL Server ném một câu tiếng Anh cho người dùng cuối đọc.

v10.55 vá đúng chỗ đó:

| Chỗ | Trước (v10.52) | Sau (v10.55) |
|---|---|---|
| `anhMauLenh.js` | không biết cột đã cho NULL chưa | `coChoNullLinkAnh()` dò `sys.columns.is_nullable`, chỉ nhớ khi **đã** cho NULL (chạy migration xong không phải restart pm2) |
| **＋ Thêm màu** | INSERT NULL → lỗi SQL | Gác **trước** khi gọi `timHoacTaoMau` → báo tiếng Việt kèm **câu lệnh sqlcmd** phải chạy |
| Hộp 🎨 Màu | bấm rồi mới biết hỏng | **Khoá** ô nhập + nút, hiện khung đỏ với câu lệnh; danh sách màu vẫn xem được |
| **Ghi sản lượng** khi Lưu | sẽ ném cùng lỗi với màu chưa có ảnh | **Lùi về hành vi cũ** (chỉ ghi dòng có ảnh) + một dòng cảnh báo — **không làm hỏng việc lưu ảnh**, vì ảnh vừa tải lên mới là thứ mất thì tiếc |
| Khối ghi chú ở Ghi sản lượng | nói "🖼️✕ bỏ ảnh — màu vẫn giữ" | khi chưa chạy v924 thì nói thẳng: **"bỏ ảnh vẫn là bỏ màu như bản cũ"** |

🔴 Chi tiết đáng chú ý: ở **＋ Thêm màu**, cái gác phải đặt **trước** `timHoacTaoMau`. Nếu gác sau, câu INSERT hỏng nhưng màu đã kịp được tạo trong **Danh mục màu** rồi — để lại màu rác mà không ai biết.

### 61.3 Anh làm

| Bước | Lệnh / việc |
|---|---|
| **1** | 🔴 **Chạy migration trước** — việc này một mình nó đã hết lỗi: `sqlcmd -S . -E -d QLNoiBo -i database\migration_v924.sql` |
| 2 | `node --check backend\utils\anhMauLenh.js` · `node --check backend\routes\temnhan.js` · `node --check backend\routes\qlsx.js` · `node --check backend\utils\kiem_anh_mau_lenh.js` · `node --check frontend\js\module.temnhan.js` · `node --check frontend\js\module.qlsx.js` |
| 3 | Copy 8 file: 6 file trên + **cả hai** `frontend\index.html` + `frontend\m.html` (`?v=10.55` cho **qlsx + temnhan**) |
| 4 | `node backend\utils\kiem_anh_mau_lenh.js` |
| 5 | `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Sau khi chạy v924: Thông tin sản phẩm → 🎨 Màu → gõ tên → ＋ Thêm màu | Thêm được bình thường |
| **Chưa** chạy v924 (thử trên máy chưa chạy): mở hộp 🎨 Màu | Khung đỏ ghi rõ phải chạy `migration_v924.sql` kèm câu lệnh; ô nhập + nút Thêm màu **mờ, bấm không được**; danh sách màu vẫn xem được |
| Chưa chạy v924: Ghi sản lượng, tải ảnh một màu rồi Lưu | **Lưu được**, ảnh vào đúng màu; hiện thêm một thông báo nói màu không ảnh chưa giữ được |
| Chưa chạy v924: khối ghi chú ở Ghi sản lượng | Có dòng đỏ "bỏ ảnh vẫn là bỏ màu như bản cũ" |

### 61.5 Xem tiếp §62 — mã vạch gắn vào đâu

---

## 62. 🆕 v10.56 — MÃ VẠCH GẮN VÀO ĐÂU, VÀ TẠO MÃ HÀNG NGAY TỪ MÀN IN TEM (Nguyen 4/12/2026, **không có migration**)

### 62.1 Trả lời: mã vạch **không** gắn vào lệnh sản xuất

Nguyen 4/12: *"Dải mã vạch đã điền cho tự sinh. Nhưng nó sẽ gắn vào mã lệnh sx như nào?"*

Mã vạch gắn vào **MÃ HÀNG TRONG THẺ KHO** (`TheKhoHangHoa.MaBarcode`). Lệnh sản xuất chỉ là **đường dẫn ba chặng**:

```
Lệnh SX ──MaSanPham──▶ Thẻ kho (MaHang) ──MaBarcode──▶ mã vạch in lên tem
```

Cụ thể khi mở **In tem theo lệnh**:

| Bước | Việc |
|---|---|
| 1 | Lấy `DonHangSanXuat.MaSanPham` của lệnh (khai ở **Tem nhãn › Thông tin sản phẩm**) |
| 2 | Tra `TheKhoHangHoa WHERE MaHang = MaSanPham` |
| 3 | Lấy `MaBarcode` của dòng đó → in lên tem |
| 4 | Thẻ kho có mà chưa có mã vạch → nút **"Sinh EAN-13 theo dải GS1"**: cấp số kế tiếp trong dải, ghi vào `TheKhoHangHoa.MaBarcode` (trong transaction + `UPDLOCK`, đối chiếu **toàn bộ** bảng để không trùng) |

🔴 **Vì sao phải vậy:** mã vạch thuộc về **mặt hàng**, không thuộc về lệnh. Lệnh tháng sau sản xuất lại cùng mã hàng phải ra **đúng mã vạch cũ**. Gắn vào lệnh là mỗi lệnh một mã khác nhau cho cùng một sản phẩm ⇒ máy quét ở quầy và tồn kho loạn.

### 62.2 Lỗ hổng đã bịt

Tem in **trước** khi nhập kho, mà thẻ kho chỉ sinh ra lúc nhập kho ⇒ lúc in tem mã hàng **thường chưa có thẻ kho** ⇒ không có `MaHangID` ⇒ **nút "Sinh EAN-13" không hiện** ⇒ tem in ra ô mã vạch trống, chỉ có một dòng cảnh báo.

Nay khi lệnh chưa có thẻ kho, màn in tem hiện nút **🆕 Tạo mã hàng + cấp mã vạch**. Hộp khai điền sẵn từ lệnh: Mã hàng (= Mã sản phẩm), Tên hàng, Tên viết hoá đơn, ĐVT chính / ĐVT quy đổi / tỷ lệ, Giá bán lẻ. Bấm Tạo → tạo thẻ kho (tồn 0) → **cấp mã vạch luôn** → nạp lại lệnh.

🔴 **Gọi lại `POST /api/khohang/items`** — đúng đường mà tab Thẻ kho và nút "Tạo thẻ kho" ở phiếu nhập kho đang dùng (ghi chú v6.93 trong `khohang.js`: *"một đường duy nhất cho mọi lối vào"*). **Không viết câu INSERT thứ hai**: ba nơi tạo mã hàng với ba bộ mặc định khác nhau là tồn kho quy đổi sai mà không ai biết. Mã đã tồn tại thì route đó tự **bổ sung** thẻ kho chứ không báo lỗi.

Hàng từ lệnh SX được gắn `loaiHang = 'NhaSanXuat'` và `donHangId` — đúng hai cột mà phiếu nhập kho từ lệnh vẫn ghi, nên nhập kho sau này **dùng lại đúng mã đó** (luật v10.44 "mã đã có thẻ kho thì thắng lệnh").

Lệnh **chưa khai Mã sản phẩm** thì không hiện nút, thay bằng dòng chỉ đường "khai Mã sản phẩm ở tab Thông tin sản phẩm trước".

### 62.3 ⚠️ Dải GS1 anh vừa khai chỉ còn **999 mã**

Ảnh anh gửi: tiền tố `893624169` (**9 chữ số**) ⇒ còn **3 chữ số** cho số thứ tự sản phẩm ⇒ `001`–`999`. Mã đầu tiên `8936241690019` — đúng.

**Nên kiểm lại giấy chứng nhận GS1 của công ty: mã doanh nghiệp được cấp là mấy chữ số?** Mã thật trên tem anh gửi hôm 2/12 là `8936241693263`. Nếu mã doanh nghiệp là `8936241` (**7 chữ số**, loại 100.000 mã) thì khai tiền tố 7 số sẽ có **99.999 mã** thay vì 999 — khai 9 số là tự bỏ 99% dải đã mua.

Khai thừa **không phạm vào mã của doanh nghiệp khác** (vẫn nằm trong dải của công ty) nên không nguy hiểm, chỉ phí. Nhưng nếu công ty dự định cấp **mỗi màu một GTIN riêng** (phương án GS1 chuẩn ở §57.1) thì 999 mã hết rất nhanh.

### 62.4 Anh làm

**Không có migration.** Copy 3 file:

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check backend\utils\kiem_tem_nhan.js` · `node --check frontend\js\module.temnhan.js` |
| 2 | Copy: `backend\utils\kiem_tem_nhan.js`, `frontend\js\module.temnhan.js`, **cả hai** `index.html` + `m.html` (`?v=10.56`) |
| 3 | `node backend\utils\kiem_tem_nhan.js` → `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Chọn một lệnh **đã có** thẻ kho, chưa có mã vạch | Nút "Sinh EAN-13 theo dải GS1" như cũ |
| Chọn lệnh **chưa có** thẻ kho (đã khai Mã sản phẩm) | Hiện nút **🆕 Tạo mã hàng + cấp mã vạch** |
| Bấm nút đó | Hộp khai điền sẵn mã / tên / tên VAT / giá từ lệnh; ĐVT gợi ý từ Danh mục đơn vị tính |
| Bấm **Tạo + cấp mã vạch** | Tạo mã hàng trong Thẻ kho, cấp luôn EAN-13, dòng Mã vạch trên màn hiện mã mới |
| Vào Thẻ kho hàng hoá tìm mã đó | Có mặt, tồn 0, nguồn hàng **Nhà sản xuất**, gắn đúng lệnh |
| Sau đó lập phiếu nhập kho chọn lệnh đó | Dùng lại **đúng mã hàng** vừa tạo, không đẻ mã thứ hai |
| Lệnh **chưa khai Mã sản phẩm** | Không có nút, có dòng chỉ sang tab Thông tin sản phẩm |
| Tài khoản không có quyền `KHOHANG/create` | Bấm Tạo báo lỗi quyền rõ ràng (route tự gác) |

### 62.6 Xem tiếp §63 — in tem từ mã hàng trong kho

---

## 63. 🆕 v10.57 — IN TEM TỪ MÃ HÀNG TRONG KHO · LIST & THU HỒI MÃ VẠCH ĐÃ CẤP (Nguyen 5/12/2026, **không có migration**)

### 63.1 In tem từ mã hàng có sẵn trong Thẻ kho

Nguyen 5/12: *"thêm in từ mã hàng có sẵn trong thẻ kho, có thể thay đổi được tên, thành phần, size, mã vạch (vì trong kho hàng hoá có những mã cần dán lại tem hoặc thay đổi thông tin)"*.

Tab **In tem** nay có hai nguồn, chọn bằng hai nút ở đầu màn:

| Nguồn | Dùng khi | Khác biệt |
|---|---|---|
| 🧾 **Lệnh sản xuất** | Hàng đang sản xuất | Có dải size của lệnh, có dấu vết "đã in N lần" |
| 📦 **Mã hàng trong kho** | Hàng đã nằm kho — **dán lại tem**, đổi thông tin | Màu lấy từ Thẻ kho chi tiết màu; **sửa được** tên / thành phần / giá / mã vạch / size cho lô tem; **không** ghi dấu vết đã in |

🔴 **Hai nguồn, một đường in.** `duLieuTemTuMaHang` trả **đúng hình dạng** của `duLieuTemTuLenh`, nên từ bảng nhập số tem trở đi (lưới Màu × Size, Xem trước, In) dùng chung hoàn toàn — một hàm vẽ tem, một hàm dựng danh sách, một đường in. Dấu hiệu phân biệt duy nhất là `DonHangID = null`.

**Khối ✏️ Sửa thông tin cho bản in này** gồm 5 ô: Tên trên tem, Thành phần vải, Giá bán lẻ, Mã vạch, Size cần in. ⚠️ **Sửa ở đây KHÔNG ghi vào Thẻ kho** — đây là việc dán lại tem, không phải sửa danh mục. Muốn đổi hẳn thì vào Thẻ kho hàng hoá.

Ô **Size cần in** nhận `2-7` hoặc `2,3,4` — tách bằng **đúng hàm của máy chủ** (`utils/daiSize.js` qua route `/tachsize`), không để màn hình tự tách (hai bản tách là hai màn ra hai danh sách size khác nhau — bài học v10.54).

### 63.2 Dải GS1: list mã đã cấp + thu hồi

Nguyen: *"Dải mã vạch khi mã được tạo thể hiện list ở dưới gắn với mã hàng nào lệnh sx nào, có thể xoá đi tạo lại được"*.

Tab **Dải mã vạch GS1** nay có bảng **Mã vạch đã cấp trong dải**: Mã vạch · Mã hàng · Tên hàng · **Lệnh SX** · nút ✕ Thu hồi. Mã sai số kiểm tra hiện đỏ kèm ⚠️. Chưa khai tiền tố thì liệt kê mọi mã 13 số (để vẫn nhìn được hiện trạng, không trả bảng rỗng khó hiểu).

🔴 **"Thu hồi" = xoá MÃ VẠCH khỏi mã hàng** (`MaBarcode = NULL`). **Không** xoá mã hàng, không xoá dòng nào, tồn kho nguyên vẹn. Hỏi **hai lần**, lần hai nói đúng hậu quả với hàng đã bán ra.

⚠️ **Số đã thu hồi KHÔNG được cấp lại cho ai.** Số kế tiếp vẫn tính theo `MAX` của dải, nên "xoá đi tạo lại" sẽ ra **số mới**, không phải số cũ. Cố tình như vậy: tái dùng một số đã từng in lên tem là hai sản phẩm khác nhau mang cùng mã vạch trong lịch sử bán hàng — không gỡ lại được.

Thu hồi dùng **khoá lạc quan** (`WHERE … MaBarcode = giá trị cũ`): người khác vừa đổi mã vạch trong lúc mình mở màn hình thì không xoá nhầm mã mới của họ.

**Quyền:** xem danh sách = quyền xem như các route đọc khác; **thu hồi = `KHOHANG edit`**, cùng quyền với lúc cấp mã — vì cả hai đều ghi vào Thẻ kho.

### 63.3 Anh làm

**Không có migration.**

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check backend\utils\temNhan.js` · `node --check backend\routes\temnhan.js` · `node --check backend\utils\kiem_tem_nhan.js` · `node --check frontend\js\module.temnhan.js` |
| 2 | Copy 5 file: 4 file trên + **cả hai** `index.html` + `m.html` (`?v=10.57`) |
| 3 | `node backend\utils\kiem_tem_nhan.js` → `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Tab In tem → bấm **📦 Mã hàng trong kho** | Ô tìm đổi thành "mã / tên / mã vạch"; bảng hiện mã hàng kèm mã vạch, giá, lệnh SX |
| Gõ một phần mã vạch vào ô tìm | Lọc ra đúng mã hàng mang mã vạch đó |
| Chọn một mã hàng | Hiện khối **✏️ Sửa thông tin cho bản in này** với 5 ô điền sẵn; **không** có dòng "Đã in tem" |
| Sửa Tên + Thành phần rồi Xem trước | Tem hiện đúng chữ vừa sửa |
| Gõ `2-7` vào ô **Size cần in** | Lưới chuyển thành Màu × 6 size (2…7) |
| Gõ `2,4,6` | Lưới ra đúng 3 cột |
| In xong | **Không** hỏi "đánh dấu đã in" (mã hàng không có chỗ ghi dấu vết) |
| Vào Thẻ kho kiểm mã vừa sửa | Tên / thành phần / giá **giữ nguyên như cũ** — sửa chỉ áp cho lô tem |
| Đổi sang 🧾 Lệnh sản xuất rồi quay lại | Số tem đã gõ bị xoá (đổi nguồn là bỏ hẳn thứ đang chọn) |
| Tab Dải GS1 | Bảng "Mã vạch đã cấp trong dải" kèm mã hàng + lệnh SX |
| Bấm ✕ Thu hồi | Hỏi 2 lần; đồng ý thì mã vạch biến mất khỏi bảng, **mã hàng vẫn còn** trong Thẻ kho |
| Cấp lại mã vạch cho mã hàng đó | Ra **số mới**, không phải số vừa thu hồi |

### 63.5 Xem tiếp §64 — ổ đĩa đầy + luật dự án

---

## 64. 🔴 v10.58 — Ổ ĐĨA MÁY CHỦ ĐẦY (`ENOSPC`) + GHI LUẬT DỰ ÁN VÀO `CLAUDE.md` (Nguyen 5/12/2026)

### 64.1 Lỗi anh gặp

> `Không tải được ảnh vừa dán: Không lưu được ảnh: ENOSPC: no space left on device, write`

**Đây không phải lỗi phần mềm — ổ đĩa máy chủ đã đầy.** Ổ đầy thì **mọi** chức năng tải ảnh chết cùng lúc: ảnh sản phẩm, ảnh theo màu của lệnh, ảnh khách gửi qua Zalo, ảnh chữ ký, ảnh dấu hợp quy.

**Chạy ngay để biết dọn gì:**
```
node backend\utils\kiem_dung_luong_o.js
```
Script **chỉ đọc**, không xoá gì. Nó in ra: ổ còn trống bao nhiêu · ba nơi phình to chiếm bao nhiêu · file nào to nhất · phân bố theo năm.

Ba nơi phình to của phần mềm này:

| Nơi | Ghi chú |
|---|---|
| `backend\uploads` | Ảnh sản phẩm, ảnh theo màu, **ảnh khách gửi qua Zalo** (từ v10.39 tải hết về máy chủ). Nghi can số một. |
| Bản sao lưu `.bak` | ⚠️ `saoLuuCSDL.js` **đã tự dọn** bản cũ khi thiếu chỗ (`donDeDuCho`). Nếu mục này không lớn thì thủ phạm là hai mục còn lại. |
| `~\.pm2\logs` | Không ai dọn, rất hay lên hàng GB. **`pm2 flush` là an toàn nhất** — xoá log, không đụng dữ liệu. |

🔴 **Đừng xoá bừa trong `uploads`**: file ở đó đang được mã hàng / phiếu / tin nhắn Zalo trỏ tới. Muốn thu nhỏ thì chạy `node backend\utils\nen_anh_uploads.js` — nén lại ảnh cũ (ảnh trước v6.07 được ghi **nguyên bản**, có ảnh 24 MB).

### 64.2 Câu lỗi tiếng Anh đó là lỗi của tôi

Người dùng cuối đọc `ENOSPC: no space left on device` thì không biết phải làm gì, mà việc phải làm lại **không nằm trong phần mềm**. Nay:

- **`backend\utils\loiGhiDia.js` (mới)** — dịch mã lỗi hệ điều hành sang tiếng Việt kèm **việc phải làm**. Để riêng một file vì lỗi ghi đĩa xảy ra ở nhiều nơi (tải ảnh, Zalo tải ảnh khách, sao lưu, xuất Excel) — chép câu chữ sang từng file là mỗi nơi một thông báo, sửa một chỗ quên chỗ kia.
- **`routes/upload.js`** — dùng hàm đó; và khi **hết chỗ thì KHÔNG thử ghi lại nguyên bản**: nhánh dự phòng vốn dành cho "ảnh hỏng, sharp không đọc được", ghi lại khi ổ đầy chỉ chắc chắn hỏng lần hai mà ảnh nguyên bản còn **to hơn** ảnh đã nén. Trả mã **507 Insufficient Storage** để log/giám sát phân biệt được với lỗi 500 lung tung.

### 64.3 Luật dự án — đã ghi vào `CLAUDE.md`

Anh yêu cầu: *"Bạn phải ghi vào ghi nhớ: có làm cái gì mới cũng không làm lỗi cái khác, cái nào có rồi lấy ra dùng chung được thì dùng chung, không phải tạo nhiều bảng."*

Đã ghi thành **`C:\Users\QUAN\Claude\Projects\Quan\CLAUDE.md`** — file này được nạp **tự động mỗi phiên làm việc**, nên luật sống qua mọi lần mở lại, không phụ thuộc vào việc tôi còn nhớ hay không. Nội dung:

- **§0 Hai luật gốc** đặt lên đầu, mọi luật khác chỉ là cách thi hành.
  - *Không làm lỗi cái khác*: tìm hết nơi gọi trước khi sửa hàm dùng chung · đổi **nghĩa** một hàm thì đi hết các nơi gọi · mã phụ thuộc migration phải **dò cột trước khi ghi** · bản mới phải chạy được trên máy **chưa copy đủ file** · đụng file đang chạy thật thì sửa tối thiểu.
  - *Dùng chung, không đẻ bản thứ hai*: một nghiệp vụ một luồng · **không tạo bảng mới khi bảng cũ dùng được** · không viết `INSERT` thứ hai cho cùng một thực thể · cái gì nhiều màn dùng thì vào `utils/` hoặc `common.js` **ngay từ đầu**.
- §1–§4: nơi làm việc, cách viết mã (bẫy dấu nháy ngược, TDZ trong bộ kiểm), bảo mật, cách trả lời.
- **§5 Bảng "những chỗ đã trả giá"** — 8 lỗi thật đã gặp, mỗi lỗi một dòng bài học.
- §6 Ổ đĩa máy chủ. §7 Nợ kỹ thuật đang treo.

Ba ví dụ thật của luật "dùng chung" trong chính các bản vừa làm: màu của lệnh vẫn dùng `DonHangAnhMau` (nới cột, **không đẻ bảng màu thứ hai**) · tạo mã hàng chỉ đi qua `POST /api/khohang/items` (**không viết INSERT thứ hai**) · tách dải size dùng chung `utils/daiSize.js` qua route `/tachsize`.

### 64.4 Anh làm

| Bước | Lệnh / việc |
|---|---|
| **1** | 🔴 `node backend\utils\kiem_dung_luong_o.js` — xem đang bị gì chiếm chỗ |
| 2 | Dọn theo thứ tự an toàn: `pm2 flush` → chuyển bản `.bak` cũ sang ổ khác → `node backend\utils\nen_anh_uploads.js` |
| 3 | `node --check backend\utils\loiGhiDia.js` · `node --check backend\utils\kiem_dung_luong_o.js` · `node --check backend\routes\upload.js` |
| 4 | Copy 3 file: `backend\utils\loiGhiDia.js` (**mới**), `backend\utils\kiem_dung_luong_o.js` (**mới**), `backend\routes\upload.js` |
| 5 | `pm2 restart all` |

**Không có migration, không đổi file frontend** (không phải bump `?v=`).

| Việc | Mong đợi |
|---|---|
| Dán ảnh khi ổ còn chỗ | Lưu bình thường như cũ |
| Dán ảnh khi ổ đầy | Báo tiếng Việt: *"Ổ đĩa máy chủ đã ĐẦY… Người quản trị cần dọn… (mã lỗi ENOSPC)"* kèm ba nơi cần dọn |
| Xem `pm2 logs` lúc đó | Có dòng `🔴 O DIA MAY CHU DA DAY` |
| Chạy script dung lượng | In ra ổ trống, ba thư mục, file to nhất, phân bố theo năm |

### 64.6 Xem tiếp §65

---

## 65. 🆕 v10.59 — KHỐI LÀM VIỆC LÊN TRÊN BẢNG DANH SÁCH (Nguyen 5/12/2026, **không có migration**)

Nguyen 5/12: *"In tem theo lệnh: cho khối này lên trên bảng danh sách lệnh, hàng hoá."*

**Trước:** bảng danh sách (60 lệnh) nằm trên, khối làm việc nằm dưới ⇒ chọn xong một lệnh phải **cuộn qua cả bảng** mới thấy cảnh báo, bảng số tem và nút In. Đổi lệnh lần nữa lại cuộn lại.

**Sau:** khối làm việc — cảnh báo ⚠️ · bảng thông tin · ô sửa (khi in từ mã hàng) · lưới số tem · nút Xem trước / In — nằm **ngay dưới ô tìm**. Bảng danh sách xuống dưới, kèm một dòng nói nó là gì:

- chưa chọn gì → *"▾ Chọn một **lệnh sản xuất** để in tem:"*
- đã chọn → *"▾ Đổi sang **lệnh** khác:"*

Áp cho **cả hai nguồn** (lệnh sản xuất và mã hàng trong kho) vì chúng dùng chung một khung.

🔴 Theo luật §0.1 (*không làm lỗi cái khác*): đã soát hết nơi dùng hai thẻ `#tnKetQua` / `#tnDsLenh` trước khi đổi — `napDsLenh`, `veDsLenh`, `veDsMaHang`, `veBangMau`, `chonLenh`, `chonMaHang` đều tra bằng `getElementById`, **không** hàm nào dò theo vị trí DOM. Nên đây chỉ là đảo thứ tự hai thẻ, không đụng logic.

### 65.1 Anh làm

| Bước | Lệnh / việc |
|---|---|
| 1 | `node --check frontend\js\module.temnhan.js` · `node --check backend\utils\kiem_tem_nhan.js` |
| 2 | Copy 4 file: `frontend\js\module.temnhan.js`, `backend\utils\kiem_tem_nhan.js`, **cả hai** `index.html` + `m.html` (`?v=10.59`) |
| 3 | `node backend\utils\kiem_tem_nhan.js` → `pm2 restart all` → **Ctrl+F5** |

| Việc | Mong đợi |
|---|---|
| Mở tab In tem | Dưới ô tìm là dòng *"▾ Chọn một lệnh sản xuất để in tem:"* rồi mới tới bảng |
| Chọn một lệnh | Cảnh báo + bảng thông tin + số tem + nút In hiện **ngay trên**, không phải cuộn |
| Dòng dưới bảng thông tin | Đổi thành *"▾ Đổi sang lệnh khác:"* |
| Bấm 📦 Mã hàng trong kho | Dòng đổi thành *"… một mã hàng trong kho …"* |
| Gõ ô tìm | Bảng dưới lọc như cũ, khối trên **giữ nguyên** lệnh đang chọn |

### 65.3 (v10.60) Ô "Size cần in" dùng chung cho **cả hai** nguồn

Nguyen 5/12: *"In tem theo lệnh sx: cho thêm trường size cần in, có thể bỏ trống hoặc có."*

Ô này **đã có sẵn** từ v10.57 nhưng chỉ ở nhánh "mã hàng trong kho". Theo luật §0.2 (*cái nào có rồi thì dùng chung*), v10.60 **chuyển nó ra ngoài** khối "Sửa thông tin cho bản in này" để **cả hai nguồn** đều có — không viết ô thứ hai.

**Luật ưu tiên**, viết thẳng ra màn hình để không ai phải đoán:

| Thứ tự | Trường hợp | Kết quả |
|---|---|---|
| 1 | Ô Size **có chữ** (`2-7` hoặc `2,3,4`) | Dùng size gõ tay — **thắng cả dải size khai trong lệnh** |
| 2 | Ô trống + lệnh **có dải** + tick "Tách tem theo size" | Dùng dải của lệnh (y như trước) |
| 3 | Ô trống, không tick | **Không in size** — khối Size trên tem để rỗng |

Ba chi tiết đã xử:

- **Chỉ một ô `id="tnSuaSize"` trong cả file.** Để hai ô cùng id là `getElementById` bắt nhầm ô — bộ kiểm có phép đếm đúng bằng 1.
- **Gõ tay thì ẩn ô tick** "Tách tem theo size" (gõ tay đã thắng), và **ép lưới có cột size**. Nếu không ép, một lần vẽ lại nào đó làm `tachSize` về false thì lưới mất cột mà ô tick đã ẩn — không còn đường bật lại.
- **Cảnh báo "mẫu tem chưa có khối Size"** nay đi theo **cả** ô gõ tay lẫn ô tick. Gõ tay chính là lúc hay quên nhất; in ra mà các chồng tem giống hệt nhau thì xưởng không phân biệt được.

Chuỗi size vẫn tách bằng **đúng hàm của máy chủ** (`utils/daiSize.js` qua route `/tachsize`) — `2-7` → 2,3,4,5,6,7; `2,4,6` → 2,4,6; chữ không tách được thì giữ nguyên và báo một dòng.

**Anh làm:** `node --check frontend\js\module.temnhan.js` · `node --check backend\utils\kiem_tem_nhan.js` → copy 4 file (`?v=10.60` cả hai html) → `node backend\utils\kiem_tem_nhan.js` → `pm2 restart all` → Ctrl+F5.

| Việc | Mong đợi |
|---|---|
| In theo **lệnh** chưa khai dải size, gõ `2-7` vào ô Size | Lưới thành Màu × 6 cột (2…7); bên phải ô hiện "→ **6 size:** 2, 3, 4, 5, 6, 7" |
| Xoá trắng ô Size | Quay về như cũ: không có cột size (hoặc tick lại để dùng dải của lệnh) |
| Lệnh **có** dải size, ô Size để trống | Vẫn có ô tick "Tách tem theo size" như trước |
| Lệnh có dải, gõ `3,4` vào ô Size | Ô tick **biến mất**, lưới đúng 2 cột 3 và 4 |
| Mẫu tem chưa có khối Size, gõ size | Hiện cảnh báo vàng ngay dưới ô |
| Đổi sang 📦 Mã hàng trong kho | Ô Size vẫn ở đó, dùng y hệt |

### 65.2 Ghi chú về ảnh anh gửi

Lệnh **DH2611152** trong ảnh có **5 cảnh báo** và **chưa có màu nào** ⇒ chưa in được tem. Trình tự để in được:

1. **Tem nhãn › 📝 Thông tin sản phẩm** → tìm DH2611152 → khai **Mã sản phẩm**, Tên hàng, Tên viết hoá đơn, **Thành phần vải**, **Giá bán lẻ** → Lưu.
2. Cùng dòng đó bấm **🎨 Màu** → thêm các màu của lệnh (cần `migration_v924` — xem §61).
3. Quay lại **In tem theo lệnh** → chọn lại lệnh → nếu chưa có mã vạch thì bấm **🆕 Tạo mã hàng + cấp mã vạch** (§62).

Sau v10.59, cả 5 cảnh báo đó hiện **ngay đầu màn**, không còn nằm khuất dưới bảng danh sách.

### 65.4 Xem tiếp §66 — Trợ lý AI rà soát

---

## 66. 🆕 v10.61 — TRỢ LÝ AI RÀ SOÁT & BÁO CÁO DỮ LIỆU (Dual-AI: Gemini + ChatGPT) — `migration_v925` (Nguyen 5/12/2026)

### 66.1 Đã kiểm schema trước khi viết — và ba chỗ khác với giả định trong yêu cầu

| Anh viết | Thực tế trong CSDL | Tôi làm |
|---|---|---|
| "doanh số theo **tỉnh**/NPP" | `KhachHang` **không có cột tỉnh**, không có cờ NPP. Tỉnh chỉ có ở `ShopBanLe.TinhThanh`; NPP là `ShopBanLe.NhaPhanPhoiID → KhachHang` | Theo tỉnh nối qua `PhieuBanHang.ShopID → ShopBanLe.TinhThanh`; phiếu không gắn shop rơi vào "(không rõ tỉnh)" — nói rõ với AI để nó không suy diễn |
| "tồn kho **chậm luân chuyển**" | Chưa có công thức nào trong hệ thống | Viết mới trong bộ gom: tồn hiện tại (`vw_TonTheoMau`) + `MAX(NgayBan)` ⇒ số ngày không bán ≥ 90 |
| "lưu `GEMINI_API_KEY`… trong `.env`, **có màn hình** cho Giám đốc cập nhật" | Hai yêu cầu kéo hai hướng | **Cả hai**: `.env` **thắng** CSDL; màn Cấu hình ghi vào `CauHinh.AI_AUDIT`; màn hình chỉ thấy 4 ký tự cuối |

Mọi tên bảng/cột trong bộ gom lấy nguyên văn từ `CAI_DAT_DAY_DU.sql` + migration (danh sách ở `gomDuLieu.js`). ⚠️ Tôi **không nối được** vào `SERVER\SQL2017` từ đây — khớp theo file schema, không phải theo CSDL sống. Cột nào máy thật chưa có (chưa chạy migration) thì bộ gom tự bỏ mục đó và ghi vào `thieu`.

### 66.2 Hai luật của dự án áp vào module này

**§0.2 Dùng chung:** bộ gom **không chép SQL** của báo cáo. Tồn hàng hoá theo kỳ = `baoCaoTonHangHoa` của `routes/baocao.js`; tồn vải = `baoCaoTonVai`; KQKD = `baoCaoKinhDoanh`; công nợ = `congNoKhachHang` / `congNoNCC` của `routes/congno.js`. Hai file đó chỉ **thêm 4–2 dòng** `router.x = x` ở cuối, `module.exports` giữ nguyên. Tồn hiện tại đọc `vw_TonTheoMau` (đúng nguồn của báo cáo — **không** đọc `TheKhoChiTietMau.TonCai` vì thiếu hàng nhập bằng phiếu, migration_v682).

**§0.1 Không làm lỗi cái khác:** SDK nạp **lười** trong hàm (chưa `npm install` không sập server); `server.js` mount trong `try/catch` (khuôn chat/zalocanhan); máy chưa copy `baocao.js`/`congno.js` bản mới thì bộ gom bỏ mục đó + ghi chú, không chết; chưa chạy `migration_v925` thì tab nói rõ.

### 66.3 An toàn dữ liệu — ba lưới

1. **Whitelist cột** ngay trong SQL: không có `SELECT *` (bộ kiểm chặn).
2. **`lamSach()`** quét lại JSON theo khoá: bỏ `pass|hash|token|secret|cccd|sdt|phone|email|diachi|taikhoan|nganhang|mst|bhxh|ngaysinh|apikey|*key` — chạy thật trong bộ kiểm.
3. **Nhân viên ẩn danh**: chỉ `MaNhanVien` + bộ phận. Không họ tên, không SĐT. Khách hàng/NPP thì gửi **tên** — báo cáo bán hàng không có tên khách là vô nghĩa; anh đã chốt đưa số liệu kinh doanh cho AI.

Thêm nút **🔍 Dữ liệu sẽ gửi** (không gọi AI, không tốn phí) để Giám đốc thấy **chính xác** gói JSON rời khỏi công ty; mỗi báo cáo cũng lưu `DuLieuGui` để kiểm lại.

### 66.4 Kiến trúc

| Lớp | File | Việc |
|---|---|---|
| Cấu hình | `utils/aiAudit/cauHinh.js` | `CauHinh.AI_AUDIT` (JSON), `.env` thắng, che khoá, ô trống = giữ khoá cũ |
| Gom dữ liệu | `utils/aiAudit/gomDuLieu.js` | 6 phạm vi `kho / vai / banhang / congno / sanxuat / nhansu`, chỉ đọc, tối đa N dòng/danh sách, gói > 150k ký tự tự giảm N |
| Nhà cung cấp | `utils/aiAudit/nhaCungCap.js` | `@google/genai` + `openai`, một giao diện `goi(ten, …)`, timeout 180s, dịch lỗi (401/429/404/mạng) sang tiếng Việt; o-series dùng `max_completion_tokens`, không `temperature` |
| Lời nhắc | `utils/aiAudit/loiNhac.js` | Một bộ prompt cho cả hai AI: cấm bịa số, bắt dẫn mã, xếp 🔴🟡🟢, Markdown; `ghepDoiChieu` tách phát hiện chỉ-một-bên |
| Chạy nền | `utils/aiAudit/congViec.js` | Tạo dòng `AIAuditReports` → trả id ngay → gom → gọi AI (song song nếu "cả hai") → cập nhật. Tối đa 2 lần chạy cùng lúc. Hỏi-đáp tự đoán phạm vi theo từ khoá, gom 20 dòng |
| Route | `routes/aiaudit.js` | Xem/chạy/hỏi: `BAOCAO view` + chức năng `aiaudit`. Cấu hình/xoá: **chỉ Admin**. Excel bằng `exceljs` có sẵn |
| Màn hình | `module.aiaudit.js` (tab trong Báo cáo) | Chọn AI / phạm vi / kỳ, chạy, poll 3s, Markdown→HTML **tự viết + escape** (chống XSS, không thêm CDN), hai cột khi đối chiếu, chat hỏi đáp, lịch sử, In/PDF qua `printHtml`, Excel |

🔴 **Vì sao chạy nền + poll:** AI mất 20–120 giây; `apiFetch` cắt ở 30 giây. Chờ trong request là báo lỗi đúng lúc AI sắp xong.

### 66.5 Quyền — cố ý ẨN mặc định

`ChucNang BAOCAO/aiaudit` tạo với **`MacDinhCho = 0`**. Khác mọi chức năng trước (mặc định "cho"): cái này đẩy dữ liệu ra Google/OpenAI, phải **cấp tay** ở Phân quyền › Báo cáo cho đúng Giám đốc. Admin luôn thấy. Máy chưa có cột `MacDinhCho` thì migration in cảnh báo bảo tắt tay.

### 66.6 Anh làm

| Bước | Lệnh / việc |
|---|---|
| 1 | `sqlcmd -S . -E -d QLNoiBo -i database\migration_v925.sql` |
| 2 | Trong thư mục `backend`: **`npm install @google/genai openai`** (cần Node ≥ 18 — `package.json` đã khai) |
| 3 | `node --check` 7 file: `backend\utils\aiAudit\{cauHinh,gomDuLieu,nhaCungCap,loiNhac,congViec}.js`, `backend\routes\aiaudit.js`, `frontend\js\module.aiaudit.js` |
| 4 | Copy: thư mục **`backend\utils\aiAudit\`** (5 file), `backend\routes\aiaudit.js`, `backend\utils\kiem_ai_audit.js`, `backend\routes\baocao.js`, `backend\routes\congno.js`, `backend\server.js`, `backend\package.json`, `database\tao_file_cai_dat.js`, `frontend\js\module.aiaudit.js`, `frontend\js\module.baocao.js`, **cả hai** `index.html` + `m.html` (`?v=10.61`) |
| 5 | `node backend\utils\kiem_ai_audit.js` |
| 6 | Khoá API: **ưu tiên** gõ vào `backend\.env`: `GEMINI_API_KEY=…` và `OPENAI_API_KEY=…` (không dán vào chat). Hoặc nhập ở ⚙️ Cấu hình (Admin) |
| 7 | `pm2 restart all` → **đăng xuất / đăng nhập lại** (quyền nạp lúc login) → Phân quyền › Báo cáo › bật **Rà soát AI** cho nhóm Giám đốc → Ctrl+F5 |

| Việc | Mong đợi |
|---|---|
| Vào Báo cáo bằng tài khoản thường | **Không** thấy tab 🤖 Rà soát AI |
| Admin / Giám đốc đã cấp | Thấy tab; đầu màn ghi model đang dùng; thiếu SDK/khoá/migration thì hiện khung đỏ nói rõ |
| 🔍 Dữ liệu sẽ gửi | Hộp JSON: nhân viên chỉ có mã; không có SĐT/CCCD/mật khẩu; mục `thieu` liệt kê phần không gom được |
| 🚀 Chạy rà soát (Gemini, Toàn bộ, tháng này) | Hỏi xác nhận → khung "đang chạy" → sau 20–120s hiện báo cáo Markdown có bảng, dòng 🔴 nền đỏ, 🟡 vàng |
| Chế độ ⚖️ Đối chiếu kép | Hai cột Gemini / ChatGPT + khối "Đối chiếu hai AI" đếm phát hiện trùng / chỉ một bên |
| Hỏi "Khách nào giảm mua mạnh nhất?" | Tự chọn phạm vi bán hàng, trả lời thẳng + bảng |
| 🖨️ In / PDF | Mở cửa sổ in A4 có tiêu đề công ty |
| 📊 Excel | File có sheet Gemini / ChatGPT / Đối chiếu / Thông tin / **Dữ liệu đã gửi** (phẳng hoá) |
| Chạy lần 3 khi 2 lần đang chạy | Bị chặn "chặn chi phí API" |
| Sai khoá | Báo "khoá API không đúng" tiếng Việt, không phải 401 |

### 66.7 Giả định của tôi (anh bác nếu sai)
- **Dữ liệu kinh doanh (tên khách/NPP, doanh số, công nợ, tồn kho) được phép gửi Google/OpenAI** — anh đã yêu cầu nên tôi coi là đã chốt. Nhân sự thì **không** gửi tên. Nếu muốn ẩn cả tên khách thì nói, một dòng trong `lamSach`.
- Khoá trong CSDL là **chữ thường**. Khuyên dùng `.env`. Muốn mã hoá thì cần một khoá chủ trong `.env` — làm sau nếu cần.
- "Rà soát **định kỳ**" tôi hiểu là chạy tay theo kỳ chọn; **chưa** đặt lịch tự chạy hàng tuần. `node-cron` đã có trong package.json, thêm được một lịch nếu anh chốt giờ.
- ~~Model mặc định `gemini-2.5-flash`; `gpt-4o`.~~ **Sai — xem §67.**
- Chưa rà chéo subagent — xem bên dưới.

---

## 67. 🔴 v10.61a + v10.62 — SỬA LỖI MODEL + DANH SÁCH TỰ CẬP NHẬT + BONG BÓNG TRỢ LÝ AI (Nguyen 5/12/2026)

### 67.1 Tôi sai ở §66 — ba tên model đều hỏng

Anh nói *"Tôi đang dùng Gemini 4 Hydrogen, trong cấu hình không có"*. Tôi tra lại `ai.google.dev` (5/12/2026) và đúng là **cả ba tên tôi khoá cứng đều không dùng được cho dự án mới**:

| Tên tôi để trong v10.61 | Thực tế hôm nay |
|---|---|
| `gemini-2.0-flash` | **Đã ngắt** (Shut down) |
| `gemini-2.5-flash`, `gemini-2.5-pro` | Google **giới hạn chỉ phục vụ dự án đã dùng trước đây**. Khoá API mới ⇒ 404 |
| — | Anh đang dùng `gemini-4-hydrogen`, **không có trong danh sách** nên không chọn được |

Lỗi nền nặng hơn lỗi tên: **tôi khoá cứng một danh sách đóng.** Google/OpenAI ra model mới vài tháng một lần — mỗi lần là phải sửa mã, copy, `pm2 restart`. Đó là bom hẹn giờ, đúng kiểu "làm cái mới rồi tự làm hỏng về sau".

### 67.2 Sửa hai tầng

**Tầng 1 — ô model gõ tự do.** `cauHinh.js` không chặn tên lạ nữa; chỉ kiểm **hình dạng** (`^[A-Za-z0-9][A-Za-z0-9._-]{1,79}$` — chặn khoảng trắng và dấu `/` để không ai chèn thêm đường dẫn vào lời gọi API). Tên có thật hay không thì để API trả lời, và lỗi 404 đã được dịch sẵn: *"model không tồn tại hoặc tài khoản chưa được dùng model này"*.

**Tầng 2 — danh sách TỰ CẬP NHẬT từ API** (đúng ý anh: *"để tự cập nhật các gói của Gemini và chatGPT theo API"*):

| | |
|---|---|
| Gemini | `GET https://generativelanguage.googleapis.com/v1beta/models?key=…` → lọc model có `generateContent` |
| ChatGPT | `GET https://api.openai.com/v1/models` → lọc id bắt đầu `gpt` / `o<số>` |
| Lọc bỏ | model ảnh / giọng nói / video / nhúng (`image`, `tts`, `veo`, `lyria`, `embedding`, `live`, `transcribe`…) — không đọc báo cáo được |
| Đường | `GET /api/ai-audit/models?ncc=gemini|openai` — **chỉ Admin** (dùng khoá API công ty), nhớ **10 phút**, `?moi=1` ép tra lại |
| Hỏng thì | lùi về danh sách gợi ý tĩnh + một dòng vàng, **không** chặn lưu cấu hình |

Dùng `fetch` thẳng, **không** qua SDK ⇒ chưa `npm install` vẫn tra được tên model. Khoá API chỉ đi ra phía nhà cung cấp, không bao giờ trả về màn hình.

Mặc định mới: **`gemini-4-hydrogen`** (anh đang dùng) và `gpt-5.1`. ⚠️ Tên OpenAI tôi **chưa tra được** từ máy viết mã (trang `platform.openai.com` không mở được ở đây) — nên nó chỉ là **gợi ý**, bấm 🔄 để lấy danh sách thật.

### 67.3 Hai lỗi nữa tự tìm ra khi tra tài liệu

**a) Model "suy nghĩ" có thể trả về RỖNG.** Gemini 3.x/4.x và `gpt-5+` tính **token suy nghĩ vào hạn mức chữ ra**. Để `maxOutputTokens: 8192` như bản đầu thì model có thể tiêu hết vào phần suy nghĩ rồi trả chuỗi rỗng — và hệ thống **lưu một báo cáo trắng** mà không ai biết vì sao. Đã nâng lên **32768** và chặn rỗng: báo rõ *"thường do tiêu hết hạn mức chữ vào phần suy nghĩ — giảm Dòng tối đa / danh sách"*. `gpt-5+` nay cũng được tính là model suy luận (`max_completion_tokens`, không `temperature`).

**b) Gói Free của Google dùng dữ liệu để cải thiện sản phẩm.** Trang giá ghi rõ: Free = *"Content used to improve our products"*; Paid = *"Content **not** used to improve our products"*. 🔴 **Đây là dữ liệu kinh doanh thật của công ty.** Nếu dùng khoá Free, số liệu tồn kho / doanh số / công nợ / tên khách có thể được Google dùng để cải thiện mô hình. **Khuyến nghị: bật trả phí (Paid tier) trên dự án Google Cloud trước khi chạy rà soát trên dữ liệu thật.** Giá tham khảo `gemini-4-hydrogen`: $1.50 vào / $7.50 ra cho 1 triệu token — một lần rà soát chỉ vài chục nghìn token.

### 67.4 Lấy khoá Gemini ở đâu (anh hỏi)

1. Vào **`https://aistudio.google.com/apikey`** → đăng nhập Google → **Create API key**.
2. Tài khoản Google mới thì AI Studio tự tạo sẵn một dự án Cloud. Tài khoản đã có dự án Cloud thì phải **Import projects** trước (Dashboard › Projects › Import projects).
3. Copy khoá, **gõ thẳng vào `backend\.env`** trên máy chủ: `GEMINI_API_KEY=…` — **đừng dán vào chat** (luật §3).
4. Muốn số liệu công ty không bị dùng để huấn luyện: **Upgrade to Paid** ngay trên trang đó.
5. Hai mốc Google đã siết, cần biết: từ **28/5/2026** khoá mới là "auth key" gắn service account; **khoá không đặt hạn chế thì bị từ chối**. Khoá cũ đang có mà báo 401 thì vào Cloud Console đặt *Restrict to Gemini API only* hoặc tạo khoá mới.

ChatGPT: `https://platform.openai.com/api-keys` (cần nạp tín dụng trước, khoá API không đi kèm gói ChatGPT Plus).

### 67.5 v10.62 — Bong bóng Trợ lý AI (*"khi cần gọi ra luôn"*)

Nút tròn 🤖 tím **nổi trên mọi màn hình**, bấm ra hộp chat hỏi đáp số liệu — không phải vào Báo cáo › Rà soát AI nữa.

**Dùng chung, không đẻ thêm (§0.2):** cùng route `POST /ask` + `GET /reports/:id`, cùng `mdSangHtml`, cùng `noiDungTraLoi`, cùng bảng `AIAuditReports` (hỏi ở bong bóng hay ở tab đều vào một lịch sử), cùng bộ CSS `.ai-*`. **Không** thêm route, **không** thêm bảng.

**Không đụng cái khác (§0.1):**
- Nút chat (`.chat-nut`) ở góc phải dưới, z-index 9000/9001. Bong bóng AI đặt **bên trái** nút chat (`right:84px`) và z-index **8900/8901** — thấp hơn, không bao giờ đè lên chat. Bộ kiểm **đọc số z-index ra so sánh**, không chỉ so chuỗi.
- Điện thoại: nâng lên trên thanh `.m-day`.
- Có **timer poll riêng** (`pollBong`) — mở cả bong bóng lẫn tab cùng lúc vẫn chạy đúng.
- Quyền: **không tự dựng luật mới.** Bong bóng chỉ gắn khi `GET /cauhinh` thành công (đã chặn sẵn bằng `BAOCAO view` + ChucNang `aiaudit`). 403 ⇒ nuốt lỗi im lặng, người không có quyền **không thấy gì**.
- CSS `.ai-*` chuyển từ `innerHTML` của tab sang `<head>` (`nhungCssChung()`), vì bong bóng mở được trước khi ai đó vào tab. Bản in vẫn dùng `CSS` có thẻ `<style>` riêng — cùng một nguồn `QT_CSS`.

Nút ⤢ trên hộp đưa về trang Rà soát AI đầy đủ (chạy rà soát toàn diện, đối chiếu kép, xuất Excel/PDF vẫn ở đó).

### 67.6 Anh làm (thêm vào §66.6)

| Bước | Việc |
|---|---|
| 1 | **Copy lại** 5 file: `backend\utils\aiAudit\cauHinh.js`, `backend\utils\aiAudit\nhaCungCap.js`, `backend\routes\aiaudit.js`, `backend\utils\kiem_ai_audit.js`, `frontend\js\module.aiaudit.js` |
| 2 | **Copy lại** `index.html` + `m.html` (`module.aiaudit.js?v=`**`10.62`**, hai bên phải giống nhau) |
| 3 | `database\migration_v925.sql` nếu **chưa chạy** thì dùng bản mới (mặc định đã là `gemini-4-hydrogen`). **Đã chạy rồi** thì không cần chạy lại — vào ⚙️ Cấu hình gõ `gemini-4-hydrogen` là xong |
| 4 | `node --check` 3 file JS backend + `frontend\js\module.aiaudit.js` |
| 5 | `node backend\utils\kiem_ai_audit.js` → `pm2 restart all` → Ctrl+F5 |

| Việc | Mong đợi |
|---|---|
| ⚙️ Cấu hình (Admin) | Ô model **gõ được**; tự tra API và hiện *"✅ Gemini: N model từ API"* |
| Bấm 🔄 Tải lại danh sách | Danh sách gợi ý có `gemini-4-hydrogen`, `gemini-4-argon`, `gemini-3.8-flash`… |
| Chưa có khoá | Dòng vàng *"không tra được danh sách — chưa có khoá API"*, **vẫn gõ tay và lưu được** |
| Mọi màn hình | Nút tròn 🤖 tím ở góc phải dưới, **bên trái** nút 💬 chat, không chồng nhau |
| Tài khoản không có quyền Rà soát AI | **Không thấy** nút 🤖 |
| Hỏi trong bong bóng | Trả lời có bảng/màu như trong tab; câu hỏi đó cũng nằm trong 🕘 Lịch sử của tab |
| Mở cả bong bóng lẫn tab, hỏi hai nơi | Hai câu trả lời về đúng chỗ của nó |
| Điện thoại (m.html) | Nút 🤖 không bị thanh phím tắt dưới đáy che |

### 67.8 🔴 v10.62a — HAI LỖI THẬT từ Báo cáo #3 (Nguyen 5/12/2026, 19:19)

Anh chạy thật và báo về:

```
❌ Không có kết quả: Gemini: {"error":{"code":400,
   "message":"Developer instruction is not enabled for api version v1. Use api version v1beta instead.",
   "status":"INVALID_ARGUMENT"}}
✨ Gemini · antigravity-preview-09-2026
```

Hai lỗi riêng biệt, cả hai đều của tôi.

**Lỗi 1 — `apiVersion v1` (lỗi chặn: mọi lần chạy đều hỏng).** Google gọi `systemInstruction` là *"developer instruction"*, và nó **chỉ có ở `v1beta`**, trong khi SDK `@google/genai` mặc định đi đường `v1`. Tôi dùng `systemInstruction` (chỗ chứa toàn bộ 7 luật "không bịa số, bắt dẫn mã, xếp 🔴🟡🟢") nên **400 mỗi lần**.

Vá hai lớp:
1. Ép `httpOptions: { apiVersion: 'v1beta' }` ngay ở client — cách chính thức, tôi đã **xác minh** ở `googleapis.github.io/js-genai` (`HttpOptions.apiVersion`), không đoán. Đổi được bằng biến môi trường `AI_AUDIT_GEMINI_APIVER` nếu Google lại đổi tên phiên bản.
2. **Vẫn** hỏng vì chỉ dẫn hệ thống (SDK cũ, model không nhận) ⇒ tự gọi lại **đúng một lần**, bỏ `systemInstruction` và ghép phần chỉ dẫn vào đầu nội dung. Kết quả y hệt. Luật §0.1.4: thiếu thứ phụ thì lùi, không chết.

**Lỗi 2 — tôi để lọt model tác tử vào danh sách gợi ý.** `antigravity-preview-09-2026` là **model tác tử** (Antigravity Agent — tự lập kế hoạch, chạy mã, duyệt web trong sandbox), không phải model chat. Google trả nó trong `/v1beta/models` kèm `generateContent` nên bộ lọc của tôi cho qua, anh chọn phải, và lỗi hiện ra khó hiểu.

Vá ba lớp:
- Danh sách gợi ý Gemini nay **chỉ giữ model tên `gemini-*`** (bỏ `antigravity-*`, `deep-research-*`). Model chat mới mà Google đặt tên khác sẽ không hiện trong gợi ý — nhưng ô **vẫn gõ tay được**.
- Màn ⚙️ Cấu hình **cảnh báo ngay khi gõ**: tên không thuộc dòng `gemini-*` (hoặc `gpt-*`/`o*`) hiện khung vàng *"có thể là model tác tử / ảnh / giọng nói — không đọc báo cáo được"*. Vẫn lưu được nếu anh chắc chắn.
- Báo lỗi khi chạy cũng nhắc thêm tên model đang chọn và gợi ý đổi sang `gemini-4-hydrogen`.

**Anh làm:** copy lại 3 file — `backend\utils\aiAudit\nhaCungCap.js`, `backend\utils\kiem_ai_audit.js`, `frontend\js\module.aiaudit.js` + **cả hai** `index.html`/`m.html` (`?v=`**`10.63`**). Rồi `node --check`, `node backend\utils\kiem_ai_audit.js`, `pm2 restart all`, Ctrl+F5. **Vào ⚙️ Cấu hình đổi model Gemini về `gemini-4-hydrogen`** (báo cáo #3 đã lưu `antigravity-preview-09-2026` vào CSDL). Không cần migration.

| Việc | Mong đợi |
|---|---|
| ⚙️ Cấu hình, gõ `antigravity-preview-09-2026` | Khung vàng cảnh báo hiện **ngay**, chưa cần bấm Chạy |
| 🔄 Tải lại danh sách | Gợi ý **chỉ có** `gemini-*`, không còn `antigravity` / `deep-research` |
| Đổi về `gemini-4-hydrogen` → Chạy rà soát | Ra báo cáo, **hết lỗi 400 v1beta** |
| Lỡ để model lạ rồi Chạy | Lỗi có kèm *"Model đang chọn là … không thuộc dòng gemini-*"* |

Bài học đã ghi vào `CLAUDE.md`: **danh sách lấy từ API bên thứ ba vẫn phải lọc theo công dụng** — "API trả về" không có nghĩa là "dùng được cho việc của mình".

### 67.9 🆕 v10.63 — TOÀN THỜI GIAN · BONG BÓNG CHO MỌI USER · VÁ 3 LỖI DỮ LIỆU THẬT

Ba yêu cầu + ba lỗi anh báo từ báo cáo chạy thật, gộp một bản.

#### A. Bỏ chọn kỳ — đọc toàn thời gian

Bỏ ô ngày ở **cả** tab Rà soát AI và bong bóng. Máy chủ mặc định đọc từ `2000-01-01` đến hôm nay.

🔴 **Nhưng có một bẫy, và chính anh đã gặp:** *"doanh thu kỳ trước (2025-07-26 → 2026-03-31) bằng 0 nên không có dữ liệu so sánh"*. Kỳ càng dài thì "kỳ liền trước" càng lùi về quá khứ chưa có dữ liệu ⇒ mọi khách thành "mới mua lần đầu", câu *"khách nào giảm mua"* thành vô dụng. Nên:

| | |
|---|---|
| Tổng doanh thu, top khách, tồn kho, công nợ | **Toàn thời gian** |
| So sánh xu hướng (giảm mua, ngừng mua) | **Cửa sổ trượt: 30 ngày gần nhất vs 30 ngày liền trước** — luôn có nghĩa |
| Cửa sổ trước rỗng | Ghi `canhBaoSoSanh`, **cấm AI kết luận** "khách giảm mua" |

Gói dữ liệu ghi rõ `cuaSoSoSanh` và lời nhắc bắt AI nêu hai mốc đang so.

#### B. Mọi user đều có bong bóng — nhưng dữ liệu cắt theo quyền

🔴 **Đây là quyết định về lộ dữ liệu, không chỉ là bật một nút.** Trợ lý đọc được tồn kho, doanh số, công nợ, chấm công. Mở nút cho tất cả mà không chặn gì thì một thợ may hỏi *"doanh số tháng này bao nhiêu"* là ra ngay. Nên:

- **Nút**: mọi người đã đăng nhập đều có — đúng ý anh.
- **Dữ liệu**: chỉ những phạm vi người đó **đã có quyền xem** ở phân hệ tương ứng. Không cấp quyền mới cho ai, chỉ mượn lại quyền sẵn có:

| Phạm vi | Cần quyền xem |
|---|---|
| Kho hàng hoá · Bán hàng / NPP | `KHOHANG` |
| Kho vải | `KHOVAI` |
| Công nợ | `CONGNO` |
| Sản xuất | `QLSX` |
| Nhân sự / chấm công | `PAYROLL` (chặt nhất) |
| **Tất cả** | `BAOCAO` (đường của Giám đốc, giữ nguyên) |

- Không có phạm vi nào ⇒ bong bóng vẫn hiện nhưng nói thẳng *"tài khoản chưa có dữ liệu nào để hỏi"*, không trả lời bừa.
- **Chặn hai lớp**: route lọc, rồi `congViec` lọc lại — vì `doanPhamVi` đoán phạm vi theo **từ khoá trong câu hỏi**, người chỉ có quyền Kho mà hỏi "công nợ" sẽ bị đoán ra `congno`. Giao lại lần nữa để không đường nào lọt.
- Người dùng thường **chỉ đọc được báo cáo của chính mình** (`NguoiChayID`), không đọc được câu hỏi của người khác.
- Rà soát toàn diện, lịch sử, Excel, Cấu hình **vẫn** giới hạn `BAOCAO/aiaudit` như cũ.

Muốn mở toang cho tất cả: đổi `QUYEN_PHAM_VI` thành `{}` trong `routes/aiaudit.js`. **Tôi không khuyên** — lương và công nợ nằm trong đó.

#### C. Ba lỗi dữ liệu anh báo

| Anh báo | Nguyên nhân | Sửa |
|---|---|---|
| *"Invalid object name 'CongDoan'"* | Tôi viết sai tên bảng. Đúng là **`CongDoanSanXuat`**, khoá chính **`StageID`** (không phải `CongDoanID`) | Sửa JOIN; dò bảng/cột trước khi chạy nên máy thiếu bảng thì ghi chú rõ, không nuốt cả câu truy vấn |
| *"không có ngày bắt đầu sản xuất thực tế"* | `DonHangSanXuat` **không có cột nào như vậy** | Suy ra = `MIN(TienDoSanXuat.NgayGhiNhan)` — lần ghi tiến độ đầu tiên. Thêm `lenhChuaBatDauSX` (đã đặt mà chưa động vào) |
| *"chỉ 20 lệnh / 189 lệnh, không có lệnh đã hoàn thành"* | Danh sách bị cắt, AI tưởng đó là toàn bộ | **Đếm tổng trước** (`tongLenhDangChay`), ghi `⚠️ Danh sách chỉ liệt kê N trong TỔNG M`, nâng hạn mức lệnh lên ×3, thêm `lenhDaHoanThanh` + `tongLenhHoanThanh` + `SoNgaySanXuat` |

Thêm **luật số 8** vào lời nhắc hệ thống: *"TUYỆT ĐỐI không kết luận quy mô theo số dòng nhìn thấy"* — số tổng mới là con số đúng.

#### D. Anh làm

Copy lại 6 file: `backend\utils\aiAudit\{gomDuLieu,congViec,loiNhac}.js`, `backend\routes\aiaudit.js`, `backend\utils\kiem_ai_audit.js`, `frontend\js\module.aiaudit.js` + **cả hai** `index.html`/`m.html` (`?v=`**`10.64`**).
`node --check` → `node backend\utils\kiem_ai_audit.js` → `pm2 restart all` → **đăng xuất/đăng nhập lại** (quyền nạp lúc login) → Ctrl+F5. **Không cần migration.**

| Việc | Mong đợi |
|---|---|
| Tài khoản thường (không có BAOCAO) | Thấy nút 🤖; mở ra ghi rõ phạm vi mình được hỏi |
| Tài khoản chỉ có quyền Kho, hỏi "công nợ bao nhiêu?" | Báo *"cần số liệu ở phân hệ chưa được cấp quyền"*, **không** trả lời |
| Tài khoản không có phân hệ nào | Bong bóng nói *"chưa được xem phân hệ nào…"* |
| Tài khoản A đổi URL đọc báo cáo của B | **403** *"Báo cáo này không phải của anh/chị"* |
| Tab Rà soát AI | Không còn ô ngày; ghi *"🗓️ Toàn thời gian"* |
| Chạy rà soát, hỏi tiến độ sản xuất | Có công đoạn hiện tại, ngày bắt đầu SX, tổng 189 lệnh (không phải 20), có danh sách đã hoàn thành |
| Hỏi "khách nào giảm mua" | Nêu rõ so 30 ngày gần nhất vs 30 ngày liền trước |

#### E. Giả định
- ~~Mốc "toàn thời gian" là `2000-01-01` cố định~~ → **v10.64 đưa vào Cấu hình, xem §67.10.**
- ~~Cửa sổ so sánh 30 ngày cố định~~ → **v10.64 đặt được, xem §67.10.**
- Bán hàng xếp dưới quyền `KHOHANG` vì `routes/banhang.js` đang vậy. Nếu anh muốn doanh số chặt hơn (chỉ `BAOCAO`), nói một câu là đổi.
- Toàn thời gian ⇒ gói dữ liệu **to hơn** ⇒ tốn token hơn mỗi lần chạy. Có hàng rào 150.000 ký tự tự giảm số dòng, nhưng chi phí API sẽ nhỉnh lên.
- Bong bóng gọi `/cauhinh` mỗi lần tải trang cho **mọi** user — nay nhiều người hơn trước. Vẫn nhẹ, nhưng là tải thêm.

### 67.10 🆕 v10.64 — MỐC THỜI GIAN ĐẶT ĐƯỢC Ở CẤU HÌNH (Nguyen 5/12/2026)

Anh nói đúng: v10.63 tôi khoá cứng `2000-01-01` và `30 ngày` trong mã — **lại đúng cái lỗi vừa ghi vào `CLAUDE.md` tối nay** (không khoá cứng thứ người dùng cần đổi). Nay cả hai vào ⚙️ Cấu hình.

| Ô | Ý nghĩa | Mặc định |
|---|---|---|
| **Mốc đầu dữ liệu** | "Toàn thời gian" tính từ ngày này. **Để trống = lấy hết từ đầu** | trống |
| **Cửa sổ so sánh xu hướng (ngày)** | Câu "khách nào giảm mua" so *N ngày gần nhất* với *N ngày liền trước* | 30 (cho 7–365) |
| Nút **↺ Lấy hết (bỏ mốc)** | Xoá mốc về trống | — |

Lưu ở `CauHinh.AI_AUDIT` (JSON) cùng chỗ với model và khoá API — **không đẻ bảng mới**. Chỉ Admin đổi được, như mọi mục khác trong Cấu hình. Mốc đang dùng **hiện ngay trên tab** (`🗓️ Từ 2024-01-01 đến nay · so sánh xu hướng 60 ngày`) và trên bong bóng, không phải mở Cấu hình mới biết.

**Vì sao đáng đặt:**
- Đặt mốc muộn hơn ⇒ gói gửi AI **nhỏ hơn, rẻ hơn, nhanh hơn**, và **bỏ qua dữ liệu cũ nhập thử / nhập sai** thời mới dùng phần mềm — thứ đang làm báo cáo nhiễu.
- Hàng may mặc theo mùa: cửa sổ **60–90 ngày** sát thực tế hơn 30. Một đợt hàng Tết kéo 2 tháng thì so 30 ngày sẽ báo "giảm mua" sai.

Ngày gõ sai định dạng ⇒ tự lùi về mặc định, **không** chặn lưu, **không** ném lỗi (luật §0.1.4).

**Anh làm:** copy lại 5 file — `backend\utils\aiAudit\{cauHinh,gomDuLieu,congViec}.js`, `backend\routes\aiaudit.js`, `backend\utils\kiem_ai_audit.js`, `frontend\js\module.aiaudit.js` + **cả hai** `index.html`/`m.html` (`?v=`**`10.65`**). `node --check` → `node backend\utils\kiem_ai_audit.js` → `pm2 restart all` → Ctrl+F5. **Không cần migration** (chưa chạy `v925` thì bản mới đã có sẵn hai khoá; chạy rồi thì hai ô tự nhận mặc định).

| Việc | Mong đợi |
|---|---|
| ⚙️ Cấu hình | Có ô **Mốc đầu dữ liệu** + **Cửa sổ so sánh** + nút ↺ |
| Đặt mốc `2024-01-01`, Lưu | Tab ghi *"🗓️ Từ 2024-01-01 đến nay"*; bong bóng ghi *"từ 2024-01-01"* |
| Chạy rà soát sau khi đặt mốc | 🔍 Dữ liệu sẽ gửi — gói **nhỏ hơn**, không còn số liệu trước mốc |
| Đặt cửa sổ 90 | Báo cáo ghi so *90 ngày gần nhất vs 90 ngày liền trước* |
| Bấm ↺ Lấy hết → Lưu | Quay lại *"Toàn thời gian"* |

**Giả định:** mốc áp cho **cả 6 phạm vi** cùng lúc, không đặt riêng từng phạm vi (tồn kho một mốc, bán hàng mốc khác). Nếu anh cần tách riêng thì nói — nhưng tôi nghĩ một mốc chung là đủ và dễ hiểu hơn.

### 67.11 🆕 v10.65 — PHẠM VI **LƯƠNG** + AI CÓ QUYỀN GÌ RÀ SOÁT TRONG QUYỀN ĐÓ (Nguyen 5/12/2026)

Anh hỏi *"nhân sự bộ phận May nào lương cao nhất"*, Gemini trả lời *"không có dữ liệu tiền lương"*. Đúng — tôi **chưa bao giờ gom bảng lương**. Phạm vi `nhansu` chỉ có chấm công, tăng ca, phép.

#### A. Thêm phạm vi **Lương** (thứ 7)

Đọc `BangLuong` + `BangLuongChiTiet`, gom 5 khối:

| Khối | Nội dung |
|---|---|
| Quỹ lương theo tháng | theo tháng × loại bảng (CôngNhật / KhoánMay / GiaCông), tổng thực lĩnh |
| **Theo bộ phận** | số NV, tổng / trung bình / cao nhất / thấp nhất thực lĩnh, tổng tăng ca, tổng thưởng — *trả lời đúng câu anh hỏi* |
| Top người | theo thực lĩnh trung bình tháng (**ghi MÃ nhân viên**) |
| Bất thường | thực lĩnh ≤ 0, tạm ứng vượt thực lĩnh, lương/công > 2 triệu |
| Bảng còn Nháp | báo là đang treo, **không** đưa số vào phân tích |

🔴 **Ba hàng rào riêng tư** (luật §3 — *"tên thật + lương của 47 nhân viên, Nguyen giữ, không phát tán"*):
1. **Chỉ gửi `MaNhanVien` + bộ phận, KHÔNG gửi họ tên.** Câu "ai lương cao nhất" trả lời bằng mã, anh tra mã ra tên trong phần mềm. Bộ kiểm **chặn cứng** `nv.HoTen` trong file gom.
2. Không gửi số BHXH / CCCD / số tài khoản / ngày sinh. Tiền BHXH bị trừ là **số tiền**, đặt khoá `BaoHiemTru` cho khỏi lẫn với số định danh.
3. **Chỉ lấy bảng lương ĐÃ CHỐT.** Bảng Nháp đang sửa dở, đưa AI phân tích là ra kết luận sai.

Quyền: `luong` → **`PAYROLL`**, cùng mức chặt nhất với `nhansu`. Ai không có PAYROLL thì hỏi lương sẽ bị từ chối, không phải "AI không biết".

#### B. "Ai có quyền chức năng nào thì rà soát trong quyền hạn của mình"

| Trước | Nay |
|---|---|
| Rà soát toàn diện: chỉ `BAOCAO/aiaudit` | **Mọi người đã đăng nhập**, phạm vi cắt theo quyền của chính họ |
| Lịch sử báo cáo: chỉ `BAOCAO` | Người thường thấy **báo cáo của mình**; có BAOCAO thì thấy tất |
| Muốn rà soát phải vào tab Báo cáo | Nút **🚀** ngay trên bong bóng |

Nghĩa là: Giám đốc bấm 🚀 → rà cả công ty 7 phạm vi. Tổ trưởng chỉ có `QLSX` → rà đúng phần sản xuất, báo cáo đúng phần sản xuất. Kế toán có `CONGNO` → rà công nợ. Không ai thấy phần ngoài quyền mình.

#### C. Anh làm

Copy lại 5 file: `backend\utils\aiAudit\{gomDuLieu,congViec,loiNhac}.js`, `backend\routes\aiaudit.js`, `backend\utils\kiem_ai_audit.js`, `frontend\js\module.aiaudit.js` + **cả hai** `index.html`/`m.html` (`?v=`**`10.66`**).
`node --check` → `node backend\utils\kiem_ai_audit.js` → `pm2 restart all` → **đăng xuất/đăng nhập lại** → Ctrl+F5. **Không cần migration.**

| Việc | Mong đợi |
|---|---|
| Hỏi lại *"bộ phận May ai lương cao nhất"* (tài khoản có PAYROLL) | Trả lời được: bộ phận + **mã nhân viên** + con số, không có họ tên |
| Hỏi câu đó bằng tài khoản **không** có PAYROLL | *"cần số liệu ở phân hệ chưa được cấp quyền"* |
| 🔍 Dữ liệu sẽ gửi | Khối `luong` có `theoBoPhan`, `topNguoiTheoLuongTB`; **không** có trường họ tên nào |
| Tổ trưởng (chỉ QLSX) bấm 🚀 trên bong bóng | Rà soát + báo cáo **chỉ phần sản xuất** |
| Bảng lương tháng nào còn Nháp | Báo cáo ghi "còn Nháp chưa chốt", không lấy số đó phân tích |
| Tab Rà soát AI | Có thêm ô tích **Lương** trong Phạm vi |

#### D. Giả định — anh bác nếu sai

- 🔴 **Tôi vẫn KHÔNG gửi họ tên nhân viên cho AI**, kể cả khi anh hỏi "ai". Đây là luật §3 do chính anh đặt. Muốn AI trả thẳng tên thì phải **anh nói rõ một câu** — sửa một dòng, nhưng khi đó lương + tên thật của 47 người sẽ rời khỏi công ty sang Google/OpenAI.
- Ngưỡng "lương một công bất thường" = thực lĩnh/công **> 2.000.000đ**. Chỉ là **cờ để xem lại**, không phải kết luận sai. Ngưỡng sai với thực tế thì nói, sửa một dòng.
- Kỳ lương tính theo **(Năm, Tháng)**, không có cột ngày — nên mốc thời gian ở Cấu hình quy đổi thành tháng.
- Mở rà soát cho mọi user ⇒ **nhiều lần gọi API hơn** ⇒ tốn phí hơn. Vẫn giữ chặn **tối đa 2 lần chạy song song** toàn hệ thống. Nếu thấy tốn, có thể thêm hạn mức mỗi người mỗi ngày — chưa làm.
- Phạm vi mới dừng ở **7**. Chưa gom: ký gửi, phụ kiện, đối chiếu, hợp đồng, khuyến mãi, tài liệu kỹ thuật, Zalo/đơn đặt. Anh nói cái nào cần thì tôi thêm.

### 67.12 🆕 v10.66 — ZALO: NHÓM CÙNG TÊN TỰ LIÊN KẾT KHÁCH (Nguyen 5/12/2026, có số liệu thật)

#### A. Số liệu anh chạy nói gì

Tôi đã đoán **sai một nửa** lần trước. Lúc đó tôi nói "`KhachHangZalo` khoá theo `ZaloUID`, không có `UserID` ⇒ gắn đã là toàn cục rồi". Đúng ở mức bảng, nhưng **vô dụng trên thực tế**, vì:

| Phát hiện | Bằng chứng trong dữ liệu anh gửi |
|---|---|
| **Mọi ThreadID chỉ MỘT user thấy** | `SoUserCoNhom = 1` ở **tất cả** các dòng, không sót dòng nào |
| **Cùng một tên nhóm nằm dưới 2–3 ThreadID khác nhau** | ~70 tên nhóm có `SoThreadID` = 2 hoặc 3 |
| **Gắn khách rơi lẻ tẻ vào từng ThreadID** | `NPP Tú BG MOYN`: 2 thread có khách 17, 1 thread NULL · `Chốt hàng Maiko`: 1 thread có khách 1, 2 thread NULL · `Lợi Oanh`: 1 có, 2 NULL |

Nghĩa là: gắn khách **là** toàn cục — nhưng toàn cục **theo ThreadID**, mà mỗi user lại nhìn nhóm đó dưới một ThreadID riêng. Nên người sau vẫn phải gắn lại. Đúng y như anh mô tả.

#### B. Cách sửa — suy khách theo TÊN NHÓM, **không ghi dữ liệu**

Khi đọc danh sách hội thoại: nhóm nào **chưa** gắn khách thì tìm một nhóm **khác ThreadID, cùng tên hiển thị, cũng là nhóm**, đã có khách → dùng luôn khách đó, kèm cờ `KhachSuyRa`. Màn hình ghi `🏷️ Tên khách *(theo nhóm cùng tên)*`.

Ba điểm có chủ ý:
- 🔴 **Chỉ suy lúc ĐỌC, không `UPDATE` vào `KhachHangZalo`.** Luật §2: sửa dữ liệu thật là việc không hoàn lại. Suy lúc đọc thì sai chỉ cần sửa một dòng mã, không phải đi dọn dữ liệu. Người dùng gắn đè bằng tay vẫn thắng như thường.
- **Chỉ áp cho NHÓM** (`LaNhom = 1`). Hội thoại 1-1 trùng tên nhau là chuyện thường, suy bừa là gắn nhầm khách.
- **Không đẻ bảng, không đẻ cột** — vẫn `KhachHangZalo` + `UserZaloThreads` (luật §0.2).

#### C. Anh làm

Copy lại 2 file: `backend\routes\zalocanhan.js`, `frontend\js\module.zalo.js` + **cả hai** `index.html`/`m.html` (`module.zalo.js?v=`**`10.66`**).
`node --check backend\routes\zalocanhan.js` → `pm2 restart all` → Ctrl+F5. **Không cần migration.**

| Việc | Mong đợi |
|---|---|
| User B mở nhóm `NPP Tú BG MOYN` (thread chưa gắn) | Hiện `🏷️ NPP Bắc Giang - Tú *(theo nhóm cùng tên)*`, **khỏi gắn tay** |
| Nhóm nội bộ (`TỔ CẮT`, `GIAO HÀNG`, `Sổ Cắt`…) | Vẫn trống — vì chưa ai gắn khách cho tên đó |
| Gắn đè bằng tay | Thắng, mất chữ *(theo nhóm cùng tên)* |
| Hội thoại 1-1 trùng tên | **Không** suy — chỉ nhóm mới suy |

#### D. 🔴 Một câu hỏi tôi CHƯA trả lời được — và nó đổi cách sửa

Dữ liệu chưa đủ để biết 2–3 ThreadID cùng tên là:
- **(a)** cùng một nhóm Zalo thật, mỗi tài khoản lưu dưới một id khác — khi đó nên gộp hẳn; hay
- **(b)** mấy nhóm Zalo **khác nhau** mà nhân viên đặt trùng tên (mỗi bạn lập một nhóm riêng với cùng NPP) — khi đó suy theo tên là đúng nhất.

Tôi nghiêng về **(b)**: có một tên (`GẤY RỂ TỔ TRÀ ĐÁ`) nằm dưới **2 ThreadID nhưng chỉ 1 user** — nếu id là "mỗi tài khoản một id" thì một user không thể có hai id cho cùng một nhóm.

Câu kiểm cho chắc (chỉ đọc, không sửa gì) — `MsgID` của Zalo là toàn cục, trùng `MsgID` ⇒ cùng một nhóm thật:

```sql
SELECT t.TenHienThi, m.MsgID, COUNT(DISTINCT m.ThreadID) AS SoThreadIDCungMsg
FROM UserZaloMessages m
JOIN UserZaloThreads t ON t.ThreadID = m.ThreadID AND t.UserID = m.UserID
WHERE t.LaNhom = 1 AND m.MsgID IS NOT NULL
GROUP BY t.TenHienThi, m.MsgID
HAVING COUNT(DISTINCT m.ThreadID) > 1
ORDER BY SoThreadIDCungMsg DESC;
```

- **Ra nhiều dòng** ⇒ trường hợp (a), cùng nhóm thật. Khi đó nên gộp theo `MsgID` chứ không theo tên — chắc chắn hơn, và tôi sẽ viết lại phần suy này.
- **Không ra dòng nào** ⇒ trường hợp (b), bản v10.66 này là cách đúng, không cần làm gì thêm.

#### E. Giả định
- Khớp tên **chính xác từng ký tự**. Lệch một dấu cách (`NPP C Dung BN - MOYN ` vs không có dấu cách cuối) là không khớp. Chuẩn hoá (bỏ dấu cách thừa, không phân biệt hoa thường) thì an toàn hơn cho người dùng nhưng dễ gắn nhầm hơn — tôi chọn chặt. Anh muốn nới thì nói.
- Nhiều nhóm cùng tên mà gắn **hai khách khác nhau** ⇒ lấy `KhachHangID` nhỏ nhất. Không xảy ra trong dữ liệu hiện tại; nếu có, đó là lỗi gắn tay cần sửa chứ không phải việc của mã.
- **Chưa đụng** `backfill` dữ liệu cũ. Muốn ghi hẳn vào `KhachHangZalo` thì đó là `UPDATE` hàng loạt trên dữ liệu thật — **tôi sẽ dừng và chờ anh nói "proceed"**, không tự làm.

---

### 67.13 🆕 v10.67 — ZALO: KHÁCH CỦA NHÓM DÙNG CHUNG CHO **MỌI** USER (Nguyen 5/12/2026)

> *"Các nhóm mà có các user đăng nhập trên Zalo bán hàng trong phần mềm đều nhìn thấy đã gắn khách hàng và hiển thị các chức năng bán hàng, công nợ với khách đó — 1 user trong nhóm đó gắn là các user khác nhìn thấy."*

#### A. 🔴 v10.66 mới làm được một nửa — và nửa thiếu đúng là chỗ anh nói

Cùng một câu hỏi *"hội thoại này là khách nào?"* được hỏi ở **ba** chỗ bằng **ba** câu SQL khác nhau:

| Chỗ hỏi | v10.66 | Hậu quả thật |
|---|---|---|
| Danh sách hội thoại | ✅ có suy theo nhóm cùng tên | Thấy `🏷️ tên khách` |
| `GET /hoithoai/:tid/congno` | ❌ tra thẳng `ZaloUID` | Ô **Công nợ trống trơn** |
| `dungFileCongNo` (tải / gửi Excel công nợ) | ❌ tra thẳng `ZaloUID` | Báo **"chưa gắn với khách hàng nào"** |

Người dùng thấy tên khách trên danh sách rồi bấm Công nợ ra số không — đúng lỗi anh mô tả. Đây là vi phạm **CLAUDE.md §0.1**: một nghiệp vụ nằm rải ba nơi thì sớm muộn cũng lệch nhau.

**Sửa:** điều kiện nhận biết *"hai ThreadID là cùng MỘT nhóm thật"* viết **một lần duy nhất** (`DK_CUNG_NHOM` + `DK_NHOM_CO_TEN`), và một hàm `khachCuaThread(pool, tid, uid)` trả `{ KhachHangID, TenKhachHang, SuyRa }`. Cả ba chỗ trên dùng chung hai thứ đó — không thể lệch nữa. Vẫn **chỉ suy lúc đọc, không ghi CSDL**.

#### B. Hai chỗ tôi nói sai ở §67.12 — sửa lại cho đúng

1. **"Lệch một dấu cách cuối là không khớp"** — **sai**. SQL Server so chuỗi theo chuẩn ANSI: đệm dấu cách rồi mới so, nên `N'MOYN '` **=** `N'MOYN'` cho kết quả **TRUE**. `NPP C Dung BN - MOYN ` trong dữ liệu anh gửi vẫn khớp bình thường. v10.67 thêm `LTRIM(RTRIM(…))` để bọc nốt dấu cách **đầu** chuỗi — chỗ SQL Server *không* tự bỏ.
2. **Câu kiểm `MsgID` của tôi chưa đủ chặt.** Nó gom theo `(TenHienThi, MsgID)`, nên "ra nhiều dòng" chỉ chứng minh *một tin nằm dưới ≥2 ThreadID*, **không** chứng minh các ThreadID đó **cùng tên**. Muốn biết việc khớp theo tên có an toàn không thì chạy câu này (chỉ đọc):

```sql
-- Có MsgID nào bị DÙNG CHUNG bởi hai nhóm KHÁC TÊN không?
SELECT TOP 50 m.MsgID, COUNT(DISTINCT m.ThreadID) AS SoThread,
       COUNT(DISTINCT LTRIM(RTRIM(t.TenHienThi))) AS SoTenKhacNhau,
       MIN(LTRIM(RTRIM(t.TenHienThi))) AS Ten1, MAX(LTRIM(RTRIM(t.TenHienThi))) AS Ten2
FROM UserZaloMessages m
JOIN UserZaloThreads t ON t.ThreadID = m.ThreadID AND t.UserID = m.UserID
WHERE t.LaNhom = 1 AND m.MsgID IS NOT NULL
GROUP BY m.MsgID
HAVING COUNT(DISTINCT m.ThreadID) > 1 AND COUNT(DISTINCT LTRIM(RTRIM(t.TenHienThi))) > 1
ORDER BY SoThread DESC;
```

- **Không ra dòng nào** ⇒ mọi cặp thread dùng chung tin đều **cùng tên** ⇒ khớp theo tên **chính xác bằng** khớp theo `MsgID`, và rẻ hơn nhiều. Giữ nguyên v10.67.
- **Ra dòng** ⇒ có nhóm khác tên vẫn chung tin (hoặc `MsgID` của Zalo không toàn cục như tôi tưởng) ⇒ tên **không** đủ để nhận dạng nhóm, tôi phải viết lại `DK_CUNG_NHOM` theo `MsgID`. Gửi tôi vài dòng đầu.

#### C. "Bỏ gắn" giờ nói thật

Bỏ gắn **chỉ xoá dòng của chính ThreadID này** — không đụng dòng của người khác (xoá hộ dữ liệu của người khác là việc không hoàn lại, luật §2). Nếu nhóm **vẫn** nhận khách suy ra từ tài khoản Zalo khác, máy chủ trả `canhBao` và màn hình nói thẳng: *"Đã bỏ gắn ở nhóm này, nhưng nhóm vẫn nhận khách X từ một tài khoản Zalo khác trong cùng nhóm…"* — thay vì để anh tưởng đã bỏ rồi tải lại thấy hiện nguyên.

#### D. Anh làm

Copy lại **4 file**:

| File | Ghi chú |
|---|---|
| `backend\routes\zalocanhan.js` | `node --check` trước |
| `backend\utils\kiem_zalo_ca_nhan.js` | bộ kiểm, thêm 8 phép v10.66/v10.67 |
| `frontend\js\module.zalo.js` | |
| `frontend\index.html` + `frontend\m.html` | `module.zalo.js?v=`**`10.67`** — **cả hai**, cùng số |

`node --check backend\routes\zalocanhan.js` → `node backend\utils\kiem_zalo_ca_nhan.js` → `pm2 restart all` → Ctrl+F5. **Không cần migration.**

| Việc | Mong đợi |
|---|---|
| User A gắn khách cho nhóm `NPP Tú BG MOYN` | Như cũ |
| User B mở **cùng nhóm đó** (ThreadID khác) | `🏷️ NPP Bắc Giang - Tú *(theo nhóm cùng tên)*` |
| User B bấm **Công nợ** | 🔴 Ra đúng số còn nợ (v10.66 ra trống) |
| User B bấm **Gửi file công nợ** | 🔴 Gửi được (v10.66 báo "chưa gắn với khách hàng nào") |
| User B bấm **Bỏ gắn** | Toast nói rõ nhóm vẫn nhận khách đó từ tài khoản khác |
| Nhóm nội bộ (`TỔ CẮT`, `GIAO HÀNG`, `CÔNG VIỆC KHO HÀNG`…) | Vẫn trống |
| Hội thoại 1-1 trùng tên | **Không** suy |

#### E. Giả định để anh bác

- **Vẫn khớp theo TÊN nhóm** (bỏ dấu cách đầu/cuối, **có** phân biệt hoa thường). Chờ kết quả câu SQL ở mục B để biết có phải đổi sang `MsgID` không.
- **Vẫn không ghi CSDL.** Backfill vào `KhachHangZalo` là `UPDATE` hàng loạt trên dữ liệu thật ⇒ chờ anh nói **"proceed"**.
- Suy chạy **mỗi lần đọc**. `UserZaloThreads` ≈ vài trăm dòng/user nên rẻ; nếu một ngày danh sách hội thoại chậm hẳn thì chỗ cần index là `UserZaloThreads(TenHienThi)` — nói tôi làm, đừng đoán.
- Chức năng **bán hàng** (chốt đơn, phiếu BH, ảnh phiếu) lấy `KhachHangID` từ **danh sách hội thoại**, nên đã chạy đúng từ v10.66; v10.67 chỉ vá hai đường Công nợ. Nếu anh thấy còn màn nào vẫn đòi "gắn khách trước" thì chụp cho tôi — nghĩa là còn chỗ thứ tư tự hỏi câu đó.

---

### 68 🆕 v10.68 — GHI TIẾN ĐỘ: Ô "GIAO GIA CÔNG ĐÓNG GÓI" → NHẬN XONG VÀO THẲNG KHO NHẬP

> *"Ghi tiến độ: công đoạn giao gia công thêm lựa chọn Giao gia công đóng gói. Khi tích vào lựa chọn này thì khi nhận gia công sẽ sang kho nhập luôn vì gia công đóng gói luôn chỉ việc nhập kho."* (Nguyen 7/12/2026)

#### 68.0 🔴 Bản đầu tôi làm SAI ý — đã sửa lại

Bản đầu tôi hiểu ô mới là *một dạng* của "Giao gia công" nên tích nó thì **ép `DaGiaoGiaCong = 1`**. Nguyen bác ngay:

> *"Bạn làm sai ý của tôi. Đó là **1 kênh thứ 3** GC + đóng gói còn **2 kênh kia không động chạm gì**."*

Ép cờ như bản đầu là **động chạm kênh 2** thật: v8.99 lọc tab *Đơn giá gia công* theo đúng cờ `DaGiaoGiaCong`, nên mọi lệnh đóng gói sẽ tự chui vào tab đơn giá và công nợ gia công của kênh 2 mà không ai bảo. Đã gỡ bỏ toàn bộ việc ép cờ và ràng buộc chéo giữa các ô tick. Mô tả dưới đây là bản **đã sửa**.

#### 68.1 Phân tích — kênh 3 = kênh 2 **+ nhà gia công QC/đóng gói hộ**

> *"Thực chất nó vẫn là giao gia công nhưng thêm công đoạn QC và đóng gói ở gia công luôn, nên **mọi cái vẫn như gia công**, chỉ là khi hàng về kho luôn không qua 2 công đoạn QC và đóng gói ở nhà."* (Nguyen 7/12/2026)

Công đoạn `GC` có **2 ô tick độc lập** từ v5.24 (`DaGiaoNhaLam` / `DaGiaoGiaCong`). Nay thêm ô thứ ba `DaGiaoGiaCongDongGoi` — ngang hàng, tích được cả ba.

**Nghĩa**: kênh 3 **là** giao gia công. Khác kênh 2 **đúng một chỗ** — hai công đoạn `QC` và `DG` ở cuối. Mọi nơi khác (công đoạn `NGC`, bỏ `May`, nhà gia công chi tiết, tab đơn giá, công nợ gia công) phải đối xử với nó **y hệt** giao gia công.

**Cách làm "y hệt"**: bằng **OR lúc ĐỌC** — `coGiaCongNgoai = DaGiaoGiaCong **OR** DaGiaoGiaCongDongGoi` trong `tinhNextStage()`, và một vế OR trong câu `WHERE` của tab đơn giá. **Không** bằng cách ghi đè `DaGiaoGiaCong = 1` lúc ghi. Hai cách cho cùng kết quả ở hai chỗ này, nhưng ghi đè thì bóp dữ liệu gốc: mọi báo cáo/bộ lọc đọc cờ đó về sau đều bị kéo theo mà không ai rà lại.

| Tick ở công đoạn `GC` | Đường đi của lệnh |
|---|---|
| Kênh 1 — Giao nhà làm | … → May → QC → Đóng gói → **Kho nhập** |
| Kênh 2 — Giao gia công | … → **Nhận gia công** → QC → Đóng gói → **Kho nhập** |
| 🆕 Kênh 3 — Giao gia công **đóng gói** | … → **Nhận gia công** → **Kho nhập** |
| Kênh 3 **+** kênh 1 hoặc 2 | Giữ nguyên QC + Đóng gói — vì **có phần hàng chưa được QC/đóng gói ở ngoài** |

#### 68.2 Đã làm

- **`migration_v926.sql`** — một cột `DonHangSanXuat.DaGiaoGiaCongDongGoi BIT NOT NULL DEFAULT 0`. Không đẻ bảng, không đẻ công đoạn (luật §0.2). **Không backfill**: không có cách nào đoán đơn cũ nào là "đóng gói", đoán bừa là đổi đường đi của lệnh đang chạy.
- **`routes/qlsx.js`**
  - `tinhNextStage()`: `coGiaCongNgoai = DaGiaoGiaCong || DaGiaoGiaCongDongGoi` (chỉ để `NGC` hiện và `May` bỏ đúng như cũ); `chiGiaCongDongGoi = đóng gói && !Nhà làm && !Giao gia công` ⇒ chỉ khi kênh 3 là kênh **duy nhất** mới bỏ `QC` và `DG`.
  - `POST /orders/:maDH/tiendo` nhánh `GC`: nhận cờ thứ ba, **dò cột trước khi ghi**, ghi **đúng** ô người dùng tích (`vGiaCong = daGiaoGiaCong ? 1 : 0` — **không** OR với đóng gói), và đồng bộ lại cả ba cờ trên biến `order` trong bộ nhớ ngay sau `UPDATE` (bài học v8.32 — quên dòng này thì lần bấm "Gửi" đầu tiên vẫn đi đường cũ).
  - `GET /orders` dò cột; `GET /orders/:maDH` trả thêm cờ **tường minh** `coCotGiaCongDongGoi` để màn hình không phải đoán (bài học v10.67).
- **`frontend/js/module.qlsx.js`** — ba ô tick cùng một dòng, **không ràng buộc nhau**; bảng "Nhà gia công chi tiết" hiện cho cả kênh 2 lẫn kênh 3 (công đoạn `NGC` đọc đúng các dòng đó để nhập SL nhận); ẩn `QC`/`Đóng gói` khỏi ô chọn Công đoạn **chỉ khi** đơn đi duy nhất kênh 3 (admin/quyền Sửa-Xoá vẫn thấy); danh sách lệnh ghi thêm chữ *đóng gói* và tên nhà gia công ở nơi giữ hàng.
- **`backend/utils/kiem_giao_gia_cong_dong_goi.js`** — bộ kiểm cho đúng 6 chỗ dễ sai, trong đó có **hai phép kiểm NGƯỢC**: bắt đỏ nếu mã quay lại ép cờ (`vGiaCong = (daGiaoGiaCong || vDongGoi)`) hoặc tự tích chéo ở giao diện.

#### 68.2b Tab "Đơn giá giao gia công" → **"Gia Công + Đóng gói"**

> *"Vẫn đưa vào. Đơn giá gia công đổi tên là Gia Công + Đóng gói."* (Nguyen 7/12/2026)

Kênh 3 **vẫn** vào tab đơn giá đó. Nhưng gặp lại kênh 2 bằng **OR lúc ĐỌC** (một vế trong câu `WHERE` của tab), **không** bằng cách ép `DaGiaoGiaCong = 1` lúc ghi — ép lúc ghi thì mọi báo cáo khác đọc cờ đó cũng bị kéo theo.

- **`routes/tailieukythuat.js`** (`getOrdersWithDocStatus`): dò cột `DaGiaoGiaCongDongGoi` riêng, thêm vế `OR ISNULL(d.DaGiaoGiaCongDongGoi, 0) = 1` vào bộ lọc của `dongiagiacong`, và trả cờ thứ ba về cho màn hình. Chưa chạy `migration_v926` ⇒ vế OR biến mất, tab chạy y như trước, **không** ném *Invalid column name*.
- **`frontend/js/module.tailieukythuat.js`**: tên tab, tiêu đề hộp đơn giá, tiêu đề bản in và dòng ghi chú lọc đổi theo; nhãn ⚠ *"chưa tick"* nay chỉ hiện khi **cả hai** ô đều chưa tick.
- **Hệ quả tốt**: công nợ nhà gia công đọc `DonHangHangMucGiaCong` × SL nhận — **không** lọc theo `DaGiaoGiaCong` — nên khai được đơn giá ở tab này là tiền của kênh 3 tự vào công nợ. Lỗ hổng tôi nêu ở bản trước **đã khép**.

#### 68.3 🔴 Chưa chạy `migration_v926` thì sao

Không sập, không âm thầm nuốt (luật §0.1-3):

| Tình huống | Hành vi |
|---|---|
| Danh sách lệnh | Chạy y như cũ (dò cột, thiếu thì trả 0) |
| Form công đoạn `GC` | **Không hiện** ô mới, hiện một dòng: *"chưa dùng được: máy chủ chưa chạy migration_v926.sql"* |
| Trang cũ còn mở, vẫn gửi cờ lên | Máy chủ trả **503** kèm đúng câu lệnh phải chạy |

#### 68.4 Anh làm

```
sqlcmd -S . -E -d QLNoiBo -i database\migration_v926.sql
node --check backend\routes\qlsx.js
node backend\utils\kiem_giao_gia_cong_dong_goi.js
pm2 restart all
```

```
node --check backend\routes\tailieukythuat.js
node backend\utils\kiem_don_gia_theo_giao_gia_cong.js
```

Copy lại **8 file**:

| File | Ghi chú |
|---|---|
| `database\migration_v926.sql` | |
| `backend\routes\qlsx.js` | luồng công đoạn |
| `backend\routes\tailieukythuat.js` | 🆕 bộ lọc tab Gia Công + Đóng gói |
| `backend\utils\kiem_giao_gia_cong_dong_goi.js` | |
| `backend\utils\kiem_don_gia_theo_giao_gia_cong.js` | 🆕 đã sửa theo tên tab mới |
| `frontend\js\module.qlsx.js` | |
| `frontend\js\module.tailieukythuat.js` | 🆕 đổi tên tab |
| **cả hai** `frontend\index.html` + `frontend\m.html` | `module.qlsx.js?v=`**`10.69`** và `module.tailieukythuat.js?v=`**`10.69`** |

Xong thì Ctrl+F5.

| Việc | Mong đợi |
|---|---|
| Mở lệnh ở công đoạn **Giao gia công** | **Ba** ô tick cùng một dòng: Giao nhà làm · Giao gia công · **Giao gia công đóng gói** |
| Tích ô đóng gói | Hai ô kia **không đổi gì**; bảng chọn nhà gia công hiện ra để khai nhà + SL |
| Bỏ tick "Giao gia công" | Ô đóng gói **giữ nguyên** trạng thái của nó |
| Bấm Gửi ở `GC` (chỉ tích đóng gói) | Con trỏ sang **Nhận gia công** |
| Bấm Gửi ở **Nhận gia công** | 🔴 Sang **Kho nhập** (không qua May/QC/Đóng gói) |
| Ô chọn Công đoạn của lệnh đó | Không còn `QC`/`Đóng gói` (admin & quyền Sửa/Xoá vẫn thấy) |
| Tích **đóng gói + Giao gia công** | Vẫn **Nhận gia công → QC → Đóng gói → Kho nhập** (kênh 2 không bị động chạm) |
| Tích **đóng gói + Giao nhà làm** | Vẫn **May → QC → Đóng gói → Kho nhập** |
| Tài liệu kỹ thuật → tab đơn giá | Tên tab là **"Gia Công + Đóng gói"** |
| Lệnh chỉ tích đóng gói | **Có** trong tab đó, khai hạng mục + đơn giá được |
| Lệnh tích "Giao nhà làm" | Vẫn ở tab **Đơn giá công đoạn may**, không lọt sang tab kia |
| Công nợ nhà gia công | Có tiền của lệnh kênh 3 sau khi khai đơn giá + SL nhận |
| Lệnh cũ (chưa tích gì) | Đường đi **không đổi một bước nào** |

#### 68.5 Giả định để anh bác

- 🔴 **Bỏ qua cả `QC` lẫn `Đóng gói`.** Anh nói *"chỉ việc nhập kho"* nên tôi hiểu là không QC lại hàng của nhà gia công đóng gói. Nếu thực tế **vẫn phải QC** rồi mới nhập kho thì nói — sửa đúng một dòng (`ma === 'QC' || ma === 'DG'` → chỉ `'DG'`).
- Tên tab tôi lấy **đúng chữ anh gõ**: *"Gia Công + Đóng gói"* (chữ C hoa). Muốn viết thường thì nói, sửa một dòng.
- Đổi tên tab **không** đổi mã nội bộ (`dongiagiacong`), không đổi tên bảng, không đổi đường API — nên mọi dữ liệu đơn giá cũ còn nguyên, không cần migration cho việc đổi tên.
- Bảng "Nhà gia công chi tiết" ở công đoạn `GC` hiện cho cả kênh 3 là **tôi tự quyết**: không có nó thì tới công đoạn Nhận gia công bảng trống, không nhập được SL nhận. Nếu anh muốn kênh 3 không khai nhà gia công thì nói.
- Tab **Đơn giá công đoạn may** giữ nguyên bộ lọc cũ (`DaGiaoNhaLam`) — kênh 3 không đụng vào.

---

### 69 🆕 v10.69 — CHỈ ĐỊNH SX: NHÂN VIÊN MAY MẪU THÊM **SỐ LƯỢNG**

> *"Chỉ định sản xuất phần nhân viên may mẫu thêm trường số lượng. Mặc định là 1 nhưng một số lệnh có thể thay đổi."* (Nguyen 7/12/2026)

#### 69.1 Phân tích — số lượng ĐÃ CÓ CHỖ, không đẻ cột mới

Thưởng may mẫu đi qua bảng `SanLuongTheoLenh` (v9.67): mỗi lệnh có đúng một dòng `Nguon='MayMau'`, và dòng đó **đã có sẵn cột `SoLuong`** — chính cột mà bộ tính lương `SUM()` để ra tiền. Từ trước tới nay nó bị **ghi cứng = 1**.

Nên việc cần làm chỉ là: cho người lập lệnh gõ số đó, và đọc ngược nó ra form khi mở lại lệnh. **Không** thêm cột `DonHangSanXuat.MayMauSoLuong` — hai nơi giữ cùng một con số thì sớm muộn lệch, mà cái lệch đó là **tiền lương** (CLAUDE.md §0.2).

⇒ **Không có migration cho bản này.**

#### 69.2 Đã làm

- **`utils/sanLuongTheoLenh.js`** — `dongBoMayMau(..., soLuong)` ghi SL vào `SanLuongTheoLenh.SoLuong`; hàm chuẩn hoá `slMayMau()`: trống / sai / < 1 ⇒ **1** (đúng hành vi cũ). Trả thêm `soLuong` + `thanhTien` để màn hình báo.
- **`routes/qlsx.js`** — POST/PUT `/orders` nhận `mayMauSoLuong`; `getOrderByMaDH` đọc **ngược** SL từ chính dòng sản lượng (`MayMauSoLuong`), chưa có bảng ⇒ NULL ⇒ form hiểu là 1.
- **`frontend/js/module.qlsx.js`** — ô **SL** cạnh ô chọn sản phẩm (mặc định 1, min 1), dòng **"Thưởng tạm tính: SL × đơn giá = tổng"** cập nhật ngay khi gõ (không phải đợi lưu xong mới biết gõ nhầm); toast sau khi lưu nói rõ phép nhân; bản in lệnh ghi thêm *— SL n* khi n > 1.
- **`utils/kiem_san_luong_theo_lenh.js`** — chạy thật `dongBoMayMau(..., 4)` ⇒ `SoLuong = 4`, `thanhTien = 4 × 150.000`; kiểm `slMayMau` với 0 / −3 / "" / "abc" / undefined / "7" / 7.9; và **một phép kiểm ngược**: đỏ nếu ai đó thêm cột `MayMauSoLuong`.

#### 69.3 Anh làm

```
node --check backend\routes\qlsx.js
node backend\utils\kiem_san_luong_theo_lenh.js
pm2 restart all
```

Copy lại 4 file: `backend\routes\qlsx.js`, `backend\utils\sanLuongTheoLenh.js`, `backend\utils\kiem_san_luong_theo_lenh.js`, `frontend\js\module.qlsx.js` + **cả hai** `index.html`/`m.html` (`module.qlsx.js?v=`**`10.70`**).

| Việc | Mong đợi |
|---|---|
| Mở lệnh cũ có may mẫu | Ô SL hiện **1** (hoặc đúng số đã lưu) |
| Gõ SL = 3 | Dòng tạm tính đổi thành `3 × đơn giá = …` ngay |
| Lưu | Toast báo `3 × … = …` |
| Bảng lương tháng đó | Thưởng = 3 × đơn giá (tự tính lại) |
| Lệnh cũ không sửa gì | Tiền **không đổi** (SL vẫn 1) |

#### 69.4 Giả định để anh bác

- SL là **số nguyên ≥ 1**, trần 100.000. Gõ 0 hay bỏ trống ⇒ về 1 (không có nghĩa "không thưởng" — muốn bỏ thưởng thì bỏ chọn người).
- Chưa cho gõ SL **lẻ** (vd 1,5 mẫu). Cột CSDL là `DECIMAL(14,2)` nên mở được nếu anh cần.
- Vẫn **một người** may mẫu cho một lệnh. Hai người cùng may một mẫu thì dùng tab *QLSX › Sản lượng theo lệnh* ghi tay cho người thứ hai.

---

### 70 🆕 v10.70 — ĐÁNH GIÁ KPI › SẢN PHẨM: HIỆN **DANH SÁCH LỆNH** CỦA NGƯỜI ĐÓ

> *"Đánh giá KPI: sản phẩm khi mở ra hiện list danh sách lệnh liên quan đến người được gắn vào."* (Nguyen 7/12/2026)

#### 70.1 Phân tích

Hộp *Sản phẩm* đang hiện bảng **gom theo tên sản phẩm** (`May mẫu × 5 — 750.000 đ`) nên không nhìn ra 5 cái đó là lệnh nào, ngày nào — muốn đối chiếu phải sang màn khác.

Dữ liệu đã có sẵn trong `SanLuongTheoLenh`. Chỉ cần **đổi mức gom**: cùng bảng, cùng tháng, cùng luật, giữ nguyên từng dòng. Không bảng mới, không số liệu thứ hai.

#### 70.2 Đã làm

- **`utils/sanLuongTheoLenh.js`** — `dongChiTietThang(pool, nhanVienId, nam, thang)`: từng dòng kèm **Mã ĐH, mã + tên SP của lệnh, hạng mục tính thưởng, SL, ngày, nguồn**. 🔴 `LEFT JOIN DonHangSanXuat` — `JOIN` thường sẽ **nuốt mất** dòng *"Làm lại mã cũ"* (v9.81) và người xem thấy thiếu lệnh mà không ai báo.
- **`routes/payroll.js`** — `GET /kpi/sanluong?nhanVienId=&nam=&thang=`, gác **y hệt** `GET /kpi` (`PAYROLL` view + ChucNang `kpi`) — cùng một màn hình, không nới quyền.
- **`frontend/js/module.payroll.js`** — khối *"Lệnh sản xuất của người này trong tháng"* nạp **lúc mở hộp**. Nạp riêng chứ không nhét vào `GET /kpi` vì `/kpi` trả cả bảng ~47 người. Lỗi mạng ⇒ một dòng đỏ trong khối đó, **phần nhập tay bên dưới vẫn lưu được như cũ**.

#### 70.3 Anh làm

```
node --check backend\routes\payroll.js
node backend\utils\kiem_san_luong_theo_lenh.js
pm2 restart all
```

Copy lại 3 file: `backend\routes\payroll.js`, `backend\utils\sanLuongTheoLenh.js`, `frontend\js\module.payroll.js` + **cả hai** `index.html`/`m.html` (`module.payroll.js?v=`**`10.70`**).

| Việc | Mong đợi |
|---|---|
| Nhân sự → Đánh giá KPI → bấm ô **Sản phẩm** của một người | Dưới bảng gom có danh sách **từng lệnh**: ngày · mã ĐH · SP của lệnh · hạng mục · SL · nguồn |
| Dòng may mẫu | Ghi `🧵 May mẫu (tự động từ lệnh)` |
| Dòng "Làm lại mã cũ" | Hiện mã hàng + chữ *(làm lại mã cũ)*, **không** mất |
| Người không có dòng nào | Không hiện khối (không có phần tự động để mở) |
| Nhập tay + Lưu | Chạy y như trước |

#### 70.4 Giả định để anh bác

- Danh sách **chỉ xem**. Sửa ở *QLSX › Sản lượng theo lệnh*; dòng may mẫu thì sửa ở chính lệnh SX.
- Khối chỉ hiện khi người đó **có** dòng tự động trong tháng. Người chỉ có sản phẩm nhập tay thì hộp giữ nguyên như cũ.
- Chưa phân trang — một người một tháng vài chục dòng là cùng. Nếu có người hàng trăm lệnh/tháng thì nói, tôi thêm.
- Chưa cho **bấm vào mã ĐH để mở lệnh**. Làm được, nhưng phải mở sang module QLSX từ màn Nhân sự — nói nếu anh muốn.

---

### 71 🆕 v10.71 — CHỐT LƯƠNG TỪNG THÁNG CHO TỪNG BẢNG LƯƠNG (migration_v927)

> *"Thêm chức năng chốt lương từng tháng với từng bảng lương để tháng sau có thay đổi cách tính thì không ảnh hưởng đến tháng đã thanh toán."* (Nguyen 7/12/2026)

#### 71.1 Phân tích — lỗ hổng lớn hơn "chưa có nút chốt"

**Chốt đã có** cho *Lương công nhật* từ v9.32/v9.54, và chặt: máy chủ từ chối tính lại, không sửa được điều chỉnh, tự-tính-lại-khi-có-biến-động cũng bỏ qua, bỏ chốt bắt buộc ghi lý do.

**Sáu bảng còn lại thì không lưu kết quả xuống đâu cả.** Mỗi lần mở tab là tính lại từ đầu bằng **đơn giá hiện tại**:

```
loadLuongKhoanMay(pool, nam, thang)   ← đọc đơn giá công đoạn may ĐANG lưu
loadSoDoCat(..., cfg.donGia)          ← đọc Cấu hình lương cắt ĐANG lưu
```

⇒ Sửa một đơn giá hôm nay là **bảng lương tháng đã trả đổi số**, không ai báo gì. Khoá "tính lại" cho sáu bảng này là vô nghĩa — chưa từng có kết quả nào được lưu để mà khoá.

**Cách làm: chụp ảnh kết quả.** Chốt ⇒ lưu đúng payload màn hình đang hiện; mở lại ⇒ đọc ảnh, không tính. Đây là cách **duy nhất** còn đúng khi **mã nguồn** đổi công thức — khoá dữ liệu không cứu được chuyện đó.

**Không đẻ bảng mới.** `BangLuong` đã có `Loai` + `UNIQUE (Nam, Thang, Loai)` — tức đã thiết kế sẵn cho nhiều bảng lương trong một tháng, lâu nay chỉ dùng mỗi `'CongNhat'`. Chỉ thêm 3 cột: ảnh chụp + ai chốt + lúc nào.

#### 71.2 Đã làm

| Việc | Chi tiết |
|---|---|
| `migration_v927.sql` | `BangLuong` + `DuLieuChot NVARCHAR(MAX)` / `ChotLuc` / `ChotBoiID`. Không bảng mới, **không backfill** |
| `utils/chotLuong.js` 🆕 | MỘT nơi trả lời *"tháng này chốt chưa?"* — `docAnh` / `luuAnh` / `boChot` / `dsTrangThai` / `chanNeuChot` |
| `payroll.js` | 6 route GET đọc ảnh trước khi tính (1 dòng/route); `GET/POST/PUT /chotluong` dùng chung bản đồ `NGUON_BANG_LUONG`; route chốt cũ của công nhật ghi thêm dấu vết |
| `module.payroll.js` | MỘT khối `ganKhoiChot` dùng chung cho 6 tab (1 dòng/tab): nhãn trạng thái + nút Chốt / Bỏ chốt |
| `kiem_chot_luong.js` 🆕 | ~40 phép, canh đúng 7 chỗ dễ sai của phân hệ này |

**Lương công nhật cố ý KHÔNG chụp ảnh** — kết quả của nó nằm ở `BangLuongChiTiet` từ v9.32 và đã được chặn tính lại. Chụp thêm bản thứ hai là hai nơi giữ một con số (§0.2).

**Tổng hợp lấy số của bảng con đã chốt từ ảnh chụp của nó.** Không có bước này thì chốt Khoán may xong, Tổng hợp vẫn tính lại bằng đơn giá mới ⇒ hai bảng cùng một tháng ra hai số, mà Tổng hợp mới là bảng đem đi trả.

#### 71.3 Khoá nguồn (anh chọn "khoá luôn nguồn của tháng đó")

Một hàm `chanNeuChot` gọi ở từng đường ghi — mỗi chỗ **một dòng**:

| Nguồn | Chỗ chặn |
|---|---|
| Ghi sản lượng theo lệnh | `chenCacDongSanLuong` — một chỗ cho cả bản quản lý lẫn bản "của tôi" |
| Sửa sản lượng | Chặn **cả hai** tháng (tháng cũ + tháng định chuyển sang) |
| Xoá sản lượng | tháng của dòng |
| Ghi tiến độ · Giao việc may | `NgayGhiNhan` (trống ⇒ hôm nay, vẫn kiểm) |
| Chấm công sửa tay | ngày chấm |

#### 71.4 🔴 Chưa chạy `migration_v927` thì sao

| Tình huống | Hành vi |
|---|---|
| 6 tab lương | Chạy **y như trước**, tính live |
| Khoá nguồn | **Tắt êm** — ghi sản lượng/tiến độ/chấm công bình thường |
| Bấm nút Chốt | **503** kèm đúng câu lệnh phải chạy |
| Khối trạng thái trên tab | Hiện một dòng vàng: *"chưa chốt được: máy chủ chưa chạy migration_v927.sql"* |

#### 71.5 Anh làm

```
sqlcmd -S . -E -d QLNoiBo -i database\migration_v927.sql
node --check backend\utils\chotLuong.js
node --check backend\routes\payroll.js
node --check backend\routes\qlsx.js
node backend\utils\kiem_chot_luong.js
node backend\utils\kiem_san_luong_theo_lenh.js
pm2 restart all
```

Copy lại **7 file**: `database\migration_v927.sql`, `backend\utils\chotLuong.js`, `backend\utils\kiem_chot_luong.js`, `backend\routes\payroll.js`, `backend\routes\qlsx.js`, `frontend\js\module.payroll.js` + **cả hai** `index.html`/`m.html` (`module.payroll.js?v=`**`10.71`**).

| Việc | Mong đợi |
|---|---|
| Mở tab **Lương khoán may** | Trên cùng có dải xám *"● Nháp — bảng này tính lại mỗi lần mở"* + nút 🔒 Chốt |
| Bấm Chốt, xác nhận | Dải xanh *"● ĐÃ CHỐT … ảnh chụp lúc chốt"* + giờ + tên người chốt |
| 🔴 Sửa một đơn giá công đoạn may rồi mở lại tháng đó | Số **không đổi** |
| 🔴 Ghi sản lượng / tiến độ vào tháng đã chốt | Bị từ chối, câu báo nói rõ tháng nào, bảng nào, phải bỏ chốt ở đâu |
| Mở **Lương tổng hợp** khi Khoán may đã chốt | Cột Khoán may lấy đúng số đã chốt |
| Bỏ chốt (ghi lý do) | Về Nháp, nguồn mở khoá, lý do + giờ + người lưu vào ghi chú bảng |
| Tháng **chưa chốt** | Mọi thứ y như trước |

#### 71.6 Giả định để anh bác

- 🔴 **Chốt là chụp số ĐANG HIỆN.** Nếu màn hình đang sai (thiếu sản lượng chưa ghi) thì chốt xong là đóng băng cái sai đó. Hộp xác nhận có nhắc đối chiếu với tờ đã trả — nhưng máy không tự đối chiếu được.
- **Không tự chốt tháng cũ.** Migration không chụp ảnh cho quá khứ: chụp bằng số hiện tại chính là cái lỗi đang muốn chặn. Muốn chốt tháng cũ thì mở tab tháng đó, đối chiếu, rồi bấm Chốt bằng tay.
- 🔴 **Đơn giá không bị khoá, chỉ nguồn theo ngày bị khoá.** Đơn giá gắn theo *lệnh*, không theo tháng — khoá nó phải truy ngược "lệnh này có tiến độ trong tháng chốt không", đụng thêm `tailieukythuat.js`. Ảnh chụp đã bảo vệ **tiền**; khoá đơn giá chỉ để chống lẫn lộn. Cần thì nói, tôi làm tiếp.
- **Cấu hình lương cắt** (đơn giá chung) cũng không khoá — nó là cấu hình toàn hệ thống, khoá vì một tháng cũ đã chốt thì sai. Ảnh chụp đã giữ số.
- Xuất Excel / file CK của tháng đã chốt **vẫn tính live** (các route `/excel`, `/ck-techcombank` chưa đọc ảnh). Dùng để đối chiếu thì được, nhưng nếu anh in file CK từ tháng đã chốt thì nói — tôi cho chúng đọc ảnh luôn.
- v10.71 **chưa rà chéo subagent**. Đây là bản đụng `payroll.js` + `qlsx.js` nhiều nhất từ trước tới nay.

---

### 72 🆕 v10.72 — CHI PHÍ CHUNG THEO ĐƠN VỊ TÍNH (Bộ / Cái) · ĐVT khai ở Ra lệnh SX (migration_v928)

> *"Chi phí chung của lệnh sản xuất giờ thay đổi. Như đóng gói: Bộ 2k, cái 1k. CFC bộ 6k, cái 3k thì làm thế nào để tính"* → *"tự phát hiện ra để tính giá thành"* → *"Giá thành phải tính trước khi nhập kho nên chưa có nguồn đơn vị tính — không thì sẽ khai ĐVT vào chỉ định lệnh SX"* · *"lấy list trong danh mục ĐVT"* (Nguyen 7/12/2026)

#### 72.1 Phân tích — vì sao "tự phát hiện" không làm được, và chốt lại thế nào

Tôi đã dò hết nơi có thể biết "Bộ hay Cái":

| Nguồn | Có lúc nào | Dùng được? |
|---|---|---|
| `TheKhoHangHoa.DonViCoBan` | khi có **thẻ kho** | ❌ giá thành chốt lúc **rời QC**, trước khi có thẻ kho |
| `DonHangSanXuat.HeSoQuyDoi` | từ lúc ra lệnh | ❌ là *số cái trong 1 ri* — quy cách đóng gói |
| `DonHangSanXuat.DonViQuyDoiID` | từ lúc ra lệnh | ❌ nhãn Ri/Tá — cũng là quy cách |

⇒ **Không có nguồn nào để "tự phát hiện"** — đúng như anh kết luận. Nên khai thẳng **Đơn vị tính** ở Ra lệnh SX: đây là mốc sớm nhất, có mặt trước mọi công đoạn.

#### 72.2 Đã làm

- **`migration_v928.sql`** — `DonHangSanXuat.DonViTinh` · `ChiPhiChungMacDinh.DonViTinh` + `NhomChiPhi` · `ChiPhiChungDonHang.NhomChiPhi`. Không bảng mới, **không backfill**.
- **Ô "Đơn vị tính của lệnh"** ở cả form Ra lệnh SX lẫn form Sửa, danh sách lấy từ **Danh mục → Đơn vị tính** (`DanhMucDonViTinh`), không gõ cứng Bộ/Cái.
- **Chi phí chung mặc định thêm cột Đơn vị + Nhóm.** Khai hai dòng *"Đóng gói"*: `Bộ` 2.000 và `Cái` 1.000 — lệnh tự nhặt dòng khớp đơn vị của nó. Cột **Nhóm** cho CFC (anh nói "nhóm gồm nhiều khoản con").
- 🔴 **Đơn vị để TRỐNG = áp cho mọi lệnh.** Toàn bộ dòng đang có đều trống ⇒ chạy migration xong **không lệnh nào đổi một đồng**.
- **Ghi ĐVT bằng một câu `UPDATE` riêng**, không nhét vào câu INSERT/UPDATE chính của lệnh — chưa chạy migration thì chỉ mất riêng ô đó, **lệnh vẫn ra được** (bài học `LinkAnh`).
- Màn giá thành nói rõ: *"theo đơn vị **Bộ** (bỏ 2 dòng của đơn vị khác)"* — không nói thì người xem tưởng mất khoản.

Ví dụ lệnh khai **Bộ**, bộ mặc định có Đóng gói Bộ 2.000 · Đóng gói Cái 1.000 · CFC Bộ 6.000 · CFC Cái 3.000 · Điện nước (trống) 500:

```
Chi phí chung = 2.000 + 6.000 + 500 = 8.500 đ/SP     (bỏ 2 dòng của Cái)
Lệnh khai Cái = 1.000 + 3.000 + 500 = 4.500 đ/SP
```

#### 72.3 Anh làm

```
sqlcmd -S . -E -d QLNoiBo -i database\migration_v928.sql
node --check backend\routes\qlsx.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
pm2 restart all
```

Copy lại 4 file: `database\migration_v928.sql`, `backend\routes\qlsx.js`, `backend\utils\kiem_gia_thanh_chi_phi_chung.js`, `frontend\js\module.qlsx.js` + **cả hai** `index.html`/`m.html` (`module.qlsx.js?v=`**`10.72`**).

| Việc | Mong đợi |
|---|---|
| Ra lệnh SX | Có ô **Đơn vị tính của lệnh**, mặc định *Cái* |
| Giá thành → ⚙️ Chi phí chung mặc định | Có cột **Nhóm** và **Đơn vị** |
| Khai Đóng gói `Bộ` 2.000 + `Cái` 1.000 | Lệnh Bộ lấy 2.000, lệnh Cái lấy 1.000 |
| Dòng để trống đơn vị | Vẫn áp cho **mọi** lệnh |
| 🔴 Lệnh cũ, chưa chạy migration | Giá thành **không đổi một đồng** |
| Màn giá thành | Ghi *"theo đơn vị Bộ (bỏ N dòng của đơn vị khác)"* |

#### 72.4 Giả định để anh bác

- 🔴 **Lệnh cũ để trống ĐVT ⇒ đọc là "Cái".** Nếu trong số lệnh cũ có hàng bộ thật, giá thành của chúng đang tính theo bộ đơn giá *Cái* — phải vào sửa từng lệnh. Tôi **không** tự đoán theo tên sản phẩm: đoán sai là đổi giá thành của lệnh đã chốt.
- **Mẫu số vẫn là SL QC (đếm cái).** Nếu lệnh hàng bộ mà QC bấm theo *bộ*, thì đơn giá phải khai theo bộ cho khớp — phần mềm không tự kiểm được chuyện này.
- **Nhóm chỉ để trình bày + cộng tổng**, không nhân thêm gì. Nếu anh muốn khai một dòng "CFC" rồi tự chia ra khoản con thì đó là thiết kế khác.
- 🔴 **Tôi vẫn thấy lỗi tiềm tàng từ trước**: mẫu số đổi đơn vị theo nguồn (QC → cái · phiếu nhập kho → đơn vị cơ bản của mã hàng). Lệnh hàng "Bộ" chưa qua QC mà đã có phiếu nhập kho thì giá thành đang là **đ/bộ**. Chưa vá trong bản này — nói nếu anh muốn làm.

---

### 73 🔴 v10.73 — VÁ LỖI TIỀN LƯƠNG: thưởng chuyên cần đang đếm **số ngày chấm**, không phải **số công**

> *"Thưởng chuyên cần dựa theo số công để tính thưởng, có thể bạn đang lấy số ngày chấm để tính thưởng."* (Nguyen 7/12/2026)

**Anh đúng.** Đây là lỗi đang chạy trên máy thật, không phải tính năng mới.

#### 73.1 Lỗi

`ngayChuyenCanThang()` (payroll.js) đếm ngày có mặt bằng **số DÒNG** chấm công:

```js
const coMat = ccRows.filter(r => Number(r.soCong) > 0 && …).length;   // ← ĐẾM DÒNG
```

Một ngày làm **nửa buổi** (`SoCong = 0,5`) vẫn được tính **tròn 1 ngày có mặt**. Số ngày nghỉ = *số ngày tháng − lễ − có mặt* ⇒ ra **thiếu** ⇒ thưởng chuyên cần **cao hơn thực tế**.

```
Tháng 30 ngày, 0 lễ. Đi 29 ngày đủ + 2 ngày nửa buổi = 30 công thực (trên 31 ngày).
  Hiện tại: đếm 31 dòng → nghỉ 0  → bậc "0 ngày" = 500.000 đ
  Đúng ra : 30 công      → nghỉ 1 → bậc "≤2 ngày" = 300.000 đ
```

Lệch **200.000 đ/người/tháng**, không màn nào báo.

Gốc rễ là §0.2: cùng câu hỏi *"dòng chấm công này tính mấy ngày"* đã có **một** luật dùng chung (`soNgayNghiCuaDong` — *"có SoCong > 0 thì lấy chính nó, nửa ngày = 0,5"*), nhưng `ngayChuyenCanThang` **không gọi nó**, tự viết `.length`.

#### 73.2 Đã sửa

- `ngayChuyenCanThang()` trả **thêm** `soCongCoMat` = **tổng `SoCong`** (nửa buổi = 0,5). **Giữ nguyên** `soNgayCoMat` (đếm dòng) — nó vẫn đúng cho câu hỏi *"có mặt mấy ngày"* trên màn hình và các bộ kiểm cũ; chỉ đổi thứ **dùng để tính tiền**.
- `luongCongNhat.js` ưu tiên `soCongCoMat`, thứ tự lùi: `soCongCoMat` → `soNgayCoMat` (máy chủ chưa copy `payroll.js` mới ⇒ giữ hành vi cũ, không vỡ bảng lương) → `ngayDiLam`.
- Bỏ `Math.round(ngayDiLam)` ở nhánh lùi — chính phép làm tròn đó lấp mất nửa ngày.
- Làm tròn 2 chữ số khi trừ, kẻo `30 − 28,5` ra `1,4999999` làm hụt oan bậc *"nghỉ ≤ 1,5"*.
- Bộ kiểm: 5 ca **chạy thật** cho `tinhLuongV945` + 3 ca cho `ngayChuyenCanThang`.

**Không migration. Không đổi giao diện.**

#### 73.3 Anh làm

```
node --check backend\routes\payroll.js
node --check backend\utils\luongCongNhat.js
node backend\utils\kiem_luong_cong_nhat_v945.js
node backend\utils\kiem_nghi_phep_le_chuyen_can.js
pm2 restart all
```

Copy lại **4 file**: `backend\routes\payroll.js`, `backend\utils\luongCongNhat.js`, `backend\utils\kiem_luong_cong_nhat_v945.js`, `backend\utils\kiem_nghi_phep_le_chuyen_can.js`. Không có file frontend, không bump `?v=`.

| Việc | Mong đợi |
|---|---|
| Người đi **đủ** cả tháng | Thưởng **không đổi** |
| Người có **nửa buổi** | Số ngày nghỉ tăng, thưởng có thể **giảm** — đây là số đúng |
| Hợp đồng dùng bậc **SoCong** cũ (v9.55) | **Không đụng tới** — vốn đã theo công |
| Tháng **đã chốt** | **Không đổi** (v9.32 chặn tính lại) |

#### 73.4 🔴 Hậu quả phải biết trước khi chạy

**Tháng chưa chốt sẽ tính lại và thưởng của người có nửa buổi sẽ GIẢM.** Đó là sửa đúng, nhưng nếu đã lỡ trả theo số cũ thì chênh lệch là có thật — nên **đối chiếu bảng tháng này trước và sau khi `pm2 restart`**.

Tháng cũ đã chốt thì an toàn. Tháng cũ **chưa chốt** mà anh đã trả tiền rồi — mở ra xem sẽ thấy số khác tờ đã trả; chốt nó lại (v10.71) để đóng băng.

#### 73.5 Giả định để anh bác

- **Nửa buổi = 0,5 công** theo đúng `ChamCongNgay.SoCong` đang chấm. Nếu xưởng chấm nửa buổi bằng cách khác (mã chấm riêng, SoCong = 1 + ghi chú) thì tôi sửa nhầm chỗ — nói ngay.
- **Ngày lễ**: vẫn trừ khỏi mẫu như cũ (`soNgayThang − soNgayLeThang`). Không đụng.
- **Chưa cộng dồn đi muộn** vào chuyên cần — luật v9.55 nói rõ "không xét đi muộn", tôi giữ.

---

### 74 🆕 v10.74 — ĐVT **bắt buộc** · QC tách **Áo / Quần** khi là Bộ · Ghi sản lượng không lấy màu từ vải

> *"Đơn vị tính của lệnh là bắt buộc tránh bị quên."* · *"Nếu là bộ thì ghi tiến độ công đoạn QC sẽ tách ra làm 2 dòng từng màu: 1 dòng là Quần, 1 dòng là áo để cập nhật số lượng. Các công đoạn sau như đóng gói, kho nhập thì không cần vẫn giữ nguyên."* · *"Ghi sản lượng theo lệnh nếu chưa có màu để trống không lấy màu từ vải của lệnh."* (Nguyen 7/12/2026)

**Không có migration** — ba việc đều dùng lại cấu trúc đã có.

#### 74.1 ĐVT bắt buộc

Bỏ lựa chọn trống *"(mặc định)"*; ô trống thành `disabled` + `required`. Chặn ở **cả hai** đầu: màn hình (toast + focus) và máy chủ.

🔴 Client **cũ** không gửi trường này thì **không bị chặn oan** — chỉ chặn khi có gửi mà để trống. Lệnh cũ chưa khai: mở form Sửa ra là buộc phải chọn mới lưu được — đó cũng là cách điền dần cho dữ liệu cũ. Vẫn **không đoán hộ** theo tên sản phẩm.

#### 74.2 QC tách Áo / Quần khi ĐVT = Bộ

Mỗi dòng màu ở **QC** (và chỉ QC) thành hai ô: **Áo** · **Quần**.

| | |
|---|---|
| Số **bộ** ghi nhận cho màu | ô **Áo** (anh chốt: lấy dòng Áo làm chuẩn) |
| Ô Quần | lưu để đối chiếu |
| Lưu ở đâu | `TienDoChiTietMauPhu` qua `chiTietMau[].phu` — **đường backend đã có sẵn** (vốn dùng cho Cắt), không sửa route, không migration |
| Đóng gói · Kho nhập · mọi công đoạn khác | **giữ nguyên** |
| Lệnh ĐVT ≠ Bộ, hoặc chưa khai | **giữ nguyên** |

🔴 Ô chuẩn (Áo) giữ class `.mau-qty` nên **đối chiếu với SỔ CẮT** (`chanVuotSoCat`), ô *"Đã ghi / Còn lại"* và mẫu số giá thành **chạy không sửa một dòng** — đúng ý anh *"lấy số lượng sổ cắt để tính"*. Ô Quần nằm ngoài phép kiểm đó, chỉ lưu để đối chiếu.

Cấu phần khai **một chỗ** (`CAU_PHAN_BO = ['Áo', 'Quần']`) — bộ 3 món sau này chỉ thêm vào mảng, nhưng phải xem lại hai chỗ đọc ô chuẩn.

#### 74.3 Ghi sản lượng: không lấy màu từ vải — ⚠️ **ĐÃ BỊ §75 THAY THẾ TRONG CÙNG NGÀY**

Bản v10.74 làm việc này bằng **tham số** `chiKhaiRieng` trên `anhMauCuaLenh()`, chỉ cho màn Ghi sản lượng, giữ nguyên màu suy từ vải cho Tem nhãn / Thẻ kho.

Ngay sau đó anh chốt rộng hơn — *"Tên màu bắt buộc đặt tay không lấy từ vải"* — nên **tham số đã bị bỏ hẳn** và nhánh suy màu từ vải bị **xoá cho mọi màn**. Xem **§75**. Giữ mục này để biết vì sao mã không còn `chiKhaiRieng` nào.

#### 74.4 Anh làm

```
node --check backend\routes\qlsx.js
node --check backend\utils\anhMauLenh.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
node backend\utils\kiem_anh_mau_lenh.js
pm2 restart all
```

Copy lại **4 file**: `backend\routes\qlsx.js`, `backend\utils\anhMauLenh.js`, `backend\utils\kiem_gia_thanh_chi_phi_chung.js`, `frontend\js\module.qlsx.js` + **cả hai** `index.html`/`m.html` (`module.qlsx.js?v=`**`10.74`**).

| Việc | Mong đợi |
|---|---|
| Ra lệnh SX, bỏ trống ĐVT | Không gửi được, báo đỏ |
| Mở Sửa một lệnh cũ | Ô ĐVT trống + dòng đỏ, phải chọn mới lưu |
| Lệnh ĐVT = **Bộ** → Ghi tiến độ → **QC** | Mỗi màu **hai ô**: Áo · Quần |
| Gửi QC đó | Lũy kế của màu = số **Áo**; số Quần vẫn lưu |
| Cùng lệnh đó → **Đóng gói**, **Kho nhập** | **Y nguyên một ô** như cũ |
| Lệnh ĐVT = Cái | QC y nguyên như cũ |
| Ghi sản lượng, lệnh chưa khai màu | Danh sách **trống** |
| ~~Tem nhãn / Thông tin sản phẩm — vẫn thấy màu suy từ vải~~ | ⚠️ **§75 đã bỏ dòng này**: từ v10.75 mọi màn chỉ còn màu khai tay |

#### 74.5 Giả định để anh bác

- 🔴 **Áo 500 · Quần 480 ⇒ ghi 500 bộ** (lấy dòng Áo), đúng như anh chọn. Nghĩa là số bộ có thể **cao hơn** số bộ hoàn chỉnh thật khi hai cấu phần lệch. Muốn lấy `MIN` thì sửa một dòng.
- ✅ **Trần của ô Áo là SỔ CẮT của màu đó** — giữ nguyên cơ chế cũ. Câu hỏi "sổ cắt đếm theo bộ hay theo tổng mảnh" **anh đã trả lời**:

  > *"Vì ghi ra lệnh sẽ lấy 1 là áo làm chính 2 lấy quần làm chính nên chỉ căn cứ số lượng chính ở sổ cắt để tính giá thành."* (Nguyen 7/12/2026)

  Tức **sổ cắt vốn chỉ đếm CẤU PHẦN CHÍNH**, không cộng dồn mảnh. Vậy trần của ô Áo và mẫu số giá thành **đang đúng như đã dựng**, không phải chia cho số cấu phần. Giả định cũ ở đây **bỏ**.
  ⚠️ Một hệ quả còn lại: cấu phần chính là thứ **người ra lệnh chọn** (áo hoặc quần). Mã đang cố định cấu phần đầu tiên (`CAU_PHAN_BO[0] = 'Áo'`) là ô chuẩn. Lệnh nào lấy **quần** làm chính thì ô chuẩn phải là Quần — hiện **chưa** đọc được lựa chọn đó từ lệnh. Anh nói nếu có lệnh như vậy, tôi lấy theo lệnh thay vì cố định.
- **Cấu phần cố định Áo + Quần** cho mọi lệnh Bộ. Bộ 3 món chưa khai được — nói nếu có.
- **Lệnh đang dở dang** mà anh đổi ĐVT sang Bộ giữa chừng: các đợt QC đã ghi trước đó vẫn là một dòng, đợt sau mới tách. Số lũy kế vẫn cộng đúng.
- Ô Quần hiện **chưa hiện ở đâu ngoài form nhập** — chưa đưa lên lịch sử tiến độ hay bản in. Cần thì nói.
- **Chưa** sửa `CAI_DAT_DAY_DU.sql` — v920→v926 vẫn đang chờ gộp một thể (việc riêng trong danh sách).

---

### 75 🆕 v10.75 — **Tên màu bắt buộc đặt tay**, bỏ hẳn nguồn màu suy từ vải (mọi màn)

> *"Tên mầu bắt buộc đặt tay không lấy từ vải. Đặt từ thông tin sản phẩm trong tem nhãn."* (Nguyen 7/12/2026)

**Không có migration.** Chỉ bỏ một nhánh SQL + thêm một đường chép tay.

#### 75.1 Trước và sau

| | Trước (đến v10.74) | Sau (v10.75) |
|---|---|---|
| Nguồn danh sách màu của lệnh | `DonHangAnhMau` **∪** `DonHangChiTietVai` (dòng vải *Chính*) | **CHỈ** `DonHangAnhMau` — khai tay ở Tem nhãn › Thông tin sản phẩm |
| Gỡ một màu ở Thông tin sản phẩm | màu còn ở dòng vải ⇒ **tự hiện lại**, gỡ không được | **gỡ là mất**, mọi màu đều gỡ được (bỏ ổ khoá 🔒) |
| Tem nhãn / Thẻ kho / Ghi sản lượng / Phiếu nhập kho | mỗi màn một kiểu (v10.74 còn tham số `chiKhaiRieng`) | **một nguồn duy nhất** cho cả bốn |
| Ảnh của cây vải | vừa là nguồn **MÀU**, vừa là **ẢNH** gợi ý | chỉ còn là **ẢNH** gợi ý khi màu chưa có ảnh riêng |

Lý do bỏ: tên trong `DonHangChiTietVai` là tên **cây vải** (*"Cotton 2 chiều xanh rêu"*), không phải tên **màu thành phẩm** (*"Xanh rêu"*) — hai thứ khác nhau mà đang bị trộn vào một danh sách, rồi danh sách đó lại chính là **số thứ tự màu in lên tem** (…/1, …/2).

#### 75.2 Nút "⤓ Chép màu từ vải của lệnh xuống"

🔴 Hệ quả trực tiếp của luật mới: **mọi lệnh CŨ mở ra là danh sách màu TRỐNG.** Bắt gõ tay lại hàng trăm lệnh là không làm nổi, nên thêm **một nút** ở Tem nhãn › Thông tin sản phẩm › 🎨 Màu:

- Lấy tên màu của các dòng vải **Chính**, **chỉ THÊM** màu còn thiếu — không xoá, không sửa màu đang có, **không đụng** dòng vải.
- **Người dùng cố ý bấm**, có hộp xác nhận. Không tự chạy, **không migration backfill** — *"bắt buộc đặt tay"* nghĩa là người dùng quyết định, kể cả khi chép xong vẫn sửa tay.
- Dùng **lại** `themMauChoLenh()` cho từng màu (CLAUDE.md §0.2 — không viết `INSERT` thứ hai), nên mọi phép gác (v918 / v924, trùng màu, tên quá dài) chạy y hệt đường gõ tay.

#### 75.3 File đã sửa

| File | Việc |
|---|---|
| `backend\utils\anhMauLenh.js` | `anhMauCuaLenh(pool, donHangId)` — bỏ tham số `chiKhaiRieng`, **xoá** nhánh `UNION … DonHangChiTietVai`; chưa chạy v918 ⇒ trả `[]`; đổi câu báo của `boMauKhoiLenh`; **thêm** `chepMauTuVai()` + export |
| `backend\routes\temnhan.js` | route `POST /ttsp/:id/mau/chep-tu-vai` (quyền **SUA**) |
| `backend\routes\qlsx.js` | hai route màu của Ghi sản lượng trở lại gọi **2 tham số** |
| `backend\utils\temNhan.js` | câu cảnh báo "lệnh chưa có màu" chỉ đúng chỗ khai + sửa ghi chú thứ tự màu |
| `frontend\js\module.temnhan.js` | nút chép + bỏ ổ khoá 🔒 + cột cuối đổi thành *"Ảnh lấy từ"* |
| `backend\utils\kiem_gia_thanh_chi_phi_chung.js` | mục 6 (v10.74) → **mục 7** kiểm **ngược**: `chiKhaiRieng` đã biến mất, không còn `UNION` |
| `backend\utils\kiem_anh_mau_lenh.js` | export đủ **9** hàm; `ORDER BY` tĩnh; kiểm `chepMauTuVai` dùng lại `themMauChoLenh` |

#### 75.4 Anh làm

```
node --check backend\utils\anhMauLenh.js
node --check backend\utils\temNhan.js
node --check backend\routes\temnhan.js
node --check backend\routes\qlsx.js
node backend\utils\kiem_anh_mau_lenh.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
pm2 restart all
```

**Không migration.** Copy lại **7 file**:
`backend\utils\anhMauLenh.js` · `backend\utils\temNhan.js` · `backend\routes\temnhan.js` · `backend\routes\qlsx.js` · `backend\utils\kiem_anh_mau_lenh.js` · `backend\utils\kiem_gia_thanh_chi_phi_chung.js` · `frontend\js\module.temnhan.js`
\+ **cả hai** `frontend\index.html` và `frontend\m.html` (`module.temnhan.js?v=`**`10.75`**).

| Việc | Mong đợi |
|---|---|
| Lệnh **cũ** → Tem nhãn › Thông tin sản phẩm › 🎨 Màu | Danh sách **TRỐNG** + dòng chỉ dẫn (đây là **đúng**, không phải lỗi) |
| Bấm **⤓ Chép màu từ vải của lệnh xuống** → OK | Hiện đủ màu của dòng vải; toast *"thêm N màu, M màu đã có sẵn"* |
| Bấm lại lần hai | *"thêm 0 màu, N màu đã có sẵn"* — không nhân đôi |
| Sửa tên một màu → ✕ gỡ một màu | Gỡ được **mọi** màu (không còn 🔒), gỡ xong **không tự hiện lại** |
| Mở lại form **Ra lệnh SX** của lệnh đó | Dòng vải **y nguyên**, không mất gì |
| Ghi sản lượng · Thẻ kho · Phiếu nhập kho gắn lệnh | Thấy **đúng** danh sách vừa khai, không thừa tên cây vải |
| Lệnh chưa khai màu → In tem | Câu cảnh báo chỉ thẳng vào nút khai màu |

#### 75.5 Giả định để anh bác

- 🔴 **Lệnh cũ mất danh sách màu cho tới khi có người bấm nút chép.** Đây là hệ quả trực tiếp của *"bắt buộc đặt tay"*, tôi **cố ý** không backfill. Nếu anh muốn chép một lượt cho **tất cả** lệnh cũ bằng một câu SQL thì nói — đó là **sửa dữ liệu thật**, tôi sẽ đưa câu lệnh và **chờ anh gật** trước khi chạy.
- **Phiếu nhập kho gắn lệnh** (`khohang.js`) nay cũng không còn đẻ sẵn dòng màu cho lệnh chưa khai — nhánh lùi về dòng vải ở đó **chỉ chạy khi util ném lỗi**, không chạy khi danh sách rỗng. Cố ý: một nguồn duy nhất.
- **Ảnh của cây vải vẫn giữ** làm ảnh gợi ý (`AnhVai`). Nếu anh muốn ảnh cũng bắt buộc tải tay thì nói — một dòng.
- `CoDongVai` **không xoá** khỏi dữ liệu trả về (màn cũ còn đọc), nhưng nay chỉ còn nghĩa *"trùng tên một dòng vải"* — hiển thị thành *"· trùng dòng vải"* ở cột **Ảnh lấy từ**.
- **Thứ tự màu = thứ tự khai tay** (`ORDER BY a.ThuTu, ms.TenMau`). Thêm/bớt màu là đổi số thứ tự in lên tem — giới hạn cũ, chưa khoá cứng (xem ghi chú ở `temNhan.js`).
- **Chưa** rà chéo subagent cho v10.49 → v10.75 (nợ kỹ thuật CLAUDE.md §7).

---

### 76 🆕 v10.76 — Giá thành chia **tổng sổ cắt màu chính**; giá vốn vẫn chia QC/nhập kho (hai dòng, hiện cả hai)

> *"Nghĩa là giá thành sẽ tính lấy số lượng từ tổng cộng mầu chính để tính, còn phần cập nhật của QC chỉ là căn cứ theo dõi."*
> *"Vì mình đã sử dụng vải cắt ra rồi nhưng lỗi vải hay lỗi in thì vẫn phải tính vào chi phí cho cả lô hàng đó, số lượng ở QC chỉ để căn cứ tính lương cho may, gia công."* (Nguyen 7/12/2026)

**Không có migration.** Không đổi một byte nào trên đường ghi dữ liệu.

#### 76.0 🔴 Tôi đã phản đối, anh nghe xong vẫn chọn giữ — ghi lại để sau này không ai tưởng là lỗi

Chia cho **sổ cắt** làm giá thành **thấp hơn** thực tế đúng bằng tỉ lệ hỏng:

| Cắt 1.000 · chi phí 100.000.000đ · QC đạt 950 | Giá thành 1 SP | 950 cái đạt gánh tổng | Chi phí 50 cái hỏng |
|---|---|---|---|
| Chia **sổ cắt** (1.000) | 100.000đ | 95.000.000đ | 🔴 **5.000.000đ không ai gánh** |
| Chia **hàng đạt** (950) | 105.263đ | 100.000.000đ | ✅ hàng đạt gánh hết |

Chi phí vải/in hỏng **vẫn nằm trong tử số** ở cả hai cách — không ai loại nó ra. Khác nhau là ở mẫu số. Anh chốt: **giữ sổ cắt làm dòng chính, nhưng hiện thêm dòng chia hàng đạt để đối chiếu.**

Cũng xác nhận một điều anh nói và đúng với mã: **số QC không hề đụng tới lương.** Lương may / gia công đọc `TienDoChiTietMau` + `PhanCongMay` theo công đoạn của chính nó, không đi qua `tinhGiaThanh()`. Bỏ QC khỏi mẫu số giá thành **không ảnh hưởng một đồng lương nào**.

#### 76.1 Hai con số, hai câu hỏi

| Dòng trên bảng | Công thức | Trả lời câu | Đi đâu |
|---|---|---|---|
| **GIÁ THÀNH 1 SẢN PHẨM** (vàng, dòng chính) | chi phí ÷ **tổng sổ cắt màu chính** + chi phí chung | *"mỗi sản phẩm **cắt ra** tốn bao nhiêu"* | chỉ để **xem / báo giá** |
| **Giá vốn nhập kho** (xám, ngay dưới) | chi phí ÷ **SL QC đạt / phiếu nhập kho** + chi phí chung | *"mỗi sản phẩm **bán được** tốn bao nhiêu"* | 🔴 **số nạp vào `GiaVonHangHoa`** + báo cáo lãi/lỗ |

Dòng xám kèm **hao hụt** (`125 − 100 = 25 · 20%`), chỉ hiện khi mẫu số kia là **số thật** (QC xong hoặc phiếu nhập kho) và khác sổ cắt. Luỹ kế KN không được tin ⇒ không đưa ra con số hao hụt (không đoán mò).

#### 76.2 Vì sao KHÔNG đổi `giaThanh1SP` / `slDungTinh` / `donViSLDungTinh`

Ba trường đó đang là **đầu vào ghi dữ liệu thật**:

- `giaVonLenhSX.js` → nạp `giaThanh1SP` vào `GiaVonHangHoa`
- `chotGiaThanh()` → ghi `GiaThanhChot` / `GiaThanhChotSL`
- `baocao.js` → lãi/lỗ theo giá vốn hàng bán

Anh chốt *"giá vốn vẫn theo nhập kho/QC"*, nên cả ba **giữ nguyên từng byte**. Bản này chỉ **CỘNG THÊM** `giaThanhCat1SP`, `tongCongCat`, `slHaoHut`, `tyLeHaoHut` rồi đổi **dòng hiển thị**. Hệ quả: máy chủ copy thiếu `module.qlsx.js` vẫn chạy y như cũ (CLAUDE.md §0.1-4).

#### 76.3 File đã sửa

| File | Việc |
|---|---|
| `backend\routes\qlsx.js` | thêm 4 trường vào cuối `tinhGiaThanh()`; **không** đụng `slDungTinh`/`giaThanh1SP`/`donViSLDungTinh` |
| `frontend\js\module.qlsx.js` | dòng chính chia `slChinh`; thêm dòng "Giá vốn nhập kho — để đối chiếu"; sửa chữ ở nút Chốt + toast + thông báo sau QC |
| `backend\utils\kiem_gia_thanh_chi_phi_chung.js` | **mục 8** chạy thật `tinhGiaThanh()` với sổ cắt 125 / QC 100 |
| `backend\utils\kiem_hien_thi_quy_doi.js` | sửa phép kiểm nhãn (`d.slDungTinh` → `slChinh`) + bắt buộc còn dòng đối chiếu |

#### 76.4 Anh làm

```
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
node backend\utils\kiem_hien_thi_quy_doi.js
node backend\utils\kiem_gia_von_tu_lenh_sx.js
pm2 restart all
```

**Không migration.** Copy lại **4 file**: `backend\routes\qlsx.js` · `frontend\js\module.qlsx.js` · `backend\utils\kiem_gia_thanh_chi_phi_chung.js` · `backend\utils\kiem_hien_thi_quy_doi.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.76`**).

| Việc | Mong đợi |
|---|---|
| Mở Giá thành một lệnh **đã QC xong + đã nhập kho** | Dòng vàng chia **sổ cắt**; ngay dưới có dòng xám **Giá vốn nhập kho** + hao hụt |
| So hai số | Dòng vàng **thấp hơn** dòng xám (nếu có hao hụt) |
| **TỔNG CHI PHÍ CẢ LỆNH** | = dòng vàng × tổng sổ cắt (khớp từng đồng) |
| Lệnh **chưa ghi sổ cắt** | Y như bản cũ, không có dòng xám, không NaN |
| Bấm **Chốt giá thành & nạp giá vốn** | Toast ghi *"Đã chốt **GIÁ VỐN** …"* + nguồn SL; số nạp = **dòng xám** |
| Thẻ kho / Báo cáo lãi–lỗ | **Không đổi một đồng nào** so với trước bản này |

#### 76.5 Giả định để anh bác

- 🔴 **Dòng vàng không dùng được để ghi giá vốn** — cố ý. Nếu sau này anh muốn giá vốn cũng chia sổ cắt thì nói: đó là **đổi số tiền trên tồn kho**, tôi sẽ dừng và chờ "proceed".
- **Hao hụt chỉ hiện khi có số thật.** Lệnh cũ chỉ có luỹ kế Kho nhập ⇒ không hiện hao hụt (luỹ kế KN không đáng tin — bài học v8.90).
- **ĐVT = Bộ**: sổ cắt đếm **cấu phần chính** ⇒ dòng vàng là **giá 1 bộ**, nhãn lấy theo `DonViTinh` của lệnh. Dòng xám vẫn ghi `Cái` vì phiếu nhập kho quy về Cái — hai nhãn khác nhau là **đúng**, không phải lỗi.
- **Số QC vẫn ghi, vẫn hiện** ở lịch sử tiến độ và vẫn là trần của các công đoạn sau. Chỉ thôi làm **mẫu số của dòng vàng**.
- **Báo cáo lãi/lỗ không đổi** — vẫn theo `giaThanh1SP` (giá vốn). Nếu anh muốn lãi/lỗ theo sổ cắt thì nói, nhưng tôi khuyên không.
- **Chưa** rà chéo subagent cho v10.49 → v10.76.

---

### 77 🆕 v10.77 — Giá vốn **tự nạp lại** khi chi phí đổi · Ghi sản lượng theo lệnh thôi giấu lệnh

> *"Phần nạp giá thành vào giá vốn để tự động cập nhật khi có thay đổi giá thành."*
> *"Ghi sản lượng theo lệnh lấy cả những lệnh đã hoàn thành."* · *"Lệnh trước tháng 10 cũng bị giấu, mà lệnh giấu lệnh không."* (Nguyen 7/12/2026)

**Không có migration.**

#### 77.1 (A) Giá vốn tự nạp lại — vấn đề

`napGiaVonTuLenhSX()` (v8.90) chỉ chạy ở **6 chỗ**, tất cả là *"vừa có hàng vào kho"* hoặc *"vừa rời QC"*: lưu/sửa/huỷ/xoá phiếu nhập kho (`nhapkho.js` ×4), ghi tiến độ qua QC, nút Chốt bấm tay. Sau đó **sửa bất kỳ chi phí nào cũng không làm giá vốn đổi theo** — đơn giá vải, sổ cắt, đơn giá gia công / công đoạn may / in thêu, phụ kiện, chi phí chung riêng, và bộ **chi phí chung mặc định** (ảnh hưởng *mọi* lệnh).

#### 77.2 Cách làm: một hàng đợi nền, mỗi router **một dòng**

`backend\utils\hangDoiGiaVon.js` (MỚI). Route chỉ gọi `danhDau(...)` — ghi tên vào sổ rồi đi tiếp; worker chạy sau **~8 giây**, gộp nhiều lần sửa liên tiếp của cùng một lệnh thành **một** lần tính.

Vì sao không gọi thẳng trong route: `tinhGiaThanh()` chạy ~8 câu SQL cho **một** lệnh; sửa một dòng chi phí chung mặc định là phải nạp lại **hàng trăm** lệnh ⇒ request treo vài phút. Và vì sao là **middleware** chứ không sửa từng handler: riêng `qlsx.js` có ~20 route ghi ảnh hưởng chi phí — sửa 20 chỗ trong file đang chạy thật là 20 cơ hội gõ nhầm (CLAUDE.md §0.1-5). Middleware phủ hết, **và phủ luôn route viết sau này**.

| Router | Bắt được gì |
|---|---|
| `qlsx.js` | sổ cắt, đơn giá công đoạn may, hạng mục gia công, in thêu, phụ kiện của lệnh, định mức, chỉ định vải, chi phí chung **riêng**; `/caidat-giathanh/*` ⇒ đánh dấu **mọi** lệnh đã chốt |
| `khovai.js` | sửa/xoá **phiếu nhập vải** ⇒ truy ngược ra các **cây** ⇒ ra các **lệnh đã cắt** cây đó; phiếu xuất vải có `donHangId` |
| `phukien.js` | phiếu xuất phụ kiện cho đơn |

#### 77.3 🔴 Bốn luật an toàn — đây là mã **tự ghi vào tiền**, không ai bấm nút

1. **Chỉ lệnh đã TỪNG nạp giá vốn** (`GiaThanhChot IS NOT NULL`). Lần đầu vẫn do phiếu nhập kho / rời QC / người bấm nút quyết định — tự ý nạp cho lệnh chưa ai chốt bao giờ là vượt quyền.
2. **Đi qua đúng `napGiaVonTuLenhSX()`** — không viết đường ghi thứ hai (§0.2). Mọi luật của nó giữ nguyên: mẫu số phải là **Cái thật**, mã *"Khai tay"* không bị đè, mã của **lệnh khác** không bị đè, nạp cho **mọi mã của cả lệnh**.
3. **Lệch dưới 1đ thì không đụng gì** — tránh ghi đè vì làm tròn và tránh `GiaThanhChotNgay` nhảy mỗi nhịp làm mất dấu lần nạp thật.
4. **Không bao giờ ném lỗi ra ngoài.** Chạy trong `res.on('finish')` (sau khi đã trả lời xong), `statusCode >= 400` thì bỏ qua, mỗi nhịp tối đa 20 lệnh, `setTimeout` có `unref`.

⚠️ Dùng `giaThanh1SP` (chia QC/nhập kho), **không** phải `giaThanhCat1SP` của v10.76 — đúng như anh chốt: *"giá vốn vẫn theo nhập kho/QC"*.

#### 77.4 Nút + route chẩn đoán

- `GET /api/qlsx/giavon/hangdoi` — xem hàng đợi, nhật ký 20 lần gần nhất (chỉ đọc).
- `POST /api/qlsx/giavon/napngay` — chạy ngay, không chờ 8 giây. Thêm `?tatca=1` để **quét lại toàn bộ** lệnh đã từng chốt.
- Màn Giá thành: nút **🔄 Nạp lại giá vốn ngay**; **Ctrl + bấm** = quét toàn bộ (có hỏi lại).

#### 77.5 (B) Ghi sản lượng theo lệnh — hai nguyên nhân, không cái nào là `TrangThai`

Tôi `grep` rồi: hàm `timLenhChuaGhi` **chưa bao giờ lọc `TrangThai`**. Thứ giấu lệnh đi là:

1. **Luật v9.70** — lệnh *đã có dòng sản lượng ghi tay* thì biến mất; và khi **chưa chọn nhân viên**, nó loại lệnh **bất kỳ ai** đã ghi ⇒ lệnh tháng 11–12 rơi hết.
2. **`TOP 60`** + `ORDER BY NgayDat DESC` ⇒ lệnh trước ~10/2026 không còn chỗ. Đây đúng là *"lệnh trước tháng 10 cũng bị giấu"*.

Sửa: thêm tham số `tatCa`. Màn **QLSX › Sản lượng theo lệnh** gọi `tatCa=1` ⇒ **không loại dòng nào**, nâng **TOP 60 → 300**, và gắn nhãn `✔ đã ghi` / `✅ Hoàn thành` / `⛔ Đã hủy`. Màn **MYPAY › Sản lượng của tôi** giữ nguyên luật v9.70 (§0.1-1 — anh chỉ yêu cầu màn QLSX). Vẫn có trần 300: gõ mã/tên thì câu lọc chạy **trước** khi cắt TOP nên lệnh cũ bao nhiêu cũng ra — đã ghi câu nhắc ngay dưới ô tìm.

#### 77.6 Anh làm

```
node --check backend\utils\hangDoiGiaVon.js
node --check backend\routes\qlsx.js
node --check backend\routes\khovai.js
node --check backend\routes\phukien.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_tu_nap_gia_von.js
node backend\utils\kiem_gia_von_tu_lenh_sx.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
pm2 restart all
```

**Không migration.** Copy **6 file**: `backend\utils\hangDoiGiaVon.js` *(mới)* · `backend\utils\kiem_tu_nap_gia_von.js` *(mới)* · `backend\routes\qlsx.js` · `backend\routes\khovai.js` · `backend\routes\phukien.js` · `frontend\js\module.qlsx.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.77`**).

Sau khi restart, vào một lệnh bất kỳ → Giá thành → **Ctrl + bấm 🔄 Nạp lại giá vốn ngay** **một lần** để các lệnh cũ bắt kịp.

| Việc | Mong đợi |
|---|---|
| Sửa một dòng chi phí chung **riêng** của lệnh → đợi ~10 giây → mở lại Giá thành | Mốc *"Giá vốn đã nạp lần gần nhất"* đã là số mới |
| Sửa **đơn giá cây vải** ở phiếu nhập vải → đợi ~10 giây | Mọi lệnh đã cắt cây đó được nạp lại |
| Sửa **chi phí chung mặc định** | Mọi lệnh đã chốt vào hàng đợi, chạy dần 20 lệnh/nhịp; màn hình **không treo** |
| Mã hàng đang **Khai tay** / thuộc **lệnh khác** | **Không** bị đè (luật v8.90 nguyên vẹn) |
| Lệnh **chưa từng chốt** | **Không** bị tự nạp |
| QLSX › Ghi sản lượng theo lệnh → mở danh sách | Thấy cả lệnh tháng 12, cả lệnh đã ghi (nhãn ✔), cả lệnh Hoàn thành (✅); 300 lệnh |
| MYPAY › Sản lượng của tôi | **Y nguyên** như trước |

#### 77.7 Giả định để anh bác

- 🔴 **Giá vốn giờ đổi mà không ai bấm nút.** Đó chính là điều anh yêu cầu, nhưng nghĩa là một lần sửa nhầm đơn giá vải sẽ lan vào giá vốn sau ~8 giây. Nhật ký ở `GET /giavon/hangdoi` ghi từng lần đổi (cũ → mới). Muốn chỉ cảnh báo chứ không tự ghi thì nói, tôi đổi một dòng.
- 🔴 **Hai chỗ CHƯA phủ**, tôi nói thẳng chứ không để anh tự phát hiện:
  - `PUT`/`DELETE /khovai/xuat/:id` (sửa/xoá phiếu **xuất vải** đã lưu) — body không mang `donHangId` nên không đánh dấu được. Chỉ ảnh hưởng khi sổ cắt **chưa** khai KG/mét (lúc đó giá thành mới lùi về KG đã xuất). Cần thì thêm một hàm truy ngược như phiếu nhập.
  - Đơn giá **nhập phụ kiện** sửa ở phiếu nhập phụ kiện — bắt được nếu route có `donHangId` trong body, không thì bỏ sót.
  - **XOÁ** một phiếu nhập vải: worker chạy 8 giây sau khi cây đã biến mất nên truy ngược ra rỗng. (Thực tế hiếm — phiếu có cây đã cắt thường bị chặn xoá.)
  - Cả ba sẽ được vét nếu thỉnh thoảng Ctrl+bấm **Nạp lại giá vốn ngay**.
- **Trễ ~8 giây** là cố ý (gộp nhiều lần sửa). Muốn nhanh hơn thì giảm `TRE_MS`, nhưng sửa 10 dòng chi phí sẽ thành 10 lần tính lại.
- **Không có cron.** Hàng đợi chỉ chạy khi có người sửa gì đó. Muốn thêm một lượt quét hằng đêm thì nói — khuôn `lichSaoLuu.js` đã có sẵn.
- **Nhật ký nằm trong bộ nhớ**, `pm2 restart` là mất. Cố ý: không đẻ bảng mới (§0.2).
- `TOP 300` ở ô chọn lệnh là con số tôi chọn. Thấy chậm hoặc vẫn thiếu thì nói một tiếng.

---

### 78 🆕 v10.78 — *"Khi vào màu thì để trắng, tự thêm tay"* · nút 🧹 Xoá hết màu

> *"Ghi sản lượng theo lệnh vẫn tự ra mầu cây vải."* · *"Khi vào mầu thì để trắng tự thêm tay."* (Nguyen 7/12/2026)

**Không có migration.** Chỉ sửa 2 file frontend + 1 bộ kiểm.

#### 78.1 Vì sao vẫn ra màu cây vải

Chỉ **hai đường** ghi được vào `DonHangAnhMau`: nút *Thêm màu / Chép từ vải* (Tem nhãn) và nút **Lưu** ở màn Ghi sản lượng. Nên các dòng mang tên cây vải chỉ có thể đến từ một trong hai:

1. **`backend\utils\anhMauLenh.js` của v10.75 chưa copy lên máy chủ** ⇒ nhánh `UNION` với dòng vải vẫn chạy. (Giao diện đã là bản mới nên nhìn thì tưởng đã cập nhật.)
2. **Đã bị ghi xuống thật từ trước v10.75**, lúc màn Ghi sản lượng còn liệt kê cả màu suy từ vải và bấm **Lưu** là ghi xuống.

Câu tự kiểm:

```
sqlcmd -S . -E -d QLNoiBo -Q "SELECT COUNT(*) AS SoDongThatSu FROM DonHangAnhMau a JOIN DonHangSanXuat d ON d.DonHangID=a.DonHangID WHERE d.MaDH=N'DH2612200'"
```

**0** ⇒ nguyên nhân (1), chỉ cần copy nốt file v10.75. **Khác 0** ⇒ nguyên nhân (2), dùng nút dọn dưới đây.

#### 78.2 Làm gì

| Màn | Thêm |
|---|---|
| **Ghi sản lượng theo lệnh** › khối 🖼️ Ảnh sản phẩm theo màu | nút **🧹 Xoá hết màu** — xoá **trên form**, bấm **Lưu** mới ghi; Hủy là không mất gì. Câu hướng dẫn viết lại: *chưa khai thì **để trắng**, gõ tay bằng ＋ Thêm màu*. |
| **Tem nhãn › Thông tin sản phẩm › 🎨 Màu** | nút **🧹 Xoá hết màu** — gọi **lại** route `DELETE .../mau/:id` từng màu (không đẻ route xoá hàng loạt — §0.2), chạy tuần tự, đứt giữa chừng thì báo đã gỡ tới đâu. |

Sửa thêm một câu **nói sai** còn sót: title nút **✕ màu** ở Ghi sản lượng vẫn ghi *"màu này còn ở dòng vải nên sẽ hiện lại"* — từ v10.75 là sai, nay là *"gỡ xong KHÔNG tự hiện lại"*.

🔴 **Cố ý KHÔNG viết câu `DELETE` hàng loạt**, không backfill ngầm: *"để trắng tự thêm tay"* nghĩa là người dùng quyết định từng lệnh. Nếu anh muốn dọn một lượt cho **mọi** lệnh cũ thì nói — đó là **sửa dữ liệu thật**, tôi sẽ đưa `SELECT` xem trước + `DELETE` ba lớp điều kiện (trùng `MauSacID` với dòng vải Chính **và** `LinkAnh IS NULL` **và** chưa dùng ở `TienDoChiTietMau`) rồi **chờ anh gõ "proceed"**.

#### 78.3 Anh làm

```
node --check frontend\js\module.qlsx.js
node --check frontend\js\module.temnhan.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
pm2 restart all
```

Copy **3 file**: `frontend\js\module.qlsx.js` · `frontend\js\module.temnhan.js` · `backend\utils\kiem_gia_thanh_chi_phi_chung.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.78`**, `module.temnhan.js?v=`**`10.78`**).

🔴 **Và copy nốt 4 file v10.75 nếu chưa làm**: `backend\utils\anhMauLenh.js`, `backend\utils\temNhan.js`, `backend\routes\temnhan.js`, `backend\routes\qlsx.js`. Thiếu file đầu là mọi thứ ở trên vô nghĩa.

| Việc | Mong đợi |
|---|---|
| Lệnh **chưa khai màu** → Ghi sản lượng → chọn lệnh | Khối màu **để trắng**, chỉ có ＋ Thêm màu |
| Lệnh cũ còn tên cây vải → bấm **🧹 Xoá hết màu** → **Lưu** | Danh sách trống, gõ lại tay được |
| Bấm 🧹 rồi bấm **Hủy** | **Không mất gì** (chưa ghi) |
| Tem nhãn › 🎨 Màu → **🧹 Xoá hết màu** | Gỡ hết ngay (xoá thật, có hỏi lại) |
| Mở lại form **Ra lệnh SX** | Dòng vải **y nguyên** |
| Sản lượng đã ghi của lệnh | **Không đụng** |

#### 78.4 Giả định để anh bác

- 🔴 **Xoá hết màu ở Tem nhãn là xoá THẬT ngay** (có hộp xác nhận), còn ở Ghi sản lượng thì **chỉ xoá trên form**. Hai hành vi khác nhau là cố ý — Tem nhãn là nơi quản danh sách, Ghi sản lượng là form có nút Lưu/Hủy.
- **Ảnh đã tải theo màu sẽ mất** khi xoá hết — câu xác nhận có nói số màu đang có ảnh.
- Tôi **chưa** đụng màn **Ghi tiến độ công đoạn** (màu ở đó sinh từ `catMauList` = kết quả sổ cắt). Anh đã chọn chỉ làm khối ảnh/màu; nếu sau này muốn màn đó cũng gõ tay thì phải bàn lại cách giữ trần sổ cắt (v10.08), ô *"Đã ghi / Còn lại"* và lương khoán may theo màu.
- **Chưa** rà chéo subagent cho v10.49 → v10.78.

---

### 79 🆕 v10.79 — Một lệnh + một sản phẩm chỉ ghi **một lần** · KPI ghi chú *"đã cập nhật tháng…"*

> *"Đánh giá KPI danh sách sản phẩm nếu 1 mã lệnh sx cùng 1 sp mà đã ghi rồi, tháng sau ghi lại thì có ghi chú bên cạnh đã cập nhật tháng.."*
> *"1 lệnh sản xuất mỗi sp chỉ ghi 1 lần, khi đủ rồi thì không hiện lên hoặc cảnh báo là đã cập nhật."* (Nguyen 7/12/2026)

**Không có migration** — `SanLuongTheoLenh` đã đủ dữ liệu (`DonHangID`, `NhanVienID`, `TenSanPham`, `Ngay`).

#### 79.1 🔴 Quan hệ với v10.77 — hai luật nhìn thì ngược nhau

v10.77 **bỏ** luật *"lệnh đã ghi thì ẩn khỏi danh sách LỆNH"*. v10.79 lại **ẩn**. Không mâu thuẫn vì **đổi độ mịn**:

| | Ẩn theo gì | Kết quả |
|---|---|---|
| v9.70 (đã bỏ) | **LỆNH** — lệnh có bất kỳ dòng ghi tay nào là biến mất | quá thô, lệnh tháng 11–12 rơi hết |
| **v10.79** | **(LỆNH + SẢN PHẨM + người)** ở ô **Sản phẩm** | lệnh **vẫn hiện đủ**; chỉ sản phẩm đã ghi bị ẩn |

Anh chốt phạm vi **cùng một người**: hai người khác nhau cùng làm một sản phẩm cho một lệnh thì **không** coi là trùng (mỗi người ăn thưởng riêng).

#### 79.2 Làm gì

| Chỗ | Việc |
|---|---|
| `utils\sanLuongTheoLenh.js` | **`spDaGhiCuaLenh(pool, donHangId, nhanVienId, boQuaId)`** — SP mà chính người này đã ghi cho lệnh này, kèm SL + tháng/năm lần gần nhất. `boQuaId` = dòng **đang sửa**, nếu không có thì mở dòng cũ ra sửa sẽ thấy chính SP của mình bị ẩn. |
| `utils\sanLuongTheoLenh.js` › `dongChiTietThang` | trả thêm **`LanKhac`** (các tháng khác cùng lệnh+SP+người) và **`SoDongTrongThang`** |
| `routes\qlsx.js` › `GET /sanluong/hopdong` | trả kèm `daGhi`. Gắn vào **chính route này**, không đẻ route thứ hai — ô Sản phẩm vốn dựng từ đúng một lần gọi (§0.2) |
| `module.qlsx.js` | ô **Sản phẩm** lọc bỏ SP đã ghi; đổi **lệnh** cũng nạp lại ô này |
| `module.payroll.js` (Đánh giá KPI) | nhãn ⚠️ *"đã cập nhật tháng 11/2026 (SL 1)"* cạnh hạng mục; 🔴 *"ghi N lần trong chính tháng này"* |

🔴 **Ẩn nhưng PHẢI nói ra.** Anh chọn "ẩn hẳn" — tôi làm đúng vậy, nhưng ngay dưới ô có dòng cam: *"🔒 Lệnh này đã ghi, đã ẩn khỏi ô Sản phẩm: **Ảnh** — SL 2, tháng 11/2026. Cần ghi lại thì sửa/xoá dòng cũ ở bảng dưới."* Giấu im lặng chính là cái làm anh mất lệnh ở v9.70 (CLAUDE.md §5) — tôi không lặp lại.

Đổi lệnh phải nạp lại ô Sản phẩm, mà `napSP` khai **sau** `timLenhVaAnh` ⇒ gọi thẳng là **TDZ**. Dùng móc nối `sauKhiDoiLenh` khai trước / gán sau — cũng tránh được đua giữa hai bộ debounce.

#### 79.3 Anh làm

```
node --check backend\utils\sanLuongTheoLenh.js
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node --check frontend\js\module.payroll.js
node backend\utils\kiem_trung_san_luong_lenh.js
pm2 restart all
```

**Không migration.** Copy **5 file**: `backend\utils\sanLuongTheoLenh.js` · `backend\utils\kiem_trung_san_luong_lenh.js` *(mới)* · `backend\routes\qlsx.js` · `frontend\js\module.qlsx.js` · `frontend\js\module.payroll.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.79`**, `module.payroll.js?v=`**`10.79`**).

| Việc | Mong đợi |
|---|---|
| Chọn lệnh đã ghi "Ảnh" cho người A → ô Sản phẩm | **Không** còn "Ảnh"; dòng cam nói rõ đã ẩn gì, tháng nào |
| Cùng lệnh đó, đổi sang **người B** | "Ảnh" **hiện lại** (khác người ⇒ không trùng) |
| Mở **sửa** chính dòng "Ảnh" đó | "Ảnh" **vẫn chọn được** (`boQua`) |
| Tích **Làm lại mã cũ** | Ô Sản phẩm trở lại đầy đủ |
| Danh sách **lệnh** | **Vẫn hiện đủ** 300 lệnh kể cả đã ghi (v10.77 nguyên vẹn) |
| KPI tháng 12, hạng mục đã ghi ở tháng 11 | ⚠️ *"đã cập nhật tháng 11/2026 (SL 1)"* |
| Dòng bị ghi 2 lần trong cùng tháng | 🔴 *"ghi 2 lần trong chính tháng này"* |

#### 79.4 Giả định để anh bác

- 🔴 **Máy chủ KHÔNG chặn cứng** — anh chọn "ẩn", không chọn "chặn". Nên bản JS cũ còn trong cache trình duyệt **vẫn gửi trùng được**. Bù lại, KPI báo đỏ *"ghi N lần trong tháng"* nên không im lặng. Muốn chặn hẳn ở máy chủ thì nói, thêm 5 dòng — nhưng khi đó muốn ghi bổ sung đợt 2 phải xoá dòng cũ trước.
- **Trùng xét theo TÊN sản phẩm** (bỏ dấu cách thừa, không phân biệt hoa/thường) — cùng luật `khoaTen` mà bộ tính lương đang dùng để tra đơn giá. Đổi tên SP trong hợp đồng là hệ thống coi như sản phẩm khác.
- **Dòng "Làm lại mã cũ"** (không gắn lệnh) **không** bị xét trùng — không có mã lệnh để nói trùng với cái gì.
- **Dòng may mẫu tự động** (`Nguon='MayMau'`) cũng tính là "đã ghi" cho lệnh đó. Nếu anh muốn chỉ xét dòng ghi tay thì nói — một điều kiện.
- Nhãn KPI chỉ **ghi chú**, **không sửa số**: tiền tháng này vẫn cộng như cũ. Tôi không tự ý trừ.
- **Chưa** rà chéo subagent cho v10.49 → v10.79.

---

### 80 🆕 v10.80 — Phiếu nhập vải: **điền sẵn cước vận chuyển theo NCC**, sửa tay được

> *"Phiếu nhập kho vải, chỗ cước vận chuyển nếu danh mục NCC đã điền cước vận chuyển thì hiển thị ra luôn, có thể sửa được hoặc đánh tay."* (Nguyen 8/12/2026)

**Không có migration** — `migration_v888` (v9.36) đã có đủ cột.

#### 80.1 🔴 Nửa việc này ĐÃ CÓ từ v9.36 — `grep` ra trước khi viết

| Đã có từ v9.36 | Ở đâu |
|---|---|
| `NhaCungCap.PhiVanChuyenDonGia` + `PhiVanChuyenDVT` | `migration_v888` |
| `VaiCay.PhiVanChuyenDonGia` (**bản chụp**, không hồi tố) | `migration_v888` |
| Ô phí **để trống ⇒ máy chủ tự áp đơn giá của NCC** | `khovai.js` › `phiCuaDong()` trong `POST /nhap` |
| Luật *"đơn giá NCC chỉ áp được khi ĐƠN VỊ KHỚP với phiếu"* | `tienVaiNhap.phiVCTheoNCC()` |

Nghĩa là chữ *"theo NCC"* trong ô **vốn đã đúng** — cước đã vào giá thành rồi. Thiếu đúng phần **nhìn thấy con số**. Nên bản này **không đụng một dòng nghiệp vụ nào**.

#### 80.2 Làm gì

- **`khovai.js`** — thêm route **chỉ đọc** `GET /ncc/:nccId/phivc?donViTinhGia=Kg|Met`, gọi **lại** `tienVaiNhap.phiVCTheoNCC`.
  🔴 Vì sao là route chứ không tính ở trình duyệt: luật *"lệch đơn vị thì không áp"* chỉ được có **một bản**. Chép sang JS là màn hình hiện một đằng, máy chủ ghi một nẻo — đúng họ bẫy của `slCatCuaMau` (CLAUDE.md §0.2). Gọi lại hàm cũ thì **số hiện trên màn luôn bằng số sẽ ghi**.
- **`module.khovai.js`** — `dienPhiVCTheoNCC(modal)` dùng chung cho **cả form Tạo và form Sửa**: điền số vào cột **Phí VC**, đặt `placeholder` thành `2000 (theo NCC)`, và thêm dòng chú thích dưới ô Nhà cung cấp (*"Phí vận chuyển theo danh mục NCC: **2.000 đ/Kg** — đã điền sẵn, sửa tay được từng cây"*, hoặc nói rõ **vì sao không áp được** khi lệch đơn vị).
  Chạy lại khi: đổi **NCC**, đổi **Đơn giá tính theo**, **thêm dòng cây** mới, và một lần khi mở form.

**🔴 Ba thứ không bao giờ bị đè** (đánh dấu `data-tu-ncc` để phân biệt ô nào là của hệ thống):

1. ô người dùng **gõ tay** — kể cả số **0** (0 = chuyến này không mất cước, khác hẳn để trống);
2. **bản chụp** phí của cây **đã nhập** khi mở form **Sửa phiếu** (v9.36 cố ý không hồi tố);
3. ô khôi phục từ **bản nháp**.

#### 80.3 Anh làm

```
node --check backend\routes\khovai.js
node --check frontend\js\module.khovai.js
node backend\utils\kiem_phi_van_chuyen_vai.js
pm2 restart all
```

**Không migration.** Copy **3 file**: `backend\routes\khovai.js` · `backend\utils\kiem_phi_van_chuyen_vai.js` · `frontend\js\module.khovai.js` — **cộng cả hai** `index.html` / `m.html` (`module.khovai.js?v=`**`10.80`**).

| Việc | Mong đợi |
|---|---|
| Chọn NCC **đã khai cước** (đơn vị khớp phiếu) | Cột **Phí VC** điền sẵn số; dòng xanh nói rõ đ/Kg |
| Sửa số đó rồi đổi NCC | Số **gõ tay giữ nguyên**, không bị đè |
| Gõ **0** rồi đổi NCC | Vẫn là **0** |
| NCC khai theo **Kg**, phiếu tính theo **Mét** | Ô **trống** + dòng cam nói rõ *không tự áp được, nhập tay* |
| NCC **chưa khai** cước | Y như trước: ô trống, placeholder *"theo NCC"* |
| Mở **Sửa phiếu** cũ | Phí của cây đã nhập **giữ nguyên**, chỉ cây mới thêm mới được điền sẵn |
| Chưa chạy `migration_v888` | Y như trước, **không** lỗi tiếng Anh |

#### 80.4 Giả định để anh bác

- **Chỉ điền ô trống.** Muốn "đổi NCC thì ghi đè hết mọi ô" thì nói — nhưng như thế một lần bấm nhầm là mất số đã gõ.
- **Form Sửa phiếu cũng điền**, nhưng chỉ vào cây **chưa có phí**. Nếu anh muốn form Sửa **không tự điền gì cả** thì nói, bỏ một dòng.
- **Một lượt gọi mạng mỗi lần đổi NCC/đơn vị.** Nhẹ (một dòng NCC), nhưng là request thêm. Không gọi được thì ô giữ nguyên như cũ — **không chặn nhập kho**.
- **Cước là đ/Kg hoặc đ/mét, không phải trọn gói chuyến.** Đây là luật v9.36, tôi giữ nguyên. Nếu thực tế có NCC tính trọn gói một chuyến thì phải bàn riêng — chia theo tỉ lệ là một bài toán khác.
- **Chưa** rà chéo subagent cho v10.49 → v10.80.

---

### 81 🆕 v10.81 — In tem nhãn: cột **Mã lệnh SX** và **Mã hàng** có **ảnh**

> *"In tem nhãn: cột mã lệnh sx, mã hàng thêm ảnh."* (Nguyen 8/12/2026)

**Không có migration.**

#### 81.1 Dùng lại thang ảnh đã có, không chép công thức

Ảnh của một lệnh đã có **một công thức duy nhất** từ v9.67d: `utils/anhLenhSX.COT_ANH_LENH` — thang ba bậc **ảnh đại diện hàng hoá › ảnh theo màu của lệnh › `AnhSanPham`**. Hai bảng chọn ở màn In tem trước nay không lấy ảnh; nay lấy, **bằng chính hàm đó**.

Cho **mã hàng trong kho** thì bậc 1 phải là ảnh của **chính mã hàng** đó. Nên tách `BIEU_THUC_ANH_LENH` ra khỏi `COT_ANH_LENH` và thêm:

```
COT_ANH_MA_HANG(h, d) = ISNULL( NULLIF(TRIM(h.AnhDaiDien), ''), BIEU_THUC_ANH_LENH(d) ) AS Anh
```

⇒ ảnh mã hàng **lùi về đúng thang ảnh của lệnh**, không có bản công thức thứ hai (§0.2). Chuỗi `COT_ANH_LENH` sinh ra **giữ nguyên từng ký tự** nên mọi màn đang dùng nó không đổi gì.

🔴 Thêm một dòng `await anhMauLenh.coBang(pool)` **trước** khi dựng câu ở cả hai hàm: cờ đó quyết định có bậc `DonHangAnhMau` hay không. Thiếu nó thì **cùng một lệnh mà màn In tem ra ảnh khác màn Sản lượng** — loại sai im lặng khó lần nhất.

#### 81.2 Màn hình

Một hàm `oAnhNhoHtml` / `oAnhKemChu` dùng cho **cả ba** bảng (chọn lệnh · chọn mã hàng · Thông tin sản phẩm) — khối ảnh viết tay ở Thông tin sản phẩm (v10.53) cũng gọi về đây. Chưa có ảnh thì vẽ ô gạch đứt `—` để cột không so le.

Rê chuột xem ảnh to **không phải viết gì**: `common.js` đã bắt ở tầng trang từ v9.47 cho mọi ảnh có class `thumb`. Bấm vào vẫn mở ảnh gốc.

#### 81.3 Anh làm

```
node --check backend\utils\anhLenhSX.js
node --check backend\utils\temNhan.js
node --check frontend\js\module.temnhan.js
node backend\utils\kiem_anh_mau_lenh.js
pm2 restart all
```

**Không migration.** Copy **4 file**: `backend\utils\anhLenhSX.js` · `backend\utils\temNhan.js` · `backend\utils\kiem_anh_mau_lenh.js` · `frontend\js\module.temnhan.js` — **cộng cả hai** `index.html` / `m.html` (`module.temnhan.js?v=`**`10.81`**).

| Việc | Mong đợi |
|---|---|
| In tem › **Lệnh sản xuất** | Cột Mã lệnh có **ảnh nhỏ** bên trái; rê chuột ra ảnh to |
| In tem › **Mã hàng trong kho** | Cột Mã hàng có ảnh của **chính mã hàng**; chưa có thì lùi về ảnh của lệnh |
| Mã hàng **chưa gắn lệnh** và chưa có ảnh | Ô gạch đứt `—`, **không** lỗi |
| Lệnh đã có ảnh ở Sản lượng | Màn In tem ra **đúng ảnh đó** |
| Thông tin sản phẩm | Y như trước (nay dùng chung hàm vẽ) |
| Chưa chạy `migration_v918` | Thang ảnh cũ, **không** lỗi |

#### 81.4 Giả định để anh bác

- **Ảnh nằm TRONG ô Mã lệnh / Mã hàng**, không thêm cột riêng — đúng chữ *"cột … thêm ảnh"* và không đẩy bảng rộng ra. Muốn một cột riêng thì nói.
- **34 px**, bằng đúng cỡ đang dùng ở Thông tin sản phẩm. Muốn to hơn: một tham số.
- **Hai câu SQL nặng thêm một subquery mỗi dòng** (tối đa 60–200 dòng). Nếu thấy danh sách chậm hẳn thì nói, tôi chuyển sang lấy ảnh theo lô.
- **Không đụng bản IN** — đây chỉ là ảnh ở bảng chọn, tem in ra không đổi.
- **Chưa** rà chéo subagent cho v10.49 → v10.81.

---

### 82 🆕 v10.82 — Áp cước vận chuyển MỚI cho **cây vải đã nhập trước đó** (việc vận hành, chạy tay)

> *"Tôi mới cập nhật giá vận chuyển trong danh mục nhà cung cấp, muốn cập nhật lại các phiếu nhập kho vải đã nhập trước khi cập nhật cước."* (Nguyen 9/12/2026)

**Không phải migration.** Một file vận hành chạy tay: `database\vanhanh_ap_cuoc_vc_cho_cay_da_nhap.sql`.
🔴 **Chưa chạy gì cả** — chờ Nguyen gõ "proceed".

#### 82.1 Việc này đi ngược một quyết định cố ý của v9.36

`VaiCay.PhiVanChuyenDonGia` vốn là **bản chụp**: *"đổi đơn giá ở danh mục NCC KHÔNG hồi tố cây đã nhập"*, để nhìn lại phiếu cũ là thấy đúng con số lúc nhập. Bản này cố ý phá luật đó — nhưng **chỉ cho cây CHƯA có phí** (Nguyen chọn), tức **lấp chỗ trống**, không đè số ai đã gõ.

| | Đổi? |
|---|---|
| **Công nợ nhà cung cấp** | ✅ **KHÔNG** — phí chưa bao giờ vào công nợ (luật v9.36, bộ kiểm khoá) |
| Tổng tiền phải trả NCC | **KHÔNG** |
| **Giá thành** lệnh đã cắt cây đó | 🔴 **ĐỔI**, kể cả lệnh tháng cũ |
| **Giá vốn hàng hoá** | 🔴 **ĐỔI**, nhưng chỉ sau khi nạp lại (BƯỚC 5) |
| Giá trị **tồn kho vải** | 🔴 **TĂNG** |

#### 82.2 🔴 Bẫy đơn vị — lý do câu lệnh phải phức tạp

Phí khai theo **đ/Kg** hoặc **đ/mét**, mà đơn vị tính tiền nằm ở **PHIẾU** (`PhieuNhapVai.DonViTinhGia`), **không** nằm ở cây. NCC khai 2.000đ/Kg mà phiếu tính theo mét thì nhân vào là **sai lặng lẽ**. Câu `UPDATE` chỉ chạm dòng có **đơn vị khớp**, chuẩn hoá **y hệt** `tienVaiNhap.chuanDonViTinhGia` (rỗng/NULL ⇒ `Kg`; chỉ `met` không phân biệt hoa thường ⇒ `Met`).

#### 82.3 Sáu bước, có đường lùi

| Bước | Việc | Ghi/Đọc |
|---|---|---|
| 0 | Kiểm tra đủ cột (`migration_v888`, `v694`), thiếu thì **dừng bằng tiếng Việt** | đọc |
| 1 | **Xem trước**: mỗi NCC — số cây sẽ sửa, số cây giữ nguyên, cột `SeApDung`, **tiền sẽ thêm vào tồn kho** | đọc |
| 2 | **Sao lưu** các dòng sắp sửa vào `dbo.VaiCay_PhiVC_SaoLuu` | ghi |
| 3 | **UPDATE thật** (phải bỏ chú thích) — có `BEGIN TRAN` + `TRY/CATCH`, lỗi là `ROLLBACK` | ghi |
| 4 | Đối chiếu: số cây sửa = số dòng đã sao lưu | đọc |
| 5 | **Nạp lại giá vốn trên phần mềm** — Ctrl + bấm 🔄 *Nạp lại giá vốn ngay* | ghi |
| 6 | **Hoàn tác** từ bảng sao lưu nếu thấy sai | ghi |

🔴 **BƯỚC 3 từ chối chạy nếu chưa có bảng sao lưu** — không sửa tiền khi chưa có đường lui.
🔴 **BƯỚC 2 từ chối ghi đè bản sao lưu của đợt trước** — ghi đè là mất đường lui của đợt đó.

#### 82.4 Anh làm

```
sqlcmd -S . -E -d QLNoiBo -b -i database\vanhanh_ap_cuoc_vc_cho_cay_da_nhap.sql
```

Cờ **`-b` bắt buộc**: thiếu nó thì `RAISERROR` ở BƯỚC 0 chỉ in ra rồi sqlcmd **vẫn chạy tiếp**, và anh nhận một tràng *"Invalid column name"* thay vì câu tiếng Việt nói rõ phải chạy migration nào.

Chạy BƯỚC 1 → xem → BƯỚC 2 → mở file bỏ chú thích BƯỚC 3 → chạy lại → BƯỚC 4 đối chiếu → **BƯỚC 5 trên phần mềm**.

#### 82.4b ✅ KẾT QUẢ THẬT — đã chạy 10/12/2026

| | |
|---|---|
| Cây được điền cước | **639** |
| Cây đã có phí, giữ nguyên | **363** |
| Tiền cộng vào giá trị tồn kho / giá thành | **+84.939.800 đ** |
| Đối chiếu sau khi chạy | `DaSaoLuu 639 · DaCoPhiSauKhiChay 639 · ConSotChuaCoPhi 0` |
| Bản lùi | `dbo.VaiCay_PhiVC_SaoLuu` — 639 dòng, `PhiVC_Cu` đều = 0 |

Theo NCC: Vải Lami – SG 167 cây (+3.465.400) · **Vải Liên Thắng 301 cây (+74.640.000)** · Vải Ngọc Hằng – SG 171 cây (+6.834.400).
Cước Liên Thắng **10.000 đ/Kg** cao gấp 5–10 lần hai NCC kia — tôi đã hỏi lại, Nguyen xác nhận: *"Liên Thắng nhập từ nước ngoài nên cước cao"*. Không phải gõ thừa số 0.

🔴 **Việc còn lại:** bấm **Ctrl + 🔄 Nạp lại giá vốn ngay** ở màn Giá thành. Chưa bấm thì giá thành đã đổi nhưng **giá vốn trong kho vẫn là số cũ**.

#### 82.4c 🔴 Hai lần hỏng vì CÁCH ĐÓNG GÓI, không phải vì câu lệnh

Bản đầu tôi gói BƯỚC 3 (phần GHI dữ liệu) thành **một khối chú thích chờ người dùng gỡ tay**. Hỏng hai lần liên tiếp:

| Lần | Thông báo | Nguyên nhân |
|---|---|---|
| 1 | `Incorrect syntax near 'S'` | Trong phần chú thích đầu file tôi gõ **cặp ký tự đóng chú thích** vào giữa một khối chú thích ⇒ khối bị cắt sớm ⇒ dòng `sqlcmd -S ...` trong chú thích thành mã |
| 2 | `Incorrect syntax near '*'` | Gỡ tay sót **một dấu đóng lạc** ⇒ SQL đọc thành phép nhân |

Sửa tận gốc: tách phần ghi ra **file riêng chạy thẳng** — `database\vanhanh_ap_cuoc_vc_BUOC3_chay_that.sql` — **không có khối chú thích nào để bật/tắt**, trong file **chỉ dùng chú thích `--`**, và có hai cổng gác (đủ cột · có bản sao lưu và bản đó không rỗng). File gốc giữ lại cho BƯỚC 0-1-2 (xem trước + sao lưu).

Câu `UPDATE` còn được siết thêm `JOIN dbo.VaiCay_PhiVC_SaoLuu` ⇒ tập bị sửa **luôn ⊆ tập đã sao lưu**, hoàn tác phủ 100% kể cả khi có người nhập cây mới xen vào giữa hai bước.

#### 82.5 Giả định để anh bác

- 🔴 **"Chưa có phí" = `NULL` hoặc `0`.** CSDL **không phân biệt** được *"để trống"* với *"cố ý gõ 0"* (chuyến đó không mất cước) — cả hai đều thành 0. Nếu có chuyến anh cố ý khai 0 thì **nó sẽ bị điền cước**. Bảng sao lưu cho phép hoàn tác đúng những cây đó.
- **Không giới hạn ngày.** Cây mới nhập sau khi đổi cước vốn đã có phí rồi nên không bị chạm; nếu anh muốn chặn theo ngày thì thêm `AND p.NgayNhap <= '2026-12-xx'`.
- **Mọi NCC cùng lúc**, không chỉ NCC anh vừa sửa — vì điều kiện là *"NCC có khai cước > 0 và cây chưa có phí"*. Muốn hẹp lại thì thêm `AND n.TenNCC = N'…'`.
- **Câu UPDATE đi thẳng CSDL nên KHÔNG qua hàng đợi tự nạp giá vốn của v10.77** — phải tự bấm BƯỚC 5, không có bước đó thì giá vốn trong kho vẫn là số cũ.
- **Bảng `VaiCay_PhiVC_SaoLuu` nằm lại trong CSDL.** Giữ ít nhất đến khi chốt sổ tháng; muốn dọn thì `DROP TABLE` sau.
- **File này KHÔNG gộp vào `CAI_DAT_DAY_DU.sql`** — việc vận hành một lần, không phải cấu trúc.

---

### 83 ⛔ v10.83 — ĐÃ THỬ VÀ **GỠ BỎ NGAY TRONG NGÀY**. Đọc để đừng ai làm lại.

> Tôi định cho bộ lọc chi phí chung **lùi về `getDonViTinhCuaDon()`** (ĐVT khai ở dòng Cấu trúc vải, nguồn v6.06) khi ô Đơn vị tính của lệnh còn trống, tin rằng lệnh cũ đã có sẵn Bộ/Cái ở đó.
>
> Nguyen bác: *"nhưng bộ cũng quy vào cái"* · *"đối với lệnh cũ đều là cái hết"*.
>
> ⇒ `DonHangChiTietVai.DonViTinh` **KHÔNG** phải đơn vị Bộ/Cái của **thành phẩm** — số lượng ở đó đã quy ra **Cái** rồi. Lùi về nó:
> - **vô dụng** — ra đúng `'Cái'`, bằng y hành vi cũ;
> - **nguy hiểm** — dòng nào lỡ ghi `'Kg'`/`'Mét'` thì `donViLenh` thành `'Kg'` ⇒ **mọi dòng chi phí chung khai Bộ/Cái bị loại** ⇒ chi phí chung về 0 ⇒ giá thành hụt nguyên khoản mà không ai báo.
>
> **Đã gỡ.** Giữ nguyên luật v10.72: chỉ đọc cột của LỆNH, chưa khai ⇒ `'Cái'`. Bộ kiểm giữ **phép kiểm NGƯỢC** (`kiem_gia_thanh_chi_phi_chung.js` mục 5) để khoá lại, không xoá đi.
>
> Thay vào đó bảng giá thành **nói ra**: lệnh chưa khai ĐVT hiện ⚠️ *"chưa khai — đang coi là Cái"* (`chuaKhaiDonViTinh`), kèm lối đi khai lại.
>
> 🔴 Hai thứ **trùng tên mà khác nghĩa**, đừng gộp: `order.DonViTinhLenh` (ĐVT của dòng Cấu trúc vải, cho ô "Tổng SL chỉ định") ≠ `donViTinhLenh` ở ngoài (Bộ/Cái của lệnh, lọc chi phí chung).

<details><summary>Nội dung v10.83 ban đầu (giữ để đối chiếu — KHÔNG áp dụng)</summary>

### ~~v10.83 — Lệnh cũ chưa khai Bộ/Cái vẫn tính đúng CFC~~ *(sai, đã gỡ)*

> *"Các lệnh trước chưa điền bộ/cái nên CFC chưa tính lại được. Làm thế nào để cập nhật?"* (Nguyen 10/12/2026)

**Không có migration. Không sửa một dòng dữ liệu nào.** Sửa đúng một chỗ **lúc ĐỌC**.

#### 83.1 🔴 Lỗi là của v10.72, không phải thiếu dữ liệu

Câu hỏi của anh giả định lệnh cũ **thiếu** đơn vị tính. `grep` ra sự thật ngược lại: **lệnh cũ đã có đơn vị tính từ lâu**, chỉ là v10.72 không thèm nhìn tới.

`getDonViTinhCuaDon()` — có từ **v6.06**, chính là nguồn mà **bản in Lệnh SX** đang dùng — đọc theo thang:

```
DonHangChiTietVai.DonViTinh (ĐVT khai ở dòng Cấu trúc vải, ngay tại Ra lệnh SX)
  → DanhMucDonViQuyDoi.DonViChinh
  → 'Cái'
```

v10.72 đẻ cột `DonHangSanXuat.DonViTinh` rồi lọc chi phí chung **chỉ theo cột mới**, trống thì nhảy thẳng sang `'Cái'`. Đây đúng là lỗi mà `CLAUDE.md §7` đã ghi thành luật sau v10.69: ***"trước khi đẻ cột mới, tìm xem con số đó ĐÃ nằm ở đâu chưa"***. Tôi viết luật đó rồi tự vi phạm ba bản sau.

Hệ quả thật: mọi lệnh Bộ ra trước v10.72 bị tính chi phí chung theo **Cái** ⇒ **CFC 3.000 thay vì 6.000**, đóng gói 1.000 thay vì 2.000 ⇒ giá thành thấp hơn thực tế.

#### 83.2 Sửa lúc ĐỌC, không backfill

```js
const dvtCotLenh    = coCotDVTLenh ? String(order.DonViTinh || '').trim() : '';
const dvtKhaiORaLenh = await getDonViTinhCuaDon(pool, donHangId);   // v6.06, tự lùi về 'Cái'
const donViLenh     = dvtCotLenh || dvtKhaiORaLenh;
```

- Ô **Đơn vị tính của lệnh** có số ⇒ **thắng** (người dùng khai sau là người dùng đúng).
- Trống ⇒ lùi về ĐVT đã khai ở **Cấu trúc vải**.
- Cả hai trống ⇒ `'Cái'` như cũ.

⇒ **Hàng trăm lệnh cũ tự đúng ngay sau `pm2 restart`**, không chạy SQL, không điền tay, không có gì để hoàn tác. Đúng luật *"OR lúc ĐỌC, đừng bóp dữ liệu lúc GHI"* (`§5`, bài học v10.68).

Thêm `donViTinhNguon` (`'lenh'` | `'cautrucvai'`) ⇒ bảng giá thành ghi **"(lấy từ Cấu trúc vải)"** cạnh tên đơn vị, để không ai tưởng hệ thống tự đoán.

Nhân tiện vá một chỗ lệch: trường `order.DonViTinhLenh` (nhãn đơn vị hiện trên bảng) trước đây gọi **riêng** `getDonViTinhCuaDon()`, tức **nhãn hiện một nguồn mà bộ lọc chi phí chung dùng nguồn khác**. Nay cả hai dùng chung `donViLenh`, và bớt được một câu SQL.

#### 83.3 Anh làm

```
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
pm2 restart all
```

**Không migration.** Copy **3 file**: `backend\routes\qlsx.js` · `backend\utils\kiem_gia_thanh_chi_phi_chung.js` · `frontend\js\module.qlsx.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.83`**).

🔴 Sau restart, giá thành đã đúng ngay nhưng **giá vốn trong kho vẫn là số cũ** → **Ctrl + bấm 🔄 Nạp lại giá vốn ngay** một lần.

| Việc | Mong đợi |
|---|---|
| Lệnh **cũ** có Cấu trúc vải khai **Bộ**, ô ĐVT trống | Chi phí chung lấy **bộ CFC 6.000 + đóng gói 2.000**; nhãn ghi *"Bộ (lấy từ Cấu trúc vải)"* |
| Lệnh cũ Cấu trúc vải khai **Cái** | Bộ của **Cái** như trước |
| Lệnh **mới** đã khai ô ĐVT | Ô của lệnh **thắng**, nhãn không có chữ "(lấy từ…)" |
| Lệnh khai ô ĐVT = Cái nhưng vải ghi Bộ | Theo **Cái** — ô của lệnh thắng |
| Cả hai trống | `'Cái'`, y như trước |
| Bộ chi phí chung cũ (mọi dòng trống đơn vị) | **Không lệnh nào đổi số** |

#### 83.4 Giả định để anh bác

- 🔴 **Giá thành của lệnh Bộ cũ sẽ TĂNG ngay sau restart** (CFC 3.000 → 6.000, đóng gói 1.000 → 2.000). Đó là sửa sai, không phải đổi luật — nhưng báo cáo lãi/lỗ các tháng cũ sẽ đổi theo. Muốn chỉ áp từ một mốc ngày thì nói.
- **Cột `DonHangSanXuat.DonViTinh` vẫn giữ**, không xoá: v10.74 bắt buộc khai khi Ra lệnh SX, và nó thắng nguồn cũ. Hai nguồn nhưng có **thứ tự ưu tiên rõ ràng** và chỉ **một chỗ quyết** (`donViLenh`).
- **QC tách Áo/Quần (v10.74) vẫn chỉ đọc cột mới** — lệnh cũ không tự tách. Cố ý: tách QC đổi cách nhập liệu của lệnh đang chạy, không nên tự bật sau lưng. Muốn lệnh cũ cũng tách thì nói, tôi cho `laLenhBo()` đọc `donViTinhLenh` thay vì `DonViTinh`.
- **Không** đụng `DonHangChiTietVai.DonViTinh` — đó là dữ liệu của form Ra lệnh SX.
- **Chưa** rà chéo subagent cho v10.49 → v10.83.

</details>

---

### 84 🆕 v10.84 — **Gán đơn vị tính (Bộ / Cái) hàng loạt** cho lệnh cũ

> *"làm cái chọn hoặc căn cứ theo tên lệnh. bộ = bộ. áo, quần = cái"* (Nguyen 11/12/2026)

Sau khi §83 bị gỡ, **không còn đường tự suy** đơn vị của lệnh cũ — dữ liệu đó thật sự chưa có ở đâu. Nên bản này làm đúng thứ anh chốt: **một màn khai bù, có gợi ý, người bấm mới ghi.**

#### 84.1 Vì sao phải khai bù

Ô *Đơn vị tính* của lệnh chỉ có từ **v10.72**, bắt buộc từ **v10.74**. Lệnh ra trước đó để trống ⇒ giá thành coi là **Cái** ⇒ lệnh thật ra là **Bộ** bị tính **CFC 3.000 thay vì 6.000**, đóng gói **1.000 thay vì 2.000**.

#### 84.2 Chỗ làm

**QLSX › Danh sách lệnh sản xuất**, thanh công cụ (cạnh ô tìm): nút **⚖️ Gán đơn vị tính hàng loạt** — chỉ hiện với người có quyền **sửa** lệnh (đổi đơn vị là đổi chi phí chung, không phải việc của người chỉ xem).

Trong hộp:

| Thành phần | Việc |
|---|---|
| 🔍 ô tìm | lọc tại chỗ, đồng thời gọi lại máy chủ sau 0,4 s (danh sách chặn **TOP 500**, lệnh ngoài 500 dòng đầu phải tìm mới với tới) |
| ☑ **Hiện cả lệnh ĐÃ khai** | mặc định **chỉ** hiện lệnh còn trống — đó mới là việc cần làm |
| ✨ **Điền gợi ý theo tên** | **chỉ điền sẵn vào ô chọn** của các dòng đang hiện còn trống, rồi tự tích |
| cột **Gán thành** | ô chọn, danh sách lấy từ **danh mục ĐVT** (không gõ cứng Bộ/Cái trong mã) |
| 💾 **Lưu** | chỉ ghi dòng **vừa được tích vừa có đơn vị**, có hộp xác nhận |

#### 84.3 Luật gợi ý — tính ở MÁY CHỦ, một nơi duy nhất

```
tên bắt đầu bằng "bộ"                        → Bộ
tên bắt đầu bằng áo / quần / váy / chân váy /
   yếm / mũ / nón / tất / khăn / đầm          → Cái
còn lại                                       → để TRỐNG
```

- Bỏ dấu trước khi so, nên *"BO QUAN AO TRE EM"* cũng ra **Bộ**.
- Khớp **trọn từ**: *"Bodysuit"* **không** bị đoán thành Bộ.
- 🔴 **Không rơi vào hai nhóm thì để trống**, không đoán. Đoán sai ở đây là sai chi phí chung của cả lệnh; thà bắt anh nhìn còn hơn điền sẵn một con số trông như đã kiểm.
- Gợi ý tính trong `goiYDonViTinhTuTen()` ở `qlsx.js`, **màn hình không đoán lần hai** — hai nơi đoán theo hai bộ từ khoá là cùng một lệnh ra hai kết quả (`CLAUDE.md §0.2`).

🔴 **Cố ý KHÔNG tự ghi.** Gợi ý chỉ điền vào ô; backfill ngầm theo tên sản phẩm chính là thứ §83 đã thử và phải gỡ. Bộ kiểm có **phép kiểm ngược** chặn việc "cải tiến" nút Điền gợi ý thành tự lưu.

#### 84.4 Dùng chung, không đẻ đường ghi thứ hai

- Ghi đi qua **đúng `ghiDonViTinhLenh()`** của v10.72 (`CLAUDE.md §0.2`). Bộ kiểm đếm: trong cả `qlsx.js` chỉ được có **một** câu `UPDATE DonHangSanXuat SET DonViTinh`.
- Dòng chưa chọn đơn vị thì **bỏ qua**, không ghi rỗng đè lên giá trị đang có.
- Mỗi lệnh vừa đổi được đẩy vào **hàng đợi nạp giá vốn** (v10.77) bằng `hangDoiGiaVon.danhDau(id)` — middleware `router.use` của v10.77 rút ID từ `req.body/params`, **không bắt được** dạng `{ items: [...] }`, nên phải gọi trong vòng lặp.
- Chưa chạy `migration_v928` ⇒ API trả `coCot:false`, màn hình báo **đúng tên file + câu lệnh**, không ném "Invalid column name", không để màn trắng (`§0.1-3/4`).

#### 84.5 Anh làm

```
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_gia_thanh_chi_phi_chung.js
pm2 restart all
```

Copy **3 file**: `backend\routes\qlsx.js` · `backend\utils\kiem_gia_thanh_chi_phi_chung.js` · `frontend\js\module.qlsx.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.84`**).

**Migration:** `migration_v928.sql` (`-d QLNoiBo`) — nếu chưa chạy. Không có migration mới.

🔴 Khai xong, giá vốn trong kho vẫn là số cũ cho tới khi hàng đợi chạy (~8 giây) → muốn ngay thì **Ctrl + bấm 🔄 Nạp lại giá vốn ngay** một lần.

| Việc | Mong đợi |
|---|---|
| Mở hộp lần đầu | Chỉ hiện lệnh **trống** ĐVT, cột *ĐVT hiện tại* ghi **(trống)** |
| Bấm **Điền gợi ý theo tên** | Lệnh *"Bộ…"* điền **Bộ**, *"Áo…/Quần…"* điền **Cái**, tên lạ để trống; các dòng được điền tự tích |
| Sửa tay một ô rồi Lưu | Ghi đúng giá trị **vừa sửa**, không phải gợi ý |
| Dòng để trống ô chọn | **Không** được ghi, kể cả khi đã tích |
| Bấm Lưu khi chưa tích dòng nào | Báo *"Chưa có dòng nào…"*, không gọi máy chủ |
| Lưu xong mở lại hộp | Các lệnh vừa khai **biến khỏi** danh sách mặc định |
| Tích **Hiện cả lệnh ĐÃ khai** | Thấy lại chúng, cột *ĐVT hiện tại* ghi đúng giá trị vừa ghi |
| Lệnh vừa khai **Bộ** → mở bảng giá thành | Hết ⚠️ *"chưa khai"*; chi phí chung dùng bộ **Bộ** (6.000 + 2.000) |
| Máy chủ chưa chạy `migration_v928` | Báo đúng câu `sqlcmd … migration_v928.sql`, không lỗi tiếng Anh |
| Người chỉ có quyền **xem** lệnh | **Không thấy** nút |

#### 84.6 Giả định để anh bác

- 🔴 **Giá thành lệnh nào anh đổi sang Bộ sẽ TĂNG** (CFC 3.000 → 6.000, đóng gói 1.000 → 2.000) và kéo theo **báo cáo lãi/lỗ các tháng cũ**. Đây là sửa sai, nhưng số đã báo cáo sẽ lệch — muốn chỉ áp từ một mốc ngày thì nói, tôi chặn theo `NgayDat`.
- **Danh sách chặn TOP 500 lệnh mới nhất** mỗi lần đọc. Lệnh cũ hơn phải gõ tìm để với tới. Nếu anh muốn khai hết một lượt vài nghìn lệnh thì đây là việc khác — làm bằng SQL có sao lưu, không bằng màn hình.
- **Bộ từ khoá gợi ý** (áo, quần, váy, chân váy, yếm, mũ, nón, tất, khăn, đầm) là tôi liệt kê, **chưa đối chiếu danh mục sản phẩm thật** của MOYN. Thiếu từ nào anh bổ sung — nó nằm ở hằng `TU_CAI` trong `qlsx.js`.
- **QC tách Áo/Quần (v10.74)** đọc cột `DonViTinh` ⇒ lệnh cũ sau khi khai **Bộ** sẽ **bắt đầu tách QC**. Lệnh đang chạy dở mà đổi cách nhập liệu giữa chừng thì nói, tôi chặn theo trạng thái.
- Hộp này **không** đổi được ĐVT của lệnh đã khai nếu anh không tích *"Hiện cả lệnh ĐÃ khai"* — cố ý, tránh sửa nhầm lệnh đang chạy.
- **Chưa** rà chéo subagent cho v10.49 → v10.84.

---

### 85 🆕 v10.85 — Lệnh **không cắt ở nhà**: màu ở Ghi tiến độ lấy từ **Khai màu Tem nhãn**

> *"lệnh công đoạn giao gia công đóng gói luôn ghi tiến độ đến công đoạn kho nhập không ra màu và số lượng để nhập"* → *"phải có 2 lựa chọn cắt ở nhà hay không. nếu cắt ở nhà vẫn lấy sổ cắt. không cắt ở nhà thì lấy màu ở khai màu tem nhãn"* (Nguyen 11/12/2026)

#### 85.1 Nguyên nhân thật (grep trước khi sửa — `CLAUDE.md §5`)

**Không** phải lỗi của công đoạn Kho nhập. Trong **toàn bộ** chuỗi ghi tiến độ chỉ có **một** nguồn cho danh sách màu:

```
getCatMauList() → effectiveTienDoIds(…Cắt) → slCatTheoMauTuCay() → cây vải ĐÃ CẮT
```

Nuôi **May, QC, Đóng gói, Kho nhập, Giao/Nhận in thêu**. Không có sổ cắt ⇒ `[]` ⇒ lưới trống. Nhà gia công cắt hộ ⇒ **không bao giờ** có sổ cắt ⇒ trống vĩnh viễn.

Hai chỗ tôi đã kiểm và **loại**:

- `Nhận gia công (NGC)` ghi SL theo **từng nhà gia công**, không theo màu — không thay sổ cắt làm mốc được.
- v10.68 (kênh 3) **chỉ** bỏ `QC` + `DG`. **Cắt không bị bỏ** — luồng vẫn `Cắt → GC → NGC → Kho nhập`.

#### 85.2 🔴 Vì sao là **ô khai**, không phải suy tự động

Tôi định suy *"không có sổ cắt ⇒ lấy màu khai tay"*. Nguyen bác: **"có lệnh cắt ở nhà có lệnh không"**.

Suy kiểu đó thì lệnh **cắt ở nhà mà quên ghi sổ Cắt** cũng lọt vào nhánh kia, nhập kho ngon lành, và **mất luôn cái cảnh báo đang cứu người dùng**. Đúng luật v10.68: *thêm một lựa chọn = thêm **một cờ**, không ghi đè/không đoán*.

⇒ `migration_v929`: **`DonHangSanXuat.CatONha BIT NOT NULL DEFAULT 1`**.

| `CatONha` | Màu ở Ghi tiến độ | Trần "không vượt sổ cắt" |
|---|---|---|
| **1** — cắt ở nhà *(mặc định, mọi lệnh cũ)* | **sổ cắt**, y nguyên từ trước tới nay | áp như cũ |
| **0** — nhà gia công cắt | **`DonHangAnhMau`** (Tem nhãn › Thông tin sản phẩm) | **không có** — các ô mốc hiện “—” |

Chưa chạy migration ⇒ mã coi như **1** ⇒ **không lệnh nào đổi hành vi**.

#### 85.3 Dùng chung, một chỗ rẽ duy nhất

- Chỗ rẽ nằm ở **đúng một** biến trong `GET /orders/:maDH`; `getCatMauList` **không bị đụng**, nên mọi màn khác không biết gì.
- Màu khai tay đi qua **`anhMauLenh.anhMauCuaLenh()`** sẵn có, nắn về **đúng hình dạng** `getCatMauList` trả về ⇒ không phải sửa từng form (`§0.2`).
- Ghi cờ bằng **câu `UPDATE` riêng** như `ghiDonViTinhLenh` (v10.72) — thiếu cột thì chỉ mất ô đó, **lệnh vẫn ra được** (`§0.1-3`).
- 🔴 **Chặn trần**: `chanVuotSoCat` **return [] ngay** cho lệnh không cắt ở nhà, **trước** khi gọi `getCatMauList`. Bỏ dòng đó là màu khai tay có `SoLuong = 0` ⇒ **trần = 0** ⇒ chặn sạch mọi dòng ⇒ không nhập được gì. Bộ kiểm khoá cả vị trí của dòng này.
- Các ô mốc hiện **“—”**, **không** hiện số 0 — số 0 đọc như *"đã đo và bằng 0"*.

#### 85.4 Anh làm

```
sqlcmd -S . -E -d QLNoiBo -i database\migration_v929.sql
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_cat_o_nha.js
pm2 restart all
```

Copy **3 file**: `backend\routes\qlsx.js` · `backend\utils\kiem_cat_o_nha.js` *(file mới)* · `frontend\js\module.qlsx.js` — **cộng cả hai** `index.html` / `m.html` (`module.qlsx.js?v=`**`10.85`**) và `database\migration_v929.sql`.

Sau đó, với từng lệnh nhà gia công cắt hộ: **Sửa lệnh sản xuất → bỏ tích "Cắt ở nhà"**, rồi vào **Tem nhãn › Thông tin sản phẩm** khai danh sách màu (có nút **⤓ Chép màu từ vải**).

| Việc | Mong đợi |
|---|---|
| Mọi lệnh đang chạy, chưa đụng gì | **Không đổi một số nào** — vẫn lấy sổ cắt |
| Chưa chạy `migration_v929` | Ô "Cắt ở nhà" hiện nhưng **khoá**, báo đúng tên file; lệnh vẫn ra, vẫn ghi tiến độ |
| Lệnh mới, Ra lệnh SX | Ô **đã tích sẵn** "Cắt ở nhà" |
| Bỏ tích + đã khai màu ở Tem nhãn | Kho nhập **hiện đủ màu**, nhập được; ô "SL từ Cắt" / "Còn lại" là **“—”**; có băng vàng nói rõ nguồn |
| Bỏ tích nhưng **chưa khai màu** | Lưới trống + chỉ dẫn mở Tem nhãn khai màu (không phải dòng "chưa ghi nhận Cắt" khó hiểu) |
| Lệnh không cắt ở nhà, gõ số lớn bất kỳ | **Không bị chặn** "vượt sổ cắt" (không có sổ cắt để vượt) |
| Tích lại "Cắt ở nhà" | Quay về sổ cắt ngay, không mất dữ liệu đã nhập |
| Lệnh **cắt ở nhà** mà quên ghi Cắt | Vẫn báo "Chưa ghi nhận Cắt" như cũ — **cố ý giữ** |

#### 85.5 Giả định để anh bác

- 🔴 **Giá thành**: lệnh không cắt ở nhà có `slCat = 0` ⇒ **dòng "Giá thành 1 SP" theo sổ cắt (v10.76) sẽ rỗng**, bảng lùi về dòng **giá vốn** chia theo QC/nhập kho. Với hàng gia công trọn gói thì chia theo nhập kho có lẽ mới đúng — nhưng nếu anh muốn dòng chính vẫn có số, phải chốt mẫu số khác cho nhóm lệnh này.
- **Cờ đặt ở LỆNH, không ở nhà gia công.** Một lệnh chia đôi — phần cắt ở nhà, phần giao cắt — thì cờ này không diễn tả được. Nếu có thật thì nói, hướng xử lý khác hẳn.
- **Công đoạn Cắt vẫn hiện** cho lệnh không cắt ở nhà (tôi **không** đụng `tinhNextStage` — anh dặn luồng giữ như cũ). Người dùng cứ bấm qua. Muốn ẩn luôn thì nói.
- **Màu khai tay không có SL** nên mọi mốc đối chiếu ở May/QC/Đóng gói của nhóm lệnh này cũng mất — không riêng Kho nhập. Đổi lại là nhập được; trước đây không nhập được gì.
- **Chưa** rà chéo subagent cho v10.49 → v10.85.

---

### 86 🆕 v10.86 — **Kỹ thuật: Cắt ở nhà / Giao gia công** → giao gia công thì nhảy **thẳng Kho nhập**

> *"công đoạn kỹ thuật: 2 ô tích cắt ở nhà hay giao gia công. nếu cắt ở nhà thì theo luồng hiện tại chuyển sang cắt. nếu giao gia công thì chọn nhà gia công và sang đoạn kho nhập luôn, khi đó kho nhập lấy số lượng màu khai tay ở tem nhãn."* (Nguyen 11/12/2026)

**Đây là sửa đúng vấn đề gốc của §85.** §85 mới chỉ đổi *nguồn màu*; lệnh vẫn phải lội qua Cắt → GC → NGC rồi mới tới Kho nhập, mà mấy bước đó không có việc gì để ghi.

#### 86.1 Luồng

> Nguyen chốt lại đường đi 11/12/2026: *"kỹ thuật tích giao gia công theo luồng chỉ định vải, xuất vải, giao gia công chọn nhà gia công **như cũ**, khi đó từ giao gia công đến kho nhập luôn."*

```
Kỹ thuật ─ "Cắt ở nhà"     → Cắt → Giao gia công → Nhận GC → May → QC → Đóng gói → Kho nhập  (như cũ)
         └ "Giao gia công" → ───────→ Giao gia công ──────────────────────────────→ Kho nhập
                              (chỉ định vải · xuất vải vẫn làm bình thường — màn riêng)
```

Bỏ qua: `CAT · NGC · MAY · QC · DG · GIT · NIT`.
🔴 **`GC` (Giao gia công) KHÔNG bỏ** — đó là nơi chọn nhà gia công; bỏ nó là mất công nợ gia công của lệnh. `KT` (nơi khai) và `KN` (đích) cũng không bỏ.

#### 86.2 Dùng lại, không đẻ thêm

- **Cờ**: `DonHangSanXuat.CatONha` của §85 (`migration_v929`) — **không migration mới**. Một cờ, hai hệ quả cùng lý do: (1) bỏ qua công đoạn làm-tại-xưởng, (2) màu ở Kho nhập lấy từ khai tay.
- **Nhà gia công** (v10.87): ô chọn nhà hiện **ngay tại Kỹ thuật** khi chọn "Giao gia công", **và** vẫn ở công đoạn 'GC' như cũ. Đây **không** phải hai chỗ khai: cùng `renderNhaGiaCongChiTietBox`, cùng bảng `DonHangChiTietNhaGiaCong` — khai bên nào mở bên kia cũng thấy y nguyên.

  🔴 **Lỗi v10.86 đã vá**: bản đó gỡ ô chọn nhà khỏi Kỹ thuật nhưng **quên sửa dòng hướng dẫn ngay cạnh**, nó vẫn hứa *"Chọn nhà gia công ngay dưới đây"*. Nguyen báo *"không hiện ra nhà gia công để chọn"* — chữ nói một đằng, màn hình làm một nẻo. Bộ kiểm nay khoá **cả hai đầu của lời hứa**: có câu hứa thì phải có khối đó thật.
- Danh sách công đoạn bị bỏ qua gom thành **một hằng có tên** `CONG_DOAN_LAM_TAI_XUONG` — thêm/bớt sau này sửa đúng một dòng.
- Khác **kênh 3** (v10.68): kênh 3 **vẫn cắt ở nhà** rồi mới giao, nên vẫn đi qua Cắt/GC/NGC. Hai thứ khác nhau, **không gộp**.

🔴 **Một bẫy đã chặn**: `order` được đọc ở **đầu** route `POST /tiendo`, còn `tinhNextStage()` chạy ở **cuối**. Ghi cờ xong mà không làm tươi `order.CatONha` thì lần Gửi đó lệnh vẫn nhảy theo luồng cũ (kẹt ở Cắt), phải Gửi lần hai mới đúng. Bộ kiểm khoá dòng làm tươi này.

#### 86.3 Anh làm

```
node --check backend\routes\qlsx.js
node --check frontend\js\module.qlsx.js
node backend\utils\kiem_cat_o_nha.js
pm2 restart all
```

Copy **6 file**: `backend\routes\qlsx.js` · `backend\routes\congno.js` · `backend\utils\luongGiaCongInThe.js` · `backend\utils\khoNhapHieuLuc.js` *(file mới)* · `backend\utils\kiem_cat_o_nha.js` · `frontend\js\module.qlsx.js` — **cộng cả hai** `index.html` / `m.html` (`?v=`**`10.86`**). **Không migration mới** (`v929` anh đã chạy).

🔴 `luongGiaCongInThe.js` và `congno.js` là **file tiền**. Copy xong chạy bộ kiểm **trước** khi mở bảng lương, và mở **Sổ công nợ nhà gia công** đối chiếu một nhà quen thuộc xem số có đổi không — **không được đổi** với lệnh cắt ở nhà.

| Việc | Mong đợi |
|---|---|
| Lệnh đang chạy, không đụng gì | **Không đổi gì** — mặc định "Cắt ở nhà" |
| Kỹ thuật → chọn "Cắt ở nhà" → Gửi | Sang **Cắt**, y như trước |
| Kỹ thuật → chọn "Giao gia công" → Gửi | Sang **Giao gia công** (bỏ Cắt) — chọn nhà gia công ở đó **như cũ** |
| Ở Giao gia công bấm Gửi | Lệnh sang **thẳng Kho nhập** (bỏ Nhận GC / May / QC / Đóng gói) |
| Chỉ định vải · xuất vải | **Không đổi** — vẫn làm bình thường trước khi giao |
| Kho nhập của lệnh đó | Hiện màu **khai tay ở Tem nhãn**, băng vàng nói rõ nguồn, ô mốc "—" |
| Chưa khai màu ở Tem nhãn | Lưới trống + chỉ dẫn mở Tem nhãn khai màu |
| Chọn nhầm, quay lại Kỹ thuật chọn "Cắt ở nhà" | Luồng cũ trở lại, không mất dữ liệu đã nhập |
| Công nợ / đơn giá gia công | **Không đổi** — vẫn đọc `DonHangChiTietNhaGiaCong` |

#### 86.5 💰 v10.86a — Tiền gia công của lệnh trọn gói tính theo **SL nhập kho**

> *"nếu chọn giao gia công thì lương gia công ở lệnh này sẽ lấy SL nhập kho để tính. đơn giá vẫn ở bảng đơn giá gia công, vì giao cả cuộn vải nên chưa biết số lượng chính xác bao nhiêu, tính tiền gia công theo số lượng nhập kho."* (Nguyen 11/12/2026)

**Hai chỗ chặn, không phải một** — bỏ sót chỗ nào cũng ra 0 đồng:

| # | Chặn ở đâu | Vì sao lệnh trọn gói chết |
|---|---|---|
| 1 | `ThanhTien = ct.SoLuongNhan × DonGia`, `WHERE SoLuongNhan > 0` | `SoLuongNhan` chỉ nhập ở **Nhận gia công** — lệnh này bỏ qua NGC |
| 2 | `APPLY_NGAY_QC` = **CROSS APPLY + HAVING COUNT(\*) > 0** | loại thẳng lệnh **chưa qua QC** khỏi *cả* bảng lương *lẫn* công nợ — lệnh này không có QC ⇒ **biến mất hẳn**, không chỉ bằng 0 |

**Luật mới (Nguyen chốt `1a` + `2e`):**

- **SL tính tiền**: lệnh có **một** dòng giao gia công ⇒ dòng đó lấy **trọn** SL nhập kho. **Nhiều** dòng ⇒ **chia theo tỷ lệ SL giao**. Tổng SL giao = 0 mà nhiều dòng ⇒ **trả 0, không chia bừa** (thà thiếu tiền và thấy ngay).
- **Kỳ lương**: không có ngày QC ⇒ **ngày nhập kho CUỐI CÙNG** của lệnh. Tiền dồn một cục vào tháng lệnh nhập xong.
- **Đơn giá**: **không đổi** — vẫn `DonHangHangMucGiaCong.DonGia`, fallback `HangMucGiaCong.DonGiaMacDinh`, vẫn ưu tiên theo dải size 3 bước.

**File mới `backend/utils/khoNhapHieuLuc.js`** — luật *"đợt nhập kho nào được tính"* (cộng dồn các đợt `CongDonKN = 1` + một đợt cũ mới nhất) trước nay có **hai** bản chép tay trong `qlsx.js`; nay cần nơi **thứ ba** đọc nó, mà nơi đó là **tiền** ⇒ tách ra util, `slKhoNhapTheoDon()` gọi lại chuỗi **y nguyên từng ký tự** nên con số trên danh sách lệnh SX **không đổi**.

🔴 **Lệnh cắt ở nhà đi đúng nhánh cũ, từng ký tự** — kể cả không bọc `ROUND` vào biểu thức tiền (bài học *"làm tròn nghìn rò vào phiếu lương"*). Thiếu cột `CatONha` hoặc thiếu công đoạn Kho nhập ⇒ **tắt hẳn** nhánh mới, câu SQL trở về y như cũ.

#### 86.4 Giả định để anh bác

- 🔴 **"Kho nhập lấy SỐ LƯỢNG màu khai tay"** — `DonHangAnhMau` **không có cột số lượng**, chỉ có màu + ảnh + thứ tự. Nên hiện tại Kho nhập ra **đúng danh sách màu**, còn **số lượng gõ tay**, không có mốc đối chiếu. Muốn có mốc thì phải thêm ô **SL theo màu** ở Tem nhãn › Thông tin sản phẩm (`migration_v930`) — nói một tiếng là tôi làm.
- **In thêu (GIT/NIT) cũng bị bỏ qua.** Nếu lệnh giao gia công mà mình vẫn tự đi in thêu thì bỏ `'GIT','NIT'` khỏi `CONG_DOAN_LAM_TAI_XUONG` — một dòng.
- **Giá thành**: lệnh này không có sổ cắt, không có QC ⇒ dòng giá thành theo sổ cắt (v10.76) rỗng; giá vốn chia theo **nhập kho**. Chi phí may/gia công phải vào qua **đơn giá gia công**, không qua bảng lương công đoạn.
- **Lương**: không có May/QC/Đóng gói ⇒ lệnh này **không sinh lương công đoạn** cho thợ nhà. Đúng với thực tế, nhưng nếu có lệnh chia đôi (một phần nhà làm) thì cờ này diễn tả không được.
- **Cờ `DaGiaoGiaCong` KHÔNG bị ép lên 1** (bài học v10.68). Nếu anh muốn lệnh loại này hiện trong tab "Đơn giá gia công" / công nợ gia công lọc theo cờ đó, phải OR thêm **lúc đọc** — nói thì tôi thêm.
- **Chưa** rà chéo subagent cho v10.49 → v10.86.

---

### 88 🆕 v10.88 — **PCCC: giám sát & cảnh báo cháy/khói qua camera IP (AI)**

> Nguyen 13/12/2026 đặt bài đầy đủ 4 phần (CSDL · worker Python · backend · giao diện) + PM2.

#### 88.1 🔴 Bốn chỗ yêu cầu KHÔNG khớp kiến trúc thật — đã làm theo kiến trúc thật

| Anh viết | Thực tế | Tôi làm |
|---|---|---|
| Socket.io `io.emit('pccc_emergency')` | **Không có Socket.io.** Realtime là SSE qua `chatBus.guiToi()` ↔ `ChatNoiBo.nghe()`; dự án cố ý chọn SSE (`chatBus.js:5`) và cấm mở EventSource thứ hai (`module.zalo.js:41`) | Sự kiện vẫn tên `pccc_emergency`, đi qua SSE sẵn có; người **không online** nhận **Web Push** (đúng danh sách `khongOnline` chatBus trả) |
| `public/uploads/alerts/` | `/uploads` **công khai** (`server.js:154`, CLAUDE.md §3). Ảnh hiện trường xưởng là dữ liệu nội bộ | `backend/pccc_alerts/`, phục vụ qua `GET /api/pccc/alerts/:id/anh` **có đăng nhập**; Telegram nhận **file multipart** nên không cần URL công khai; `.gitignore` chặn |
| `migrations/pccc_init.sql`, `routes/pccc.js`, `app.js`, `pccc.html` | `database/migration_vNNN.sql` có gác, `backend/routes/`, `backend/server.js`, module JS một trang | `migration_v930.sql`, `backend/routes/pccc.js`, `frontend/js/module.pccc.js` — mục menu **PCCC**, 3 tab `camera · lichsu · cauhinh` (key = `MaChucNang`) |
| "gọi hàm Zalo sẵn có nhắn cho danh sách quản lý" | Zalo cá nhân gửi **từ phiên của một user** tới **threadId**; **chưa có** khái niệm danh sách quản lý | `CauHinh` khoá `PCCC` (JSON): user gửi + danh sách thread nhận; tab **Kênh báo** để khai. Không khai ⇒ bỏ qua êm |

Hai điều phải biết thêm: máy chủ **không có ffmpeg**, Node không đọc RTSP được ⇒ **snapshot do worker chụp mỗi 30 s**, Node chỉ phục vụ file mới nhất (kèm tuổi ảnh). Và **không có model cháy/khói kèm sẵn** — ultralytics không có model PCCC chính thức; anh đặt `.pt` vào, worker **từ chối chạy** nếu thiếu (tôi không bịa link tải).

#### 88.2 Luồng

```
camera RTSP ─► fire_worker.py ─ YOLO ─ lọc (IgnoreZones · 4 khung liên tiếp · cooldown 60s)
                   │ ghi backend\pccc_alerts\alert_<cam>_<ts>.jpg (khung đỏ + nhãn)
                   └► POST /api/pccc/alert  (x-internal-key)
                            │ INSERT CanhBaoChay → trả 202 NGAY
                            └► pcccThongBao.phatTatCa — 4 kênh SONG SONG, kênh hỏng không chặn kênh khác
                                 ├ SSE 'pccc_emergency' → popup đỏ toàn màn + còi (WebAudio) trên mọi máy đang mở
                                 ├ Web Push → người không online
                                 ├ Telegram sendPhoto (multipart từ đĩa)
                                 └ Zalo cá nhân guiTin(uid, threadId, …, ảnh)
```

Xác nhận (`PUT /alerts/:id/confirm` — cháy thật / báo giả) phát `pccc_da_xac_nhan` ⇒ **mọi máy tắt popup**. Người vào muộn: lúc tải trang hỏi `/alerts/moi` (chưa xác nhận trong 24 h) nên vẫn thấy.

#### 88.3 Dùng chung, không đẻ thêm

- SSE: `chatBus` · Push: `webpush.guiPush` · Zalo: `zaloCaNhan.guiTin` · cấu hình: bảng `CauHinh` (khuôn `AI_AUDIT`) · quyền: `Modules`/`ChucNang` (khuôn `HOPDONG` v893) · mount: fail-soft như `zalocanhan`.
- Telegram: `fetch` + `FormData` + `Blob` **có sẵn của Node 18** — **không thêm thư viện** nào vào `package.json`.
- Worker đọc **cùng `backend\.env`** với Node (`DB_*`) — không có cấu hình CSDL thứ hai.
- Còi: sinh bằng WebAudio (oscillator quét 450–1150 Hz) — không file âm thanh, không bản quyền. Trình duyệt chặn autoplay ⇒ mở `AudioContext` ở cú bấm đầu tiên trên trang; vẫn bị chặn ⇒ popup hiện nút **🔊 Bật còi** to.

#### 88.4 Anh làm — theo đúng thứ tự

**1. CSDL**
```
sqlcmd -S . -E -d QLNoiBo -i database\migration_v930.sql
```

**2. `backend\.env`** — gõ thẳng trên máy chủ (CLAUDE.md §3), mẫu ở `.env.example` cuối file:
```
PCCC_INTERNAL_KEY=<node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
TELEGRAM_BOT_TOKEN=…        TELEGRAM_PCCC_GROUP_ID=-100…
PCCC_MODEL=services/fire_detector/models/fire_smoke.pt
PCCC_OPENVINO=1
```

**3. Node** — copy: `backend\routes\pccc.js` · `backend\utils\pcccThongBao.js` · `backend\utils\pcccCauHinh.js` · `backend\utils\kiem_pccc.js` · `backend\server.js` · `backend\.env.example` · `frontend\js\module.pccc.js` · `frontend\js\app.js` · `frontend\index.html` + `frontend\m.html` (`module.pccc.js?v=10.88`, `app.js?v=10.88`) · `.gitignore` · `ecosystem.config.js` · thư mục `services\fire_detector\`.
```
node --check backend\routes\pccc.js
node --check backend\utils\pcccThongBao.js
node --check backend\utils\pcccCauHinh.js
node --check backend\server.js
node --check frontend\js\module.pccc.js
node --check frontend\js\app.js
node backend\utils\kiem_pccc.js
```

**4. Python — một lệnh, KHÔNG phải chạy worker tay** *(v10.88a, Nguyen 13/12: "không cần chạy worker được không, chạy luôn pm2")*
```
cd D:\QLSX\services\fire_detector  &&  setup.cmd
```
`setup.cmd` kiểm bản Python, tạo `.venv`, cài thư viện, liệt kê ODBC Driver đang có. **PM2 không làm thay được bước này** — nó chỉ *chạy* `python.exe`, không tạo venv, không cài thư viện. Xong thì đặt file model `.pt`.

🔴 **Không còn phải chạy worker tay.** Từ v10.88a worker **không tự thoát** khi thiếu điều kiện (trước đây `SystemExit` ⇒ PM2 restart 50 vòng ⇒ lỗi chôn trong log): nó **sống, ghi lý do vào nhịp tim, thử lại mỗi 30 s**, và màn **PCCC › Camera hiện thẳng dòng lý do** (thiếu model / sai ODBC / thiếu khoá / không nối được SQL). Sửa xong worker tự nhận, **không cần `pm2 restart`**.

**5. PM2** — lần đầu dùng `ecosystem.config.js`: `pm2 delete <tên app Node cũ>` trước, rồi
```
cd D:\QLSX  &&  pm2 start ecosystem.config.js  &&  pm2 save
```

**6. Trong phần mềm**: Quản lý User › Phân quyền → tick **PCCC** cho nhóm cần → **PCCC › Camera** thêm camera (RTSP sub-stream) → đợi snapshot → **🖼️ Vùng loại trừ** khoanh bàn là / cửa sổ → **PCCC › Kênh báo** chọn user gửi Zalo + thread nhận → **📨 Gửi thử**.

| Việc | Mong đợi |
|---|---|
| Chưa chạy `migration_v930` | Màn PCCC báo đúng tên file; phần mềm khác không ảnh hưởng |
| Thiếu `PCCC_INTERNAL_KEY` (hoặc < 16 ký tự) | Webhook trả 401; màn PCCC: **● Worker đang chạy nhưng CHƯA giám sát được** + đúng dòng lý do |
| Thiếu model `.pt` / sai ODBC / không nối được SQL | Y như trên — lý do hiện **trên giao diện**, không phải đi đọc `pm2 logs`. Đặt model vào rồi **đợi ≤ 30 s** là tự chạy, không restart |
| Chưa chạy `setup.cmd` (không có `.venv`) | PM2 không spawn được python ⇒ **● Worker KHÔNG chạy** (không có nhịp tim) ⇒ xem `pm2 logs pccc-worker` |
| Camera bật, worker chạy | Cột *Kết nối* ● nối; sau ≤ 30 s có ảnh ở **Vùng loại trừ** |
| Đốt giấy thử trước camera (ngoài vùng loại trừ) | ≤ ~2 s: popup đỏ + còi trên mọi máy đang mở; Telegram nhận ảnh có khung đỏ; Zalo nhận (nếu khai) |
| Cùng camera cháy tiếp trong 60 s | **Không** báo lại (cooldown) |
| Lửa trong vùng loại trừ | **Không** báo |
| Bấm **✅ Đã xử lý** trên một máy | Popup tắt trên **mọi** máy; Lịch sử ghi người + giờ |
| Mở app sau khi đã có cảnh báo chưa xác nhận | Popup vẫn hiện (≤ 24 h) |
| Trình duyệt chặn âm thanh | Popup hiện nút **🔊 Bật còi** |
| Xoá camera đã có cảnh báo | Từ chối (409) — chỉ Tắt |

#### 88.6 🔄 v10.90 — **BỎ TIẾN TRÌNH PYTHON. Giám sát chạy trong chính Node** + quét mạng + thêm từ đầu ghi

> *"đổi từ worker sang pm2 để không phải chạy thêm dịch vụ nữa được không"* · *"camera có thể quét trong mạng nội bộ để thêm hoặc kết nối với đầu ghi"* · *"hkvision, ez"* → *"chủ yếu hkvision"* → *"đầu ghi hkvision"* (Nguyen 13/12/2026)

**`pm2 ls` nay còn ĐÚNG MỘT dòng** (`qlnoibo`). App `pccc-worker` đã bỏ khỏi `ecosystem.config.js`.

**Chỗ chặn và cách gỡ.** Node **không giải mã được H.264** (không ffmpeg/opencv) — đó là lý do duy nhất từng phải có Python. Nhưng Hikvision/EZVIZ có đường thứ hai: **ảnh JPEG qua HTTP (ISAPI)**, mà JPEG thì **`sharp`** (đã có sẵn trong `package.json`) đọc được.

```
Luồng phụ (worker_threads)          Luồng chính (Node)
  ảnh JPEG qua HTTP + digest   →
  sharp giải mã → letterbox
  ONNX Runtime (YOLO)
  lọc vùng loại trừ · 4 khung
  liên tiếp · cooldown 60s
  vẽ khung đỏ, ghi file ảnh    →  ghi CanhBaoChay + bắn 4 kênh (SSE/Push/Telegram/Zalo)
                               ←  đẩy danh sách camera (5 phút/lần, hoặc NGAY khi sửa camera)
```

🔴 Suy luận đặt ở **luồng phụ** vì YOLO 640×640 mất 100–300 ms — để luồng chính là chat SSE, phiên Zalo, bảng lương đứng hình theo. 🔴 Luồng phụ **không đụng SQL** ⇒ bỏ luôn `pyodbc` + **ODBC Driver** (đúng thứ đã làm anh vấp hôm 11/12).

| | Trước (v10.88) | Nay (v10.90) |
|---|---|---|
| Tiến trình | Node + Python | **chỉ Node** |
| Cài đặt | venv + pip ~500MB + ODBC 17 | `npm install onnxruntime-node` |
| Model | `.pt` | **`.onnx`** (`yolo export … format=onnx`) |
| Nguồn hình | RTSP | **HTTP/ISAPI JPEG** |

**Ba việc mới trên màn PCCC › Camera**

- **📼 Thêm từ đầu ghi** — khai *một lần* IP + tài khoản + số kênh ⇒ dựng link từng kênh theo mẫu hãng, **thử thật từng kênh** (RTSP `OPTIONS`+`DESCRIBE` kèm digest auth, viết bằng `net`+`crypto`, **không thư viện**), chỉ lưu kênh có luồng. Phân biệt được *sai mật khẩu* (401) / *sai kênh* (404) / *không mở cổng*.
- **🔍 Quét mạng nội bộ** — ONVIF WS-Discovery (UDP multicast, `dgram`) + quét cổng 554 cả dải. Thiết bị tự khai hãng/model. 🔴 **Chỉ dải RFC1918** (10.x · 172.16–31.x · 192.168.x) — chặn ngay trong util, không cho biến máy chủ thành công cụ dò quét.
- **🔌 Thử kết nối** trong form camera — báo riêng hai dòng: RTSP và **ảnh HTTP**. Ảnh HTTP mới là thứ bộ nhận dạng dùng; không có nó thì camera đó **không giám sát được**, màn hình nói thẳng.

Số kênh **suy từ chính link RTSP** đã khai (`/Streaming/Channels/302` → kênh 3 → ảnh `/ISAPI/Streaming/channels/302/picture`) — một chỗ khai, không hỏi hai lần. Đường dẫn ảnh **dò lần lượt vài mẫu rồi nhớ theo camera** (RAM, không đẻ cột) vì Hikvision và EZVIZ chung firmware nhưng khác đường dẫn tuỳ đời máy.

**Anh làm thêm** (ngoài §88.4):
```
cd D:\QLSX\backend  &&  npm install onnxruntime-node
yolo export model=fire_smoke.pt format=onnx opset=12 imgsz=640    (chạy ở đâu cũng được, chỉ cần file .onnx)
pm2 delete pccc-worker        (nếu đã từng chạy bản 2 app)
pm2 restart qlnoibo
```
`.env`: đổi `PCCC_MODEL` sang đuôi **`.onnx`**. Các biến `PCCC_FPS/CONSECUTIVE/COOLDOWN/SNAPSHOT_SEC/IMGSZ/FIRE_CLASSES/SMOKE_CLASSES` giữ nguyên ý nghĩa. `PCCC_OPENVINO` **không còn tác dụng**.

Copy thêm: `backend\utils\pcccGiamSat.js` · `pcccGiamSat.worker.js` · `pcccYolo.js` · `pcccAnhCamera.js` · `pcccQuetMang.js` *(5 file mới)* · `backend\server.js` · `backend\routes\pccc.js` · `backend\.env.example` · `ecosystem.config.js` · `frontend\js\module.pccc.js` + hai HTML (`?v=`**`10.90`**).

| Việc | Mong đợi |
|---|---|
| `pm2 ls` | **1 dòng** `qlnoibo` |
| Chưa `npm install onnxruntime-node` | Màn PCCC: *"Chưa cài onnxruntime-node. Chạy: cd backend && npm install onnxruntime-node"*; ERP chạy bình thường |
| Model vẫn là `.pt` | Màn PCCC báo không thấy `.onnx` + **câu lệnh xuất** |
| Cài xong, đặt `.onnx` | **≤ 30 giây tự chạy**, không cần `pm2 restart` |
| Thêm từ đầu ghi 8 kênh, 6 kênh đang cắm | Thử xong báo **6/8**; lưu 6, liệt kê 2 kênh hỏng kèm lý do |
| Bấm 🔍 Quét | ~5–15 s, ra IP + hãng/model do ONVIF khai; bấm **Dùng IP này →** nhảy sang hộp đầu ghi điền sẵn |
| Camera EZVIZ khoá cloud | 🔌 Thử kết nối: RTSP có thể OK nhưng **Ảnh HTTP ✗** ⇒ cảnh báo camera đó không giám sát được |
| Sửa/bật/tắt camera | Giám sát nhận **ngay**, không đợi 5 phút |
| Đang giám sát, mở chat / bảng lương | **Không giật** (suy luận ở luồng phụ) |

**Giả định mới để anh bác**
- 🔴 **`onnxruntime-node` chưa thử trên máy anh.** Có bản biên dịch sẵn win32-x64 nên *thường* không cần Visual Studio, nhưng đây là **rủi ro chưa kiểm**. Hỏng thì màn PCCC báo rõ và ERP vẫn chạy; đường lùi là quay lại worker Python (file vẫn còn trong `services\fire_detector\`).
- **Cố ý KHÔNG thêm `onnxruntime-node` vào `package.json`** — nạp lười như `zca-js`/`web-push`, để `npm install` của người khác không kéo thêm ~300 MB.
- **Camera không có ISAPI/HTTP snapshot thì không dùng được** phương án này. Hikvision/EZVIZ chủ yếu có; hãng lạ phải kiểm bằng 🔌 Thử kết nối trước khi tin.
- **ONNX Runtime bị ghim 2 luồng** (`intraOpNumThreads`) để không ăn hết lõi của SQL Server. Nhiều camera mà chậm thì nới ở `pcccYolo.js` — nhưng nới là tranh lõi với CSDL.
- **Mật khẩu camera nằm trong `CameraPCCC.RtspUrl` dạng chữ thường** trong CSDL (đúng như đề bài gốc). Màn hình đã che `//***@`, nhưng ai đọc được bảng là đọc được mật khẩu. Muốn mã hoá như phiên Zalo thì nói — phải thêm khoá trong `.env` và một lớp giải mã.

#### 88.5 Giả định để anh bác

- 🔴 **Model**: tôi giả định anh có/ tìm được model YOLO lớp `fire`/`smoke`. Chất lượng báo giả/bỏ sót **phụ thuộc hoàn toàn** vào model — IR ban đêm chỉ tốt nếu model được huấn luyện bằng ảnh IR. Mã chỉ làm được: đưa về 3 kênh, ngưỡng riêng từng camera, vùng loại trừ, 4 khung liên tiếp. Báo giả nhiều ⇒ huấn luyện lại bằng ảnh xưởng mình (các dòng **"Báo giả"** trong lịch sử chính là dữ liệu đó).
- **CPU**: 2.5 fps × N camera trên CPU Intel với OpenVINO, imgsz 640 — ước 1 lõi/camera. Quá 4 camera trên máy chủ đang chạy SQL + Node thì nên để worker ở máy khác (chỉ cần đổi `PCCC_WEBHOOK_URL` + mở cổng `PORT` nội bộ).
- **PM2 trên Windows không gửi SIGINT cho Python** — worker có `kill_timeout 8 s`; restart có thể để rớt ~1 giây khung hình, không mất cảnh báo đang phát (đã POST xong).
- **Popup cháy phát cho mọi user active** không theo quyền module — cố ý. Quyền `PCCC` chỉ gate trang quản lý.
- **Telegram timeout 20 s**, Node trả 202 cho worker **trước** nên worker không chờ. Zalo gửi tuần tự từng thread (zca-js không thích song song).
- `/api/pccc` **không** mở ra `PUBLIC_PORT` — worker gọi `127.0.0.1:PORT`. Worker ở máy khác thì phải mở cổng nội bộ, **không** đưa qua cổng công khai.
- **Chưa** rà chéo subagent; chưa chạy thật với camera (tôi không có RTSP để thử). Bộ kiểm chỉ kiểm tĩnh + `require` được.

---

### 67.7 Giả định
- `gpt-5.1` là **suy đoán** của tôi, chưa xác minh — bấm 🔄 lấy tên thật từ tài khoản OpenAI của anh.
- Bong bóng gọi `GET /cauhinh` **một lần mỗi lần tải trang** cho mọi người đã đăng nhập (để biết có quyền không). Nhẹ, nhưng là một request thêm; muốn bỏ thì phải đưa cờ quyền vào `/api/auth/session` — động vào file dùng chung nên tôi không tự làm.
- Bong bóng **không** có thông báo đẩy / badge như chat: nó chỉ trả lời khi được hỏi.
- v10.61 + v10.61a + v10.62 **vẫn chưa rà chéo subagent**.

---

### 64.5 Giả định của tôi (anh bác nếu sai)
- Script **chỉ đọc, không xoá gì**. Tôi không tự động dọn: xoá nhầm một bản `.bak` là mất đường lùi của CSDL, xoá nhầm trong `uploads` là mất ảnh đang dùng.
- Chưa thêm **cảnh báo sớm** (còn dưới X GB thì réo lên ở màn hình). Cần thì nói — chỗ hợp lý là màn Sao lưu hoặc chuông thông báo.
- Chưa đụng các chỗ ghi file khác (Zalo, xuất Excel, PDF) — hàm dịch đã sẵn, gắn thêm là một dòng mỗi chỗ. Làm khi rà chéo.

---

### 63.4 Giả định của tôi (anh bác nếu sai)
- Sửa ở màn in **không** ghi ngược vào Thẻ kho. Nếu anh muốn có thêm ô tích "Ghi luôn vào Thẻ kho" thì nói — tôi để ngoài vì sửa mã vạch rồi ghi thẳng vào kho là đường dễ tạo mã trùng nhất.
- Mã hàng **chưa khai màu** trong Thẻ kho thì không có dòng nào để nhập số tem. Cảnh báo đã nói rõ; cần thì thêm đường "in một loại tem chung không tên màu".
- Danh sách mã hàng mặc định **60 dòng mới nhất**, sắp theo mã hàng mới nhất trước.
- Thu hồi **không** kiểm mã đó đã in tem hay đã bán hay chưa — chỉ cảnh báo. Muốn chặn hẳn khi đã có phát sinh thì nói.
- Chưa rà chéo subagent cho v10.57.

---

### 62.5 Giả định của tôi (anh bác nếu sai)
- Thẻ kho tạo ở đây **tồn 0**, chỉ là khai mã hàng. Số lượng vào kho vẫn qua phiếu nhập.
- **Chưa** tạo sẵn các dòng màu trong `TheKhoChiTietMau` (route có nhận `colors` nhưng tôi chưa dùng — cần xem kỹ dạng tham số trước khi truyền). Phiếu nhập kho vẫn tự tạo dòng màu như cũ.
- ĐVT mặc định **Cái / Ri, tỷ lệ 1** — sửa được trong hộp. Nếu công ty luôn dùng một tỷ lệ khác thì nói, tôi đổi mặc định.
- Chưa rà chéo subagent cho v10.56.

---

### 61.4 Việc rút ra cho các bản sau
Mọi chức năng mới phụ thuộc migration đều phải **dò cột trước khi ghi**, không chỉ ghi vào tài liệu "nhớ chạy migration". Bộ kiểm `kiem_anh_mau_lenh.js` nay có mục **4d** bắt đúng chuyện này; các bản sau cứ theo mẫu đó.

---

### 54.6 Giả định của tôi (anh bác nếu sai)
- **Năm SX = năm của `NgayDat` trên lệnh**, sửa được trước khi in. Lệnh đặt cuối năm mà sản xuất sang năm sau phải sửa tay.
- Tem đặt ở **QLSX** (không phải Thẻ kho) vì mọi dữ liệu đều từ lệnh sản xuất.
- Giá bán lấy từ **`TheKhoHangHoa.GiaBan`** theo mã SP; mã chưa có thẻ kho thì giá trống và báo rõ — **không tự tạo thẻ kho** (tạo mã hàng là việc của Thẻ kho / Nhập kho).
- Tên + địa chỉ công ty trên tem là **chữ tĩnh trong mẫu** (sửa trong trình thiết kế), chưa đưa vào bảng cấu hình.
- Chưa làm: in qua **máy in tem mạng** (TSPL/ZPL) như tem cây vải — bản này in qua trình duyệt / AirPrint.

---

## 68. 🆕 v10.91 — CỘT "CÔNG ĐOẠN" Ở DANH SÁCH LỆNH SX: ĐỔI CHỮ BADGE CÒN PHẢI CẮT (Nguyen 15/12/2026, **không có migration**)

Nguyen: *"ở danh sách lệnh sx cột công đoạn không còn hiển thị cắt bn sơ đồ mà ghi là có mấy sơ đồ cần cắt"*.

### 68.1 Vì sao

Chữ cũ **"✂️ Còn cắt 3/5 sơ đồ"** đọc được theo **hai nghĩa ngược nhau**: "còn 3 chưa cắt" hay "đã cắt 3 trong 5".
Tổ Cắt nhìn vào không chắc còn bao nhiêu việc. Chữ mới nói thẳng: **"✂️ Có 3 sơ đồ cần cắt"**.

### 68.2 Đã sửa gì

| File | Sửa |
|---|---|
| `frontend/js/module.qlsx.js` (~dòng 1308) | Badge ở cột Công đoạn: `Còn cắt ${SoSoDoConLai}/${SoSoDo} sơ đồ` → `Có ${SoSoDoConLai} sơ đồ cần cắt` |
| `frontend/index.html`, `frontend/m.html` | `module.qlsx.js?v=10.87` → `?v=10.91` (CẢ HAI, cùng số) |
| `backend/utils/kiem_qlsx_v1091.js` | Bộ kiểm mới (11 phép) |

🔴 **CHỈ ĐỔI CHỮ, không đổi điều kiện.** `ConPhaiCat` (`backend/routes/qlsx.js:429`) vừa quyết định có hiện badge
hay không, vừa là **BỘ LỌC** quyết định tổ Cắt có thấy lệnh hay không (`qlsx.js:435`, luật v5.99: đơn còn sơ đồ chưa
cắt thì tổ Cắt vẫn thấy dù con trỏ công đoạn đã đi tiếp). Đụng vào điều kiện đó là đổi **danh sách việc của cả tổ**,
không phải đổi một dòng chữ. Số tổng và số đã cắt vẫn giữ nguyên trong tooltip của badge.

Badge chỉ hiện khi lệnh có **từ 2 sơ đồ trở lên** và chưa cắt hết — không đổi, đúng như v5.99.

### 68.3 Việc Nguyen phải làm

1. Copy lại 3 file: `frontend/js/module.qlsx.js`, `frontend/index.html`, `frontend/m.html`.
2. Copy thêm `backend/utils/kiem_qlsx_v1091.js` (chỉ để chạy kiểm, server không nạp).
3. Chạy kiểm: `cd backend && node utils/kiem_qlsx_v1091.js` — phải ra **TẤT CẢ PHÉP KIỂM ĐẠT**.
4. **Không cần** `pm2 restart` (chỉ sửa frontend), **không có** migration. Ctrl+F5 một lần trên trình duyệt.

### 68.4 Bảng nghiệm thu

| Thao tác | Kết quả mong đợi |
|---|---|
| Mở **QLSX › Danh sách lệnh SX**, tìm lệnh có ≥ 2 sơ đồ mà chưa ghi sổ cắt hết | Cột **Công đoạn** hiện badge cam **"✂️ Có N sơ đồ cần cắt"** |
| Rê chuột vào badge đó | Tooltip vẫn ghi **"Đơn có M sơ đồ, đã ghi sổ cắt K sơ đồ"** |
| Lệnh chỉ có **1 sơ đồ**, hoặc đã cắt hết | **Không** hiện badge (như cũ) |
| Đăng nhập bằng tài khoản **chỉ được phân công đoạn Cắt** | Vẫn thấy đúng những lệnh còn sơ đồ chưa cắt như trước — **danh sách không đổi** |
| Ô tìm ở danh sách lệnh | Gõ mã ĐH / tên SP / mã rập / tên nhà gia công vẫn ra đúng (không đụng `chuoiTim`) |

### 68.5 Giả định để Nguyen bác

- Hiểu **"có mấy sơ đồ cần cắt"** = số sơ đồ **CHƯA** có sổ cắt (`SoSoDo − SoSoDoDaCat`), bỏ phần "/tổng" khỏi badge
  và để tổng trong tooltip. Muốn giữ cả tổng ngoài badge ("Có 3/5 sơ đồ cần cắt") thì nói, sửa một dòng.
- **Chưa** đụng tới chuyện lệnh **giao gia công trọn gói** (`DonHangSanXuat.CatONha = 0`, migration_v929 — nhà gia công
  cắt luôn) vẫn hiện badge này và vẫn nằm trong danh sách của tổ Cắt. Xem §68.6.

### 68.6 🔴 Phát hiện kèm theo — CHƯA SỬA, chờ Nguyen quyết

Lệnh chọn **"Giao gia công — nhà gia công làm từ đầu, kể cả cắt"** (`CatONha = 0`) **vẫn** hiện badge "Có N sơ đồ cần cắt"
và **vẫn** lọt vào danh sách việc của tổ Cắt, vì `ConPhaiCat` (`qlsx.js:429`) chỉ xét số sơ đồ, **không xét `CatONha`**.

Nhà mình không cắt những lệnh đó. Nếu đúng là nên ẩn, phải sửa **ở backend** (`qlsx.js`), và việc đó **đổi danh sách
việc của tổ Cắt** — nên tôi dừng ở đây chờ Nguyen xác nhận. Câu hỏi: *lệnh giao gia công trọn gói có nên biến mất
khỏi danh sách của tổ Cắt không?*

---

## 69. 🆕 v10.92 — BỘ KIỂM HẾT BÁO OK OAN · SỬA MÃ RẬP CŨ · LỆNH GIAO GIA CÔNG KHÔNG HIỆN Ở CẮT (Nguyen 16/12/2026, **không có migration mới**)

Nguyen chốt: *"làm bước 1 và 2. lệnh sẽ không hiện ở cắt."*

### 69.1 Ba việc

| | Việc | File |
|---|---|---|
| **A** | Bộ kiểm mã rập trên bản in **hết báo OK oan** | `backend/utils/kiem_anh_va_marap_ban_in.js` |
| **B** | Mở đường **sửa / xoá mã rập cũ** còn sót ở Ghi tiến độ | `backend/routes/qlsx.js`, `frontend/js/module.qlsx.js` |
| **C** | Lệnh **giao gia công trọn gói** không hiện ở tổ Cắt | `backend/routes/qlsx.js` |

### 69.2 A — Bộ kiểm hết báo OK oan

Mục 3 của bộ kiểm chỉ soi **câu SQL** và chỉ bắt khi câu đó **chứa chữ "MaRap"**. Hai đường lọt qua:

1. `SELECT * FROM DonHangChiTietSoDo` (`getSoDoList`) — không có chữ "MaRap" nào trong SQL, nhưng recordset vẫn có cột đó.
2. Mã rập **gộp bằng JavaScript**: `[...new Set(soDoList.map(s => s.MaRap))].join(', ')` — không một ký tự SQL nào.

Hậu quả thật: **5 bản in** (In lệnh SX, Báo cáo đơn hàng, Chỉ định vải SX ×2, đầu phiếu Sổ cắt) chỉ đọc bảng Sơ đồ,
nên mã rập khai lúc Ghi tiến độ **không bao giờ** hiện trên đó — đúng lỗi v6.06/v7.67 đã vấp hai lần, mà bộ kiểm
vẫn báo OK suốt.

**Đã thêm mục 3b**: soi theo **idiom JavaScript** `.map(x => x.MaRap)`, không soi SQL. Bỏ qua `utils/maRapCuaDon.js`
(chính nó gộp hai nguồn) và các câu có nhãn `CO_Y_1_NGUON` (cố ý một nguồn để đối chiếu, phải ghi lý do kèm theo).

**Đã gỡ một phép kiểm ĐỎ OAN**: `getOrderBasic lay LUON AnhSanPham` ghim `[\s\S]{0,300}` giữa `AnhSanPham` và
`FROM DonHangSanXuat`; v10.44b/v10.47 thêm hai dòng ternary dài làm khoảng cách vượt 300 ⇒ đỏ trong khi mã vẫn đúng.
Nay cắt thân hàm ra soi, không đếm ký tự.

🔴 **Bộ kiểm này nay ĐỎ 1 mục, và đó là đúng:** `164 dat / 1 truot`, liệt kê đúng 5 chỗ ở `routes/qlsx.js`.
Nó xanh lại khi làm **bước 3** (cho 5 chỗ đó gọi `maRapCuaDon`). **Nên làm bước 3 SAU KHI** dùng công cụ ở §69.3
dọn hết mã rập cũ — không thì 5 bản in sẽ hiện cả mã sai lẫn mã đúng.

### 69.3 B — Sửa / xoá mã rập cũ ở Ghi tiến độ

Mã rập nằm ở hai bảng. Từ **v5.13** ô "Mã rập" đã chuyển hẳn xuống bảng Sơ đồ, form Ghi tiến độ **không còn gửi**
`maRap` — nên `TienDoSanXuat.MaRap` chỉ còn giá trị gõ **trước v5.13**. Nhưng **toàn repo không có một đường UPDATE nào**
cho cột đó: gõ sai một lần là nằm vĩnh viễn, sửa ở bảng Sơ đồ cũng không xoá được.

Hậu quả: `maRapCuaDon` gộp hai nguồn ⇒ lệnh hiện **cả mã sai lẫn mã đúng**. Mà **lương CTV thiết kế rập tính theo
TỪNG mã rập** ("mỗi mã rập chỉ tính 1 lần") ⇒ **một cái rập được trả tiền hai lần**.

Đã thêm:

- `GET  /api/qlsx/orders/:maDH/marap-tiendo` — liệt kê dòng tiến độ còn mang mã rập, kèm mã rập của bảng Sơ đồ để đối chiếu.
- `PUT  /api/qlsx/orders/:maDH/marap-tiendo/:tienDoId` — sửa hoặc **xoá** (gửi rỗng) mã rập của **đúng một dòng**.
  Câu UPDATE chỉ đặt `MaRap`, khoá theo cả `TienDoID` **và** `DonHangID`. Có ghi **nhật ký** ai đổi, từ gì sang gì.
- Màn hình: khối vàng **"⚠️ Mã rập cũ còn sót ở Ghi tiến độ"** nằm dưới khối Sơ đồ trong *Ghi tiến độ › Kỹ thuật*.
  **Chỉ hiện khi có dòng cũ** — lệnh sạch không thấy gì. Mỗi dòng ghi rõ *khớp bảng Sơ đồ* hay *KHÔNG có trong bảng Sơ đồ*.

### 69.4 C — Lệnh giao gia công trọn gói không hiện ở tổ Cắt

Lệnh chọn *"Giao gia công — nhà gia công làm từ đầu, kể cả cắt"* (`CatONha = 0`) thì xưởng mình **không cắt sơ đồ nào**.
Trước đây `ConPhaiCat` chỉ đếm sơ đồ nên những lệnh đó vừa hiện badge "có N sơ đồ cần cắt", vừa **lọt vào danh sách việc
của tổ Cắt** — tổ Cắt đi tìm việc không tồn tại.

Nay `ConPhaiCat = catONha && soSoDo >= 2 && daCat < soSoDo`. Dùng **lại** cờ `CatONha` của v10.85/v10.86 (cùng cờ mà
`tinhNextStage` dùng để bỏ qua công đoạn Cắt) — **không đẻ cờ thứ hai** cho cùng một câu hỏi.
Máy chủ **chưa chạy migration_v929** ⇒ câu SELECT trả 1 ⇒ hành vi y hệt trước, không ai mất việc đang thấy.

### 69.5 Việc Nguyen phải làm

1. Copy: `backend/routes/qlsx.js`, `frontend/js/module.qlsx.js`, `frontend/index.html`, `frontend/m.html`,
   `backend/utils/kiem_anh_va_marap_ban_in.js`, `backend/utils/kiem_qlsx_v1091.js`, `backend/utils/kiem_qlsx_v1092.js`.
2. 🔴 **`pm2 restart`** — lần này CÓ sửa backend (khác v10.91).
3. Chạy kiểm:
   - `cd backend && node utils/kiem_qlsx_v1092.js` → **TẤT CẢ PHÉP KIỂM ĐẠT**
   - `node utils/kiem_qlsx_v1091.js` → **TẤT CẢ PHÉP KIỂM ĐẠT**
   - `node utils/kiem_anh_va_marap_ban_in.js` → **164 dat / 1 truot** (đỏ ĐÚNG, chờ bước 3 — xem §69.2)
4. Không có migration mới. `migration_v929` (cột `CatONha`) nếu **chưa chạy** thì phần C chưa có tác dụng, phần còn lại vẫn chạy.
5. Ctrl+F5 một lần.

### 69.6 Bảng nghiệm thu

| Thao tác | Kết quả mong đợi |
|---|---|
| Mở **Ghi tiến độ › Kỹ thuật** một lệnh CŨ từng gõ mã rập ở tiến độ | Hiện khối vàng "Mã rập cũ còn sót", mỗi dòng có ngày, công đoạn, người ghi, và nhãn *khớp* / *KHÔNG có trong bảng Sơ đồ* |
| Sửa một mã rập rồi bấm **Lưu** | Báo "Đã sửa mã rập cũ", danh sách nạp lại; log máy chủ có dòng `[v10.92] … sua MaRap tien do` |
| Bấm **Xoá** | Hỏi lại, xác nhận xong ô trống; **dòng tiến độ KHÔNG bị xoá**, chỉ bỏ mã rập |
| Mở lại **Bảng lương › CTV thiết kế rập** | Mã vừa xoá không còn được tính; không còn hai dòng cho cùng một cái rập |
| Mở **Ghi tiến độ › Kỹ thuật** một lệnh MỚI (không có mã rập cũ) | **Không** thấy khối vàng nào |
| Lệnh chọn **"Giao gia công — nhà gia công làm từ đầu"** | Cột Công đoạn **không** còn badge "Có N sơ đồ cần cắt" |
| Đăng nhập bằng tài khoản **chỉ được phân công đoạn Cắt** | **Không** thấy lệnh giao gia công trọn gói nữa; vẫn thấy đủ lệnh cắt ở nhà còn sơ đồ chưa cắt |
| Máy chủ chưa chạy `migration_v929` | Mọi lệnh vẫn hiện như trước (không mất việc của ai) |

### 69.7 Giả định để Nguyen bác

- **Quyền sửa mã rập cũ** = đúng quyền đang có để ghi tiến độ (QLSX sửa + chức năng `tiendo`). Không tạo quyền riêng.
- **Xoá mã rập cũ không xoá dòng tiến độ** — chỉ bỏ trống ô đó. Lịch sử ngày/người/công đoạn giữ nguyên.
- Khối "mã rập cũ" đặt ở **Ghi tiến độ › Kỹ thuật**, cạnh bảng Sơ đồ (nơi mã rập sống bây giờ). Nếu Nguyen muốn nó nằm
  ở màn khác (vd Bảng lương CTV, chỗ phát hiện ra tiền sai) thì nói.
- **Chưa làm bước 3** (5 bản in dùng `maRapCuaDon`). Làm sớm thì bản in hiện cả mã cũ chưa dọn; nên dọn trước.

### 69.8 ⚠️ Bộ kiểm khác đang đỏ — KHÔNG phải do bản này

Chạy rà quanh phát hiện hai bộ kiểm đang đỏ sẵn, **không liên quan** tới ba việc trên:

| Bộ kiểm | Kết quả | Nội dung đỏ |
|---|---|---|
| `kiem_cat_o_nha.js` | 59 dat / 3 truot | `coCotCatONha: await…` ở `/danhmuc` (ghi chú ở `qlsx.js` nói v10.85a đã **cố ý gỡ** — phép kiểm lạc hậu); số lần gọi `renderNhaGiaCongChiTietBox` ≠ 3; một "phép kiểm ngược" về câu chữ |
| `kiem_cong_tac_vien_thiet_ke.js` | 40 dat / 5 sai | `oThietKeHtml`/`chkCTV`, `timLenhChuaGhi`, picker sản lượng, bản in "(CTV)" |

Chúng nhắm vào những ký hiệu bản này **không đụng tới**. Nhưng xin nói thẳng: **chưa xác minh được tuyệt đối**, vì cây làm
việc đang có ~7.000 dòng **chưa commit** từ các phiên trước nên `git diff` không tách riêng phần của bản này được.
Phần 5 của `kiem_cong_tac_vien_thiet_ke` ("lương CTV theo MÃ RẬP") **đạt hết** — đúng phần mà bản này đụng.

---

## 70. 🆕 v10.93 — SỬA SƠ ĐỒ Ở KỸ THUẬT THÌ BẢN GHI SAU ĐỔI THEO + CÓ LỊCH SỬ — `migration_v931` (Nguyen 16/12/2026)

Nguyen: *"khi công đoạn kỹ thuật thao tác sửa sơ đồ đã lưu ví dụ sửa mã rập thì các bản ghi sau liên quan đến lệnh đó
cũng thay đổi theo ví dụ như thông số kỹ thuật, mô tả bản in, btp…. và lịch sử ghi từ mã rập nào sang mã rập nào
hoặc sửa cái gì"*

### 70.1 Vấn đề

Năm bảng dưới đây **giữ bản sao** mã rập trong cột `MaHang`, chép lúc người dùng bấm Lưu. Sửa mã rập ở bảng Sơ đồ
xong, bản sao **không đổi** ⇒ cả bộ hồ sơ giao xuống chuyền vẫn in mã rập **CŨ**. Nặng hơn: `maRapDeIn()` ở frontend
cho **bản sao thắng bản sống**, nên không có cách nào thấy giá trị mới trên bản in.

`TaiLieuKyThuatChung` · `TaiLieuThongSoDo` · `TaiLieuThongKeChiTiet` · `TaiLieuMoTaSanPham` · `BangKeBanThanhPham`

### 70.2 Đã làm

| | Việc |
|---|---|
| **Lan toả** | Sửa / thêm / xoá sơ đồ làm **mã rập của lệnh** đổi ⇒ tự cập nhật `MaHang` ở **5 bảng trên** cho đúng lệnh đó |
| **Lịch sử** | Mỗi lần đổi ghi một dòng vết: ai, lúc nào, **trường nào**, **từ giá trị nào sang giá trị nào**, kéo theo bao nhiêu bản ghi |
| **Màn hình** | Bảng "Lịch sử sửa sơ đồ" ngay dưới khối Sơ đồ ở *Ghi tiến độ › Kỹ thuật*; toast báo "Đã cập nhật N bản ghi liên quan" |

**Luật ghi đè** (quan trọng): chỉ đổi bản sao **đang bám theo** mã rập của lệnh.

- `MaHang` rỗng/NULL ⇒ điền mã mới.
- `MaHang` = mã rập **cũ** ⇒ đổi sang mã mới.
- `MaHang` là thứ **khác** (ai đó gõ tay) ⇒ **giữ nguyên**, nhưng **đếm lại và báo ra màn hình**.

Ghi đè vô điều kiện là xoá mất mã hàng người ta cố ý gõ. Im lặng bỏ qua là người ta tưởng đã đổi hết rồi đem bản in
cũ xuống chuyền. Nên làm cả hai: đổi cái bám theo, **và nói ra** cái không bám theo.

🔴 **CỐ Ý KHÔNG đụng `TheKhoHangHoa.MaHang`.** Mã hàng thẻ kho đã sinh mã vạch, đã in tem, đã đi vào phiếu nhập/xuất/bán.
Đổi nó là đổi danh tính một mặt hàng **đang lưu thông**, không hoàn lại được. Cần đổi thì làm tay ở Thẻ kho, có chủ đích.

### 70.3 File

| File | Việc |
|---|---|
| `database/migration_v931.sql` | **MỚI** — bảng `DonHangSoDoNhatKy` |
| `backend/utils/lanToaMaRap.js` | **MỚI** — một bản công thức lan toả + ghi vết, dùng cho cả 3 route |
| `backend/routes/qlsx.js` | Nối vào POST / PUT / DELETE `/orders/:maDH/sodo`; thêm GET `/orders/:maDH/sodo-lichsu` |
| `frontend/js/module.qlsx.js` | Bảng lịch sử + câu báo kết quả lan toả |
| `frontend/index.html`, `m.html` | `?v=10.93` (cả hai, cùng số) |
| `backend/utils/kiem_qlsx_v1093.js` | **MỚI** — bộ kiểm 40 phép |
| `backend/utils/kiem_cot_migration.js` | Nới: thêm 3 dòng dò bảng `DonHangSoDoNhatKy` trên CSDL **thật** |
| `COPY_LEN_MAY_CHU.bat` | **MỚI** — chép đủ 13 file, tự nhận biết máy, đối chiếu từng byte |

### 70.4 Việc Nguyen phải làm

1. **Copy file** — bấm đúp `COPY_LEN_MAY_CHU.bat` (ở gốc dự án). Chạy ở máy nào cũng được:
   trên **LIVE** nó đẩy sang `\\server\qlsx`, trên **máy chạy thật** nó kéo về `D:\QLSX`.
   File tự kiểm đủ danh sách **trước khi chép** — thiếu một file là dừng, không chép gì,
   để máy chủ không rơi vào trạng thái nửa vời (16/12/2026 sót đúng một file ⇒ crash loop).
2. 🔴 Chạy migration **TRƯỚC** khi restart:
   `sqlcmd -S <máy chủ> -d QLNoiBo -i database\migration_v931.sql`
3. `pm2 restart all` (có sửa backend).
4. Kiểm **mã nguồn** đã sang đủ: `cd backend && node utils\kiem_qlsx_v1093.js` → **TẤT CẢ PHÉP KIỂM ĐẠT**
5. Kiểm **CSDL** đã có bảng nhật ký: `node utils\kiem_cot_migration.js` → ba dòng `migration_v931` phải ✓.
   Đỏ ở đây nghĩa là migration chưa chạy (hoặc chạy xong mà chưa restart lại).
6. `pm2 logs --err --lines 20` — thấy `Cannot find module` là vẫn còn sót file, báo ngay.
7. Ctrl+F5 một lần.

**Chưa chạy migration_v931 vẫn dùng được**: lan toả vẫn chạy (bản ghi sau vẫn đổi theo), chỉ là không lưu vết;
màn hình nói rõ *"Lịch sử sửa sơ đồ chưa bật — máy chủ chưa chạy migration_v931.sql"* thay vì im lặng.

### 70.5 Bảng nghiệm thu

| Thao tác | Kết quả mong đợi |
|---|---|
| Lệnh đã có **Tài liệu kỹ thuật / Thông số kỹ thuật / Bảng kê BTP**. Vào *Ghi tiến độ › Kỹ thuật*, bấm **Sửa** một sơ đồ, đổi **Mã rập**, Lưu | Toast: *"Đã cập nhật sơ đồ. Đã cập nhật N bản ghi liên quan theo mã rập mới."* |
| In lại **Tài liệu kỹ thuật** / **Thông số kỹ thuật** của lệnh đó | Đầu phiếu hiện **mã rập MỚI** (trước đây vẫn là mã cũ) |
| Mở **Bảng kê BTP** của lệnh | Ô Mã rập là mã mới |
| Xem bảng **Lịch sử sửa sơ đồ** ngay dưới khối Sơ đồ | Một dòng: lúc nào · ai · Sửa · **Mã rập** · từ *mã cũ* · sang *mã mới* · "N bản ghi đổi theo" |
| Sửa **Mét sơ đồ** (không đụng mã rập) | Lịch sử ghi dòng "Sửa · Mét sơ đồ · từ 5 · sang 6"; cột "Kéo theo" để trống (đúng — không bản ghi nào bám theo mét) |
| Lệnh có một bản ghi mà ai đó **gõ tay mã hàng khác** | Toast thêm: *"1 bản ghi giữ mã hàng riêng (gõ tay) — xem lại nếu cần"*; bản ghi đó **không** bị ghi đè |
| **Thẻ kho hàng hoá** của lệnh | Mã hàng **KHÔNG đổi** (cố ý — xem §70.2) |
| Thêm sơ đồ mới có mã rập / Xoá sơ đồ cuối cùng mang một mã rập | Cũng lan toả và cũng ghi vết (hành động *Thêm* / *Xoá*) |

### 70.6 Giả định để Nguyen bác

- **Chỉ lan toả mã rập**, không lan toả mét sơ đồ / khổ vải. Năm bảng kia không giữ bản sao hai trường đó.
  Lịch sử thì ghi đủ **mọi trường** đã sửa (mã rập, mét, khổ vải, kiểu, ghi chú).
- Bản ghi **gõ tay mã khác** thì giữ nguyên và báo ra. Nếu anh muốn **ép đổi hết** không chừa, nói tôi bỏ điều kiện.
- Lịch sử hiện **200 dòng gần nhất**, ngay trong form Ghi tiến độ. Chưa có màn tra cứu riêng theo người / theo kỳ.
- **Chưa đụng** `maRapDeIn()` ở frontend (vẫn ưu tiên bản sao). Không cần nữa, vì bản sao nay đã được cập nhật.

---

### 70.7 🔴 v10.94 — BẤM LƯU LÀ GHI HẾT (sửa luật ghi đè của v10.93) — Nguyen 16/12/2026

> *"Chỉ cần khi bấm nút lưu là ghi hết các bảng có liên quan"*

#### Vì sao phải sửa

Nguyen chụp màn hình Lịch sử sửa sơ đồ: **ba lần sửa liên tiếp, lần nào cũng "0 bản ghi đổi theo / 5 giữ mã riêng"**.

v10.93 chỉ ghi đè dòng nào `MaHang` rỗng **hoặc đúng bằng mã rập liền trước**, để khỏi xoá mã ai đó cố ý gõ tay.
Chạy thật thì luật đó cập nhật được **đúng 0 dòng**: bộ hồ sơ lập từ trước nên mang một mã **cũ hơn nữa** (Nguyen
đổi mã rập 3 lần trong 10 phút), mà CSDL **không hề ghi lại** đâu là "người gõ tay" đâu là "tự điền rồi cũ đi".
Không phân biệt được thì luật thận trọng hoá ra **bảo vệ tất cả và không đổi gì** — ngược hẳn ý người đặt.

🔴 **Bài học**: một luật "chỉ đổi cái đang bám theo giá trị cũ" chỉ chạy được khi hệ thống **biết** cái nào là bản
sao tự sinh. Không có cột đánh dấu đó thì đừng đặt luật đó — hoặc đẻ cột đánh dấu, hoặc để người dùng quyết.

#### Đã làm

| | Việc |
|---|---|
| **Ghi hết** | Bấm Lưu ⇒ ghi `MaHang` của **mọi** dòng thuộc lệnh ở 5 bảng, không so với giá trị đang lưu |
| **Ghi cả khi mã không đổi** | Bỏ chặn sớm `maRapTruoc === maRapSau`. Hồ sơ cũ có thể đang giữ mã **cũ hơn cả giá trị hiện tại**, nên bấm Lưu phải đồng bộ được |
| **Vết "Đồng bộ"** | Không đổi trường nào mà vẫn ghi lại được hồ sơ ⇒ vẫn sinh một dòng lịch sử, hành động *Đồng bộ* |
| **Báo số bị ghi đè** | Toast nói rõ *"Trong đó N bản ghi trước đó mang mã khác, đã bị ghi đè"* — phần không lấy lại được, không im lặng |

**Chốt an toàn duy nhất còn lại**: mã rập mới **rỗng** thì **không ghi gì**. Xoá sơ đồ cuối cùng mà quét trắng mã
rập trên cả bộ hồ sơ đã in là mất dữ liệu, và không ai yêu cầu thế.

🔴 **Thẻ kho hàng hoá vẫn cố ý KHÔNG đổi** — mã hàng ở đó đã sinh mã vạch, đã in tem, đã đi vào phiếu nhập/xuất/bán.

#### File

| File | Việc |
|---|---|
| `backend/utils/lanToaMaRap.js` | Bỏ điều kiện so khớp; đếm `ghiDe` **trước** khi UPDATE; chốt mã rỗng |
| `backend/routes/qlsx.js` | Bỏ hai chặn sớm; thêm vết `dongbo` |
| `frontend/js/module.qlsx.js` | Câu báo mới; nhãn "Đồng bộ"; đoạn giải thích luật mới dưới bảng lịch sử |
| `frontend/index.html`, `m.html` | `?v=10.94` (cả hai) |
| `backend/utils/kiem_qlsx_v1093.js` | **Đổi thành phép kiểm NGƯỢC** — bảo đảm luật cũ đã biến mất về mặt cú pháp |
| `database/soi_marap_v931.sql` | **MỚI** — công cụ soi, **chỉ đọc** |

#### Việc Nguyen phải làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (nay 14 file).
2. `pm2 restart all` — **không cần migration mới**.
3. Kiểm: `cd /d D:\QLSX\backend && node utils\kiem_qlsx_v1093.js` → **TẤT CẢ PHÉP KIỂM ĐẠT**
4. Ctrl+F5, mở lại lệnh đó, bấm **Lưu sơ đồ** một lần (không cần đổi gì).

#### Bảng nghiệm thu

| Thao tác | Kết quả mong đợi |
|---|---|
| Mở lệnh có lịch sử "0 đổi theo / 5 giữ mã riêng", bấm **Lưu sơ đồ** mà **không đổi gì** | Toast *"Đã ghi 5 bản ghi liên quan theo mã rập mới. Trong đó 5 bản ghi trước đó mang mã khác, đã bị ghi đè."*; lịch sử thêm một dòng **Đồng bộ** |
| In lại Tài liệu kỹ thuật / Thông số kỹ thuật / Bảng kê BTP | Đầu phiếu hiện **mã rập hiện tại** |
| Sửa mã rập rồi Lưu | Như trên, lịch sử ghi *Sửa · Mã rập · từ … sang …* |
| Xoá hết sơ đồ (lệnh không còn mã rập) | Hồ sơ phía sau **giữ nguyên**; toast nói rõ *"Lệnh chưa có mã rập nên hồ sơ phía sau giữ nguyên"* |
| Thẻ kho hàng hoá | Mã hàng **không đổi** |

#### Giả định để Nguyen bác

- "Các bảng có liên quan" = đúng **5 bảng** của v10.93. Muốn thêm bảng nào nữa thì nói, khai một chỗ trong `BANG_BAN_SAO`.
- **Không** đụng Thẻ kho. Muốn đụng thì phải bàn riêng, vì đổi mã vạch của hàng đã bán ra là không lấy lại được.
- Dòng lịch sử cũ vẫn hiện "giữ mã riêng **(luật cũ)**" để không ai tưởng số đó còn nghĩa như bây giờ.

---

## 11. Nghiệm thu — rê chuột vào ảnh nhỏ là hiện to (v9.47)

Anh yêu cầu 12/11: *"thẻ kho hàng hóa, chi tiết hàng hóa, thẻ kho phụ kiện, thẻ kho vải có hình ảnh: hiện tại đang phải click vào ảnh mới hiện to. Sửa để khi di chuột vào hình ảnh là hiện to luôn."*

Làm **một chỗ** trong `common.js` (bắt ở tầng trang, như lightbox v7.77) nên áp cho **mọi ô ảnh nhỏ** trong phần mềm, không riêng bốn màn — ô ảnh ở danh mục màu vải, đơn khách đặt, DMS… cũng được luôn. Luật: ảnh đang hiện **nhỏ** (≤ 160px) và là ảnh của phần mềm (trong link ảnh, có class `thumb`, hoặc src `/uploads/`, `/anh/`) thì rê vào là hiện bản to bên cạnh.

| Việc | Mong đợi |
|---|---|
| Rê chuột vào ô ảnh ở **Thẻ kho hàng hóa** | Sau ~0,1 giây, khung ảnh to (tới 640px, không quá 60% ngang / 80% dọc màn hình) hiện **bên phải** ô ảnh; ảnh ở sát mép phải thì khung sang **bên trái**. Dưới ảnh có mã hàng |
| Rời chuột khỏi ô ảnh | Khung biến mất ngay |
| Rê lướt dọc cột ảnh | Không nháy liên tục — chỉ ảnh chuột dừng lại mới hiện |
| **Bấm** vào ảnh | Vẫn mở toàn màn hình có nút ✕ như trước (khung xem trước tự ẩn) |
| **Chi tiết hàng hóa** (bấm vào dòng → "Lịch sử & chi tiết theo màu"): rê vào ảnh đại diện 72px và ảnh từng màu 36px | Hiện to như trên, kể cả khi đang ở trong cửa sổ |
| **Thẻ kho phụ kiện**, **Thẻ kho vải** (ô ảnh 40px) | Như trên |
| Cuộn trang / lăn chuột / gõ phím khi đang hiện | Khung ẩn |
| Trên **điện thoại / máy tính bảng** | **Không có** xem trước khi rê (không có chuột thật); chạm vẫn mở toàn màn như cũ |
| Ảnh **đang hiện lớn hơn 160px** (đã to sẵn, không có gì để "hiện to") | Không hiện khung. Ảnh sản phẩm 80px ở đầu bảng phụ kiện / kho vải vẫn ≤ 160 nên **có** |

Kỹ thuật, để anh biết khi thấy khác: bản xem trước tải ảnh cỡ **800px** (`/anh/800/…`) cho nhanh — hiện ảnh nhỏ phóng lên trước, tải xong thì nét lại; bấm mở toàn màn vẫn là ảnh gốc. Trong lúc khung đang hiện, chú giải "Bấm để phóng to" của trình duyệt được tạm tắt để không đè lên ảnh. Muốn **tắt** xem trước cho một chỗ nào đó: thêm `data-khong-xem-truoc` vào thẻ ảnh (hoặc thẻ cha) — nói tôi, tôi thêm.

---

## 8. Còn treo — không nằm trong đợt này

| Việc | Trạng thái |
|---|---|
| 🔴 **Đổi app secret Zalo đã lộ** (anh chụp màn hình trong hội thoại) | chưa làm |
| 🔴 **Đối chiếu tiền quỹ cắt T8–T11** sau v9.18 (`database\kiem_tra_v918_quy_cat_theo_thang.sql`) | chưa chạy |
| 🔴 **Đo chỗ trống ổ D: trước khi bật sao lưu log** (§4.5) | chờ anh |
| 🔶 `DBCC SHRINKFILE` lấy lại 136 MB của file .ldf — chỉ sau khi log đã được cắt ổn định vài ngày | chờ anh |
| 🔶 Zalo OA: nâng gói dịch vụ (`error -224`), tắt `user_received_message`, gỡ cờ `ZALO_OA_LOG_CHU_KY` | chờ |
| 🔶 Giá thành theo từng dải (§5.3) | chờ anh quyết |
| 🔶 Hoàn ứng (v9.32): chưa có đường ghi nhận. **Ai hoàn ứng thì ĐỪNG sửa phiếu chi cũ** | chưa viết |
| 🔶 "Giá trị tồn kho vải" (§6) | hoãn có chủ đích |
| 🔶 Xóa khối chết `__CU_renderSaoLuu_KHONG_DUNG` trong `module.users.js` | dọn sau |

---

## 71. 🆕 v10.95 — BỎ KÝ TỰ ĐIỀU KHIỂN GÕ THẲNG TRONG MÃ NGUỒN (16/12/2026, **không có migration**)

### 71.1 Vì sao đụng vào

`module.qlsx.js` dựng chuỗi tìm của danh sách Lệnh SX bằng cách nối các trường với một ký tự **SOH (U+0001)** làm dấu ngăn. Về **chức năng là đúng**: ký tự này không thể có trong dữ liệu người dùng gõ vào, nên từ khoá tìm không bao giờ vắt qua hai trường (gõ `thunxanh` không khớp nhầm "Áo thun" + "Xanh" nằm cạnh nhau).

Vấn đề là nó được **gõ thẳng** vào mã nguồn — một byte vô hình. CLAUDE.md §2 cấm đúng việc này: ký tự thô **biến mất lặng lẽ** khi file đi qua trình soạn thảo khác hoặc bị chuẩn hoá. Mất nó thì các trường dính liền nhau, tìm kiếm đổi hành vi — mà vì nó vô hình nên không ai dò ra vì sao.

### 71.2 Đã sửa gì

| File | Sửa |
|---|---|
| `frontend/js/module.qlsx.js` | Thêm hằng `const NGAN = ' ' + String.fromCharCode(1) + ' ';` kèm ghi chú ngắn vì sao dùng ký tự điều khiển; `chuoiTim()` dùng `.join(NGAN)` thay cho chuỗi thô. **Một dòng thêm, một dòng đổi** |
| `backend/routes/hrm.js` | **CHỈ CHÚ THÍCH, mã chạy không đổi một dòng.** `grep` ra thêm 12 ký tự điều khiển thô, tất cả nằm trong hai khối chú thích tham chiếu `__CU_giaiMaDeKiem` / `__CU_locMauAnToan` (bản cũ giữ lại để đối chiếu). Chép lại dưới dạng escape `\x00`, `\x01`, `\x0B`… và sửa câu mở đầu hai khối cho khỏi nói sai |
| `backend/utils/kiem_qlsx_v1093.js` | Thêm `frontend/js/module.qlsx.js` + `routes/hrm.js` vào phép kiểm ký tự điều khiển. Thêm **phép kiểm DƯƠNG**: `NGAN` phải dựng bằng `String.fromCharCode(1)` và `chuoiTim()` phải dùng chính hằng đó. Nâng sàn `?v=` lên 10.95 |
| `backend/utils/kiem_qlsx_v1091.js` | 🔴 **Bắt buộc sửa, không thì bộ kiểm đỏ oan.** Mục 7 cũ so số ký tự với bản đã commit bằng `===` (vì U+0001 "cố ý có sẵn, đừng báo đỏ"); nay còn 0 nên `0 === 1` thành SAI. Đảo lại: đòi **đúng 0**, vẫn giữ phép so với HEAD nhưng nới thành `<=` làm lưới chắn thứ hai — lần sau ai gõ thẳng lại là thấy ngay. Giữ chứ không xoá: xoá là mất bằng chứng (§5) |
| `frontend/index.html`, `frontend/m.html` | `module.qlsx.js?v=10.94` → `?v=10.95`, **cùng một số ở cả hai trang** |
| `COPY_LEN_MAY_CHU.bat` | Thêm `backend\routes\hrm.js` vào danh sách `set DS=` |

### 71.3 Hành vi KHÔNG đổi — đã chạy thật để chứng minh

Không phải đọc code đoán, mà nạp `boDau()` thật từ `common.js` và dòng khai `NGAN` thật từ `module.qlsx.js` rồi so:

| Phép thử | Kết quả |
|---|---|
| `NGAN` có bằng đúng dấu ngăn thô cũ không | ✅ bằng |
| Chuỗi tìm dựng ra có giống hệt bản cũ không | ✅ giống từng ký tự |
| Dấu ngăn có sống qua `boDau()` không (NFD + `trim()`) | ✅ sống — `trim()` không cắt U+0001, NFD không tách nó |
| Gõ `thunxanh` | ✅ vẫn KHÔNG khớp (đúng mục đích của dấu ngăn) |
| Gõ `ao thun` | ✅ vẫn khớp |

### 71.4 Việc anh phải làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (đã thêm `hrm.js`; bộ chép tự kiểm đủ danh sách trước khi chép).
2. Trên máy chủ: `pm2 restart all`.
3. Trên trình duyệt: Ctrl+F5 một lần (số `?v=` đổi nên máy tự xin tải lại).

**Không có migration.** Không đụng CSDL, không đụng dữ liệu.

Muốn tự kiểm trên máy chủ:

```
cd /d D:\QLSX\backend
node utils\kiem_qlsx_v1091.js
node utils\kiem_qlsx_v1093.js
```

### 71.5 Bảng nghiệm thu

| Chỗ | Phải thấy |
|---|---|
| Danh sách Lệnh SX → ô tìm, gõ tên khách / mã ĐH / tên sản phẩm | Lọc đúng như trước, gõ đến đâu lọc đến đó |
| Gõ một chuỗi vắt qua hai cột, ví dụ 3 chữ cuối của tên sản phẩm dính liền 3 chữ đầu của tên khách | **Không ra dòng nào** — đúng như trước |
| Mẫu văn bản HRM (`hrm.js`) | Không đổi gì hết — chỉ sửa chú thích |
| `node utils\kiem_qlsx_v1091.js` và `kiem_qlsx_v1093.js` | TẤT CẢ PHÉP KIỂM ĐẠT |

### 71.6 Giả định — anh bác được thì nói

1. **Đụng `hrm.js` là đáng.** 12 ký tự thô đó nằm trong chú thích chết, không chạy, nên sửa chúng **không thể** làm hỏng gì — nhưng vẫn là một file đang chạy thật phải copy lại. Nếu anh không muốn copy `hrm.js` cho một thay đổi chỉ-chú-thích thì nói, tôi gỡ nó khỏi `.bat` — đổi lại là bản máy chủ và bản nguồn lệch nhau đúng mấy dòng chú thích đó.
2. **Giữ cả hai khối `__CU_` trong `hrm.js`** thay vì xoá. Chúng là bản ghi cách làm cũ. Muốn dọn hẳn thì nói, nhưng đó là việc khác, không gộp vào bản này.
3. **Không đổi `COPY_LEN_MAY_CHU.bat` sang CRLF.** File đang là LF thuần mà vẫn chạy được, nên tôi chỉ chèn thêm một dòng đúng kiểu xuống dòng cũ. `cmd.exe` nói chung đọc được LF, nhưng với `goto`/nhãn thì LF thuần là chỗ từng hỏng ở nhiều nơi khác — nếu có hôm nào `.bat` giở chứng, đây là nghi can đầu tiên.

### 71.7 `COPY_LEN_MAY_CHU.bat` — tự chạy luôn bước restart + bộ kiểm (Nguyen yêu cầu 16/12/2026)

**Vì sao:** màn hình cũ báo *"loi 1, lech 1"* nhưng tên file hỏng đã trôi lên trên, phải cuộn ngược mới thấy; và ba bước sau (`pm2 restart`, bộ kiểm, xem log) vẫn phải gõ tay.

| Thêm gì | Chi tiết |
|---|---|
| **Nhắc lại tên file hỏng ở CUỐI** | `[LOI] chep HONG : <tên file>` và `[LOI] CHUA giong : <tên file>` in ngay trong khung tổng kết — không phải cuộn lên nữa |
| **Bước 4 tự chạy** | Kiểm cột migration → `pm2 restart all` → ba bộ kiểm → 20 dòng log lỗi |
| **Bốn cổng gác, thiếu một là KHÔNG tự chạy** | ① đang đứng trên máy chạy thật (ở máy làm việc thì không có đường nào gọi `pm2` ở máy kia — không bịa ra bước "đã restart") ② đích là ổ đĩa tại chỗ, không phải `\\máy\thưmục` ③ **chép sạch: lỗi 0 VÀ lệch 0** — restart khi còn thiếu file là `pm2` crash loop, cả nhà máy mất phần mềm (16/12) ④ **cột migration đã có thật** |
| **Thứ tự migration → restart là BẮT BUỘC** | `coCotQLSX()` nhớ kết quả dò cột **vĩnh viễn trong tiến trình**. Chạy migration SAU `pm2 restart` thì cột có trong CSDL mà phần mềm vẫn nhớ là "không có" ⇒ tính năng **chết câm**. Nên bước 4a kiểm cột TRƯỚC, thiếu thì **dừng hẳn**, in sẵn câu `sqlcmd` |
| **Migration vẫn KHÔNG tự chạy** | Anh chỉ bảo tự động bước 2 và 3. Ghi dữ liệu thì vẫn phải do anh cố ý gõ |
| **Có 5 giây để huỷ** | `choice /T 5 /D Y` trước khi restart — kịp Ctrl+C nếu lỡ tay |
| **Bộ kiểm chỉ in chi tiết khi HỎNG** | Đạt thì một dòng `[ok]`; sai thì đổ nguyên văn ra. Không thì 120 dòng `[OK]` lại đẩy khung tổng kết lên mất |
| **`pm2 logs` đặt SAU khung tổng kết** | Đây là lệnh duy nhất có thể treo (`--nostream` đã có, nhưng pm2 đổi đời thì không chắc). Treo ở đó thì mọi thứ quan trọng **đã hiện xong**, Ctrl+C là hết |
| 🔴 **Đổi cả file sang CRLF** | Bản cũ là **LF thuần**. Bản này có nhãn + `goto`, mà `cmd.exe` đọc file `.bat` theo **vị trí byte** — nhãn trong file LF thuần là chỗ từng hỏng ở nhiều nơi. Đây là thứ §71.6 mục 3 đã cảnh báo, nay buộc phải xử lý vì đã thêm `goto` |

**Đã chạy thử thật** (không đọc code đoán) — chép vào một thư mục đích **TRỐNG**, đúng bài học 16/12 (lỗi `mkdir` chỉ lộ khi đích chưa có thư mục con):

| Phép thử | Kết quả |
|---|---|
| Chép 15 file vào thư mục trống, tự tạo `backend\routes\`, `frontend\js\`… | ✅ 15/15, đối chiếu từng byte khớp hết |
| Khoá ghi một file ở đích rồi chạy lại | ✅ ra đúng *"Da chep 14/15, loi 1, lech 1"* **kèm tên file ngay trong khung cuối**, và **tự chặn restart** kèm lý do |
| Nhãn + `goto` sau khi đổi CRLF | ✅ nhảy đúng nhánh |
| Toàn ASCII, CRLF đều | ✅ 0 byte > 127, 363/363 dòng CRLF |

> **Chưa thử được:** nhánh tự động (4a–4d) chỉ chạy trên máy tên khác `LIVE`, nên ở máy làm việc nó luôn rẽ sang hướng dẫn tay. Lần đầu bấm trên máy chạy thật anh để ý giùm: nếu bước 4a báo thiếu cột thì nó phải **dừng, không restart**.

---

## 72. 🆕 v10.96 — SỬA PHIẾU BH TỪ SỔ CÔNG NỢ · ZALO KHÔNG TẢI ẢNH VỀ MÁY · GỬI ẢNH CÔNG NỢ (Nguyen 21/12/2026, **không có migration**)

Anh đặt ba việc một lượt. `grep` trước khi viết (§5) cho thấy **cả ba đều đã có đường sẵn** — không việc nào phải viết mới từ đầu.

### 72.1 Việc 2 — Zalo mặc định KHÔNG tải ảnh khách gửi về máy chủ

Cờ **đã có sẵn từ v10.39** (`ZALO_LUU_DINH_KEM`), chỉ là mặc định đang BẬT. `backend/utils/zaloCaNhan.js` đổi đúng **một ký tự**: `|| '1'` → `|| '0'`.

> ⏱️ **Không cần chờ bản này:** gõ `ZALO_LUU_DINH_KEM=0` vào `backend\.env` trên máy chủ rồi `pm2 restart all` là có hiệu lực ngay, không cần copy file nào. Đổi mặc định trong mã chỉ để lần sau dựng lại `.env` thì vẫn đúng.

🔴 **Đánh đổi phải biết — đây là anh đảo lại chính quyết định v10.39** (*"ảnh khách gửi cũng lưu server, tôi tự dọn dẹp"*): không tải thì tin **chỉ giữ link CDN của Zalo**, mà link đó **hết hạn** ⇒ ảnh khách gửi sẽ mất sau một thời gian. Ảnh **đã** tải về trước đây **vẫn còn nguyên** trong `backend\zalo_files\` — bản này không xoá gì. Bật lại: `ZALO_LUU_DINH_KEM=1`.

### 72.2 Việc 1 — Sổ công nợ bấm số phiếu bán hàng thì sửa được

Form sửa **đã có** (`moPhieuBanHangNhieuTab(perm, donChon, phieuSua)`), chỉ chưa export.

Anh chọn **giữ popup XEM + thêm nút**, không bấm thẳng vào màn sửa. Lý do: popup xem có khối **CK NPP / VAT / đã thu** theo mẫu Word mà **màn sửa không hiện** (ghi chú v8.77). Bấm thẳng là mất đúng mấy số người xem sổ cần.

| File | Sửa |
|---|---|
| `module.khohang.js` | Thêm `quyenSuaPhieuBanHang(user)` + `moSuaPhieuBanHang(user, phieuBHID)`, export cả hai. `user` **truyền từ nơi gọi** vì `currentUser` của Thẻ kho chỉ có sau khi màn đó đã render — người vào thẳng Công nợ thì nó còn null |
| `module.congno.js` | Thêm nút `✏️ Sửa phiếu` trong popup xem. **Chỉ HỎI** `ModuleKhoHang.quyenSuaPhieuBanHang()`, không chép luật phân quyền sang (§0.2) |

Không có quyền *Thẻ kho › Phiếu bán hàng* thì **không thấy nút** (route sửa gác quyền KHOHANG — có hiện cũng chỉ ra 403, đúng bẫy v8.77). Phiếu **Đã hủy** cũng không có nút. Trình duyệt còn bản `module.khohang.js` cũ ⇒ không hiện nút, popup y như trước, **không ném lỗi**.

⚠️ App chỉ cho **một** popup cùng lúc nên bấm Sửa là đóng popup xem ⇒ **sửa xong không tự về lại sổ**. Cố ý, không phải quên.

### 72.3 Việc 3 — Gửi ẢNH công nợ thay file Excel

🔴 **`grep` ra điều đổi hẳn việc cần làm:** hộp **"📊 Gửi file công nợ"** ở màn Zalo **đã có từ v10.43**, đã có sẵn hai kiểu *Tổng hợp / Chi tiết* và nút gửi — nó đang gửi **file Excel**. Nên việc là *đổi Excel thành ảnh trong hộp đó*, không phải làm nút mới ở màn Công nợ.

**Bẫy tên gọi, ghi lại kẻo nửa năm sau có người tưởng là lỗi:** ảnh `tonghopcong no khach hang.png` anh đưa 12/10 anh viết tay *"Đây là Sổ tổng hợp công nợ khách hàng"*, nhưng tiêu đề in trên đó là **"SỔ CHI TIẾT CÔNG NỢ KHÁCH HÀNG"** — tức đúng cái hộp gọi là **"Chi tiết"**. Vì ảnh chụp **đúng kiểu đang tích**, không phải gỡ rối tên gọi: tích kiểu nào ra ảnh kiểu đó.

Anh chốt **thay hẳn Excel bằng ảnh**. Nút `⬇️` đổi nhãn thành *"Tải Excel (mình xem)"* — vẫn tải được cho mình xem, nhưng **không còn gửi Excel cho khách**.

| File | Sửa |
|---|---|
| `routes/congno.js` | Tách `tomTatCongNoKH(rows, conNoDenNgay)` — **một công thức tiền, mọi nơi dùng**. Thêm `soLieuCongNoKhach(pool, opt)` trả DỮ LIỆU. `fileCongNoKhach` nay **gọi lại** hàm chung thay vì tự tính |
| `routes/zalocanhan.js` | Thêm `GET /hoithoai/:tid/congno/du-lieu?denNgay=&kieu=` — cùng `khachCuaThread` + cùng `soLieuCongNoKhach` với file Excel ⇒ **ảnh và file không thể lệch số** |
| `module.zalo.js` | Thêm `htmlCongNoKhach(d)` dựng HTML sổ; nút Gửi nay: lấy số liệu → dựng HTML → `guiAnhTuHtml()` — **đúng đường ảnh phiếu bán hàng đang đi**, không có đường gửi tệp thứ hai |

**Vì sao máy chủ trả DỮ LIỆU chứ không trả HTML:** ảnh dựng bằng `html2canvas` **trên trình duyệt** (máy chủ không có Chrome — §7), và frontend gán chuỗi đó vào `innerHTML`. Dựng HTML ở máy chủ là mở một đường chèn mã vào đúng chỗ nguy hiểm nhất. Để frontend `escapeHtml` như mọi màn khác thì an toàn — **đã thử thật** bằng tên khách chứa thẻ `<img onerror=…>`.

`POST /congno/gui` (gửi Excel) **cố ý giữ lại ở máy chủ**: muốn lùi thì chỉ đổi một lời gọi ở frontend.

### 72.4 Đã chạy thật

| Phép thử | Kết quả |
|---|---|
| `node --check` 8 file đã sửa | ✅ |
| `tomTatCongNoKH` chạy thật với 3 chứng từ (bán 1.000, thu 400, trả 100) | ✅ còn nợ 500, tách đúng 2 tháng |
| `htmlCongNoKhach` chạy thật, **cả hai kiểu** | ✅ thẻ mở/đóng cân (43/43 và 47/47), có đủ dòng ký tên, số còn nợ in đúng |
| Tên khách + diễn giải chứa `<img src=x onerror=alert(1)>` | ✅ **escape hết, không lọt** |
| `kiem_sua_phieu_bh_tu_congno.js` (bộ kiểm mới) | ✅ TẤT CẢ PHÉP KIỂM ĐẠT |
| `kiem_qlsx_v1091/1092/1093` | ✅ ĐẠT |
| `kiem_zalo_ca_nhan` | 267 đạt / **5 sai — xem 72.6** |
| Quét ký tự điều khiển thô toàn dự án | ✅ sạch |

### 72.5 Việc anh phải làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (23 file; bản v10.95 đã tự chạy restart + bộ kiểm nếu bấm trên máy chạy thật).
2. Ctrl+F5 một lần — `?v=` của `module.khohang.js` / `module.zalo.js` / `module.congno.js` đều lên **10.96**.

**Không có migration.**

| Thử | Mong đợi |
|---|---|
| Công nợ › sổ chi tiết khách → bấm số **phiếu bán hàng** | Popup xem **y như cũ** (còn đủ CK NPP / VAT / đã thu) + thêm nút **✏️ Sửa phiếu** |
| Bấm **✏️ Sửa phiếu** | Mở đúng màn sửa phiếu bán hàng. Sửa xong **không** tự về lại sổ |
| Tài khoản chỉ có quyền Công nợ | **Không thấy** nút — popup xem như trước |
| Zalo › hội thoại đã gắn khách → **📊 Gửi file công nợ** | Hộp đổi nhãn **"Gửi ảnh công nợ"**, nút chính là **📨 Gửi ảnh cho khách qua Zalo** |
| Bấm gửi, kiểu **Chi tiết** | Khách nhận **ảnh PNG** sổ chi tiết (có tiêu đề công ty, bảng chứng từ, dòng TỔNG, ba ô ký tên) — **không còn file Excel** |
| Bấm gửi, kiểu **Tổng hợp** | Ảnh bảng tổng hợp + diễn biến theo tháng |
| Nút **⬇️ Tải Excel (mình xem)** | Vẫn tải Excel về máy mình như cũ |
| Khách gửi ảnh qua Zalo | Ảnh vẫn hiện (link Zalo), **không** còn file mới trong `backend\zalo_files\` |

### 72.6 🔴 Phát hiện ngoài lề — `kiem_zalo_ca_nhan.js` đang đỏ 5 mục TỪ TRƯỚC

Chạy bộ kiểm Zalo **trước khi** tôi sửa gì: đã **263 đạt / 5 sai**. Không phải do bản này (sau bản này: 267 đạt / 5 sai — đúng 5 mục cũ đó).

| Mục đỏ |
|---|
| `luuTin`: trùng tin trên đường API ⇒ trả dòng đã có |
| `luuTin` đọc `NhanAnh` của hội thoại; `LaBanBe` đồng bộ theo lô 500 |
| `GET /hoithoai/:tid/congno`: không có `SUM(TongThanhToan)` tự viết |
| Nghe SSE qua `ChatNoiBo.nghe` — không mở EventSource thứ hai |
| Tab Ưu tiên / Khác |

Chưa rà vì **nằm ngoài ba việc anh đặt**, và đụng mã Zalo đang chạy thật thì phải mở từng mục ra đối chiếu, không sửa mò. Vì thế **cố ý KHÔNG** đưa bộ kiểm này vào vòng tự chạy của `.bat` — để nó đỏ mỗi lần deploy là sớm muộn không ai đọc nữa (§2). Anh muốn rà thì nói, tôi làm thành một bản riêng.

### 72.7 Giả định — anh bác được thì nói

1. **"File tổng hợp công nợ" = chính cái hộp Gửi file công nợ đang có**, chụp đúng kiểu anh tích. Nếu ý anh là một bảng khác (ví dụ bảng công nợ **tất cả** khách ở màn Công nợ) thì nói, đó là việc khác.
2. **Ảnh kiểu "Chi tiết" chỉ chụp SỔ KẾ TOÁN.** Bản Excel chi tiết có **ba** sheet (sổ + chi tiết từng dòng hàng + phiếu thu); ba sheet nhét vào một ảnh thì không đọc được. Muốn đủ cả ba thì phải là ba ảnh — nói nếu cần.
3. **Giữ `POST /congno/gui` (gửi Excel) ở máy chủ** dù frontend không gọi nữa. Dọn hẳn thì nói, nhưng để đó là đường lùi rẻ nhất.
4. **Sửa phiếu xong không tự quay lại sổ công nợ** — do app chỉ cho một popup cùng lúc. Muốn quay lại thì phải sửa cơ chế modal, việc riêng.

---

## 73. 🆕 v10.97 — LỆNH GIAO GIA CÔNG ĐÓNG GÓI: TIỀN VẢI LẤY TỪ PHIẾU XUẤT KHO (Nguyen 21/12/2026, **không có migration**)

Nguyen: *"những lệnh sx mà tích vào gia công đóng gói giá vải lấy từ phiếu xuất kho để tính"* → làm rõ: *"lấy số lượng vải xuất nhân giá thành để ra chi phí vải của lệnh đó"* → chốt phạm vi: *"chỉ lệnh sx tích cờ gia công đóng gói. còn 2 cờ nhà làm, gia công **để nguyên**."*

### 73.1 Vì sao lệnh đóng gói đang ra tiền vải = 0

`tinhGiaThanh()` lấy vải đi **từ sổ cắt**: `FROM TienDoCatChiTietCay ... JOIN CongDoanSanXuat MaCongDoan='CAT'`. Lệnh nào không ghi sổ cắt thì **không có dòng nào** ⇒ tiền vải 0, và không có cảnh báo nào.

Lệnh kênh 3 vẫn giữ công đoạn CAT (v10.68 chỉ bỏ QC + Đóng gói), nhưng cả lô vải đi thẳng ra nhà gia công nên ở nhà không ai ghi sổ cắt. Nhánh lùi `KgDaXuatChoDon` cũng không cứu được: nó là **cột phụ của dòng sổ cắt**, không có dòng thì không có gì để lùi.

### 73.2 Đã làm

| File | Sửa |
|---|---|
| `routes/qlsx.js` | Tách câu SQL vải thành **hai** đường: `sqlVaiSoCat` (cũ, nguyên văn) và `sqlVaiPhieuXuat` (mới). Thêm `nguonVai` vào kết quả |
| `module.qlsx.js` | Bảng vải đổi tiêu đề / tên cột / cảnh báo theo `nguonVai`, kèm một dòng giải thích |

**Công thức đường mới:** `SUM(lượng vải đã xuất cho lệnh) × (DonGiaNhap + phí vận chuyển)` — đúng chữ anh dặn. **Đơn giá giữ nguyên công thức cũ**, chỉ đổi nguồn LƯỢNG (§0.2 — không đẻ công thức giá thứ hai).

Hai điều đường mới làm đúng ngay từ đầu:

- **Loại phiếu trả nhà cung cấp** (`LaTraNCC`, v6.66) — vải trả lại NCC không phải vải đã dùng.
- **Vải mua theo MÉT nhân số mét**, mua theo KG nhân KG — cùng luật `PhieuNhapVai.DonViTinhGia` của `utils/tienVaiNhap.js`.

🔴 **Đọc cờ từ CSDL, không từ `order`:** `tinhGiaThanh()` được gọi từ **năm** nơi (`qlsx.js` ×2, `baocao.js`, `giaVonLenhSX.js`, `hangDoiGiaVon.js`), mỗi nơi nạp `order` bằng một câu SELECT khác nhau — có nơi không lấy cột `DaGiaoGiaCongDongGoi`. Dựa vào `order` là nhánh mới im lặng không chạy ở vài đường, mà con số chảy vào `GiaVonHangHoa` thì không ai soi lại (§0.1-1).

### 73.3 🔴 Hai lỗi CÓ SẴN ở đường cũ — CỐ Ý KHÔNG SỬA

Trên đường tìm, tôi gặp hai lỗi ở **nhánh lùi của đường cũ** (dùng cho lệnh nhà làm / gia công):

| Lỗi | Hậu quả |
|---|---|
| Không lọc `LaTraNCC` | Đơn có phiếu **trả vải về NCC** bị cộng phần trả lại vào vải đã dùng ⇒ **giá thành cao hơn thật** |
| Luôn nhân `KGXuat` | Cây vải **mua theo mét** bị nhân giá-mét với số KG ⇒ sai đại lượng |

**Không sửa**, vì anh dặn "2 cờ kia để nguyên" — sửa là đổi giá thành của các lệnh nhà làm / gia công đang chạy, mà số đó đã chảy vào `GiaVonHangHoa` và báo cáo lãi/lỗ. Bộ kiểm có phép **canh ngược**: nếu ai đó "dọn dẹp" cho nhất quán thì bộ kiểm đỏ ngay.

Anh gật một câu là tôi sửa, thành bản riêng, kèm danh sách lệnh bị đổi số trước khi chạy.

### 73.4 Việc anh phải làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (24 file).
2. Ctrl+F5 (`module.qlsx.js` → `?v=10.97`).

**Không có migration.** Nhưng cần `migration_v926` (cột `DaGiaoGiaCongDongGoi`) — chưa chạy thì phần mềm coi như không tích và chạy đường cũ, **không gãy**.

| Thử | Mong đợi |
|---|---|
| Mở giá thành một lệnh **có tích Giao gia công đóng gói** | Bảng 1 đổi tên thành **"1. Vải theo PHIẾU XUẤT KHO"**, cột **"KG-mét đã xuất"**, có dòng giải thích bên dưới |
| Số tiền vải của lệnh đó | = tổng KG/mét đã xuất kho cho lệnh × đơn giá nhập của từng cây (đã gồm phí VC) |
| Lệnh đó có phiếu **trả vải về NCC** | Phần trả lại **không** bị tính vào |
| Mở giá thành lệnh **nhà làm** hoặc **gia công thường** | **Không đổi một đồng** — vẫn "1. Vải theo từng cây đã cắt" |
| `node utils\kiem_gia_vai_gia_cong_dong_goi.js` | TẤT CẢ PHÉP KIỂM ĐẠT |

### 73.5 🔴 Giá vốn đã nạp của lệnh cũ KHÔNG tự đổi

`giaThanh1SP` được ghi vào `GiaVonHangHoa` **lúc lập phiếu nhập kho**. Lệnh đóng gói nào **đã nhập kho trước bản này** vẫn giữ giá vốn cũ (thiếu tiền vải) cho tới khi nạp lại.

Tôi **không** tự chạy lại hàng loạt — đó là việc không hoàn lại được (§2). Muốn cập nhật thì dùng nút nạp giá vốn ở Báo cáo, và nên làm sau khi đã xem lại vài lệnh bằng mắt.

### 73.6 Đã chạy thật

| Phép thử | Kết quả |
|---|---|
| `node --check` `qlsx.js` + `module.qlsx.js` | ✅ |
| **So câu SQL đường cũ với bản đã commit** (`git show HEAD`) | ✅ **giống hệt từng ký tự** — hai cờ kia chắc chắn không bị đụng |
| Bộ kiểm mới `kiem_gia_vai_gia_cong_dong_goi.js` (24 mục) | ✅ |
| `kiem_qlsx_v1091/1092/1093`, `kiem_sua_phieu_bh_tu_congno` | ✅ ĐẠT |
| Quét ký tự điều khiển | ✅ sạch |

> **Chưa kiểm được:** câu SQL mới **chưa chạy trên CSDL thật** — sandbox không nối tới SQL Server. Lần đầu mở giá thành một lệnh đóng gói, nếu ra lỗi "Invalid column name" thì báo tôi ngay (đã dò cột `LaTraNCC`, `SoMet`, `DaGiaoGiaCongDongGoi` trước, nhưng chỉ chạy thật mới chắc).

### 73.7 Giả định — anh bác được thì nói

1. **Lấy TẤT CẢ vải đã xuất cho lệnh**, kể cả phần chưa dùng hết. Với lệnh giao ra ngoài thì vải đã đi là đã mất, nên tính hết là đúng. Nếu anh muốn trừ phần nhà gia công trả về thì phải có phiếu nhập lại vải — nói nếu có.
2. **"Giá" = đơn giá nhập của cây + phí vận chuyển**, y như đường cũ. Không phải giá bình quân kho, không phải giá gõ tay.
3. **Dòng "Giá thành 1 SP theo sổ cắt"** (v10.76, `giaThanhCat1SP`) với lệnh đóng gói vẫn **trống** vì không có sổ cắt. Đó là dòng chỉ để xem, không vào giá vốn — để trống đúng hơn là bịa một mẫu số.

---

## 74. 🆕 v10.98 — TEM NHÃN: ĐẬM / NGHIÊNG CHO MỌI LOẠI KHỐI + BỎ MỘT KÝ TỰ NUL THẬT (Nguyen 21/12/2026, **không có migration**)

Nguyen: *"chỉnh sửa tem mã vạch thêm chức năng đậm nhạt của khối. tất cả các khối, chữ đều có đậm, nhạt, nghiêng"* → chốt bỏ "nhạt": *"tem nhãn nhạt bỏ qua vì chỉ là chỉnh chữ đậm hay không đậm"*.

### 74.1 Hoá ra đã có một nửa

`k.dam` và `k.nghieng` **đã nằm trong mẫu tem từ lâu**, và `bind('kDam')` / `bind('kNghieng')` đã ở phần chung. Thiếu đúng hai thứ: **ô tích chỉ hiện cho khối Chữ**, và **renderer chỉ dùng chúng ở nhánh Chữ**.

### 74.2 🔴 Cái bẫy suýt làm hỏng mọi mẫu tem đang chạy

`themKhoi()` tạo **mọi** khối với `dam: 1` (mặc định từ đầu), trong khi ô tích **chưa bao giờ** hiện cho Khung / Mã vạch / Hợp quy. Mở ô ra mà đọc thẳng `k.dam` thì **mọi mẫu tem cũ đột nhiên viền dày gấp đôi, dãy số mã vạch thành đậm** — tem in ra khác hẳn mà không ai đụng vào gì.

**Cách chặn:** thêm cờ `dinhDang`. Khối **không phải chữ** chỉ nghe theo Đậm/Nghiêng khi người dùng **đã tự tích** (lúc tích thì `dinhDang = 1`). Khối Chữ giữ nguyên hành vi cũ. Hàm `dinhDangCua(k)` là nơi duy nhất quyết định — bộ kiểm **chạy thật** hàm đó cho cả 5 loại khối.

### 74.3 Từng loại khối hiểu Đậm/Nghiêng thế nào

| Khối | Đậm | Nghiêng |
|---|---|---|
| Chữ | font-weight 700 | italic |
| Mã vạch | **dãy số dưới vạch** (JsBarcode `fontOptions`) | italic dãy số |
| Hợp quy | **dòng chữ quy chuẩn** | italic dòng đó |
| Khung | **viền dày gấp đôi** | — không có chữ, **không vẽ ô** |
| Ảnh | — | — **không vẽ ô nào**, nói rõ vì sao |

🔴 **Vạch mã vạch KHÔNG đổi nét.** Làm vạch đậm hay mảnh đi là máy quét đọc sai, mà phát hiện sau khi in vài nghìn con tem thì không gỡ được. Màn hình nói thẳng câu này ngay tại chỗ tích.

Chỗ nào không có tác dụng thì **không vẽ ô** kèm một câu giải thích — thà nói thẳng còn hơn để một nút bấm vào mà không có gì xảy ra.

🔴 **Khoá cache mã vạch phải gồm đậm/nghiêng.** `svgMaVach` nhớ chuỗi SVG theo khoá để in 300 tem không gọi JsBarcode 300 lần. Thiếu hai cờ trong khoá là bật Đậm xong SVG cũ được dùng lại — bấm mà không thấy gì đổi.

### 74.4 🔴 Tìm thấy một ký tự NUL THẬT — và vì sao v10.95 sót nó

`frontend/js/module.tailieukythuat.js:817` có **ký tự NUL gõ thẳng** vào mã nguồn:

```
const k = khoa || '<NUL>chuakhai';
```

Dùng làm khoá "chưa khai vật liệu" — đúng kiểu dấu ngăn đã sửa ở v10.95. Nay đổi thành `const KHOA_CHUA_KHAI = String.fromCharCode(0) + 'chuakhai';`.

**Vì sao lần trước sót:** phép quét của tôi ở v10.95 dùng `grep -P '[\x00-...]'`, mà **`grep -P` không bắt được byte NUL**. Chính bộ kiểm `kiem_tem_nhan.js` của dự án (viết bằng JS) đã báo đỏ chỗ này từ trước — không ai đọc vì bộ kiểm đó đang đỏ 10 mục.

⇒ **Từ nay quét ký tự điều khiển phải bằng JS, đừng tin `grep -P`.** Bộ kiểm mới làm đúng như vậy.

### 74.5 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` (28 file) → Ctrl+F5. **Không có migration.** `module.temnhan.js` và `module.tailieukythuat.js` → `?v=10.98`.

| Thử | Mong đợi |
|---|---|
| Mở **mẫu tem cũ** bất kỳ, xem trước | **Giống hệt trước** — khung không dày lên, số dưới mã vạch không đậm lên |
| Bấm vào khối **Mã vạch** | Có ô **Đậm** / **Nghiêng**, **chưa tích**, kèm cảnh báo vạch không đổi |
| Tích Đậm ở khối Mã vạch | **Dãy số** dưới vạch đậm lên ngay; **vạch giữ nguyên** |
| Bấm khối **Khung** | Chỉ có ô **Đậm** (tích vào = viền dày gấp đôi); nói rõ vì sao không có Nghiêng |
| Bấm khối **Ảnh** | Không có ô nào, có một câu giải thích |
| In thử một lô tem rồi **quét bằng máy quét** | Đọc ra đúng mã như trước |
| `node utils\kiem_dinh_dang_khoi_tem.js` | TẤT CẢ PHÉP KIỂM ĐẠT |

### 74.6 Còn đỏ, không phải do bản này

`kiem_tem_nhan.js` còn **9 mục SAI** (trước bản này là 10 — tôi đã chữa 1: phép kiểm ghim chữ ký cũ `dungSvgMaVach(ma, k)` trong khi tham số `chuHien` đã thêm từ v10.51, đỏ oan vĩnh viễn).

Chín mục còn lại đều **không liên quan** tới bản này: dải size `migration_v859`, hỏi lại trước khi đánh dấu đã in, `OBJECT_ID`, số thứ tự màu trên tem, ảnh nhỏ `thumb`, hai nguồn màn in, `ghiMaTenSPVaoLenh`, cột `ThanhPhanVai`, và một phép kiểm phủ định `"<Empty>"` đang bắt nhầm chính câu ghi chú giải thích nó (§2 — bẫy phép kiểm phủ định theo nguyên văn).

Vì thế `kiem_tem_nhan.js` **cố ý không** nằm trong vòng tự chạy của `.bat`. Anh muốn rà thì nói, làm thành bản riêng.

---

## 75. 🆕 v10.99 — Ô NHẬP SỐ LƯỢNG HÀNG THÀNH PHẨM CHO LỆNH GIAO GIA CÔNG ĐÓNG GÓI — `migration_v932` (Nguyen 21/12/2026)

Nguyen: *"tính giá thành lệnh sx gắn cờ gia công đóng gói vừa làm xong thêm dòng nhập số lượng hàng thành phẩm"*.

### 75.1 Vì sao lệnh đóng gói không có mẫu số

Giá thành chia cho mẫu số lấy theo chuỗi: **SL QC đạt → phiếu nhập kho → luỹ kế Kho nhập → SL cắt**.

Lệnh kênh 3 **bỏ hẳn công đoạn QC** (v10.68) và **không có sổ cắt** (v10.97 — cả lô vải đi ra ngoài). Chưa lập phiếu nhập kho thì **cả bốn nguồn đều 0** ⇒ `giaThanh1SP = null` ⇒ màn giá thành trống trơn, không có cách nào ra số.

### 75.2 Đã rà trước khi đẻ cột mới (§7)

| Chỗ có sẵn | Vì sao không dùng được |
|---|---|
| `DonHangSanXuat.TongSoLuong` | số **kế hoạch** của lệnh, không phải thành phẩm thực nhận |
| `GiaThanhChotSL` | **kết quả** chụp lại lúc chốt giá thành, không phải ô nhập |
| `SanLuongTheoLenh.SoLuong` | sản lượng theo **từng nhân viên** để tính lương — mượn vào đây là bóp méo bảng lương |

Không chỗ nào đang giữ con số này ⇒ thêm **một** cột `DonHangSanXuat.SLThanhPham DECIMAL(12,2) NULL`, không backfill, không đụng dòng dữ liệu nào đang có.

### 75.3 🔴 Thứ tự ưu tiên — chứng từ luôn thắng số gõ tay

```
phiếu nhập kho / QC đạt   >   số gõ tay   >   SL cắt
```

Lập phiếu nhập kho rồi thì **phiếu thắng**, số gõ tay tự lùi về làm số dự phòng — và màn hình nói thẳng câu đó. Để số gõ tay đè lên chứng từ là mở đường cho một con số không ai đối chiếu được chảy vào giá vốn.

🔴 **Số gõ tay KHÔNG được nhét vào `slNhapKho`.** `donViSLDungTinh` — cờ mà `giaVonLenhSX.js` dùng để quyết định **có ghi `GiaVonHangHoa` hay không** — đọc `slNhapKho > 0 && mauSoTinCay`. Nhét vào là số gõ tay lặng lẽ trở thành căn cứ ghi giá vốn. Giữ riêng biến `slGoTay`, công thức cờ kia **không đổi một ký tự**.

`nguonSL` tự nhận là *"SL thành phẩm GÕ TAY (lệnh giao gia công đóng gói — chưa có phiếu nhập kho)"* để người đọc biết ngay con số chưa có chứng từ nào đỡ.

### 75.4 Đã làm

| File | Sửa |
|---|---|
| `database/migration_v932.sql` | **MỚI** — thêm cột, có cổng gác `COL_LENGTH`, chạy lại lần hai không nổ |
| `routes/qlsx.js` | Đọc số gõ tay (chỉ khi có cờ đóng gói + có cột); chen vào chuỗi mẫu số; trả `coCotSLThanhPham` + `slThanhPhamGoTay`; thêm `PUT /giathanh/:maDH/slthanhpham` |
| `module.qlsx.js` | Ô nhập + nút Lưu ngay dưới bảng tổng kết. **Không hiện ở bản in** |
| `utils/kiem_cot_migration.js` | Thêm `SLThanhPham` vào danh sách cột phải có |

Route lưu **từ chối** lệnh không tích cờ đóng gói (kèm lý do), và **nói rõ phải chạy migration nào** nếu máy chủ chưa có cột. Ô trống ⇒ ghi **NULL** (xoá số), không ghi 0 — "0" và "chưa khai" là hai nghĩa khác nhau.

### 75.5 Việc anh phải làm

1. 🔴 **Chạy migration TRƯỚC khi restart:**
   `sqlcmd -S server -d QLNoiBo -i "database\migration_v932.sql"`
   (Bộ chép `.bat` tự kiểm cột trước khi restart; thiếu cột là nó **dừng**, không restart.)
2. Bấm đúp `COPY_LEN_MAY_CHU.bat` (29 file).
3. Ctrl+F5 — `module.qlsx.js` → `?v=10.99`.

| Thử | Mong đợi |
|---|---|
| Mở giá thành lệnh **có tích Giao gia công đóng gói**, chưa có phiếu nhập kho | Có ô **"Số lượng hàng thành phẩm"** + nút Lưu dưới bảng tổng kết |
| Gõ số rồi Lưu | Giá thành 1 SP và Tổng chi phí hiện ra ngay; dòng nguồn ghi **"SL thành phẩm GÕ TAY"** |
| Lập phiếu nhập kho cho lệnh đó rồi mở lại | Mẫu số đổi sang **phiếu**; ô vẫn còn nhưng có dòng cam: *đã có phiếu nhập kho — số gõ tay chỉ còn là số dự phòng* |
| Để trống ô rồi Lưu | Xoá số gõ tay, mẫu số về đúng chuỗi cũ |
| Mở giá thành lệnh **nhà làm / gia công thường** | **Không có ô nào** — không đổi gì |
| Bấm **In** bảng giá thành | Tờ in **không có** ô nhập |
| Chưa chạy migration | Màn hiện ô cam chỉ thẳng câu `sqlcmd` phải chạy; bấm Lưu cũng ra đúng câu đó, không ra lỗi SQL |

### 75.6 Đã chạy thật

`node --check` ✅ · bộ kiểm `kiem_gia_vai_gia_cong_dong_goi.js` nay **40 mục** (24 cũ + 16 mục mới cho v10.99) ✅ · 5 bộ kiểm khác vẫn ĐẠT ✅ · quét ký tự điều khiển **bằng JS** (không dùng `grep -P`) — sạch ✅

> **Chưa kiểm được:** chưa chạy trên CSDL thật (sandbox không nối SQL Server). Câu `UPDATE` và câu đọc cột đều đã dò cột trước, nhưng lần đầu dùng mà ra lỗi thì báo tôi.

### 75.7 Giả định — anh bác được thì nói

1. **Chứng từ thắng số gõ tay.** Nếu anh muốn ngược lại (gõ tay đè phiếu), nói — nhưng tôi khuyên không: số gõ tay không có đường đối chiếu, mà nó chảy vào giá vốn.
2. **Chỉ lệnh đóng gói mới có ô này.** Lệnh kênh khác đủ chuỗi mẫu số rồi.
3. **Số gõ tay KHÔNG tự nạp vào `GiaVonHangHoa`.** Giá vốn chỉ nạp lúc lập phiếu nhập kho — lúc đó đã có số thật của phiếu. Muốn giá vốn theo số gõ tay thì phải nói riêng, và đó là đổi nguyên tắc.

---

## 76. 🆕 v11.00 — LỆNH GIAO GIA CÔNG ĐÓNG GÓI: KHO NHẬP BỎ ĐỐI CHIẾU VỚI SỔ CẮT (Nguyen 21/12/2026, **không có migration**)

Nguyen: *"những lệnh sx gắn cờ gia công đóng gói, công đoạn nhập kho bỏ đối chiếu số lượng với sổ cắt"*.

### 76.1 Cơ chế đối chiếu đang nằm ở đâu

Luật **trần sau cắt** (v10.08): *"các công đoạn sau công đoạn cắt không được nhập quá số lượng tổng sổ cắt của bàn đó"* — chặn **cứng** ở cả máy chủ (`kiemTranSauCat`) lẫn màn hình.

Và nó **đã có sẵn một đường bỏ qua** từ v10.85: `lenhCatONha()`. Lệnh khai *không cắt ở nhà* thì:
- `kiemTranSauCat` trả `[]` ngay — không đối chiếu;
- danh sách màu đổi sang **khai tay** (Tem nhãn › Thông tin sản phẩm);
- màn hình hiện "—" thay vì 0 ở các ô *SL từ Cắt* / *Còn lại*.

### 76.2 Đã làm — một dòng, cả hai đầu tự theo

Lệnh giao gia công đóng gói là **cả lô vải đi ra ngoài** ⇒ ở nhà không cắt. Nên `lenhCatONha()` nay trả **false** cho lệnh có cờ đó:

```
if (await lenhDongGoi(pool, id)) return false;
```

Vì máy chủ trả `nguonMauTienDo` cho màn hình từ chính hàm này, **màn hình tự theo** — không phải sửa logic chặn ở frontend.

🔴 **OR lúc ĐỌC, KHÔNG ghi đè cột `CatONha`** (bài học v10.68). Ghi đè là bóp dữ liệu gốc: bỏ tích đóng gói thì `CatONha` mắc kẹt ở 0 mà không ai biết vì sao. Bộ kiểm canh: chỉ có **đúng một** câu `UPDATE … SET CatONha` và nó nằm trong `ghiCatONha()` — hàm người dùng tự bấm.

**Gom câu hỏi về một chỗ (§0.2):** *"lệnh này có tích đóng gói không"* trước bản này được hỏi bằng **ba** câu SQL chép tay (v10.97 `tinhGiaThanh`, v10.99 route lưu SL, và chỗ mới). Nay tất cả đi qua `lenhDongGoi()` — bộ kiểm **đếm** câu SQL đó phải bằng đúng 1.

**Badge "✂️ Có N sơ đồ cần cắt"** ở danh sách lệnh cũng tắt cho lệnh đóng gói — không thì tổ Cắt vẫn thấy lệnh mình không bao giờ phải cắt, và còn bị kéo vào bộ lọc quyền ngay dưới. Chỗ này đọc **từ cột đã SELECT sẵn**, không gọi hàm dò từng dòng (vòng lặp cả danh sách = N câu SQL cho một màn hình).

**Băng báo trên màn nói đúng lý do.** Câu cũ khuyên *"mở Ghi tiến độ › Kỹ thuật chọn lại Cắt ở nhà"* — với lệnh đóng gói thì khuyên đó **sai**, tích lại cũng không đổi được. Nay băng báo branch theo lý do, và chỉ đúng việc: *muốn có đối chiếu thì bỏ tích Giao gia công đóng gói*.

### 76.3 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 (`module.qlsx.js` → `?v=11.00`). **Không có migration mới.**

| Thử | Mong đợi |
|---|---|
| Ghi tiến độ **Kho nhập** cho lệnh **có tích Giao gia công đóng gói** | Nhập được số **bất kể sổ cắt** — không còn bị chặn |
| Các ô *SL từ Cắt* / *Còn lại* của lệnh đó | Hiện **"—"**, không hiện số 0 |
| Băng vàng trên form | *"Lệnh này giao gia công đóng gói — cả lô vải đi ra ngoài nên ở nhà không có sổ cắt… Muốn có đối chiếu thì bỏ tích Giao gia công đóng gói"* |
| Danh sách lệnh | Lệnh đóng gói **không** còn badge *"✂️ Có N sơ đồ cần cắt"* |
| Lệnh **nhà làm / gia công thường** | Vẫn chặn như cũ, **không đổi một chút nào** |
| Lệnh khai *không cắt ở nhà* (v10.85) | Vẫn như cũ, băng báo giữ nguyên câu khuyên cũ |

### 76.4 Đã chạy thật

`node --check` ✅ · bộ kiểm giá thành nay **49 mục** (thêm mục 7 cho v11.00) ✅ · `kiem_qlsx_v1092` **chạy thật** hàm `ConPhaiCat`: lệnh đóng gói ⇒ `false` dù `CatONha = 1`; không tích ⇒ `true` như cũ ✅ · 6 bộ kiểm tự chạy đều ĐẠT ✅ · quét ký tự điều khiển bằng JS — sạch ✅

**Hai phép kiểm vỡ vì chính thay đổi này, đã sửa chứ không xoá (§5):**
- `kiem_qlsx_v1092` ghim nguyên văn biểu thức `ConPhaiCat` — đổi sang hình dạng mới, **và sửa luôn bản sao cục bộ** trong bộ kiểm, không thì nó trôi khỏi bản thật.
- Phép kiểm `laDongGoi = !!rDG.c` — đổi thành phép kiểm của hình dạng mới (hỏi qua `lenhDongGoi`, đếm câu SQL = 1). **Chính phép kiểm này bắt được một lỗi thật của tôi**: route v10.99 còn chép lại câu hỏi đó; đã sửa mã, không nới phép kiểm.

### 76.5 Giả định — anh bác được thì nói

1. **Đóng gói ⇒ không cắt ở nhà**, áp cho cả hai hệ quả: bỏ đối chiếu **và** danh sách màu lấy từ Tem nhãn › Thông tin sản phẩm. Nếu có lệnh đóng gói nào anh **vẫn cắt ở nhà** thì cách này sai — nói ngay, tôi tách thành hai luật riêng.
2. **Lệnh đóng gói phải khai màu ở Tem nhãn › Thông tin sản phẩm**, nếu không form Kho nhập sẽ không có màu nào để chọn. Băng vàng trên form đã chỉ đường.
3. **Không đụng cột `CatONha`.** Lệnh đóng gói mà ai đó đã tích tay *"không cắt ở nhà"* thì kết quả vẫn thế — hai đường cùng một đích.

---

## 77. 🔴 v11.01 — SỬA LỖI: MÀN HÌNH VẪN CHẶN "chỉ còn 0" DÙ MÁY CHỦ ĐÃ CHO GHI (Nguyen 21/12/2026)

Nguyen gửi ảnh màn hình trên một lệnh giao gia công đóng gói:

> **KHÔNG ghi được — vượt sổ cắt của bàn đó:**
> • Phấn: nhập 711 / chỉ còn 0 · Tím Cà: nhập 738 / chỉ còn 0 · Kem: nhập 720 / chỉ còn 0

### 77.1 Lỗi CÓ SẴN TỪ v10.85, không phải do v11.00

v10.85 bỏ chặn trần cho lệnh *"không cắt ở nhà"* ở **hai** chỗ:
- máy chủ: `kiemTranSauCat` → `lenhCatONha` → trả `[]`, **không chặn**;
- màn hình: ô *Còn lại* đổi thành **"—"** (không có mốc).

Nhưng **QUÊN** hàm chặn thật ở trình duyệt — `chanVuotSoCat()`. Nó vẫn so với trần đọc từ danh sách màu khai tay (`SoLuong = 0`) ⇒ **"chỉ còn 0"** ⇒ chặn sạch. Kết quả: **máy chủ cho ghi, trình duyệt không cho** — người dùng không có đường nào đi tiếp, vì `alert` là chặn cứng.

Ghi chú trong v10.85 còn viết *"máy chủ cũng đã bỏ chặn trần cho lệnh này nên hai bên nói cùng một chuyện"* — **câu đó sai** cho tới bản này.

v11.00 kéo lệnh đóng gói vào diện "không cắt ở nhà", nên lỗi cũ lộ ra ở đó luôn. Lệnh khai tay *"không cắt ở nhà"* (v10.85) thì **đã dính lỗi này từ 11/12/2026**.

### 77.2 Sửa

Một câu, đặt **trước mọi tính toán** trong `chanVuotSoCat()`:

```
if (mauTuKhaiTay) return true;
```

`mauTuKhaiTay` là **chính cờ** mà ô *Còn lại* dùng để hiện "—" ⇒ một cờ, một câu trả lời ở cả hai nơi (§0.2).

Đã chứng minh bằng cách chạy thật: cả hai nằm trong **cùng một hàm** `openProgressForm` (dòng 4903 và 5144) nên không có chuyện ngoài tầm nhìn, và câu bỏ qua đứng **trước** vòng tính trần. Bộ kiểm canh cả hai điều đó.

### 77.3 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` → **Ctrl+F5** (`module.qlsx.js` → `?v=11.01`).

⚠️ Đây là lỗi ở **trình duyệt**, nên `pm2 restart` một mình **không chữa được** — bắt buộc phải Ctrl+F5 để lấy bản JS mới.

| Thử | Mong đợi |
|---|---|
| Ghi Kho nhập cho lệnh **đóng gói** với số lớn | **Ghi được**, không còn hộp "KHÔNG ghi được — vượt sổ cắt" |
| Lệnh khai *"không cắt ở nhà"* (v10.85) | Cũng ghi được — lỗi này đã dính từ 11/12, nay cùng khỏi |
| Lệnh **có sổ cắt** bình thường, nhập quá số cắt | **Vẫn bị chặn như cũ** — luật trần không đổi một chút nào |

---

## 78. 🔴 v11.01 — TEM: SỬA LỖI "CHỌN ĐẬM XONG LƯU LẠI VỀ NHƯ CŨ" + IN ĐEN TUYỀN (Nguyen 21/12/2026)

### 78.1 🔴 Lỗi tôi gây ra ở v10.98: trùng tên cờ ⇒ lưu là mất tích

Nguyen: *"Chữ số của mã vạch chưa chọn đậm được, chọn đậm xong lưu lại về như cũ."*

v10.98 đặt cờ "khối này đã chọn dùng Đậm/Nghiêng" tên là **`dinhDang`** — **trùng** với ô **"Định dạng: Tiền"** đã có từ lâu của khối chữ. `chuanHoaMau()` ở `backend/utils/temNhan.js` chuẩn hoá:

```
dinhDang: k.dinhDang === 'tien' ? 'tien' : '',
```

⇒ số `1` của tôi bị biến thành `''` **ngay lúc lưu** ⇒ mở lại là mất tích.

🔴 **Ngay trên dòng đó có ghi chú cảnh báo đúng tình huống này**, viết từ v10.51:

> *"BA THUỘC TÍNH MỚI PHẢI KHAI Ở ĐÂY. Hàm này DỰNG LẠI từng khối theo danh sách trắng, thuộc tính nào không liệt kê thì BIẾN MẤT lúc lưu — người dùng tick xong, lưu, mở lại thấy mất tick mà không hiểu vì sao."*

Tôi đọc rất kỹ `module.temnhan.js` nhưng **không mở `backend/utils/temNhan.js`** trước khi thêm thuộc tính mới. Đúng §0.1-1 (*"tìm xem ai đang dùng thứ mình sắp đổi"*) mà tôi bỏ qua.

**Sửa:**
- Đổi tên cờ thành **`daChonDamNghieng`** — không đụng ai.
- **Khai vào danh sách trắng** của `chuanHoaMau()`.
- Bộ kiểm thêm mục **3b** soi thẳng `backend/utils/temNhan.js`: cờ phải có trong danh sách trắng, `dinhDang` phải giữ nguyên nghĩa cũ. Đây chính là phép kiểm lẽ ra đã bắt được lỗi.

**Đã chạy thật `chuanHoaMau()`** với ba khối: barcode `daChonDamNghieng:1` → giữ `1`; khung `0` → `0`; text `dinhDang:'tien'` → vẫn `'tien'`.

> ⚠️ Mẫu tem nào anh đã bấm Đậm cho Mã vạch / Hợp quy / Khung trong lúc chạy v10.98 thì **tích đó đã không được lưu** — phải tích lại sau khi lên bản này.

### 78.2 🔴 Tem in mờ: `printHtml` đặt `color:#111`, không phải đen

Nguyen: *"Mẫu tem in ra đang bị mờ không được rõ nét như in từ bartender."*

`printHtml` (dùng chung cho mọi bản in) đặt `body{color:#111}` — gần đen nhưng **không phải đen**. Con tem không khai màu chữ nên **thừa kế** nó.

Máy in tem nhiệt chỉ có **đen / trắng**, không có mức xám. Gặp `#111` trình điều khiển buộc phải **phá nửa tông** — in chấm thưa để giả màu xám — nên nét chữ rỗ và nhạt. BarTender in `#000` đặc nên nét.

**Sửa:** ép `color:#000` ở **bọc ngoài con tem** (`veTemHtml`), áp cho cả xem trước lẫn bản in. **Không sửa `printHtml`** — hàm đó dùng chung cho phiếu thu/chi, sổ công nợ, phiếu bán hàng, HRM… đổi ở đó là đổi mọi tờ in mà không ai yêu cầu (§0.1-1).

### 78.3 Còn hai thứ nữa làm tem kém nét — CHƯA sửa, chờ anh quyết

| Chỗ | Vấn đề | Vì sao chưa tự sửa |
|---|---|---|
| `dungSvgMaVach` dòng ~165: `preserveAspectRatio="none"` | SVG mã vạch bị **kéo giãn lệch tỉ lệ** cho vừa khối ⇒ bề rộng vạch thành số lẻ ⇒ vạch nhoè, và **có thể ảnh hưởng máy quét** | Bỏ nó đi là **đổi bố cục** mã vạch trên mọi mẫu tem đang chạy. Phải anh gật |
| Mã vạch chưa có `shape-rendering="crispEdges"` | Trình duyệt **khử răng cưa** cạnh vạch ⇒ viền xám quanh mỗi vạch | Đây là thứ máy quét đọc. Đổi cách vẽ vạch phải **in thử + quét thử** rồi mới dám giao |

🔴 **Nói thẳng một điều:** in HTML từ trình duyệt **không bao giờ nét bằng BarTender**. BarTender nói chuyện thẳng với trình điều khiển máy in ở **đúng độ phân giải thật** của máy (203/300 dpi), vẽ từng chấm. Trình duyệt dựng trang ở 96 dpi rồi để trình điều khiển phóng to — bước phóng đó luôn sinh khử răng cưa. Màu đen tuyền gỡ được phần lớn chỗ nhạt, nhưng muốn nét bằng BarTender thì phải đổi cách in, không phải sửa CSS.

**Việc anh thử trước khi tôi làm tiếp:** mở cài đặt máy in tem, tăng **độ đậm / darkness** và đặt chất lượng in cao nhất, rồi in lại một tem. Đó thường là nửa còn lại của vấn đề và không tốn dòng mã nào.

### 78.4 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` (30 file) → **Ctrl+F5**.

| Thử | Mong đợi |
|---|---|
| Thiết kế mẫu → khối **Mã vạch** → tích **Đậm** → **Lưu** → mở lại | Tích **vẫn còn**; dãy số dưới vạch in đậm |
| Khối chữ có **Định dạng: Tiền** | Vẫn định dạng tiền như cũ — không bị cờ mới giẫm lên |
| In thử một tem, so với tem BarTender | Chữ **đen đặc hơn rõ rệt**, hết rỗ xám |
| Quét mã vạch bằng máy quét | Đọc ra đúng mã như trước (bản này **không đụng cách vẽ vạch**) |

---

## 79. 🆕 v11.02 — TỒN THEO CÂY: XUẤT EXCEL + IN **THEO LỌC** (Nguyen 21/12/2026, **không có migration**)

Nguyen: *"Quản lý kho vải: tồn cây thêm chức năng in xuất exel theo lọc."*

### 79.1 Nút Xuất Excel cũ đang bỏ qua bộ lọc

Tab **Tồn theo cây** đã có `⬇️ Xuất Excel`, nhưng nó là một link thẳng tới `GET /api/khovai/rolls/export` — **xuất toàn bộ kho**, không biết ô tìm đang lọc gì. Lọc xong bấm xuất vẫn ra cả nghìn dòng. Nút **In** thì chưa có.

### 79.2 Đã làm

| File | Sửa |
|---|---|
| `routes/khovai.js` | Tách phần dựng Excel thành `xuatExcelTonCay()`; giữ `GET /rolls/export` (toàn bộ, **hành vi cũ không đổi**) và thêm `POST /rolls/export { ds }` — chỉ những mã cây gửi lên. **Một bộ cột cho cả hai đường** |
| `module.khovai.js` | Hai nút: **⬇️ Xuất Excel theo lọc** và **🖨️ In theo lọc** |

🔴 **Vì sao gửi DANH SÁCH MÃ CÂY chứ không gửi chữ trong ô tìm:** bộ lọc nằm ở màn hình (ô tìm + các popup bấm-để-xem-cùng-loại). Viết lại luật lọc đó ở máy chủ là **hai bản của một luật** (§0.2). Màn hình đã lọc rồi thì chỉ việc nói *"xuất đúng mấy cây này"*. Cùng khuôn với `POST /rolls/anh.zip` đã có sẵn trên chính tab đó.

Gửi danh sách rỗng ⇒ **không xuất gì**, chứ không lặng lẽ xuất tất cả — xuất nhầm cả kho ra Excel là chuyện khó phát hiện.

Cả hai nút đọc `dangHien` **lúc bấm** (biến được gán lại mỗi lần gõ ô tìm), nên luôn đúng cái đang nhìn thấy.

Bản in: 15 cột, có dòng **TỔNG** (số cây, KG nhập / đã xuất / còn, số mét / mét còn) và ghi rõ đang lọc theo chữ gì.

### 79.3 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` (32 file) → Ctrl+F5 (`module.khovai.js` → `?v=11.02`). **Không có migration.**

| Thử | Mong đợi |
|---|---|
| Tồn theo cây → gõ ô tìm → **⬇️ Xuất Excel theo lọc** | File `ton_theo_cay.xlsx` chỉ có **đúng số cây đang hiện** |
| Xoá ô tìm rồi xuất | Ra toàn bộ như cũ |
| **🖨️ In theo lọc** | Bản in đúng số cây đang hiện, có dòng TỔNG, ghi rõ chữ đang lọc |
| Lọc ra 0 cây rồi bấm | Báo *"Không có cây nào đang hiện"*, không tải file rỗng |

### 79.4 🔴 Giấy NGANG — chưa làm được, nói rõ vì sao

Bảng 15 cột đáng lẽ in ngang. Nhưng ép `@page{size:A4 landscape}` **không đủ**: `printHtml` **tự chia trang** và chiều cao một trang đang **khoá cứng theo A4 dọc**:

```
const caoTrang = Math.round((297 - 20) * MM);   // common.js
```

Xoay giấy mà không sửa con số đó thì nội dung **tràn khỏi trang** và số *"Trang k / n"* sai — nửa vời còn tệ hơn. Nên bản này để **giấy dọc**, thu nhỏ chữ xuống 10px cho 15 cột vừa bề ngang. Xong việc "chọn khổ giấy + chiều" (§80) thì đổi chỗ này đúng một dòng.

### 79.5 Zalo — "chụp ảnh công nợ gửi khách" ĐÃ CÓ từ v10.96, chỉ sai nhãn nút

Nguyen gửi ảnh màn **Sổ công nợ** kèm yêu cầu *"Zalo: Chụp ảnh cno gửi cho khách như ảnh gửi kèm"*.

Chức năng này **đã làm xong ở v10.96** (§72.3): màn Zalo → hội thoại đã gắn khách → nút cạnh dòng *"💰 Công nợ hiện tại"*. Hộp chọn **đến ngày** + **Tổng hợp / Chi tiết** + lời nhắn, rồi chụp ảnh gửi thẳng. Bản **Chi tiết** dựng đúng bố cục trong ảnh anh gửi: STT · Ngày · Loại · Số phiếu · Phát sinh · Thanh toán · Còn nợ luỹ kế · Diễn giải, kèm dòng TỔNG và ba ô ký tên.

**Lỗi của tôi:** v10.96 đổi Excel → ảnh nhưng **quên đổi nhãn nút** — nó vẫn ghi *"📊 Gửi file công nợ"* và chú giải vẫn nói *"Xuất file Excel"*. Nhãn nói sai việc nó làm thì người dùng không tìm ra chức năng mình đang cần. Nay là **📸 Gửi ảnh công nợ**.

---

## 80. 🆕 v11.03 — CHỌN KHỔ GIẤY + CHIỀU GIẤY CHO BẢN IN (Nguyen 21/12/2026, **không có migration**)

Nguyen: *"các bản in đều chọn được khổ giấy và chiều của giấy ngang, dọc"* → chốt cách làm: **"mỗi màn đặt sẵn + nút đổi khi cần"**.

### 80.1 Vì sao hộp in của trình duyệt không lo được

Chrome vốn cho chọn khổ + chiều. Lý do chọn xong vẫn ra sai: `printHtml` **tự chia trang** — bắt buộc phải thế, vì Chrome **không đánh số trang bằng CSS được** (`@page { @bottom-right }` chỉ các bộ dàn trang chuyên dụng mới có), mà mọi phiếu của nhà máy đều cần dòng *"Trang k / n"*.

Đã tự chia trang thì phải tự biết khổ giấy. Và A4 dọc đang khoá cứng ở **ba** chỗ:

| Chỗ | Dùng để |
|---|---|
| `@page{size:A4}` | báo trình duyệt khổ giấy |
| `iframe.style.width = '190mm'` | bề ngang để **ĐO** chiều cao nội dung |
| `caoTrang = (297 − 20) × MM` | chiều cao một trang để **CẮT** |

Sửa một chỗ mà quên chỗ khác ⇒ giấy xoay nhưng nội dung vẫn cắt theo A4 dọc ⇒ **tràn trang và số trang sai**.

### 80.2 Đã làm

| File | Sửa |
|---|---|
| `common.js` | Bảng `KHO_GIAY` (A4 / A5 / A3 / Letter) + `kichThuocGiay(kho, chieu)`. `printHtml` nhận `opts.khoGiay` / `opts.chieuGiay`; **cả ba chỗ trên lấy từ một nguồn**. Thêm `oChonKhoGiayHtml()` + `docChonKhoGiay()` dùng chung |
| `module.khovai.js` | Tồn theo cây: ô chọn cạnh nút In, **mặc định A4 NGANG** (bảng 15 cột) |

🔴 **MẶC ĐỊNH KHÔNG ĐỔI.** Không truyền gì ⇒ vẫn **A4 dọc 210×297**, đúng từng milimét như trước. `printHtml` dùng cho MỌI bản in của nhà máy — lệch mặc định là lệch tất cả cùng lúc. Bộ kiểm **chạy thật** và canh đúng điều đó.

`@page` khai bằng **mm cụ thể** (`210mm 297mm`), không dùng từ khoá `A4 landscape` — các trình duyệt hiểu từ khoá đó khác nhau.

Lựa chọn **nhớ RIÊNG theo từng màn** (khoá `khoGiay_<màn>` trong localStorage): sổ công nợ hay in ngang, phiếu thu hay in dọc — nhớ chung một chỗ là màn này đổi thì màn kia đổi theo. Trình duyệt chặn localStorage thì lùi về mặc định của màn, **không làm chết nút In**.

### 80.3 Màn nào đã có ô chọn

Mới **Tồn theo cây**. Các màn khác giữ nguyên A4 dọc như cũ — thêm ô chọn cho từng màn là **một dòng**:

```
${oChonKhoGiayHtml('<tên màn>', 'A4', 'doc')}      ← cạnh nút In
const kg = docChonKhoGiay('<tên màn>', 'A4', 'doc');
printHtml(tieuDe, than, { khoGiay: kg.kho, chieuGiay: kg.chieu });
```

Anh chỉ chỗ nào cần trước, tôi gắn — hoặc gắn một lượt cho hết. Chưa gắn đại trà vì mỗi màn có mặc định hợp lý khác nhau, mà tôi **không in thử được ở đây**.

### 80.4 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` (34 file) → **Ctrl+F5** (`common.js` → `?v=11.03`). **Không có migration.**

| Thử | Mong đợi |
|---|---|
| Tồn theo cây → **🖨️ In theo lọc** | Ra **giấy ngang**, 15 cột đọc được, dòng *"Trang k / n"* đúng |
| Đổi ô sang **Dọc** rồi in | Ra giấy dọc, số trang vẫn đúng |
| Đóng trình duyệt, mở lại, vào tab đó | **Nhớ** lựa chọn lần trước |
| In **phiếu thu / phiếu lương / sổ công nợ / phiếu bán hàng** | **Không đổi gì** — vẫn A4 dọc đúng như trước |

### 80.5 🔴 18 BỘ KIỂM ĐANG ĐỎ SẴN — không phải do bản này

Chạy toàn bộ bộ kiểm có đọc `common.js`: **18 bộ đỏ TRƯỚC khi tôi sửa, và đúng 18 bộ đó đỏ sau khi sửa** — đã đo bằng cách phục hồi bản `common.js` cũ rồi chạy lại, kết quả **giống hệt từng dòng**. Thay đổi v11.03 không làm hỏng bộ nào.

Nhưng con số 18 là thứ đáng lo riêng. §2 đã ghi: *"bộ kiểm luôn đỏ thì không ai đọc nữa"* — và **chính phiên này đã chứng minh**: ký tự NUL trong `module.tailieukythuat.js` được `kiem_tem_nhan.js` báo đỏ từ lâu mà không ai thấy, vì bộ đó đang đỏ 10 mục.

Đề nghị làm một bản riêng: rà 18 bộ, mỗi bộ quyết **sửa mã** hay **sửa phép kiểm sai**, để danh sách về xanh. Lúc đó mới đưa được chúng vào vòng tự chạy của `.bat`.

---

## 81. 🆕 v11.04 — ẢNH CÔNG NỢ DÙNG NHÃN "GỬI MẪU" CHUNG · GIẤY NGHỈ PHÉP A5 NGANG (Nguyen 21/12/2026, **không có migration**)

### 81.1 Ảnh công nợ — bộ cột đã đúng từ v10.96, thiếu đúng phần "gửi mẫu"

Nguyen gửi lại ảnh màn **Sổ công nợ** kèm *"zalo gửi ảnh công nợ chụp kiểu này, giống ảnh phiếu bán hàng"*.

Đối chiếu: ảnh v10.96 **đã đúng bộ cột của màn đó** (STT · Ngày · Loại · Số phiếu · Phát sinh · Thanh toán · Còn nợ luỹ kế · Diễn giải). Khác đúng một thứ: **dòng gửi mẫu**.

🔴 **Lỗi thiết kế của tôi ở v10.96:** màn sổ công nợ tô **nền vàng** cho dòng gửi mẫu và có câu chú thích dưới bảng; ảnh của tôi thì tự chế chữ `(gửi mẫu)`. Mà dự án **đã có hàm chung `nhanGuiMau()`** từ v9.10 — ghi rõ *"một hàm, bốn nơi gọi"* — và nó đã học một bài tôi không biết:

> 🔴 **Bản in không được chỉ dựa vào màu nền** — trình duyệt mặc định TẮT in nền, nên dòng nền vàng `#fffbe6` in ra là **trắng trơn**. Nhãn phải là **chữ có viền** để đọc được cả khi in đen trắng.

Khách nhận ảnh rồi **in ra đối chiếu** là chuyện thường — nên nhãn phải đọc được không phụ thuộc màu nền. Nay ảnh dùng **đúng `nhanGuiMau()`** (nhãn thứ **năm** nơi gọi), tô nền vàng như màn, và chép **nguyên văn** câu chú thích của màn sổ công nợ.

### 81.2 Giấy nghỉ phép in A5 ngang

Một dòng, nhờ cơ chế v11.03:

```js
printHtml(`Giay nghi …`, buildPhieuNghiBody(r), { noLetterhead: true, khoGiay: 'A5', chieuGiay: 'ngang' });
```

`printHtml` dùng **cùng** kích thước đó cho `@page`, bề ngang đo và chiều cao cắt trang — nên đổi ở đây là dòng *"Trang k / n"* vẫn đúng, không phải chỉnh gì thêm.

### 81.3 Đã chạy thật

Nạp `escapeHtml` / `fmtNumber` thật từ `common.js` và `nhanGuiMau` thật từ `module.congno.js`, dựng ảnh chi tiết với một dòng gửi mẫu:

| Phép thử | |
|---|---|
| Thẻ mở / đóng cân | ✅ 58/58 |
| Nhãn **Gửi mẫu** (chữ có viền, không chỉ nền) | ✅ |
| Dòng đó tô nền vàng | ✅ đúng **một** dòng |
| Câu chú thích dưới bảng | ✅ **cùng nguyên văn** với màn sổ công nợ |
| Còn nợ 592.200.783 in ra | ✅ |

### 81.4 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` (35 file) → Ctrl+F5. **Không có migration.**

| Thử | Mong đợi |
|---|---|
| Zalo → hội thoại đã gắn khách → **📸 Gửi ảnh công nợ** → kiểu **Chi tiết** | Ảnh có dòng gửi mẫu **nền vàng + nhãn "Gửi mẫu"**, và câu chú thích dưới bảng — giống sổ trên màn |
| Khách in ảnh đó ra giấy đen trắng | Vẫn đọc được chữ **Gửi mẫu** (chữ có viền, không phụ thuộc màu nền) |
| HRM → in **giấy nghỉ phép** | Ra **A5 ngang**, số trang đúng |
| Các bản in khác | **Không đổi** — vẫn A4 dọc |

---

## 82. 🔴 v11.05 — ẢNH CÔNG NỢ: XOÁ BẢNG THỨ HAI, CHỤP ĐÚNG BẢNG CỦA MÀN CÔNG NỢ (Nguyen 21/12/2026)

Nguyen: *"tôi không hiểu, bạn có làm gì với ảnh công nợ đâu. tôi đã gửi mẫu cho bạn, **ảnh phiếu bán hàng có sẵn rồi sao phải dựng lại ảnh cno. dùng chức năng chụp màn hình bảng thể hiện công nợ rồi gửi**"*

### 82.1 Anh đúng. Đây là lỗi thiết kế của tôi ở v10.96

Ảnh phiếu bán hàng gửi Zalo **không dựng lại gì**:

```
ModuleKhoHang.htmlPhieuBanHangDayDu()  →  guiAnhTuHtml()
```

Còn ảnh công nợ thì v10.96 tôi **dựng một bảng HTML THỨ HAI** (~70 dòng) ngay trong `module.zalo.js`, trong khi màn Công nợ đã có bảng của nó. Đúng cái §0.2 cấm: *"một nghiệp vụ = một luồng"*.

🔴 **Hậu quả lộ ra trong vòng một ngày:** màn công nợ tô **nền vàng** dòng gửi mẫu và có câu chú thích; bảng tôi dựng thì không. v11.04 tôi đi **vá riêng** cho bảng thứ hai — vá đúng triệu chứng, sai nguyên nhân. Nguyen chỉ ra ngay.

### 82.2 Đã sửa đúng gốc

| File | Sửa |
|---|---|
| `module.congno.js` | **Tách** bảng công nợ ra `bangCongNoHtml(d, khach, opt)` — chính modal sổ công nợ gọi nó. Export |
| `module.zalo.js` | **XOÁ 71 dòng** bảng thứ hai. `htmlCongNoKhach` nay chỉ còn 6 dòng: gọi `ModuleCongNo.bangCongNoHtml(d, d.ten, { choAnh: true })` |
| `routes/congno.js` | `soLieuCongNoKhach` trả **đúng hình dạng** màn công nợ đang đọc (`rows / tuNgay / denNgay / duDauKy / duCuoiKy / conNo`) |

```
ảnh phiếu BH : ModuleKhoHang.htmlPhieuBanHangDayDu()  →  guiAnhTuHtml()
ảnh công nợ  : ModuleCongNo.bangCongNoHtml()          →  guiAnhTuHtml()
```

Sửa một chỗ là màn và ảnh cùng đổi — **không bao giờ lệch nữa**.

`opt.choAnh` khác màn đúng ba điểm, đều có lý do:
- **bỏ khung cuộn** — ảnh không cuộn được, cuộn là mất phần dưới;
- **số phiếu in chữ thường** thay cho link xanh — link xanh gạch chân trong ảnh gửi khách đọc như một liên kết hỏng;
- **bỏ dòng "DƯ ĐẦU KỲ 0"** và hai số trùng nhau: ảnh chỉ có "đến ngày", không có mốc bắt đầu. **Màn hình giữ nguyên** — ở đó lọc được từ-ngày thật, và v8.87 cố ý hiện cả dư đầu kỳ lẫn còn nợ hiện tại vì khi đó chúng **khác** nhau.

Hộp thoại cũng sửa nhãn cho khỏi nói dối: **ảnh luôn là sổ công nợ**; hai lựa chọn *Tổng hợp / Chi tiết* nay **chỉ còn áp cho file Excel tải về**.

### 82.3 Đã chạy thật

Cắt `bangCongNoHtml` ra chạy với `escapeHtml` / `fmtNumber` / `fmtDate` / `nhanGuiMau` thật:

| Bản ẢNH | | Bản MÀN HÌNH (phải y như cũ) | |
|---|---|---|---|
| Thẻ mở/đóng cân 37/37 | ✅ | Có khung cuộn | ✅ |
| Tiêu đề "Sổ công nợ: …" | ✅ | Số phiếu vẫn bấm được | ✅ |
| Không có khung cuộn | ✅ | Không lặp tiêu đề (modal có `<h3>` riêng) | ✅ |
| Số phiếu là chữ thường | ✅ | Cùng số dòng chứng từ với bản ảnh | ✅ |
| Đúng **một** dòng gửi mẫu tô vàng + nhãn chữ-có-viền | ✅ | | |

### 82.4 Hai phép kiểm vỡ vì chính thay đổi này — đã sửa, không xoá (§5)

- `kiem_zalo_ca_nhan`: phép kiểm v10.96 ghim `esc(r.DienGiai…)` **trong `module.zalo.js`** — nay chữ đó nằm ở `module.congno.js` nên đỏ oan. Đổi thành phép kiểm của hình dạng mới: ảnh **vẫn** đi qua `guiAnhTuHtml`, bảng **do ModuleCongNo dựng**, và `module.zalo.js` **không còn** `<th>Phát sinh</th>` nào.
- `kiem_kho_giay_ban_in` mục 3b: viết cho v11.04, nay canh đúng kiến trúc mới.

> `kiem_xuat_in_cong_no` **không chạy được** — thiếu gói `jsdom` trên máy này. Chuyện môi trường, không liên quan bản này.

### 82.5 Việc anh phải làm

Bấm đúp `COPY_LEN_MAY_CHU.bat` → **Ctrl+F5** (`module.congno.js` + `module.zalo.js` → `?v=11.05`).

⚠️ **Phải copy cả hai file.** Chỉ copy `module.zalo.js` mà quên `module.congno.js` thì bấm gửi ảnh sẽ báo thẳng *"module.congno.js chưa có bangCongNoHtml — copy lại…"* chứ không dựng tạm bảng khác.

| Thử | Mong đợi |
|---|---|
| Zalo → **📸 Gửi ảnh công nợ** | Ảnh **y như bảng sổ công nợ trên màn**: tiêu đề, dòng Còn nợ, đủ cột, dòng gửi mẫu nền vàng + nhãn |
| Mở sổ công nợ trên màn | **Không đổi gì** — vẫn cuộn được, số phiếu vẫn bấm được |
| Lọc kỳ từ-ngày → đến-ngày trên màn | Vẫn hiện DƯ ĐẦU KỲ + cả hai số như cũ |

---

## 83. 🆕 v11.06 — PHIẾU NGHỈ PHÉP CO VỪA ĐÚNG MỘT TRANG A5 NGANG (Nguyen 22/12/2026, **không có migration**)

A5 ngang còn **210×148mm**, trừ hai lề 10mm ⇒ vùng in chỉ **190×128mm ≈ 484px**. Thân phiếu vốn dựng cho A4 **dọc** (277mm) nên để nguyên là tràn sang trang hai.

🔴 **Co bằng CSS, KHÔNG sửa thân phiếu.** `buildPhieuNghiBody` là **văn bản người ta ký** — cắt bớt chữ trong đó là đổi nội dung một giấy tờ nhân sự. Chỉ thu cỡ chữ và khoảng cách; chữ nghĩa giữ nguyên từng dấu phẩy.

| Thu gì | Từ → sang |
|---|---|
| Cỡ chữ thân | 13px → **11px**, `line-height` 1.35 |
| Tiêu đề `h2` | 18px lề trên → **6px**, cỡ 16px |
| Lề đoạn văn | mặc định ~13px trên+dưới → **5px** |
| Ô bảng | padding 6px 8px → **2px 4px** |
| Bốn dấu xuống dòng chừa chỗ ký | `line-height` 1.05 (≈ 2/3) — vẫn đủ chỗ đặt bút |

⚠️ Thân phiếu khai style **ngay trên thẻ** (inline) nên mọi dòng CSS trên **bắt buộc `!important`**, không thì không đè được — nhìn mã tưởng đã sửa mà in ra vẫn tràn.

**`khongSoTrang: true`:** đây là giấy MỘT trang, dòng *"Trang 1 / 1"* là chữ thừa. Bỏ nó còn được thêm **26px** dải trống cuối trang mà `printHtml` vốn chừa riêng cho số trang — chính 26px đó là phần hay làm tràn.

**Đã dựng khung xem thử** đúng bằng 190×128mm với một phiếu đủ dữ liệu (tên, mã NV, bộ phận, chức vụ, lý do dài, người duyệt) — nội dung nằm gọn trong khung.

> ⚠️ **Lý do nghỉ quá dài vẫn có thể tràn.** Ô "Lý do" là chữ tự do; viết 4–5 dòng thì đẩy phần ký xuống. In thử một phiếu có lý do dài nhất anh thường gặp.

**Anh làm:** bấm đúp `.bat` → Ctrl+F5 (`module.payroll.js` → `?v=11.06`).

---

## 84. 🆕 v11.07 — KHOẢN VAY NGÂN HÀNG: PHẦN TOÁN + BẢNG DỮ LIỆU — `migration_v933` (Nguyen 22/12/2026)

Nguyen: *"tôi có khoản vay ngân hàng cần có báo hẹn đến kỳ trả lãi và trả gốc"* · *"và tính tiền lãi hàng tháng phải nộp luôn"* · chốt: *"lãi cố định từng khoản vay. bạn để công thức tính lãi tự gõ."*

### 84.1 Vì sao đẻ bảng mới (đã rà §0.2 trước khi viết)

| Chỗ có sẵn | Vì sao không dùng được |
|---|---|
| `DanhMucTaiKhoanNganHang` (Nguyen đã tạo "TK vay") | chỉ có tên NH / số TK / chủ TK / chi nhánh / số dư đầu kỳ. **Không có** số tiền vay, ngày giải ngân, lãi suất, kỳ trả, đáo hạn |
| `PhieuChi` | là **lần trả thực tế**, không phải **lịch phải trả** — chưa trả thì không có gì để nhắc |
| Các bảng công nợ | của khách / NCC / nhà gia công, khác bản chất |

⇒ Hai bảng mới, và **chỉ** hai: `KhoanVay` + `KhoanVayKyTra`. Tài khoản "TK vay" giữ nguyên để ghi tiền ra vào, trỏ tới bằng `TaiKhoanNHID`.

### 84.2 🔴 Công thức gõ tay — KHÔNG dùng `eval`

Công thức là chuỗi **người dùng gõ** và được **lưu xuống CSDL**. Đưa chuỗi đó cho `eval()` nghĩa là bất kỳ ai sửa được khoản vay cũng **chạy được mã tuỳ ý trên máy chủ** — đọc `.env`, đọc CSDL, gọi ra ngoài. Không vá lại được.

`utils/congThucLai.js` tự tách token → shunting-yard → tính. Chỉ nhận **số, bốn phép tính, ngoặc đơn, và một danh sách tên biến đóng**:

| Biến | Nghĩa |
|---|---|
| `DuNo` | dư nợ gốc đầu kỳ |
| `SoTienVay` | số tiền vay ban đầu |
| `LaiSuat` | lãi suất năm, gõ theo % (ví dụ 9.5) |
| `SoNgay` | số ngày thực tế của kỳ |
| `SoThang` | số tháng của kỳ |

Mặc định: `DuNo * LaiSuat / 100 / 365 * SoNgay` (thực tế/365 — cách hầu hết NH Việt Nam tính).
Muốn 30/360 thì gõ: `DuNo * LaiSuat / 100 / 12`.

Tên lạ ⇒ **báo rõ tên nào sai**, không âm thầm coi là 0 (coi là 0 thì tiền lãi ra 0 mà không ai biết vì sao).

### 84.3 🔴 Mỗi kỳ có HAI cột tiền — cố ý, đừng gộp

```
LaiDuTinh / GocPhaiTra  — phần mềm tính, để NHẮC và lên kế hoạch dòng tiền
LaiThucTe / GocThucTe   — số NGÂN HÀNG BÁO, gõ tay; CÓ thì nó THẮNG
```

NH có quy ước ngày riêng, ngày chốt lãi riêng, làm tròn riêng — số của ta lệch vài chục nghìn là bình thường. Gộp một cột là số máy ước lặng lẽ thành số ghi sổ (bài học v10.76).

Luật đọc nằm ở **một cửa**: `laiPhaiTra()` / `gocPhaiTra()`. Đừng đọc thẳng cột.

### 84.4 Đã chạy thật — 42 phép kiểm

| Nhóm | Kết quả |
|---|---|
| **An toàn**: ném `process.exit(1)`, `require("fs")`, `global.x`, `this.constructor`, `DuNo.toString` vào | ✅ **từ chối hết**, kèm lý do rõ |
| Mã nguồn không có `eval` / `new Function` | ✅ (soi **bản đã bỏ chú thích** — xem 84.6) |
| Lịch vay 1 tỷ, 9,5%/năm, 12 kỳ: **tổng lãi = 95.000.000** = đúng 1 tỷ × 9,5% | ✅ |
| **Tổng gốc = đúng số vay**, dư nợ kỳ cuối về 0, cả hai kiểu trả gốc | ✅ |
| Kỳ cuối rơi **đúng ngày đáo hạn** | ✅ |
| Trả "ngày 31" vào tháng 2 ⇒ lùi **28/02**; tháng 4 ⇒ **30/04** | ✅ |
| Đáo hạn trước giải ngân / số vay = 0 ⇒ **báo lỗi**, không sinh lịch rác | ✅ |
| `LaiThucTe` = 0 (miễn lãi) ⇒ phải là **0**, không lùi về số dự tính | ✅ |

### 84.5 🔴 CÒN THIẾU — chưa dùng được, nói thẳng

Bản này mới có **phần toán + bảng dữ liệu**. Chưa có:

| Còn phải làm | Ghi chú |
|---|---|
| `routes/khoanvay.js` | CRUD khoản vay, sinh lịch, gõ số thực tế, đánh dấu đã trả |
| `module.khoanvay.js` + tab | màn khai khoản vay, xem lịch, ô gõ công thức có **xem thử ra số ngay** |
| `utils/nhacKhoanVay.js` | nhắc hẹn — theo **đúng khuôn `nhacHanKy.js`** đã có (node-cron + bảng `ThongBao`), không đẻ cơ chế mới |
| Gắn `PhieuChiID` | nối với đường tiền đang có |

Tôi dừng ở đây **có chủ đích**: phần toán là chỗ dễ sai tiền nhất và là chỗ duy nhất kiểm được thật mà không cần CSDL. Làm xong, chứng minh xong rồi mới dựng màn hình lên trên — chứ không dựng màn trước rồi phát hiện công thức sai sau.

### 84.6 Bẫy §2 vấp thêm một lần

Phép kiểm *"không có eval"* soi mã nguồn, mà **chính khối ghi chú** trong `congThucLai.js` có câu *"KHÔNG DÙNG eval() / new Function()"* ⇒ phép kiểm bắt nhầm đúng câu nói rằng mình không dùng nó. Đã sửa: bỏ chú thích trước khi soi. Đây là lần thứ ba trong dự án vấp đúng cái bẫy này.

### 84.7 Việc anh phải làm (chưa gấp)

Có thể chạy migration trước để sẵn sàng:

```
sqlcmd -S server -d QLNoiBo -i "database\migration_v933.sql"
```

Chạy xong **chưa thấy gì trên màn hình** — màn hình nằm ở bản sau. Không chạy cũng không ảnh hưởng gì đang chạy.

---

## §85. v11.08 — TIỀN VAY TRẢ THẲNG NCC, KHÔNG VỀ QUỸ

> Nguyen 22/12/2026: *"tiền vay trả nợ thẳng ncc không về quỹ"*

### 85.1 Nghiệp vụ

Ngân hàng giải ngân **thẳng vào tài khoản nhà cung cấp**. Tiền không vào két, không vào tài khoản nào
của công ty. Sau lần giải ngân:

| Sổ | Biến động |
|---|---|
| Nợ phải trả **ngân hàng** | TĂNG (bảng `KhoanVay`) |
| Nợ phải trả **nhà cung cấp** | GIẢM (bảng `PhieuChi` — đường đang chạy) |
| Quỹ tiền mặt / quỹ ngân hàng | **KHÔNG ĐỔI** |

Vay **không phải doanh thu** ⇒ tuyệt đối không sinh phiếu thu cho nó.

### 85.2 Đường "không qua quỹ" ĐÃ CÓ từ v6.54 — dùng lại, không đẻ thêm

`grep` trước khi viết (§0.2) ra `HinhThuc = 'Chuyển thẳng'`: khách trả thẳng cho NCC, tiền không hề
vào két mình. `baocao.js` (v7.94 `quaQuy`) và `congno.js` (v10.13 `laQuyTienMat`) đều đã loại nó khỏi
quỹ sẵn ⇒ **không phải sửa một dòng nào ở phần tính số dư**.

🔴 **Vì sao KHÔNG đẻ `HinhThuc = 'Vay trả thẳng'`:**

```js
const laQuyTienMat = (h) => {
  const s = String(h || '').trim();
  return s !== 'Chuyển khoản' && s !== 'Chuyển thẳng';   // <- RƠI XUỐNG ĐÁY
};
```

Mọi giá trị lạ đều thành **quỹ tiền mặt**. Thêm một hình thức mới là cả tỷ tiền vay âm thầm chui vào
két — đúng y lỗi v10.13 (chính `'Chuyển thẳng'` đã rơi vào quỹ tiền mặt suốt từ v6.54 đến v10.13 mà
không ai thấy, vì cặp thu/chi triệt tiêu nhau nên **số dư** vẫn đúng, chỉ hai cột phát sinh bị thổi).

⇒ Dùng lại đúng chuỗi `'Chuyển thẳng'`, phân biệt bằng **cột `PhieuChi.KhoanVayID`**, không bằng chuỗi.

### 85.3 Chỗ DUY NHẤT phải sửa: luật "chuyển thẳng phải đi thành cặp"

`'Chuyển thẳng'` của v6.54 **luôn là một cặp**: một phiếu thu (khách trả) sinh đúng một phiếu chi
(trả NCC). Cả `baocao.js` lẫn `congno.js` đều đo phần lệch giữa hai vế và kêu khi khác 0.

Giải ngân vay **chỉ có vế chi** — vế đối ứng là dư nợ ở `KhoanVay`, không phải phiếu thu. Để nguyên
thì màn Báo cáo tài chính kêu:

> *"Có 1.000.000.000 đ tiền Chuyển thẳng chưa thành cặp thu–chi … nhiều khả năng lập khi CSDL chưa
> chạy migration_v675"*

— sai hẳn bản chất, lại to bằng cả khoản vay.

⛔ **KHÔNG chữa bằng cách sinh một phiếu thu giả cho đủ cặp.** Phiếu thu nghĩa là *mình đã nhận tiền*,
mà mình không nhận đồng nào. Đó là bóp dữ liệu lúc **GHI** để chiều một phép đo lúc **ĐỌC** — đúng bẫy
v10.68 (§5: *cần dùng chung thì OR lúc ĐỌC, đừng bóp dữ liệu lúc GHI*).

⇒ Ghi đúng sự thật (một phiếu chi, không vế thu) rồi dạy **phép đo** biết trừ phần giải ngân ra.
Hai cột Thu/Chi **giữ nguyên** cả phần vay (tiền có đi thật, giấu đi là nói dối) và trả riêng
`GiaiNganVay` để màn hình ghi *"trong đó giải ngân vay: X"* — y như `chuyenQuyNoiBo` đang làm.

### 85.4 Đã sửa những gì

| File | Sửa |
|---|---|
| `database/migration_v933.sql` | + `PhieuChi.KhoanVayID` (NULL), khoá ngoại, chỉ số lọc — tất cả có cổng gác `COL_LENGTH`, chạy lại lần hai không nổ |
| `backend/utils/khoanVay.js` **(mới)** | luật đọc dùng chung: `HT_KHONG_QUA_QUY`, `sqlCoGiaiNganVay`, `laGiaiNganVay`, `canCapThuChi` — hàm thuần, không phụ thuộc `mssql` nên bộ kiểm chạy thật được |
| `backend/routes/baocao.js` | `sqlPS` nhận thêm cột cờ vay (**chỉ** cho `PhieuChi`); `lechCT` cộng bù phần giải ngân; trả thêm `chuyenThang.GiaiNganVay` |
| `backend/routes/congno.js` | sổ quỹ gom thêm cờ vay; `soDu` dòng "Chuyển thẳng" cộng bù; `chanPhieuChiKem` chặn sửa/xoá phiếu chi giải ngân |
| `backend/utils/kiem_khoan_vay.js` | +21 phép kiểm (tổng **63**) |
| `backend/utils/kiem_cot_migration.js` | + dòng `PhieuChi.KhoanVayID` |

🔴 **Cổng gác xoá/sửa đặt TRƯỚC `coCotChuyenThang`**: hàm đó `return null` ngay khi CSDL chưa chạy
migration_v675, đặt sau là bản nào chưa chạy v675 thì **mất luôn** cổng gác. Hai migration khác nhau,
đừng buộc chung số phận. Xoá phiếu chi giải ngân = nợ NCC bật tăng trở lại trong khi `KhoanVay` vẫn
ghi là đã giải ngân ⇒ hai sổ nói hai chuyện mà không ai được báo.

### 85.5 Đã chứng minh (chạy thật, không phải grep)

- Chưa chạy migration ⇒ câu SQL sinh ra **chỉ khác đúng một hằng số `0 AS LaGiaiNganVay`** ở SELECT,
  mệnh đề `GROUP BY` **không đổi một ký tự** — thử cả 3 tổ hợp `coTKNH` × `coCQ`.
- Đã chạy migration ⇒ không vế nào của `GROUP BY` là hằng số (tránh SQL Server lỗi 164).
- `PhieuThu` **không bao giờ** nhắc tới `KhoanVayID`.
- Cặp khách trả thẳng 5tr ⇒ lệch 0. Giải ngân vay 1 tỷ ⇒ lệch **0** (không kêu) nhưng vẫn báo rõ
  `Chi = 1 tỷ`, `GiaiNganVay = 1 tỷ`. Phiếu thu mồ côi 5tr lẫn trong dòng vay 1 tỷ ⇒ **vẫn kêu đúng
  5tr** — tức cổng gác cũ không bị tiền vay che mất.
- `soDu` dòng quỹ bình thường: công thức không đổi (không có trường `giaiNganVay`).

### 85.6 Giả định — Nguyen bác nếu sai

1. **Trả lãi và trả gốc thì CÓ qua quỹ.** Chỉ chiều *giải ngân* là không. Ngân hàng trừ tiền tài khoản
   mình để thu lãi/gốc ⇒ phiếu chi `'Chuyển khoản'` + số tài khoản, trừ quỹ ngân hàng bình thường.
   Nếu ngân hàng cấn trừ kiểu khác thì nói, tôi đổi.
2. **Một khoản vay có thể giải ngân cho NHIỀU nhà cung cấp** (600tr cho NCC A, 400tr cho NCC B). Vì
   thế cột đặt ở `PhieuChi` chứ không phải ở `KhoanVay`. Nếu luôn chỉ một NCC thì vẫn chạy đúng.
3. **Mỗi lần vay = một khoản vay riêng** (một ngày giải ngân, một ngày đáo hạn). Nếu một hợp đồng hạn
   mức giải ngân nhiều lần theo từng lô hàng thì mô hình phải đổi — nói trước khi tôi dựng màn hình.

### 85.7 Còn thiếu — nói thẳng

- **Khoản vay chưa hiện ở mục "phải trả" của Báo cáo tài chính.** Mục B hiện chỉ có phải thu khách và
  phải trả NCC. Dư nợ ngân hàng là một loại nợ mới; thêm vào là đổi bố cục báo cáo đang chạy nên tôi
  **chưa làm**, chờ Nguyen chốt có muốn không.
- Vẫn còn **route / màn hình / nhắc hẹn** của khoản vay (§84.5). Bản này mới là phần **dữ liệu + luật
  đọc** để khi dựng màn hình lên thì không làm hỏng sổ quỹ và báo cáo tài chính đang chạy.
- Ba bản sao chuỗi `'Chuyển thẳng'` (`congno.js`, `baocao.js`, `khoanVay.js`) là **nợ kỹ thuật cố ý
  giữ**: gộp lại nghĩa là sửa hai file đang chạy thật chỉ để cho đẹp (§0.1-5). Đổi lại,
  `kiem_khoan_vay.js` đối chiếu cả ba — lệch một dấu là bộ kiểm đỏ ngay.

### 85.8 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**40 file**).
2. Chạy migration (đã gộp vào chính file v933, **chạy lại được dù đã chạy lần trước**):

```
sqlcmd -S server -d QLNoiBo -i "database\migration_v933.sql"
```

3. `pm2 restart all` — phần mềm **nhớ** kết quả dò cột trong tiến trình, không restart là cột mới
   không được nhận ra.

**Nghiệm thu:** mở Báo cáo tài chính và Sổ quỹ ⇒ mọi con số **giống hệt trước khi chạy** (chưa có
khoản vay nào thì không có gì đổi — đó chính là điều cần nghiệm thu).

---

## §86. v11.09 — GIÁ BÁN TÍNH TỪ GIÁ THÀNH, NHIỀU CỘT THEO NHÓM KHÁCH

> Nguyen 22/12/2026: *"Quản lý sản xuất: thêm phần tính giá bán từ giá thành sản phẩm. có thể tạo ra
> nhiều cột giá cho từng loại khách hàng, cách tính lấy giá vốn * % (tự gõ) 1 cột khách có thể thêm
> cột so sánh lãi xuất"*

Nguyen chốt 4 điểm: giá gốc = **Giá thành 1 SP (sổ cắt)** · cột lãi hiện **cả hai** cách · % khai
**một lần theo nhóm khách** · bảng hiện ở **Danh sách Giá thành**.

### 86.1 Những thứ ĐÃ CÓ, dùng lại (§0.2)

| Đã có | Từ | Dùng vào |
|---|---|---|
| `NhomKhachHang` + `KhachHang.NhomKhachHangID` | v9.77 (`migration_v903`) | chính là "loại khách hàng" — **chỉ thêm cột**, không đẻ bảng thứ hai |
| `TyLeLai` ở `baocao.js:893` | v6.x | công thức lãi trên doanh thu đang chạy |
| `tuyChon` của `crudFactory` | v7.81 | cột mới mà CSDL chưa có thì **bỏ qua lúc ghi**, nút Lưu không chết |
| Hàng đợi `hangDoiGiaVon.js` | v10.77 | đã gọi sẵn `tinhGiaThanh` — lấy số miễn phí |

### 86.2 🔴 Hai lựa chọn của Nguyen VA NHAU — và cách gỡ

Anh chọn giá gốc = **giá thành chia SỔ CẮT**, nhưng hiện ở **Danh sách Giá thành** — màn đó
**không có** con số ấy. Nó chỉ mang `GiaThanhChot`, là `giaThanh1SP` (chia nhập kho), **con số khác**.

Tính tại chỗ không được: `tinhGiaThanh()` tốn **13 truy vấn/lệnh**, mà câu SELECT của danh sách
**không có `TOP`** ⇒ 300 lệnh = **3.900 truy vấn** một lần mở màn. Đúng bẫy v10.77.

⇒ **Lưu lại** `DonHangSanXuat.GiaThanhCat` ở ĐÚNG ba chỗ `tinhGiaThanh()` vốn đã chạy — thêm đúng
một lệnh `UPDATE`, không thêm truy vấn đọc nào:

| Chỗ ghi | Khi nào |
|---|---|
| `GET /giathanh/:maDH` | mỗi lần mở màn giá thành của một lệnh |
| `chotGiaThanhVaNapGiaVon()` | bấm "Chốt giá thành", hoặc lệnh rời QC |
| `hangDoiGiaVon.motLenh()` | hàng đợi chạy nền khi chi phí đổi |

Một hàm ghi `luuGiaThanhCat()`, ba đường gọi lại. ⚠️ Đặt **TRƯỚC** mọi cổng gác của giá vốn ("QC chưa
xong", "chưa đủ số liệu", "mẫu số không phải Cái") — ba cổng đó là điều kiện của **giá vốn**, số báo
giá vẫn dùng được; đặt sau là lệnh chưa chốt mãi mãi trống bảng giá.

### 86.3 ⛔ `GiaThanhCat` CHỈ ĐỂ BÁO GIÁ

Nó nằm ngay cạnh `GiaThanhChot` trong cùng một bảng nên rất dễ bị JOIN nhầm. v10.76 đã đo: chia sổ
cắt làm giá thành **thấp hơn thực tế đúng bằng tỉ lệ hỏng**. Bộ kiểm canh bằng 5 phép:
không dòng nào vừa nhắc `GiaThanhCat` vừa nhắc `GiaVonHangHoa`; `giaVonLenhSX.js`, `baocao.js`,
`nhapkho.js` **không hề biết** tới nó; hàng đợi vẫn nạp giá vốn bằng `giaThanh1SP`.

### 86.4 🔴 Cột lãi so với GIÁ VỐN THẬT, không so với giá gốc vừa nhân %

Đây là chỗ dễ mất tiền nhất. Nếu lấy chính giá gốc làm mẫu số thì cột "lãi trên giá vốn" **luôn ra
đúng `% đã gõ − 100`** — chỉ nhắc lại con số vừa gõ, và che mất đúng phần hao hụt.

Cắt 1.000 / đạt 950, chi phí 100 triệu:

```
giá thành sổ cắt = 100.000  → × 130%  = giá bán 130.000
giá vốn thật     = 105.263  → lãi thật 23,5%   KHÔNG phải 30%
```

Lệnh **chưa chốt** giá vốn thì đành lấy tạm giá gốc, và màn hình đánh dấu **`*`** nói rõ là số tạm —
không im lặng đưa ra một con số đẹp hơn sự thật.

### 86.5 Một công thức, một chỗ

Giá bán và hai cột lãi **do máy chủ tính sẵn từng ô** (`utils/giaBanTheoNhom.js`), màn hình chỉ vẽ.
Gửi % về cho màn hình tự nhân là có bản công thức thứ hai bằng JS, rồi bản in bản thứ ba, Excel bản
thứ tư — đúng cái bẫy làm phải-thu-khách lệch 640 triệu ở v9.86. Bộ kiểm đếm: công thức lãi khai ở
**đúng một** file, và `module.qlsx.js` **không có** phép nhân `%` nào.

### 86.6 Đã sửa những gì

| File | Sửa |
|---|---|
| `database/migration_v934.sql` **(mới)** | `NhomKhachHang`: + `PhanTramGiaBan`, `HienCotGiaBan`, `LamTronGiaBan` · `DonHangSanXuat`: + `GiaThanhCat`, `GiaThanhCatNgay` |
| `backend/utils/giaBanTheoNhom.js` **(mới)** | toàn bộ phép tính — hàm thuần, bộ kiểm chạy thật được |
| `backend/routes/qlsx.js` | `luuGiaThanhCat()` + 2 đường gọi + danh sách trả `cotGia` và từng ô giá |
| `backend/utils/hangDoiGiaVon.js` | đường gọi thứ ba (nền) |
| `backend/routes/danhmuc.js` | 3 cột mới khai `tuyChon` |
| `frontend/js/module.danhmuc.js` | ô khai % + cột "% giá bán" với 3 trạng thái nhìn bằng mắt |
| `frontend/js/module.qlsx.js` | nút Hiện/Ẩn bảng giá + 1 + N×3 cột |
| `backend/utils/kiem_gia_ban_theo_nhom.js` **(mới)** | **60 phép kiểm** |

### 86.7 Đã chứng minh (chạy thật)

- 100.000 × 130% = 130.000 · làm tròn nghìn 160.492,8 → **160.000** · làm tròn 500 → **160.500**.
- Lãi trên giá bán **23,08%** ≠ lãi trên giá vốn **30%** — hai con số khác nhau, đó là lý do hiện cả hai.
- Hao hụt 5%: giá bán vẫn 130.000 nhưng lãi trên vốn ra **23,5%**, không phải 30%.
- Chưa chốt giá vốn ⇒ ra 30% **kèm cờ `laiTheoTam`**.
- `giaGoc = 0` / `% = 0` / `% = null` ⇒ **null**, không ra "0 đồng". Làm tròn `0` hoặc âm ⇒ không chia
  cho 0, kết quả luôn hữu hạn.
- Chạy thật 3 hàm vẽ với 5 nhóm khai nửa vời ⇒ đúng **3 cột**; `<th>` = `<td>` = **10** cho cả 3 ca
  (đã chốt / chưa chốt / chưa tính); thẻ mở = thẻ đóng ở cả 4 khối HTML.
- Gõ nhầm **30** thay vì 130 ⇒ tiêu đề kêu **"⚠ dưới vốn"** đỏ, cột lãi ra **−71,5%**.
- `kiem_nhom_khach_hang.js` (bộ kiểm cũ của chính hai file tôi sửa) vẫn **34/34 ĐẠT**.
- 9 bộ kiểm tự chạy ĐẠT, quét 550 file sạch ký tự điều khiển.

### 86.8 Giả định — Nguyen bác nếu sai

1. **`%` là "bán bằng bao nhiêu phần trăm giá thành"**, không phải "cộng thêm bao nhiêu phần trăm".
   Lãi 30% ⇒ gõ **130**. Gõ 30 là bán bằng 30% giá vốn — màn hình tô đỏ và kêu, nhưng **không chặn**
   (có thể có nhóm xả hàng cố ý).
2. **Làm tròn là thứ tôi thêm**, anh không yêu cầu. Mặc định **không làm tròn**. Lý do thêm: giá báo
   khách 160.492,78 đ thì không dùng được. Thừa thì nói, tôi bỏ.
3. **Nhóm khách phải tích "Hiện thành một cột giá"** mới ra cột. Khai % không thôi là chưa đủ — để
   bảng không tự mọc thêm cột cho mọi nhóm đang có.

### 86.9 Còn thiếu — nói thẳng

- **Chưa có bản in và xuất Excel** cho bảng giá. Anh chưa yêu cầu, và in thì còn phải chọn khổ giấy
  (bảng 18 cột phải A3 ngang hoặc A4 ngang thu nhỏ). Nói một tiếng là tôi làm.
- **`GiaThanhCat` có thể CŨ**: nó chỉ được ghi lại khi ai đó mở màn giá thành của lệnh, bấm chốt,
  hoặc hàng đợi chạy qua. Vì vậy cột hiện kèm **ngày tính**. Lệnh chưa mở lần nào ghi **"chưa tính"**
  — bấm 💰 Tính giá thành một lần là có số. Chưa có nút "tính hàng loạt".
- Giá bán tính ra **chỉ để xem**, chưa ghi xuống đâu (không vào `TheKhoHangHoa.GiaBan`, không vào
  `DonHangSanXuat.GiaBanLe`). Cố ý: đó là đường GHI dữ liệu thật, phải anh chốt mới nối.

### 86.10 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**46 file**).
2. Chạy migration:

```
sqlcmd -S server -d QLNoiBo -i "database\migration_v934.sql"
```

3. `pm2 restart all` — **bắt buộc**: phần mềm nhớ kết quả dò cột trong tiến trình.
4. Ctrl+F5, vào **Danh mục → Nhóm khách hàng**: gõ **% giá bán** (VD Sỉ 115, NPP 125, Lẻ 160) và tích
   **"Hiện thành một cột giá"**.
5. Vào **Quản lý sản xuất → Giá thành**, bấm **💲 Hiện bảng giá bán**.

**Nghiệm thu:** chưa khai nhóm nào thì màn Giá thành **giống hệt trước** (chỉ thêm một dòng chỉ đường).
Khai 3 nhóm ⇒ bảng mọc thêm 10 cột. Lệnh nào chưa mở giá thành lần nào thì ghi "chưa tính" — bấm
💰 Tính giá thành một lần là có số ngay.

---

## §87. v11.10–v11.12 — BA VIỆC NGUYEN BÁO TRONG MỘT LƯỢT

### 87.1 v11.10 — Giá thành (sổ cắt) TỰ TÍNH, không còn "chưa tính"

> Nguyen: *"Sao lại có giá thành / sổ cắt chưa tính. Tính ở phần nào, phải tự động chứ."*

**Anh đúng, tôi làm sai ở v11.09.** `GiaThanhCat` chỉ được ghi khi ai đó mở màn giá thành / bấm chốt
/ hàng đợi chạy qua — mà hàng đợi `motLenh()` lại `return` ngay ở cổng gác *"chưa từng chốt giá vốn"*,
nên **lệnh chưa chốt KHÔNG BAO GIỜ** được tính hộ. Báo giá thì cần nhất đúng lúc hàng chưa làm xong.

| Sửa | Chi tiết |
|---|---|
| `motLenh()` | dời lệnh ghi số báo giá lên **TRƯỚC** cổng gác giá vốn |
| 🔴 Luật (1) giữ nguyên | *"chưa từng chốt ⇒ không tự nạp giá vốn"* vẫn đúng **một** chỗ, vẫn đứng trước `napGiaVonTuLenhSX` — chỉ thôi chặn oan số báo giá |
| `danhDauThieuGiaThanhCat()` | bù lệnh cũ: mở màn Giá thành là đẩy hết vào hàng đợi, **không** tính tại chỗ (13 truy vấn × N = treo màn, bẫy v10.77) |
| `DA_THU` (Set) | 🔴 chống xếp hàng vô tận: lệnh không có sổ cắt thì `GiaThanhCat` mãi NULL ⇒ mỗi lần mở màn lại xếp hàng lại, mãi mãi |
| Màn hình | báo *"⏳ Đang tính N lệnh ở nền"* + **tự tải lại một lần** |

Ô trong bảng nay có **hai** trạng thái phân biệt được, thay cho một chữ "chưa tính" vô nghĩa:
*"đang tính…"* (có sổ cắt, hàng đợi lo) và *"chưa ghi sổ cắt"* (không có mẫu số — chờ cũng vô ích).

### 87.2 v11.10 — Tiêu đề hai tầng + giải thích hai cột lãi

> Nguyen vẽ tay: tên nhóm khách trùm lên `Lãi / giá bán` và `Lãi / giá vốn`.

v11.09 để tiêu đề **một tầng phẳng** nên `NPP 130% | lãi/bán | lãi/vốn | Siêu Thị 125% | …` nhìn không
ra cột nào thuộc nhóm nào. Nay tầng 1 = tên nhóm `colspan=3`, tầng 2 = `Giá bán | Lãi / giá bán |
Lãi / giá vốn`. `common.js` vốn **đã có** luật cho thead nhiều hàng (`__soCotCuaBang` chỉ đếm hàng
đầu + cộng colspan; bản in cho ô STT cao trọn khối) nên không phải sửa gì ở đó.

**Trả lời câu hỏi của anh — hai cột lãi khác nhau ở MẪU SỐ**, cùng một số tiền lãi:

```
Vốn 100.000, bán 130.000  ⇒  lãi 30.000 đ
   Lãi / giá bán = 30.000 / 130.000 = 23,1%   (trong 100đ KHÁCH TRẢ, 23,1đ là lãi)
   Lãi / giá vốn = 30.000 / 100.000 = 30,0%   (bỏ 100đ VỐN, lãi 30đ)
```

Cột trái là số **kế toán** dùng — chính là `Tỷ lệ lãi` của Báo cáo kinh doanh. Cột phải là số hay nói
miệng khi bảo *"ăn 30%"*. Cột phải **luôn lớn hơn** cột trái. Giải thích này nay hiện **ngay trên màn**
bằng ví dụ có số, không giấu trong tooltip.

### 87.3 v11.11 — Ô chọn kỳ ngắn lại, về một hàng

> Nguyen: *"Rà soát hết các chỗ chọn kỳ cho ô ngắn bằng chữ thôi, cho 3 dòng về 1 dòng"*

**Thủ phạm**: `style.css` @media (max-width:900px) → `.toolbar input, .toolbar select { width:100% }`
— cố ý cho điện thoại dễ bấm. Mỗi màn tự vá bằng inline `!important`: **v8.03 đã vá
`module.payroll.js`, mà `module.mypay.js` có BẢN CHÉP THỨ HAI của đúng thanh chọn kỳ đó và chưa bao
giờ được vá** — hỏng y hệt suốt từ v8.03 tới nay. Đúng §0.2.

⇒ Một lớp dùng chung trong `style.css`:

```css
.toolbar input[type="date"], .toolbar .o-ky, .o-ky { width:auto !important; flex:0 0 auto; min-width:0; }
```

`input[type=date]` nằm trong `.toolbar` **luôn** là ô lọc kỳ (ô ngày của biểu mẫu nằm trong
`.form-row`) ⇒ quét theo thuộc tính, **không** phải đi gắn lớp cho 109 ô ngày rải khắp 23 file.
Gắn `.o-ky` cho các select không phải `input[type=date]`: `payroll.periodBar` (Năm/Tháng + lọc hình
thức), `mypay.periodBar`, `congno.oKyNhanhHtml`.

⚠️ Bỏ luôn `width:92px` gõ cứng ở payroll: `width:auto` để trình duyệt tự đo theo lựa chọn dài nhất —
đúng ý *"ngắn bằng chữ thôi"* và không bao giờ cắt chữ.
⚠️ Đánh đổi: trên điện thoại ô chọn kỳ nay cũng ngắn. Chấp nhận — "Tháng 12" vẫn đủ to để bấm.

### 87.4 v11.12 — Cột Ngày công ở bảng Khoán may

> Nguyen: *"Tính lương / lương khoán may: thêm cột số ngày công"*

🔴 **"Mấy ngày" và "mấy công" là HAI con số khác nhau — tiền thì luôn theo CÔNG** (§5). v10.73 đã trả
giá đúng chỗ này: thưởng chuyên cần đếm **số dòng** chấm công thay vì cộng `SoCong` ⇒ nửa buổi tính
tròn một ngày ⇒ thưởng cao hơn thực tế, chạy sai nhiều tháng. Nên hàm mới trả **cả hai**, gọi đúng tên:

| Trường | Nghĩa |
|---|---|
| `NgayCong` = `SUM(SoCong)` | nửa buổi = 0,5. **Đây** là số đi cạnh tiền |
| `SoNgayCham` = `COUNT(dòng)` | chỉ hiện trong chú giải, **không bao giờ** nhân với tiền |

🔴 **KHÔNG sửa `tongHopKhoanMay()`**: hàm đó có **6 nơi gọi**, trong đó hai nơi chảy thẳng vào **Bảng
lương tổng hợp** và hai nơi vào Excel (§0.1-1 — liệt kê hết nơi gọi trước khi đổi). Ngày công gắn
**sau** khi hàm đó dựng xong ⇒ bốn đường kia không nhìn thấy gì, không thể lệch tiền.

⚠️ **Hai mốc thời gian khác nhau, cố ý**: tiền khoán may theo **kỳ suy từ ngày QC** (`bieuThucNgayKy`,
v8.61), ngày công theo **tháng dương lịch** của `ChamCongNgay`. Đã ghi rõ ở dòng chú thích cuối bảng
để không ai cộng trừ chéo.

Excel: thêm **tờ "Tổng hợp" đứng trước** mang cột Ngày công — không nhét vào từng dòng chi tiết, vì
lặp lại trên mỗi dòng đơn hàng là mời người đọc bôi cả cột rồi bấm Sum, ra một con số vô nghĩa.
Tiện tay sửa `colspan` dòng rỗng của bảng tổng hợp: đang là **4** trong khi bảng có **5** cột (lỗi sẵn có).

### 87.5 Đã chứng minh (chạy thật)

- Tiêu đề hai tầng: tầng 1 rộng **10 cột** (1 + 3 nhóm × colspan 3), tầng 2 **9 ô**, tầng 1 = tầng 2
  + số ô `rowspan=2` ⇒ **không vỡ cột**. Cả 4 ca dữ liệu đều ra đúng **10 ô `<td>`**.
- Lệnh có sổ cắt chưa tính ⇒ *"đang tính…"*; lệnh không sổ cắt ⇒ *"chưa ghi sổ cắt"*, **không**
  nói dối là đang tính. Không còn chuỗi `>chưa tính<` trong mã.
- Thứ tự trong `motLenh`: ghi báo giá **trước** cổng gác chốt, cổng gác vẫn **đúng một** chỗ và vẫn
  đứng **trước** `napGiaVonTuLenhSX`.
- Route danh sách **không** gọi `tinhGiaThanh`.
- `kiem_gia_ban_theo_nhom.js` nay **77 phép kiểm**, tất cả ĐẠT. 9 bộ kiểm tự chạy ĐẠT.
  `kiem_nhom_khach_hang.js` (bộ kiểm cũ của file tôi sửa) vẫn **34/34**. Quét 552 file sạch.

### 87.6 🔴 Bộ kiểm của chính tôi đã sai — đã sửa

`kiem_gia_ban_theo_nhom.js` v11.09 **gõ cứng** `?v=11.09`, nên bản này bump lên 11.12 là nó đỏ oan
ngay — đúng bài học v10.74→v10.75. Đã đổi sang kiểm **bất biến thật** của §1: hai trang mang **cùng
một** `?v=`, và không tụt dưới 11.09. Số cụ thể là bao nhiêu thì không ai cần biết.

### 87.7 Hai bộ kiểm đỏ — KHÔNG phải do bản này

| Bộ kiểm | Kết quả | Nguyên nhân |
|---|---|---|
| `kiem_luong_tong_hop_ck.js` | 147 đạt / **2 sai** | một phép kiểm **phủ định theo nguyên văn** (`!/overflow:\s*auto/`) bắt trúng (a) chính **câu chú thích trích lại luật** đó và (b) khung cuộn của hộp thoại phiếu lương — đúng bẫy §2 |
| `kiem_nghi_phep_le_chuyen_can.js` | 88 đạt / **6 sai** | phiếu nghỉ / ngày lễ / thai sản / chuyên cần — không liên quan gì tới ba việc này |

Đã **chứng minh** chứ không đoán: chạy thử trích đúng vùng bộ kiểm soi, hai chỗ `overflow:auto` đều
là mã có sẵn, không dòng nào của v11.11/v11.12 nằm trong đó. Tôi **không** "nhân tiện" sửa — nói một
tiếng là tôi dọn.

### 87.8 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**49 file**).
2. `pm2 restart all`.
3. **Ctrl+F5** (bản này đổi `style.css` — không F5 cứng thì ô chọn kỳ vẫn dài như cũ).

**Nghiệm thu:**
- Màn **Giá thành**: cột "Giá thành (sổ cắt)" tự đầy dần, không phải bấm gì. Lệnh chưa ghi sổ cắt ghi
  đúng *"chưa ghi sổ cắt"*.
- Tiêu đề bảng giá có **hai tầng**, tên nhóm trùm lên 3 cột con.
- **Tính lương / Tổng hợp** và **Lương của tôi**: ba ô chọn kỳ về **một hàng**, ngắn bằng chữ.
- **Lương khoán may**: bảng tổng hợp có cột **Ngày công**; Excel có thêm tờ *Tổng hợp*.

---

## §88. v11.13 — Ô CHỌN KỲ: LẦN VÁ THỨ HAI, VÀ LẦN NÀY CÓ ĐO

> Nguyen gửi ảnh lần hai: *"bạn đã làm chỗ này đâu. cho ngắn ô lại bằng chữ thôi"*

### 88.1 Vì sao v11.11 chưa đủ

v11.11 đặt `width: auto !important` — đúng, nhưng **`flex` thì quên không kèm `!important`**. Thủ
phạm thứ hai nằm ở `mobile.css:62`:

```css
.m-body .toolbar input, .m-body .toolbar select { min-width: 0; flex: 1 1 140px; }
```

`flex-grow: 1` = ô **tự giãn kín dòng**. Selector đó (0,2,1) mạnh hơn `.o-ky` (0,1,0) nên thắng phần
`flex` của tôi. Và `width:auto` có thắng cũng vô ích — **flex-grow vẫn kéo giãn bất kể `width`**.

🔴 **Bài học: vá một thuộc tính mà bỏ quên thuộc tính KIA điều khiển cùng một thứ (bề rộng) thì coi
như chưa vá.** Bề rộng của một flex item do `width` **và** `flex` cùng quyết định.

### 88.2 🔴 Ở MÀN HÌNH RỘNG THÌ CHƯA BAO GIỜ HỎNG — đo mới biết

Đo thật trong trình duyệt, cùng một đoạn mã, ba bề ngang:

| Bề ngang | Trước | Sau |
|---|---|---|
| **1100px** (desktop rộng) | 102 / 97 / 105 px, **một hàng** | y hệt — **không đổi gì** |
| **880px** (dưới mốc 900) | **860 / 860 / 860 px, ba dòng** | 102 / 97 / 105 px, **một hàng** |
| **375px** + `.m-body` | `flex-grow:1`, 145px, giãn kín | `flex-grow:0`, 116 / 110 px |

⇒ Ai thử trên cửa sổ **phóng hết cỡ** sẽ không thấy gì khác, vì ở đó vốn đã đúng. Lỗi chỉ hiện khi
cửa sổ **≤ 900px** (`@media` của `style.css`) hoặc đang ở trang **`m.html`** (`mobile.css`).

### 88.3 Quy tắc cuối

```css
.toolbar input[type="date"], .toolbar .o-ky, .o-ky {
  width: auto !important;
  flex: 0 0 auto !important;
  min-width: 0 !important;
  max-width: 100%;
}
```

Giữ nguyên `min-height` / `font-size: 16px` của `mobile.css` — đó là luật chống iOS tự phóng to
trang khi chạm vào ô, không đụng tới.

### 88.4 Cách đo (để lần sau khỏi đoán)

Dựng một máy chủ **tĩnh** trỏ vào `frontend/` (không cần CSDL, không đụng backend), mở trang, nạp
đúng cặp `style.css` + `mobile.css` của `m.html`, chèn **đúng markup của `periodBar`** rồi đọc
`getComputedStyle` + `getBoundingClientRect` của từng ô. Hai lần vá trước đều sai vì suy luận cascade
bằng mắt; `flexGrow: "1"` hiện ra trong kết quả đo là thứ không thể tranh cãi.

⚠️ Cũng trong lúc sửa đã vấp: chèn chú thích **ra ngoài** khối `/* */` đã đóng ⇒ chữ tiếng Việt lọt
thành CSS rác. Bắt được bằng phép đếm cặp `/*` `*/` + độ sâu ngoặc, không phải bằng mắt.

### 88.5 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat`.
2. **Ctrl+F5** (bản này chỉ đổi `style.css`, `?v=` đã lên **11.13**).
3. Nếu đang xem ở cửa sổ phóng hết cỡ thì **thu nhỏ còn khoảng 2/3 màn** mới thấy khác — chỗ đó mới
   là chỗ từng hỏng.

---

## §89. v11.14 — Ô CHỌN KỲ: LẦN THỨ BA, VÀ LẦN NÀY SỬA ĐÚNG GỐC

> Nguyen báo lần thứ ba: *"vẫn nguyên"* — kèm ảnh màn `index.html#PAYROLL/luongtonghop`, sidebar đã
> ghi **v11.13**, tức đã triển khai bản mới mà vẫn hỏng.

### 89.1 Kiểm máy chủ trước, không đoán (§1)

| Kiểm | Kết quả |
|---|---|
| `GET /css/style.css` | 200, **có** `.o-ky` (3×) và `flex: 0 0 auto !important` |
| `GET /js/module.payroll.js` | 200, **có** `id="pNam" class="o-ky"`, `pThang`, `thLoc` |
| `GET /index.html` | trỏ `style.css?v=11.13`, `module.payroll.js?v=11.12` |
| Độ sâu ngoặc tại dòng quy tắc | **0** — nằm ở cấp ngoài cùng, không kẹt trong `@media` |
| Liệt kê **mọi** quy tắc chạm `select` | quy tắc của tôi là **cái `!important` duy nhất** khớp |
| Service worker | `network-first` — không phải thủ phạm |

⇒ Máy chủ đúng hết. Vậy mà màn vẫn hỏng.

### 89.2 Đo bằng CSS THẬT tải từ máy chủ — ra ngay nguyên nhân

Dựng lại đúng markup `periodBar()` sinh ra, nạp **chính `style.css` tải từ máy chủ**, đo ở 880px:

| | **không** có `class="o-ky"` | **có** `class="o-ky"` |
|---|---|---|
| Năm 2026 | **617px**, dòng riêng | 90px |
| Tháng 12 | **617px**, dòng riêng | 85px |
| Tất cả (50) | **617px**, dòng riêng | 93px |

Cột trái **khớp chính xác ảnh Nguyen gửi**. ⇒ Trình duyệt của Nguyen đang chạy `module.payroll.js`
**cũ** (chưa có `class="o-ky"`), trong khi `index.html` + `style.css` đã mới.

### 89.3 🔴 NHƯNG ĐÓ LÀ LỖI THIẾT KẾ CỦA TÔI, KHÔNG PHẢI LỖI CACHE

Hai bản trước (v11.11, v11.13) đều chữa bằng cách **gắn một lớp mới `.o-ky` cho từng ô** — tức là:

- bắt **mỗi màn** phải khai thêm một lớp (ai viết màn mới mà quên là hỏng lại),
- và **chỉ đúng khi trình duyệt đã nạp được file `.js` mới**.

Máy nào còn giữ bản `.js` cũ trong bộ nhớ đệm là vẫn hỏng y như cũ, mà người dùng không có cách nào
biết vì sao. **Chữa triệu chứng ở từng phần tử, không chữa nguyên nhân.**

Nguyên nhân thật nằm ở **chính hai dòng quy tắc**:

```css
/* style.css, @media (max-width: 900px) */
.toolbar input, .toolbar select { width: 100%; }

/* mobile.css */
.m-body .toolbar input, .m-body .toolbar select { min-width: 0; flex: 1 1 140px; }
```

⇒ **Bỏ `select` ra khỏi cả hai**:

```css
.toolbar input:not([type="date"]) { width: 100%; }                               /* style.css  */
.m-body .toolbar input  { min-width: 0; flex: 1 1 140px; }                       /* mobile.css */
.m-body .toolbar select { min-width: 0; flex: 0 0 auto; width: auto; }           /* mobile.css */
```

Nay **mọi `<select>` trong mọi thanh công cụ** tự rộng vừa đủ chữ — **không cần lớp, không cần sửa
một dòng JS nào, không phụ thuộc bộ nhớ đệm**. Lớp `.o-ky` giữ lại làm lớp bảo hiểm, nhưng không còn
là thứ quyết định.

Giữ `input` full width: ô tìm / ô gõ chữ thì rộng vẫn dễ đọc hơn. Riêng `input[type=date]` tách ra vì
nó cũng là ô chọn kỳ.

### 89.4 Đã chứng minh (đo thật, không suy luận)

| Bề ngang | Không có `.o-ky` | Có `.o-ky` |
|---|---|---|
| 880px (`index.html`) | **90 / 85 / 93 px**, cùng hàng | 90 / 85 / 93 px |
| 375px + `.m-body` (`m.html`) | **90 / 85 / 93 px**, `flex-grow: 0` | như trên |
| 975px | 90 / 85 / 93 px (vốn đã đúng) | như trên |

Cột "không có `.o-ky`" chính là ca **trình duyệt còn giữ JS cũ** — nay cũng đúng.

### 89.5 Ba bài học

1. 🔴 **Vá một thuộc tính mà quên thuộc tính KIA điều khiển cùng một thứ thì coi như chưa vá.** Bề
   rộng của một flex item do `width` **và** `flex` cùng quyết định (v11.13).
2. 🔴 **Gắn lớp cho từng phần tử là chữa TRIỆU CHỨNG.** Khi một quy tắc chung gây hại, hãy sửa chính
   quy tắc đó — bản vá mới không phụ thuộc việc file JS có kịp tới trình duyệt hay không.
3. 🔴 **Bẫy §2 (kiểm phủ định theo nguyên văn) vấp lần thứ 5**, lần này trong chính script đóng gói:
   khối chú thích trích lại quy tắc đang gỡ ⇒ phép kiểm bắt nhầm chính câu nói rằng mình đã gỡ nó.
   Phải soi bản **đã bỏ chú thích**, và thêm phép kiểm **khẳng định** (câu MỚI có mặt).

### 89.6 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**50 file** — có thêm `frontend\css\mobile.css`).
2. **Ctrl+F5**. (`style.css` và `mobile.css` đều lên `?v=11.14`.)

**Nghiệm thu:** mở **Tính lương → Tổng hợp**, ba ô *Năm 2026 / Tháng 12 / Tất cả (50)* nằm **cùng một
hàng với nhãn "Kỳ lương:"**, mỗi ô rộng khoảng 90px. Lần này **không** cần `module.payroll.js` mới —
chỉ cần `style.css`.

---

## §90. v11.15 — Ô CHỌN KỲ: BÁM THEO **ID**, HẾT PHỤ THUỘC FILE .JS

> Nguyen: *"đơn giản bạn check xem ô năm, tháng đang rộng bao nhiêu. cho dãn bằng chữ là được"*

### 90.1 Đã đo — đây là bề rộng "vừa đủ chữ"

Với `style.css` thật, chữ 13px, `padding: 3px 4px`:

| Ô | Lựa chọn dài nhất | Rộng vừa đủ |
|---|---|---|
| `#pNam` | "Năm 2024" | **90px** |
| `#pThang` | "Tháng 10" | **85px** |
| `#thLoc` | "Chưa khai hình thức (0)" | **169px** |

Đó chính là `width: auto`. ⛔ **Không gõ cứng con số**: thêm một lựa chọn dài hơn là bị **cắt chữ**
(thẻ `select` không có dấu ba chấm, chữ mất hẳn).

### 90.2 🔴 Vì sao ba bản trước không ăn

v11.11 / v11.13 / v11.14 đều cho quy tắc bám vào lớp **`.o-ky`** — mà lớp đó **chỉ có trong file
`.js` MỚI**. Máy nào còn giữ `module.payroll.js` cũ trong bộ nhớ đệm thì quy tắc **không khớp phần
tử nào**, và màn hình trông y như chưa sửa gì. Lặp lại **ba lượt** vì đúng chuyện này.

⇒ Chuyển sang bám **ID**. Mấy ID này có trong **mọi** bản `.js` từ trước tới nay:

```css
#pNam, #pThang, #thLoc, #myNam, #myThang, select[id$="KyNhanh"] {
  width: auto !important;
  flex: 0 0 auto !important;
  min-width: 0 !important;
  max-width: 100%;
}
```

| ID | Có từ | Màn |
|---|---|---|
| `#pNam` `#pThang` | v8.02 | Tính lương (mọi tab) |
| `#thLoc` | v10.x | Tính lương → Tổng hợp |
| `#myNam` `#myThang` | bản đầu | Lương của tôi |
| `select[id$="KyNhanh"]` | v9.17 | Công nợ (6 chỗ) |

Độ ưu tiên ID = (1,0,0) kèm `!important` ⇒ không quy tắc nào trong hai tệp CSS thắng được.
**Chỉ cần `style.css` mới là đủ — không phụ thuộc một file `.js` nào.**

### 90.3 Đã chứng minh — thử ĐÚNG trường hợp xấu nhất

Cửa sổ **340px**, ô **KHÔNG** có `class="o-ky"` (giả lập trình duyệt còn giữ JS cũ), **và** cố ý
thêm lại cả hai quy tắc cũ `.toolbar select { width:100% }` + `flex: 1 1 140px`:

| Ô | Rộng đo được |
|---|---|
| `#pNam` | **90px** |
| `#pThang` | **85px** |
| `#thLoc` | **169px** |

Tức là đúng kể cả khi mọi thứ khác đều sai.

### 90.4 Bài học

🔴 **Quy tắc CSS vá lỗi hiển thị thì phải bám vào thứ ĐÃ CÓ trong bản đang chạy (ID, thẻ, thuộc
tính) — đừng bám vào lớp mình vừa thêm vào file .js.** Bám vào lớp mới nghĩa là bản vá chỉ ăn khi
BA thứ cùng mới: html, css và js. Mỗi thứ lại có đường đệm riêng, nên xác suất "vá rồi mà vẫn hỏng"
rất cao — và người dùng không có cách nào biết vì sao.

### 90.5 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat`.
2. **Ctrl+F5**.

**Nghiệm thu:** ba ô *Năm 2026 / Tháng 12 / Tất cả (50)* nằm cùng hàng với nhãn **Kỳ lương:**, rộng
lần lượt khoảng **90 / 85 / 169 px**. Lần này **chỉ cần `style.css`** — kể cả khi trình duyệt còn
giữ `module.payroll.js` cũ.

---

## §91. v11.16 — TRẢ LẠI `width` INLINE: LỖI GỐC LÀ CHÍNH BẢN v11.11 CỦA TÔI

### 91.1 Nguyên nhân thật

```
v8.03 : style="flex:0 0 auto;width:92px !important;…"        ← giữ hẹp KỂ CẢ khi style.css cũ
v11.11: class="o-ky" style="font-size:13px;padding:3px 4px;" ← KHÔNG còn width nào
```

Tôi **dời `width` từ inline sang một lớp trong `style.css`**. Máy nào có `.js` MỚI (đã có `o-ky`)
nhưng còn giữ `style.css` CŨ (chưa có quy tắc `o-ky`) thì **không còn gì giữ ô hẹp** — tức bản
"sửa" của tôi làm hỏng **nặng hơn trước khi sửa**.

🔴 Đúng cảnh báo §0.1-4: *mọi bản phải chạy được cả khi chỉ nạp được MỘT phần file.* Một bản vá cần
**ba** file cùng mới (html + css + js) thì mỗi file lại có đường đệm riêng — xác suất "vá rồi mà vẫn
hỏng" rất cao, và người dùng không có cách nào biết vì sao.

### 91.2 Nay đặt CẢ HAI tầng

| Tầng | Ở đâu | Ăn khi |
|---|---|---|
| `width:auto` **inline** (`CO_KY`) | `module.payroll.js`, `module.mypay.js` | `.js` mới — **không cần** `style.css` mới |
| Quy tắc theo **ID** `#pNam,#pThang,#thLoc,#myNam,#myThang` | `style.css` | `style.css` mới — **không cần** `.js` mới |

Chỉ cần **một trong hai** file tươi là đúng. `auto` chứ không phải số cố định — trình duyệt tự đo
theo lựa chọn dài nhất ("Năm 2024" **90px**, "Tháng 10" **85px**, "Chưa khai hình thức (0)" **169px**);
gõ cứng một con số là lần sau thêm chữ dài hơn sẽ bị **cắt** (thẻ `select` không có dấu ba chấm).

### 91.3 Đã quét vét cạn CSS đang chạy trên máy chủ

Mọi khai báo ép rộng trong `style.css` live — chỉ có 4 nhóm chạm tới `select`:
`.form-row`, `tr.hang-loc`, `.lap-table`, `.phieu-2cot`. Dòng 423 nay là
`.toolbar input:not([type="date"])` — **không còn `select`**.

⇒ Màn **Lương GC / In thêu** (`renderLuongGcInThe`) đổ `periodBar()` thẳng vào `container`,
**không có `.toolbar` bao ngoài**, nên **không một quy tắc nào** — cũ hay mới — ép được ô đó rộng
100%. Đo thật với CSS cũ giả lập: **90 / 85 px** ở cả hai trường hợp có/không inline.

### 91.4 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat`.
2. **Ctrl+F5**.

**Nghiệm thu:** `Kỳ lương: [Năm 2026] [Tháng 12] [🖨️ In]` — **một hàng**, hai ô ~90 và ~85px.

---

## §92. v11.17 — 🔴 TÌM RA GỐC: Ô NGƯỜI DÙNG NHÌN THẤY **KHÔNG PHẢI** `<select>`

### 92.1 Ảnh DevTools của Nguyen chỉ thẳng vào thủ phạm

```html
<div class="toolbar sticky-bar" style="display:block;">
  <div style="display:flex;gap:8px;…">
    <label style="font-weight:600;">Kỳ lương:</label>
    <input type="text" class="ss-input ss-combo" autocomplete="off">   ← ĐANG CHỌN
```

```
.ss-input {                 style.css?v=11.15:361
  width: 100%;
  box-sizing: border-box;
}
```

`enhanceOneSelect()` (`common.js`, v5.51) **ẩn `<select>` gốc đi** (`sel.style.display = 'none'`) và
dựng một `<input class="ss-input ss-combo">` đứng trước nó — ô "gõ để tìm trong danh sách". Cái
`<input>` đó **không mang `id`, không mang `class`** của select gốc.

⇒ **Sáu bản vá trước của tôi (v11.11 → v11.16) đều bám vào thẻ `<select>` đang bị `display:none`.**
Chúng không sai cú pháp, không sai cascade — chúng tác động lên một phần tử **không hiển thị**.
`.ss-input { width:100% }` thắng tuyệt đối vì chẳng có gì tranh với nó.

Đây cũng là lý do **không ảnh nào của Nguyen có mũi tên xổ xuống**: nó là `<input>`, không phải
`<select>`. Tôi nhìn thấy chi tiết đó từ ảnh thứ hai mà không truy tới cùng.

### 92.2 Sửa

`common.js` — chép ý định sang **chính cái input đang hiển thị**:

```js
const laOChonKy = sel.classList.contains('o-ky')
  || /^(pNam|pThang|thLoc|myNam|myThang)$/.test(sel.id || '')
  || /KyNhanh$/.test(sel.id || '');
if (laOChonKy) {
  input.classList.add('o-ky');
  const dai = Array.from(sel.options).reduce((a, o) => Math.max(a, String(o.text || '').length), 0);
  input.size = Math.max(6, Math.min(40, dai + 1));
}
```

`style.css`:

```css
.ss-input.o-ky { width: auto !important; flex: 0 0 auto !important; min-width: 0 !important; max-width: 100%; }
```

Nhận diện bằng **cả hai** đường (lớp `o-ky` của bản .js mới **hoặc** id quen thuộc có trong mọi bản
cũ) để không lại phụ thuộc đúng một file phải tươi.
`size` theo lựa chọn **dài nhất**: với `<input>`, `width:auto` đo theo `size` chứ không đo nội dung.
Chặn trên 40 để một lựa chọn dài bất thường không kéo ô ra cả dòng.

### 92.3 Đã chứng minh — chạy THẬT `enhanceSelects()`

| Ô | Chữ dài nhất | `size` | Rộng |
|---|---|---|---|
| Năm | "Năm 2024" | 9 | **113px** |
| Tháng | "Tháng 10" | 9 | **113px** |
| Tất cả | "Chưa khai hình thức (0)" | 24 | **218px** |
| *(select thường — không phải ô kỳ)* | — | 20 | **312px**, giữ nguyên ✓ |

Lớp thật sau khi nâng cấp: `ss-input ss-combo o-ky`. Select thường **không** bị đụng.

### 92.4 `common.js` chạm mọi màn — đã đối chứng A/B

Chạy **33 bộ kiểm có đọc `common.js`**, hai lượt: một với bản tải từ máy chủ (trước v11.17), một với
bản mới. Kết quả **giống hệt từng dòng** ⇒ 18 bộ kiểm đỏ là **nợ có sẵn**, không phải do bản này.

### 92.5 Bài học đắt nhất của cả loạt

🔴 **Trước khi sửa CSS, phải biết CHÍNH XÁC phần tử nào đang hiển thị.** Dự án có lớp "nâng cấp mọi
`<select>` thành combobox" chạy lúc runtime — tức **thứ trong mã nguồn không phải thứ trên màn hình**.
Tôi đã:

- suy luận cascade sáu lượt trên một phần tử `display:none`;
- bỏ qua manh mối "ô không có mũi tên xổ xuống" xuất hiện ngay từ ảnh thứ hai;
- và ở v11.11 còn **gỡ mất `width` inline** đang chạy tốt, làm hỏng nặng hơn.

Đáng lẽ chỉ cần **một ảnh DevTools khung Styles** ngay từ lượt đầu. Lần sau gặp "sửa CSS mà không
đổi gì": hỏi ảnh Inspect **trước**, đừng đo gián tiếp.

### 92.6 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat`.
2. **Ctrl+F5**.

**Nghiệm thu:** `Kỳ lương: [Năm 2026] [Tháng 12] [Tất cả (50)]` — **một hàng**, ô rộng ~113 / 113 / 218px.
Các ô chọn khác trong phần mềm **không đổi**.

---

## §93. v11.18 — RÀ SOÁT HẾT: MỘT LUẬT CHO MỌI Ô CHỌN

> Nguyen: *"ok đúng rồi đã đc. rà soát lại hết các chức năng có ô nào như vậy sửa lại hết."*
> Kèm hai ảnh: **Kho vải → Tồn theo cây** (ô khổ giấy / chiều giấy) và **Thẻ kho hàng hóa**
> (ô Loại hàng / Danh mục) — cùng một bệnh.

### 93.1 Đếm trước khi sửa

Toàn bộ frontend có **277** thẻ `<select>`. Phần lớn **phải giữ nguyên** full width:

| Ngữ cảnh | Số ô | Xử lý |
|---|---|---|
| `.form-row` — ô biểu mẫu | 122 | **giữ nguyên** (xếp thành cột đều nhau) |
| trong `<td>`/`<th>` — ô nhập trong bảng | 34 | **giữ nguyên** (phải vừa bề ngang cột) |
| `tr.hang-loc` — hàng lọc dưới tiêu đề bảng | 4 | **giữ nguyên** (co lại là **lệch cột**) |
| thanh công cụ / thanh lọc | ~20 | **sửa** |

### 93.2 Một luật ở runtime, không đi gắn lớp 20 chỗ

Sửa 20 chỗ dựng ô lọc = 20 cơ hội gõ nhầm trong file đang chạy thật (§0.1-5), và **màn viết sau lại
sót**. Thay vào đó quyết ngay trong `enhanceOneSelect()` bằng **ngữ cảnh DOM thật** — đúng cho cả
màn chưa viết (§0.2):

```js
const GIU_FULL = '.form-row, td, th, .lap-table, tr.hang-loc';
let trongONhap = false;
try { trongONhap = !!(sel.closest && sel.closest(GIU_FULL)); } catch (e) { trongONhap = false; }
const laONgan = sel.classList.contains('o-ky') || (!trongONhap && sel.dataset.rong == null);
```

Lối thoát: thêm `data-rong` vào `<select>` nào muốn giữ full width.
`closest()` bọc `try` — selector hỏng thì lùi về "giữ full width", không làm chết cả hàm nâng cấp.

### 93.3 Đã chứng minh — chạy THẬT `enhanceSelects()` trên 8 ô, 6 ngữ cảnh

Cửa sổ 1100px:

| Ô | Ngữ cảnh | `o-ky` | Rộng |
|---|---|---|---|
| Khổ giấy "A4 (210×297)" | thanh công cụ | ✓ | **169px** |
| Chiều "Ngang" | thanh công cụ | ✓ | **92px** |
| "-- Loại hàng --" | thanh lọc | ✓ | **183px** |
| "-- Danh mục --" | thanh lọc | ✓ | **155px** |
| Nhà cung cấp | `.form-row` | ✗ | **1052px** — giữ nguyên |
| Ô lọc cột | `tr.hang-loc` | ✗ | **1030px** — giữ nguyên |
| Đơn vị tính | `<td>` | ✗ | **1030px** — giữ nguyên |
| `data-rong` | thanh công cụ | ✗ | **1052px** — lối thoát chạy đúng |

### 93.4 `common.js` chạm mọi màn — đối chứng A/B

Chạy **33 bộ kiểm có đọc `common.js`** hai lượt: một với bản tải từ máy chủ (trước khi sửa), một với
bản mới. Kết quả **giống hệt từng dòng** ⇒ không bộ kiểm nào đổi trạng thái.

### 93.5 Bộ kiểm cố định mới

`backend/utils/kiem_o_chon_ngan.js` — **31 phép kiểm**, đã vào vòng **tự chạy của `.bat` (nay 10 bộ)**.
Nó chặn đúng cái bẫy đã tốn sáu lượt:

- 🔴 `o-ky` phải gắn vào **INPUT**, và **KHÔNG** được gắn vào `sel` (đang `display:none`);
- bốn ngữ cảnh giữ full width phải còn đủ trong `GIU_FULL`;
- `.ss-input.o-ky` phải có **cả** `width:auto !important` **lẫn** `flex:0 0 auto !important`
  (bài học v11.13: quên `flex` thì `flex-grow` vẫn kéo giãn bất kể `width`);
- hai trang cùng một `?v=`.

### 93.6 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**51 file**).
2. **Ctrl+F5**.

**Nghiệm thu:** mọi ô chọn ở **thanh công cụ / thanh lọc** của mọi màn nay rộng vừa đủ chữ và nằm
cùng hàng. Ô trong **biểu mẫu** và **ô nhập trong bảng** giữ nguyên như cũ — nếu thấy ô nào trong
biểu mẫu bị co lại thì đó là lỗi, báo ngay.

---

## §94. v11.19 — KHOẢN VAY: THU TỪ VAY / CHI CHO NCC / TRẢ NỢ — GẮN VÀO PHIẾU THU, PHIẾU CHI

> Nguyen 22/12/2026: *"phần thu chi khoản vay bạn chưa làm nhỉ"* → *"tôi thường vay ngân hàng trả
> thẳng ncc. tôi muốn có nghiệp vụ thu từ vay chi cho ncc. khi trả nợ thì phiếu chi"* → *"ở phiếu thu
> thêm 1 lựa chọn vay ngân hàng có ngày vay, hạn trả, lãi suất rồi chọn vào quỹ tiền mặt hay ngân
> hàng hay trả ncc"* → *"phiếu chi thì trả khoản vay nào, trả lãi tháng mấy cho khoản vay nào — thêm
> dấu tích lựa chọn"*.

### 94.1 Thiết kế cuối — theo đúng lời Nguyen, và đúng §0.2 hơn bản tôi đang làm dở

Tôi đang viết màn "Khoản vay" riêng với route giải ngân riêng. Nguyen chốt: **gắn vào chính hai
phiếu đang có**. Đó là cách đúng — tiền đi qua đúng `PhieuThu`/`PhieuChi` mà Công nợ, Sổ quỹ, Báo
cáo tài chính đang đọc; khoản vay chỉ là một thuộc tính.

| Nghiệp vụ | Ở đâu | Ghi gì |
|---|---|---|
| **Thu từ vay** (giải ngân) | Phiếu thu, loại **"🏦 Vay ngân hàng"** | `PhieuThu` loại `VayNganHang` + `KhoanVayID`. Chọn khoản vay có sẵn **hoặc tạo mới ngay trên form** (tên, số HĐ, ngày vay, hạn trả, lãi suất, kỳ, ngày trả trong tháng, kiểu gốc, công thức) |
| … tiền về **két** | Hình thức *Tiền mặt* | như phiếu thu thường |
| … tiền về **tài khoản** | Hình thức *Chuyển khoản* + TK | như phiếu thu thường |
| … **trả thẳng NCC** | Hình thức *Chuyển thẳng* + NCC | **cặp thu–chi v6.54**: vế chi `NhaCungCap` + `KhoanVayID`, hai vế triệt tiêu ⇒ không qua quỹ, nợ NCC giảm |
| **Trả nợ** | Phiếu chi, loại **"🏦 Trả nợ vay"** | chọn khoản vay → bảng kỳ chưa trả → **tích** kỳ, chọn *cả lãi+gốc / chỉ lãi / chỉ gốc*, gõ **số NH báo** nếu có → **một** `PhieuChi` loại `TraNoVay` cho mọi kỳ đã tích |

🔴 **Một đường giải ngân.** Bản nháp từng có `POST /khoanvay/:id/giaingan` tự `INSERT PhieuThu` — **đã
gỡ**: đó là đường thứ hai cho cùng nghiệp vụ với `POST /congno/phieuthu`. Bộ kiểm đếm `0` route
`/giaingan` và `0` `INSERT INTO PhieuThu` trong `routes/khoanvay.js`.

🔴 **Một hàm sinh vế chi.** Khối v6.54 tạo phiếu chi đi kèm được tách thành `taoPhieuChiKemChuyenThang()`
(congno.js), dùng cho **cả** khách-trả-thẳng **lẫn** thu-từ-vay-chuyển-thẳng. Cùng hai dây nối
`PhieuThuKemID`/`PhieuChiKemID` ⇒ `chanPhieuChiKem()` và `DELETE /phieuthu` kéo cả cặp đi cùng nhau.

### 94.2 Luật đọc đổi theo — v11.08 phải sửa lại

v11.08 dạy báo cáo *"trừ phiếu chi giải ngân ra khỏi phép đo cặp thu–chi"* vì lúc đó **không có vế
thu**. Nay giải ngân là **cặp đủ** ⇒ trừ nữa là tạo **lệch ảo đúng bằng khoản vay**. `sqlCoGiaiNganVay(p,
coCotKem)` nay chỉ đánh dấu phiếu chi giải ngân **mồ côi** (`PhieuThuKemID IS NULL` — dữ liệu cũ, hoặc
CSDL chưa có cột ghép cặp). Cả `baocao.js` lẫn sổ quỹ `congno.js` truyền thêm cờ "đã có cột ghép cặp".

### 94.3 Tách lãi / gốc — `migration_v935`

Nguyen trả **lãi hằng tháng**, gốc theo lịch khác. Một kỳ có thể đã trả lãi mà chưa trả gốc:

| Cột mới | Nghĩa |
|---|---|
| `PhieuThu.KhoanVayID` | phiếu thu "thu từ vay" của khoản nào |
| `KhoanVayKyTra.DaTraLai` / `DaTraGoc` | từng phần đã trả chưa; `DaTra` (v933) nay = *cả hai*, do mã đặt |
| `KhoanVayKyTra.PhieuChiLaiID` / `PhieuChiGocID` | kỳ → phiếu chi của từng phần; `chanPhieuChiKem()` dựa vào đây chặn xoá lẻ |

Chưa chạy v935 thì vẫn chạy được, chỉ **không tách** (chỉ trả cả hai). Số NH báo gõ ngay lúc trả —
ghi **trước** rồi mới tính tiền, để số chi đúng bằng số ngân hàng thu (`laiPhaiTra()` ưu tiên số thật).

### 94.4 Nhắc hẹn — `utils/nhacKhoanVay.js`

Đúng khuôn `nhacHanKy.js`: node-cron 08:00 giờ VN, `chay(pool)` tách riêng, lỗi chỉ ghi log. Kênh =
bảng `ThongBao` đang có (chuông 🔔). Người nhận = mọi tài khoản trong nhóm `IsAdmin = 1`. Kỳ chưa trả
hết, đến hạn trong `NhacTruocNgay` ngày **kể cả đã quá hạn**, mỗi kỳ mỗi ngày đúng **một** thông báo
(`DaNhacNgay`). So ngày bằng `DATE` của SQL Server, không đem `Date` của Node ra so (lệch múi giờ).
Khởi động chạy một lượt sau 30 giây — restart sau 8h sáng vẫn có nhắc hôm đó.

### 94.5 Cổng gác

- Phiếu chi **trả nợ** và phiếu chi **giải ngân** đều **không sửa/xoá lẻ** ở màn Phiếu chi
  (`chanPhieuChiKem`) — gỡ bằng `DELETE /khoanvay/:id/tra/:pcId` (gỡ dấu mọi kỳ phiếu đó trả rồi xoá
  phiếu, một giao dịch) hoặc xoá phiếu thu (kéo vế chi theo).
- Khoản vay **đã trả kỳ nào thì không sinh lại lịch** (đổi tiền/ngày/lãi suất bị chặn, nói rõ lý do).
- Không xoá khoản vay đang nối tới phiếu thu/chi thật.
- Ô **số tiền** trên phiếu chi trả nợ **khoá** — số do các kỳ đã tích quyết, backend tính lại.

### 94.6 Đã kiểm

- `node --check` sạch 9 file (khoanvay, congno, baocao, server, utils/khoanVay, nhacKhoanVay,
  kiem_khoan_vay, kiem_cot_migration, module.congno).
- `kiem_khoan_vay.js` thêm mục 8 (**27 phép**): một đường giải ngân, một hàm vế chi, luật đọc cặp,
  phiếu trả nợ **không** mang `KhoanVayID`, tách lãi/gốc có giao dịch, form chỉ vẽ, migration có cổng gác.
- 10 bộ kiểm tự chạy **ĐẠT**. Bộ kiểm cũ vùng phiếu thu/chi chạy đối chứng:
  · `kiem_phieu_thu_ncc.js` — đỏ **đúng một** phép: nó khẳng định whitelist loại phiếu thu có **đúng 3
    giá trị**, tôi thêm giá trị thứ 4 có chủ ý ⇒ **sửa phép kiểm** thành 4 giá trị, `VayNganHang` đứng
    cuối (phép kiểm ngược — §5, bài học v10.74→v10.75). Sau sửa: **49/49**.
  · `kiem_phieu_kem_chuyen_thang.js` — sập ở mục 3 vì **thiếu module `jsdom`** trong môi trường này
    (cùng lỗi với `kiem_xuat_in_cong_no.js` đã ghi từ trước); mục 1–2 đạt. **Không do bản này.** Chạy
    trên máy chủ (có `node_modules` đủ) mới kết luận được mục 3.
  · `kiem_cong_no_loc_ky.js`, `kiem_so_quy_tren_dashboard.js` — ĐẠT, không đổi.
- ⚠️ **Chưa chạy được end-to-end**: sandbox không nối SQL Server. Phần ghi/đọc CSDL chỉ kiểm bằng
  mã + bộ kiểm chuỗi.

### 94.7 Giả định — Nguyen bác nếu sai

1. Người nhận nhắc hẹn = nhóm **Admin**. Nếu muốn thêm kế toán không phải admin thì nói, tôi mở rộng
   theo quyền `CONGNO`.
2. Một phiếu thu "thu từ vay" = **một lần giải ngân**; hợp đồng hạn mức giải ngân nhiều lần thì tạo
   khoản vay ở lần đầu (gõ **Số tiền vay** = hạn mức), các lần sau chọn lại khoản đó.
3. Tiền **trả nợ** luôn **qua quỹ** (két / tài khoản) — ngân hàng trừ tiền mình.
4. Phiếu chi trả nợ ghi `LoaiDoiTuong = 'TraNoVay'` để danh sách phiếu chi đọc được; cột là
   `NVARCHAR(20)` nên vừa. Nhóm dòng tiền ở Báo cáo tài chính: chọn **Tài khoản chi** (vd "Lãi vay")
   lúc lập để nó vào đúng nhóm chi phí; không chọn thì vào "(chưa phân loại)".

### 94.8 Còn thiếu — nói thẳng

- **Chưa có màn xem danh sách khoản vay / lịch trả** ngoài hai form. Dữ liệu và route (`GET
  /api/khoanvay`, `GET /api/khoanvay/:id`) đã sẵn; bảng kỳ hiện được trong form phiếu chi. Nói một
  tiếng là tôi gắn một tab "Khoản vay" vào Công nợ.
- Khoản vay **chưa hiện ở mục "phải trả"** của Báo cáo tài chính (đã ghi ở §85.7).

### 94.9 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**56 file**).
2. Chạy migration (cả hai đều chạy lại được):

```
sqlcmd -S server -d QLNoiBo -i "database\migration_v933.sql"
sqlcmd -S server -d QLNoiBo -i "database\migration_v935.sql"
```

3. `pm2 restart all` — **bắt buộc** (phần mềm nhớ kết quả dò cột).
4. Ctrl+F5.

**Nghiệm thu:** Công nợ → Phiếu thu → *Tạo phiếu thu* → loại **🏦 Vay ngân hàng** → tích *Tạo khoản vay
mới*, điền hạn trả + lãi suất, hình thức **Chuyển thẳng** + chọn NCC → Lưu ⇒ báo "Đã lưu phiếu thu + tự
tạo phiếu chi PC…". Sổ quỹ **không đổi**, công nợ NCC đó **giảm**. Sau đó Phiếu chi → *Tạo* → loại
**🏦 Trả nợ vay** → chọn khoản vay → tích kỳ 1 → Lưu ⇒ một phiếu chi, quỹ ngân hàng giảm đúng lãi + gốc.

---

## §95. v11.20 — SỬA "[object Object]" KHI LƯU + BỐ CỤC KHỐI KHOẢN VAY MỚI

> Nguyen 22/12/2026 (kèm 2 ảnh): *"sao ko làm hàng ngang, 1 bên vẫn trống 1 bên thì kéo mãi xuống
> dưới. lưu lỗi"* — toast đỏ ghi **[object Object]**.

### 95.1 Lỗi lưu — do tôi, ở v11.19

`kiemCongThuc()` (v11.07) trả **object** `{ ok, loi, thu }`, không bao giờ trả chuỗi/null. Ba route
mới viết lại dùng:

```js
const loiCT = C.kiemCongThuc(b.congThucLai);
if (loiCT) throw new Error(loiCT);      // object luôn truthy ⇒ LUÔN ném ⇒ message "[object Object]"
```

⇒ **mọi** lần tạo khoản vay đều thất bại, kể cả khi công thức để trống (`kiemCongThuc("")` trả
`{ok:false, loi:"Công thức trống."}` — mà trống nghĩa là *dùng mặc định*, không phải lỗi).

Bộ kiểm v11.07 kiểm **util** bằng `.ok`/`.loi` nên xanh; **route** gọi util thì chưa có phép kiểm nào
⇒ lọt. Sửa: một helper `loiCongThuc(ct)` trả **chuỗi hoặc null**, trống ⇒ null; cả ba route đi qua
nó; bộ kiểm đếm `C.kiemCongThuc(` xuất hiện **đúng một** chỗ trong route (trong helper).

Chứng minh bằng chạy thật: `new Error(kiemCongThuc("")).message === "[object Object]"` (bản cũ);
`loiCongThuc("") === null`, `loiCongThuc("process.exit(1)")` ⇒ *"Không có biến tên process…"* (bản mới).
`sinhLich` với đúng số trên form Nguyen (1 tỷ · 22/10→25/12/2026 · 9% · trả ngày 5): **3 kỳ**, kỳ cuối
rơi đúng đáo hạn và trả hết gốc.

### 95.2 Bố cục

Ô "Khoản vay" là một `.form-row` trong lưới **2 cột** `.form-grid` ⇒ chiếm **một ô**, khối "tạo khoản
vay mới" (có lưới 2 cột riêng) bị nhét vào nửa trái, nửa phải trống. Cho ô đó `grid-column: 1 / -1`
(trùm cả hai cột) ở **cả** phiếu thu (`#thuOVay`) lẫn phiếu chi (`#oVayChi` — bảng kỳ 9 cột cần trọn
bề ngang). `dongBoVay()` đặt `display=''` nên không đụng `grid-column`.

### 95.3 Bài học

🔴 **Util trả object thì phép kiểm phải chạy tới tận chỗ GỌI.** Kiểm util riêng lẻ xanh, route gọi
sai vẫn chết — và chết đúng ở nút Lưu, chỗ người dùng gặp đầu tiên. Nay `kiem_khoan_vay.js` chạy
thật `kiemCongThuc` để khẳng định kiểu trả về, rồi soi route bằng số đếm.

### 95.4 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (file đã có trong danh sách — `routes/khoanvay.js`,
   `module.congno.js` lên `?v=11.20`).
2. `pm2 restart all`, Ctrl+F5.

**Nghiệm thu:** lập lại đúng phiếu thu trong ảnh (Vay ngân hàng → tạo mới "test", hạn 25/12, 9%,
Chuyển thẳng → Vải Ngọc Hằng) ⇒ toast xanh *"Đã lưu phiếu thu + tự tạo phiếu chi PC…"*; khối khoản vay
mới trải **ngang hết form**. Sau đó Phiếu chi → *Trả nợ vay* → chọn "test" ⇒ thấy **3 kỳ**.

---

## §96. v11.21 — TAB "🏦 KHOẢN VAY NGÂN HÀNG" TRONG QUẢN LÝ CÔNG NỢ

> Nguyen 22/12/2026: *"ok xong. vậy theo dõi các khoản vay ở đâu"*

### 96.1 Ở đâu

**Quản lý công nợ → tab "🏦 Khoản vay ngân hàng"** (cuối dãy tab, sau Sổ quỹ). Màn này **chỉ đọc +
sửa thông tin phụ** — tiền KHÔNG lập ở đây: giải ngân vẫn ở *Phiếu thu → Vay ngân hàng*, trả nợ vẫn
ở *Phiếu chi → Trả nợ vay* (v11.19). Một việc một chỗ.

### 96.2 Có gì

**Danh sách** — 4 thẻ tóm tắt (số khoản đang vay · **dư nợ gốc** = số vay − gốc đã trả · lãi còn phải
trả · số khoản có **kỳ quá hạn**) + bảng: khoản vay / ngân hàng / số vay / đã giải ngân (đỏ cam nếu
chưa đủ) / dư nợ gốc / lãi đã trả ÷ phải trả / **kỳ tới hạn** (ngày + lãi + gốc, **đỏ "⚠ quá hạn"**) /
lãi suất · kỳ / đáo hạn / trạng thái.

**Chi tiết** (bấm tên hoặc *Xem lịch*):
- các lần **giải ngân**: ngày, số phiếu thu (bấm mở chứng từ), số tiền, hình thức, phiếu chi kèm → NCC;
- **lịch từng kỳ**: dư nợ đầu kỳ, lãi dự tính, ô **Lãi NH báo**, gốc, ô **Gốc NH báo**, đã trả
  (✓/✗ tách lãi–gốc, ngày trả), phiếu chi (bấm mở) + nút **↩ bỏ đánh dấu** (gỡ kỳ + xoá phiếu chi,
  một giao dịch); kỳ chưa trả quá hạn tô cam;
- **💾** lưu số NH báo từng kỳ (`PUT /ky/:kyId`, ô trống ⇒ về số dự tính);
- **✏️ Sửa thông tin** (tên, HĐ, TK, nhắc, trạng thái, ghi chú; số tiền/ngày/lãi suất chỉ đổi được
  khi chưa trả kỳ nào — backend chặn, nói rõ);
- **🖨️ In lịch** — `printHtml` A4 dọc, số NH báo thắng số ước;
- **🗑 Xoá** — chỉ khi chưa có phiếu nào nối vào.

**+ Khai khoản vay cũ** — cho khoản **đã giải ngân trước khi có phần mềm**, có nút **👁 Xem thử lịch**
(`POST /thu-cong-thuc`) trước khi lưu. Vay mới thì vẫn đi qua phiếu thu để có chứng từ tiền vào.

### 96.3 Quyền

`migration_v936` seed một dòng `ChucNang CONGNO/khoanvay` để Quản lý user bật/tắt theo nhóm. Không có
dòng này phần mềm **vẫn chạy** (`requireChucNang` mặc định cho phép) — chỉ để hạn chế được khi cần.
Nút tạo/sửa/xoá theo `canCreate/canEdit/canDelete` của CONGNO như mọi tab khác.

### 96.4 Đã kiểm

- Chạy **thật** `renderKhoanVay()` với dữ liệu giả 2 khoản: **11 `<th>` = 11 `<td>`** mỗi dòng,
  `colspan` dòng rỗng = 11, kỳ 05/11 so với hôm nay 22/12 ra **"⚠ quá hạn"**, khoản đã tất toán hiện "—".
- Quét **bẫy dấu nháy ngược §2**: 3 khối chú thích trong đoạn mới, **0** khối chứa backtick.
- `kiem_khoan_vay.js` **112 phép ĐẠT** (+13 cho tab); 13 bộ kiểm chạy đối chứng ở bảng giao.
- ⚠️ Chưa chạy end-to-end với CSDL (sandbox không nối SQL Server).

### 96.5 Nguyen làm

1. Bấm đúp `COPY_LEN_MAY_CHU.bat` (**57 file**).
2. (tuỳ chọn, để phân quyền) `sqlcmd -S server -d QLNoiBo -i "database\migration_v936.sql"`.
3. `pm2 restart all`, **đăng xuất → đăng nhập lại** (quyền nạp lúc đăng nhập), Ctrl+F5.

**Nghiệm thu:** Quản lý công nợ có tab **🏦 Khoản vay ngân hàng**; khoản "test" vừa lập hiện với dư nợ
gốc 1 tỷ, kỳ tới hạn **05/11 ⚠ quá hạn** (vì ngày vay 22/10). Bấm vào ⇒ thấy 1 lần giải ngân (PT… →
PC… → Vải Ngọc Hằng) và lịch **3 kỳ**.

---

## §97. v11.22 — TRẠNG THÁI KHOẢN VAY TỰ SUY TỪ LỊCH

> Nguyen 22/12/2026: *"tôi tạo thử khoản vay và tạo phiếu chi. đã chi nhưng tình trạng vẫn ghi đang vay"*

**Lỗi**: `KhoanVay.TrangThai` chỉ đổi khi bấm "Sửa thông tin" — trả hết mọi kỳ vẫn "Đang vay". Bìa
khoản vay và sổ kỳ nói hai chuyện.

**Sửa**: `dongBoTrangThai(tx, id, tach)` — một câu `UPDATE … CASE`: mọi kỳ đã trả **cả lãi lẫn gốc**
(`DaTraLai=1 AND DaTraGoc=1`; chưa migration_v935 thì `DaTra=1`) ⇒ **'Đã tất toán'**, còn phần nào
chưa ⇒ **'Đang vay'**. Gọi **trong cùng giao dịch** với lúc ghi phiếu chi (`POST /:id/tra`) và lúc
gỡ (`DELETE /:id/tra/:pcId` — gỡ một kỳ của khoản đã tất toán ⇒ tự quay về Đang vay).

Hai cổng gác: khoản **chưa có kỳ nào** không bị coi là tất toán (`EXISTS` trước); chỉ lật giữa
**hai** trạng thái — `'Đã huỷ'` là người gõ tay, máy không đụng (`WHERE TrangThai IN (…)`).

Phiếu chi trả kỳ cuối báo *"🎉 Khoản vay đã TẤT TOÁN"*; bỏ đánh dấu báo *"quay về ĐANG VAY"*.

**Đã kiểm**: mô phỏng đúng điều kiện CASE trên 4 ca (trả hết / kỳ cuối mới trả lãi / chưa trả / lịch
rỗng) ra đúng kỳ vọng; `kiem_khoan_vay` +10 phép, tất cả ĐẠT; 11 bộ kiểm ĐẠT.

**Nguyen làm**: bấm đúp `COPY_LEN_MAY_CHU.bat` → `pm2 restart all` → Ctrl+F5. Khoản "test" đã trả
hết: vào tab Khoản vay bấm **↩** một kỳ rồi lập lại phiếu chi — trạng thái sẽ tự nhảy; hoặc chỉ cần
"Sửa thông tin" đổi tay một lần cho khoản đã trả từ trước bản này.

---

## §98. v11.23 — TAB KHOẢN VAY: BẤM Ô NÀO CŨNG RA CHI TIẾT

> Nguyen 22/12/2026: *"khoản vay ngân hàng: khi click vào các ô ra chi tiết."*

- **Cả hàng** trong bảng bấm được (con trỏ tay), không chỉ tên. Link/nút trong hàng
  `stopPropagation` để không mở chi tiết hai lần.
- **4 thẻ tóm tắt** bấm được (cùng kiểu thẻ sổ quỹ `.act-quy`) → bảng liệt kê **khoản nào góp vào
  con số đó**, bấm tiếp vào tên là vào chi tiết khoản:
  · *Đang vay* — từng khoản + đáo hạn + kỳ tới (khoản đã tất toán/huỷ xếp dưới, có nhãn);
  · *Dư nợ gốc* — số vay / gốc đã trả / dư nợ, có dòng TỔNG;
  · *Lãi còn phải trả* — lãi cả lịch / đã trả / còn, có TỔNG;
  · *Kỳ quá hạn* — khoản, kỳ, đến hạn, **quá mấy ngày**, lãi, gốc + chỉ đường lập phiếu chi.

**Đã kiểm**: chạy thật `renderKhoanVay` + `xemTheKhoanVay` cả 4 thẻ với dữ liệu giả: `<th>` = `<td>`
mọi bảng, thẻ *Kỳ quá hạn* ra đúng "17 ngày" (05/12 → 22/12), thẻ *Dư nợ* có TỔNG; `kiem_khoan_vay`
+9 phép ĐẠT. `module.congno.js?v=11.23`.

---

## §99. v11.24 — "XONG" = ĐÃ TRẢ **HOẶC** KHÔNG CÓ GÌ PHẢI TRẢ (sửa lại chính v11.22)

> Nguyen 22/12/2026 (kèm 2 ảnh): *"trạng thái vẫn đang vay"* — sau khi đã trả cả hai kỳ bằng một phiếu chi.

**Nguyên nhân** (nhìn ảnh 2 là ra): gốc trả **cuối kỳ** ⇒ kỳ 1 có `GocPhaiTra = 0`. v11.22 định nghĩa
"kỳ xong" = `DaTraLai = 1 AND DaTraGoc = 1` — đòi "đã trả gốc" ở kỳ **không có gốc** ⇒ khoản vay
**không bao giờ** tất toán. Cùng một lỗi làm *kỳ tới hạn* cứ chỉ vào kỳ 1 "lãi 0", thẻ *Kỳ quá hạn*
đếm 1, ô *Gốc NH báo* kỳ 1 vẫn mở và có nút 💾.

**Sửa gốc**: định nghĩa **một chỗ** ở `congThucLai.js`:

```js
laiXong(k) = DaTraLai = 1 || laiPhaiTra(k) ≤ 0
gocXong(k) = DaTraGoc = 1 || gocPhaiTra(k) ≤ 0
kyXong(k)  = laiXong && gocXong
```

(`laiPhaiTra`/`gocPhaiTra` đã là "số NH báo thắng số ước", nên NH báo thu gốc 50.000 ở kỳ lịch bảo 0
⇒ thành nợ thật, **chưa** xong; NH miễn cả hai báo đúng 0 ⇒ xong không cần phiếu.)

Mọi nơi hỏi đúng hàm đó, **không ai tự so `DaTraLai/DaTraGoc`** nữa:
- `dongBoTrangThai` đọc các kỳ trong giao dịch rồi quyết ở JS — **bỏ** CASE trong SQL của v11.22
  (chép luật sang SQL là sai ngay ở ca này; bộ kiểm nay là **phép kiểm ngược**: không còn CASE đó);
- `docKy` gắn cờ `LaiXong/GocXong/KyXong` lên từng kỳ ⇒ màn chi tiết, bảng kỳ ở phiếu chi, kỳ tới
  hạn, thẻ quá hạn, nhắc hẹn **chỉ đọc cờ**; kỳ gốc = 0 hiện "– gốc" xám (không phải "✗" như còn nợ);
- `POST /tra` cũng xét theo `laiXong/gocXong`.

**Dữ liệu đã ghi trước bản này**: `server.js` gọi `dongBoTrangThaiTatCa()` **một lượt** 35 giây sau
khởi động (idempotent, mỗi khoản một giao dịch ngắn, lỗi chỉ ghi log) ⇒ khoản "test" tự sang
**Đã tất toán** sau `pm2 restart`, không phải gỡ/ghi lại phiếu.

**Đã kiểm** — chạy thật `kyXong` trên đúng hai kỳ trong ảnh: kỳ 1 `laiXong=true gocXong=true`, kỳ 2
xong ⇒ **Đã tất toán**, kỳ tới hạn **không còn**. `kiem_khoan_vay` đổi 4 phép cũ thành phép ngược +
thêm 9 phép chạy thật (**137 ĐẠT**); 11 bộ kiểm ĐẠT. `module.congno.js?v=11.24`.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → `pm2 restart all` → đợi ~40 giây → Ctrl+F5. Khoản "test" hiện
**Đã tất toán**, dư nợ 0, kỳ tới hạn "đã trả hết", thẻ *Kỳ quá hạn* = không.

---

## §100. v11.25 — PHIẾU CHI TRẢ NỢ: TRÒN ĐỒNG, VÀ LÃI / GỐC LÀ HAI PHIẾU

> Nguyen 23/12/2026 (ảnh phiếu chi PC260805): *Số tiền 1.015.780.821,91 đ · Tài khoản CFL – Chi trả
> tiền lãi Ngân hàng · lãi 15.780.821,91 · gốc 1.000.000.000*.

### 100.1 Hai lỗi trong một ảnh

1. **91 xu.** Lịch tính lãi tới 2 số lẻ (`lam2`) rồi cộng thẳng vào phiếu. Tiền Việt không có xu.
2. **1 tỷ gốc ghi vào tài khoản chi phí lãi.** v11.19 gộp lãi + gốc vào **một** phiếu chi, người dùng
   chỉ chọn được một tài khoản. Lãi vay là **chi phí**; gốc là **trả nợ**, không phải chi phí. Nếu tài
   khoản "Chi trả tiền lãi" có tính chi phí KD thì Báo cáo kinh doanh gánh oan đúng 1 tỷ.

### 100.2 Sửa

**Tròn đồng — một chỗ** (`congThucLai.js`): thêm `lamDong`; mọi con số *tiền* ra khỏi util (`tinhLai`,
`laiPhaiTra`, `gocPhaiTra`, lịch `LaiDuTinh/GocPhaiTra/DuNo`) đều tròn đồng, y như ngân hàng tính
từng kỳ. `lam2` chỉ còn cho phần trăm. Route và nhắc hẹn cũng `Math.round` số phiếu/câu chữ.
Hệ quả có chủ ý: tổng 12 kỳ của 1 tỷ × 9,5% ra **94.999.998** (lệch −2 đ) — phép kiểm v11.07 "đúng
95.000.000" đổi thành dung sai ≤ 1 đ/kỳ + thêm phép "mọi số tiền trong lịch là số nguyên".

**Hai phiếu** (`POST /khoanvay/:id/tra`): có cả lãi lẫn gốc (và CSDL đã v935) ⇒
- phiếu **LÃI** → `TaiKhoanID = taiKhoanId` (ô "Tài khoản chi" — chi phí lãi vay);
- phiếu **GỐC** → `TaiKhoanID = taiKhoanGocId` (ô mới trong form; để trống = **không vào chi phí**).
Kỳ nối `PhieuChiLaiID=@pcLai`, `PhieuChiGocID=@pcGoc` — đúng như bảng v935 đã thiết kế. Chỉ lãi /
chỉ gốc ⇒ một phiếu. Chưa v935 ⇒ một phiếu, diễn giải nói rõ. **Một câu INSERT** (`ghiPC`) dùng cho
cả hai — bộ kiểm đếm. Gỡ (`DELETE /tra/:pcId`) và `chanPhieuChiKem` vốn đã xử lý theo từng phiếu.

### 100.3 Đã kiểm

Lịch của Nguyen sau sửa: kỳ 1 lãi **8.383.562**, kỳ 2 lãi **7.397.260** + gốc 1 tỷ (số nguyên) ⇒
phiếu LÃI **15.780.822 đ**, phiếu GỐC **1.000.000.000 đ** (trước: một phiếu 1.015.780.821,91).
`kiem_khoan_vay`: 4 phép v11.07 đổi số kỳ vọng sang tròn đồng, 1 phép đổi thành dung sai, phép
"một phiếu cho mọi kỳ" đổi thành **phép ngược** (hai phiếu, một INSERT) — tất cả ĐẠT; 11 bộ kiểm ĐẠT.
`module.congno.js?v=11.25`.

### 100.4 Nguyen làm

`COPY_LEN_MAY_CHU.bat` → `pm2 restart all` → Ctrl+F5. Phiếu PC260805 đã lập **giữ nguyên** (dữ liệu
cũ); muốn đúng sổ thì vào khoản "test" bấm **↩** để gỡ, rồi lập lại ở *Phiếu chi → Trả nợ vay*: chọn
"Tài khoản chi" = CFL cho lãi, ô gốc để trống ⇒ ra hai phiếu, chi phí KD chỉ nhận 15.780.822.

---

## §101. v11.26 — FORM TRẢ NỢ: TỔNG XEM TRƯỚC SAI VÌ CỘT STT TỰ CHÈN

> Nguyen 23/12/2026 (ảnh form phiếu chi): *"Đã tích 2 kỳ · lãi 2.000.000.000 + gốc 1.000.000.000 =
> 3.000.000.000 đ"* — lãi hai kỳ thật chỉ ≈ 15,8 triệu.

**Nguyên nhân**: `tinhTongTraVay()` đọc "Lãi dự tính" bằng **chỉ số cột** `tds[5]`. `common.js`
(`themCotStt`) tự chèn cột **STT** vào đầu mọi bảng ⇒ chỉ số lệch 1 ⇒ `tds[5]` thành "Dư nợ đầu kỳ"
= 1 tỷ × 2 kỳ = 2 tỷ. Máy chủ tính lại từ CSDL khi lưu nên **phiếu thật không sai** — nhưng số xem
trước và ô Số tiền (khoá) sai hẳn, người dùng không dám bấm Lưu.

**Sửa**: số dự tính gắn lên `data-laidt` / `data-gocdt` của từng hàng (tròn đồng); `tinhTongTraVay`
đọc `dataset`, **không đếm cột, không bóc chữ "8.383.562" ra số** nữa. Thêm: `docKy` trả tiền tròn
đồng cho dữ liệu cũ còn 2 số lẻ (NULL giữ NULL); chọn khoản vay ⇒ hình thức mặc định **Chuyển khoản**
từ đúng tài khoản đã khai cho khoản vay (thay vì "Tiền mặt" rồi trừ nhầm két).

**Đã kiểm — chạy thật `tinhTongTraVay` với DOM giả CÓ CHÈN CỘT STT**, đúng hai kỳ của Nguyen:
*lãi 15.780.822 + gốc 1.000.000.000 = 1.015.780.822* (trước: lãi 2 tỷ); "chỉ gốc" kỳ 2 ra đúng 1 tỷ.
`kiem_khoan_vay` +6 phép (cấm `tds[n]`) — tất cả ĐẠT; 11 bộ kiểm ĐẠT. `module.congno.js?v=11.26`.

🔴 **Bài học**: trong dự án này **mọi bảng đều bị chèn cột STT lúc chạy** — không bao giờ đọc ô theo
chỉ số cột; số cần tính thì gắn `data-` lên hàng.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 (chỉ frontend + route đọc; `pm2 restart all` để
`docKy` tròn đồng).

---

## §102. v11.27 — TÍCH KỲ ⇒ Ô "NH BÁO" TỰ ĐIỀN SỐ DỰ TÍNH

> Nguyen 23/12/2026: *"kích vào trả gốc lãi, nếu ko gõ số tiền lấy luôn số tiền dự tính"*

Form *Phiếu chi → Trả nợ vay*: **tích** một kỳ ⇒ ô *Lãi NH báo* / *Gốc NH báo* đang trống tự điền
số dự tính (từ `data-laidt` / `data-gocdt`, tròn đồng); người dùng nhìn thấy số, chỉ sửa đè khi ngân
hàng thu khác. Luật của `dienDuTinh(tr, tick)`:
- chỉ điền khi ô **trống** và phần đó **chưa trả** — không đè số người gõ / NH báo đã lưu; phần = 0
  (kỳ gốc cuối kỳ) không điền;
- **bỏ tích** ⇒ chỉ xoá số do máy điền (bằng dự tính), số người gõ giữ nguyên.

🔴 **Giữ nghĩa dữ liệu**: lúc lưu, số **bằng** dự tính gửi **rỗng** ⇒ CSDL giữ `NULL` = "dự tính"
(`laiPhaiTra` vẫn ra đúng số đó); chỉ số **khác** mới ghi thành `LaiThucTe/GocThucTe` = "NH báo".
Không thế thì số máy điền hộ bị ghi thành "ngân hàng báo", bộ đối chiếu sau này mất dấu.

**Đã kiểm** — chạy thật `dienDuTinh` + `soKhacDuTinh` 9 ca: kỳ 1 (gốc 0) chỉ điền lãi; kỳ 2 điền cả
hai; bỏ tích xoá số máy điền, giữ số người gõ (7.400.000); kỳ đã trả không điền; lưu: bằng dự tính
⇒ rỗng, khác ⇒ gửi. `kiem_khoan_vay` +4 phép, tất cả ĐẠT; 11 bộ kiểm ĐẠT. `module.congno.js?v=11.27`.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 (chỉ frontend).

## §103. v11.28 — TRẢ NỢ VAY TREO 30 GIÂY (TỰ KHOÁ KHI TÁCH HAI PHIẾU) + BẢNG GỢI Ý LẬT LÊN KHI SÁT ĐÁY MÀN

> Nguyen 23/12/2026: *"ko kéo hết xuống đc. lưu lỗi"* — toast *"Máy chủ không phản hồi sau 30 giây
> (/api/khoanvay/1/tra)"*; form tích cả kỳ 1 lẫn kỳ 2 (lãi 15.780.822 + gốc 1.000.000.000 ⇒ đường **hai** phiếu).

### 1. "Lưu lỗi" — route tự khoá chính mình, do v11.25 (§100) gây ra

`POST /:id/tra` mở `sql.Transaction`, INSERT phiếu **lãi** trong giao dịch, rồi `ghiPC` cấp số cho phiếu **gốc**
bằng `sinhSoPhieu(pool, …)` — `pool.request()` là **kết nối khác**. Câu `SELECT SoPhieu FROM PhieuChi WHERE
SoPhieu LIKE 'PC26%'` của kết nối đó đụng dòng vừa INSERT chưa commit (khoá X, READ COMMITTED) ⇒ đứng chờ khoá.
Vì sao v11.19–v11.24 không lộ: **một** phiếu thì cấp số **xong mới** INSERT, không gặp chính mình; **hai** phiếu
(v11.25) thì phiếu thứ hai gặp phiếu thứ nhất. Đúng ca Nguyen thử: tích cả lãi lẫn gốc.

**Sửa** (một dòng): `sinhSoPhieu(tx, …)`. mssql `Transaction` có `.request()`, `sinhSoPhieu` (congno.js) chỉ gọi
`nguon.request()`. Đây là **khuôn sẵn có** của dự án — `banhang.js`, `nhapkho.js`, `kygui.js`, `nhaplai.js` đều
`sinhSoPhieu(new sql.Request(tran), …)`; khoanvay.js là chỗ duy nhất lệch (§0.2: tìm khuôn trước khi viết).
Đọc trong cùng giao dịch còn đúng hơn: phiếu gốc **nhìn thấy** số của phiếu lãi ⇒ PC…06 / PC…07 liền nhau.

🔴 **Điều tôi chưa giải thích hết — nói ra để Nguyen bác**: mssql `requestTimeout` mặc định 15 giây (db.js cố ý
giữ, v9.37), nên theo lý thuyết máy chủ phải **bỏ cuộc sau 15 s** với lỗi *"Timeout: Request failed to complete
in 15000ms"* + rollback, chứ không im lặng tới 30 s để client cắt. Hai khả năng: (a) bấm Lưu nhiều lần — mỗi lần
kẹt 2/10 kết nối trong 15 s ⇒ đủ 10 là `tx.begin()` phải **chờ kết nối** (tarn `acquireTimeoutMillis` mặc định
**30 s**) — khớp con số 30; (b) CSDL bật `READ_COMMITTED_SNAPSHOT` thì không khoá gì cả và nguyên nhân nằm chỗ
khác. Phân xử: sau bản này thử lại; nếu vẫn treo, gửi tôi dòng `[khoanvay tra]` trong `pm2 logs qlnoibo` và kết
quả `SELECT is_read_committed_snapshot_on FROM sys.databases WHERE name = 'QLNoiBo'`.

**Dữ liệu từ lần thử treo**: không có gì được ghi — UPDATE kỳ nằm *sau* hai INSERT trong cùng giao dịch, giao dịch
chưa commit ⇒ SQL Server rollback khi kết nối đóng (`pm2 restart` chắc chắn đóng). Kiểm nhanh: *Công nợ → Phiếu
chi* không có phiếu "Trả LÃI vay…" nào của ngày thử; kỳ 1, 2 trên bìa khoản vay vẫn chưa đánh dấu.

### 2. "Ko kéo hết xuống đc" — bảng gợi ý `position:fixed` tràn khỏi đáy màn

Ô *Tài khoản ngân hàng* nằm sát đáy cửa sổ; bảng gợi ý (`.ss-dropdown`, `position:fixed`, `max-height:260px`)
luôn mở **xuống dưới** (`top = ô.bottom + 2`) ⇒ phần dưới của bảng và **thanh cuộn của chính nó** nằm ngoài màn
hình. Cuộn cửa sổ bật lên không cứu được: `reposition` chạy theo sự kiện scroll nên bảng **bám theo ô**, vẫn ở
đáy. Ba chỗ dựng `.ss-dropdown` (`enhanceOneSelect`, ô số-có-danh-sách `enhanceOneDatalist`, `ganGoiY`) mỗi chỗ
**tự chép** ba dòng đặt vị trí — sửa một chỗ là sót hai (§0.2).

**Sửa**: một hàm dùng chung `__ssDatPanel(panel, r, rongMin)` trong common.js, cả ba chỗ gọi. Luật:
- dưới đủ 260px ⇒ mở xuống như cũ (không nhảy lung tung);
- dưới không đủ mà trên đủ 260px, hoặc dưới chật (<120px) mà trên rộng hơn ⇒ **lật lên** — neo bằng `bottom`
  (không cần biết bảng cao bao nhiêu, vì `reposition` chạy *trước* khi đổ nội dung);
- bên nào cũng chật ⇒ bên rộng hơn, `max-height` co cho vừa (tối thiểu 60px).

§0.1 — ai gọi: ba chỗ trên + **bộ kiểm** `kiem_o_chon_so_danh_sach.js` (chạy thật `enhanceOneDatalist` trong
sandbox) sập ngay vì thiếu `__ssDatPanel` ⇒ sửa bộ kiểm nạp cả hàm chung, thêm `innerHeight` cho window giả.
A/B 35 bộ kiểm đọc common.js trước/sau: **giống hệt** (duy nhất `kiem_o_chon_so_danh_sach` 28 → 29 vì thêm một
phép). Bộ kiểm này nay vào `.bat` (danh sách chép + vòng tự chạy: 58 file / 11 bộ kiểm).

**Đã kiểm** — chạy thật `__ssDatPanel` 7 ca (vh 800 và 300): mở xuống / lật lên / co max-height đúng số;
`kiem_khoan_vay` +10 phép (cấp số trong tx, không còn `sinhSoPhieu(pool`, khuôn chung 4 route kia, mssql
`Transaction.request()` có thật); `kiem_o_chon_ngan` +12; 11 bộ kiểm trong `.bat` ĐẠT; `node --check` 5 file.
`common.js?v=11.28` ở cả hai trang.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → **`pm2 restart all`** (backend đổi; restart cũng dọn mọi kết nối kẹt
từ lần thử) → Ctrl+F5. Không có migration.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Phiếu chi → Trả nợ vay → tích kỳ 1 + kỳ 2 → Lưu | < 2 giây, báo "PC…xx + PC…yy": **hai** phiếu, LÃI vào TK lãi, GỐC vào TK gốc, số liền nhau |
| 2 | Khoản vay → bìa | kỳ 1, 2 đã trả; trả hết kỳ ⇒ "Đã tất toán" |
| 3 | Form trả nợ, mở ô *Tài khoản ngân hàng* khi nó ở sát đáy màn | bảng gợi ý mở **lên trên**, thấy trọn, cuộn được tới dòng cuối |
| 4 | Ô chọn ở đầu trang (vd Kho vải → Mã hàng) | vẫn mở xuống như cũ |
| 5 | Ô chọn giữa màn, cửa sổ thấp (laptop 768px) | mở xuống, bảng ngắn lại vừa chỗ, không lòi khỏi màn |

**Giả định**: (1) dòng treo là tự khoá như mục 1 — nếu sau bản này vẫn 30 s, gửi log; (2) không có phiếu mồ côi
từ lần thử; (3) 120px là ngưỡng "chật" hợp lý — thấy bảng lật lên hơi sớm/muộn thì đổi một số trong `__ssDatPanel`.

## §104. v11.29 — TEM QR CÂY VẢI TRÀN 2 TỜ: printHtml RÓT TEM A6 VÀO KHỐI TRANG CAO THEO A4

> Nguyen 23/12/2026 (ảnh xem trước in): *"tem vải bị tràn 2 trang giấy"* — tờ 1 là tem, tờ 2 trắng.

**Nguyên nhân** — `printTemHangLoat` ([module.khovai.js](../frontend/js/module.khovai.js)) gọi `printHtml` với `@page` A6
tự khai trong `extraStyle` nhưng **không** có `khongSoTrang`. `printHtml` (v6.73) tự đánh "Trang k / n" bằng cách
**rót mọi khối vào `.p-page`** cao đúng một trang **theo khổ nó biết** = A4 mặc định: (297 − 20)mm − 26px ≈ **1021px**,
rồi đặt ô số trang ở đáy khối. Tờ A6 vùng in chỉ 136mm ≈ **514px** ⇒ khối 1021px tràn sang tờ 2, tờ 2 chỉ có dòng
"Trang 1 / 1". Luật này **đã ghi** ở `module.temnhan.js:866` (*"PHẢI có khongSoTrang"*) — tem cây vải viết từ v5.x,
trước khi có số trang, nên chưa bao giờ được gắn.

**Đã đo thật** (trang thử nạp đúng `common.js`, chạy `printHtml` hai lần, thay `print()` bằng hàm giả rồi soi
iframe): cũ ⇒ thân = một `.p-page` **1021px**, "Trang 1 / 1" ở y = 1007px ⇒ **2 tờ** A6; mới (`khongSoTrang: true`)
⇒ thân = `.tem-card` **510px** ≤ 514 ⇒ **1 tờ**. Không đổi gì ở kích thước tem (QR 37mm, card 135mm/92mm).

**Rà cùng họ (§0.1)** — mọi module tự khai khổ khác A4 dọc trong `extraStyle`: `module.temnhan.js` (đã có
`khongSoTrang`), tem cây vải (sửa), và **Bảng kê đơn đặt hàng** (`module.khohang.js`) khai *A4 landscape* nhưng
printHtml cắt trang theo A4 **dọc** (277mm) trên tờ ngang (190mm) ⇒ mỗi "trang" dài hơn tờ giấy ⇒ tràn + số trang
sai. Sửa: đi qua `khoGiay: 'A4', chieuGiay: 'ngang'` của v11.03 (ba chỗ một nguồn), bỏ `@page` tự khai. `module.hrm.js`
khai A4 dọc = mặc định, không cần gì.

**Bộ kiểm** `kiem_kho_giay_ban_in` +5: tem có `khongSoTrang`; bảng kê dùng `khoGiay/chieuGiay` và không còn `@page`
riêng; **rà 26 module**: mọi `@page{size:≠A4}` phải nằm trong lời gọi có `khongSoTrang` hoặc `khoGiay` (chặn người
sau viết bản in khổ lạ mà quên). 11 bộ kiểm trong `.bat` ĐẠT. `module.khovai.js?v=11.29`, `module.khohang.js?v=11.29`.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 (chỉ frontend, không cần `pm2 restart`, không migration).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Kho vải → In tem → "In tem (máy tính)" một cây | xem trước **1 tờ** A6, tem căn giữa, không có "Trang 1 / 1" |
| 2 | In tem nhiều cây (hàng loạt) | mỗi cây **đúng một tờ**, không tờ trắng ở cuối |
| 3 | Kho hàng → Bảng kê đơn đặt hàng → In | giấy ngang, bảng cắt đúng mép tờ, "Trang k / n" đúng |
| 4 | Phiếu nhập/xuất kho vải, phiếu thu/chi (A4 dọc) | y như cũ |

**Giả định**: (1) "Máy in mạng" (`printTemMang`) in thẳng từ máy chủ, không qua `printHtml` — không đụng;
(2) tem khổ ngang (148×105) cùng đường code nên cũng hết tràn — tôi đo khổ dọc, khổ ngang suy ra từ cùng công thức
(card 92mm ≤ 93mm).

## §105. v11.30 — DASHBOARD KINH DOANH: BẤM THẺ SỐ ⇒ CHI TIẾT THEO KHÁCH

> Nguyen 23/12/2026: *"Dashboard kinh doanh các mục khi click vào ra chi tiết"*.

**Cách làm (§0.2 — không API mới, không SQL mới)**: sáu thẻ số (*Doanh thu trong kỳ, Hàng khách trả, Doanh thu
thuần, Đã thu trong kỳ, CÒN NỢ, Số khách*) nay bấm được (`.db-the`, có `role=button`, Enter/Space cũng mở, dòng
nhỏ "▸ bấm xem chi tiết"). Bấm ⇒ modal **bảng theo khách** của đúng con số đó, lấy từ chính `soLieu.rows` đã tải —
mà route `/kinhdoanh` cộng `tong` của thẻ **từ chính các dòng ấy**, nên bảng chi tiết **khớp thẻ từng đồng**, kể cả
khi đang lọc khách theo dõi / nhóm (modal báo "Đang LỌC" y như băng cảnh báo v9.87). Mức sâu hơn — **từng phiếu**
của một khách — đã có sẵn từ v7.44: tên khách trong modal là link mở *sổ chi tiết công nợ* (`ModuleCongNo.soChiTietKH`).

Luật của bảng (`dongChiTiet`, hàm thuần): xếp giảm dần; **giấu dòng 0** nhưng tổng vẫn bằng thẻ; **số âm vẫn hiện**
(khách trả thừa / trả lại nhiều hơn mua); tỷ lệ % chỉ trên phần dương (cùng luật `bieuDoTron`); *Số khách* liệt kê
hết (cả khách số 0) với DT thuần + CÒN NỢ; *CÒN NỢ* ghi rõ "lũy kế đến hiện tại, không theo kỳ". Thẻ **sổ quỹ** cố ý
**không** bấm — Nguyen đã chốt "không cần chi tiết" (v7.78).

§0.1: handler bấm tên khách (`.db-congno`) tách thành `ganMoSoCongNo(goc)`, dùng cho **cả** bảng phát sinh lẫn modal
— một đường kiểm quyền CONGNO, một đường lùi khi `module.congno.js` còn cache cũ. `the()` nhận `khoa` ở **đầu** tham số
để sáu lời gọi chỉ thêm một chữ, không đụng phần còn lại.

**Bộ kiểm mới** `kiem_dashboard_the_chi_tiet.js` (40 phép): chạy thật `dongChiTiet` với 3 khách giả — thứ tự, giấu
dòng 0, giữ số âm, tỷ lệ chỉ phần dương, **bất biến tổng bảng = tổng cột toàn bộ rows** cho cả 5 thẻ tiền; một
`ganMoSoCongNo`, chỉ một chỗ gắn `.db-congno`; modal tìm trong chính nó (bài học v6.69.1); sổ quỹ không có `db-the`;
`?v=` hai trang bằng nhau. Vào vòng tự chạy của `.bat` (12 bộ kiểm, tất cả ĐẠT). `module.dashboard.js?v=11.30`.

**Tiện thể — hai bộ kiểm cũ đỏ sẵn từ 24/11** (lộ ra khi rà "ai đọc module.dashboard.js"): `kiem_dashboard_so_congno`
đòi export **đúng 3 tên** trong khi `ModuleCongNo` đã xuất thêm `nhanGuiMau`, `bangCongNoHtml` từ lâu ⇒ sửa thành
"export **có** soChiTietKH" ⇒ 30/30 ĐẠT. `kiem_doanh_thu_thuan_dashboard_bao_cao` **trùng khai báo `const fDB`** ⇒
SyntaxError ngay lúc nạp ⇒ bỏ dòng trùng; nay chạy được tới mục 3 rồi đỏ vì **CSDL giả không theo kịp route**
`/kinhdoanh` (từ v9.77 có thêm câu `COUNT(*) AS n`) — việc riêng, chưa làm; không đưa vào vòng tự chạy.

🔴 `.bat`: `module.dashboard.js` **chưa từng có trong danh sách chép** (dashboard chưa sửa từ v10.13) — đã thêm, cùng
ba bộ kiểm. Tổng 62 file.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 (chỉ frontend). Không migration, không `pm2 restart`.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Dashboard → bấm thẻ *Doanh thu trong kỳ* | modal "Doanh thu trong kỳ theo khách", kỳ đang chọn, dòng TỔNG = số trên thẻ |
| 2 | Bấm *CÒN NỢ* | khách nợ xếp trên, khách trả thừa (âm, xanh) ở cuối, không %; ghi "lũy kế đến hiện tại" |
| 3 | Bấm *Số khách* | liệt kê mọi khách có phát sinh, cả khách số 0 |
| 4 | Đang lọc khách theo dõi / nhóm → bấm thẻ | modal có dòng "⚠️ Đang LỌC", tổng = thẻ (phần đang lọc) |
| 5 | Trong modal bấm tên khách | mở sổ chi tiết công nợ của khách đó (từng phiếu) đè lên modal |
| 6 | Thẻ *Tiền đang có (sổ quỹ)* | vẫn không bấm được |

**Giả định** (anh bác được): (1) "chi tiết" = **theo khách** rồi từ khách xuống **từng phiếu** qua sổ công nợ sẵn có —
nếu anh muốn bấm thẻ ra thẳng **danh sách phiếu** của cả kỳ (không qua khách), nói tôi, sẽ cần một API liệt kê phiếu
theo kỳ (có thể dùng lại của Báo cáo kinh doanh); (2) sổ quỹ giữ nguyên không bấm.

## §106. v11.31 — ĐỔI PHÂN QUYỀN CÓ HIỆU LỰC NGAY, KHÔNG PHẢI ĐĂNG NHẬP LẠI

> Nguyen 23/12/2026 (ảnh): Hoài (Kỹ thuật) ở *Tem nhãn → Tạo mã hàng trong Thẻ kho* bấm **Tạo + cấp mã vạch** ⇒
> *"Tài khoản của bạn không có quyền sửa ở chức năng này."* — *"đã phân quyền sao ko tạo được"*.

**Truy nguyên** — nút gọi `POST /api/khohang/items` (đúng đường duy nhất tạo mã hàng, §0.2), route đòi **hai lớp**:
`requirePermission('KHOHANG','create')` (phân hệ *Thẻ kho hàng hoá* → cột **Thêm**) VÀ `requireChucNang('KHOHANG','items')`
(chức năng **"Thẻ kho / Tồn kho"** → cột **Sửa**). Câu từ chối là của lớp chức năng. Nhưng lý do Hoài vẫn bị chặn *sau khi* đã
cấp: **quyền được tính MỘT lần lúc đăng nhập và nằm trong session** — dòng 2–3 của `middleware/auth.js` ghi từ bản đầu:
*"khi đổi phân quyền 1 nhóm, các user đang online cần đăng nhập lại"*. Chẳng ai biết điều đó, quản trị thì tin "đã cấp rồi".

🔴 **Phát hiện kèm**: câu *"…ở chức năng này."* là **bản cũ** của thông báo; từ v9.11 câu này **gọi tên** chức năng
(`"KHOHANG/items"`). Máy chủ vẫn nói câu cũ ⇒ `D:\QLSX\backend\middleware\auth.js` **cũ hơn v9.11** — thư mục `middleware`
**chưa từng có trong `COPY_LEN_MAY_CHU.bat`** (cả `utils/loadUserContext.js`, `routes/users.js`, `routes/auth.js` cũng không).
Bản này đưa cả bốn vào `.bat`. Hệ quả khi chép: v9.11 có hiệu lực thật — route chỉ đọc nhưng là POST (vd "Tải NV từ máy" ở
Chấm công) chỉ còn đòi quyền **xem** như thiết kế, thay vì đòi *sửa* như máy chủ đang làm.

**Sửa (không phải đăng nhập lại)** — `utils/phienBanQuyen.js`: một số đổi mỗi khi **lưu bất kỳ thứ gì ở phân hệ Người dùng**
(`routes/users.js` — **một** `router.use`, bump ở `res.on('finish')` khi status < 400, phủ cả route viết sau này — bài học
v10.77). `middleware/auth.js` thêm `lamMoiQuyen(req)`: session mang mốc cũ hơn ⇒ `loadUserContext` nạp lại **đúng một lần**
cho người đó rồi đi tiếp; request thường **không tốn thêm truy vấn**; nạp lỗi ⇒ giữ quyền cũ + log (không chặn phần mềm vì
một lần đọc CSDL hỏng); `ctx` null hoặc **`isActive=false` ⇒ huỷ phiên, 401** — khoá/xoá tài khoản nay có hiệu lực ngay (trước
đây tới 8 giờ). `GET /api/auth/session` cũng nạp lại — `app.js` đọc quyền ở đó để ẩn/hiện nút lúc F5. `loadUserContext` trả
thêm `isActive` + `phienBanQuyen` (đăng nhập xong không nạp lại vô ích). Số phiên bản sống trong RAM: `ecosystem.config.js`
đã ghim **fork, 1 instance** (cùng lý do với chatBus) — bộ kiểm canh cả dòng đó.

**Bộ kiểm** `kiem_quyen_tu_lam_moi.js` (40 phép) **chạy thật `requireAuth`** với `loadUserContext` giả cắm vào `require.cache`:
quyền còn mới ⇒ không đụng CSDL; bump ⇒ nạp đúng một lần, session mang quyền mới ngay request đó; nạp lỗi ⇒ giữ quyền cũ,
request sau thử lại; ctx null / `isActive=false` ⇒ huỷ phiên + 401; chạy thật `router.use` của users.js: POST 200 bump, GET
không, PUT 403 không, DELETE 200 bump. `server.js` nạp thử toàn bộ route không lỗi. A/B 17 bộ kiểm đọc auth/loadUserContext/
users: **giống hệt** trước khi sửa. 13 bộ kiểm trong `.bat` ĐẠT (68 file).

**Nguyen làm**: (1) **Ngay bây giờ, chưa cần chép gì**: bảo Hoài **đăng xuất → đăng nhập lại** — nếu quyền đã cấp đúng là
tạo được ngay. Nếu vẫn bị: *Người dùng → nhóm Kỹ thuật* kiểm **hai** chỗ: ma trận phân hệ *Thẻ kho hàng hoá* cột **Thêm**, và
*Phân quyền chức năng* dòng **"Thẻ kho / Tồn kho"** cột **Sửa**. (2) `COPY_LEN_MAY_CHU.bat` → **`pm2 restart all`** (bắt buộc:
backend đổi; session trong RAM nên sau restart mọi người đăng nhập lại một lần — chuyện cũ, không phải lỗi).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Admin bỏ tích rồi tích lại một quyền của nhóm Kỹ thuật, Hoài **không** đăng nhập lại, bấm thao tác đó | được ngay ở lần bấm kế tiếp |
| 2 | Admin bỏ tích quyền *Sửa* chức năng nào đó, Hoài bấm | bị chặn ngay, câu từ chối **gọi tên** chức năng (vd `KHOHANG/items`) |
| 3 | Admin khoá tài khoản (IsActive = 0) đang online | request kế tiếp 401 "đã bị khoá hoặc xoá", phải đăng nhập (không vào được) |
| 4 | Hoài F5 sau khi admin đổi quyền | nút ẩn/hiện theo quyền mới (qua /api/auth/session) |
| 5 | Người dùng bình thường, không ai đổi quyền | mọi thứ y như cũ, không chậm đi |

**Giả định — anh bác được**: (1) mọi lần lưu ở phân hệ Người dùng (kể cả đổi mật khẩu cho nhân viên) đều bump — thừa chứ không
thiếu; (2) khoá tài khoản ⇒ đá ra ngay là hành vi **mới** và cố ý; (3) tôi chưa kiểm được máy chủ đang chạy `auth.js` bản nào —
sau khi chép, `.bat` tự `fc /b` nên sẽ bằng nguồn; nếu anh muốn biết trước, trên máy chủ chạy
`certutil -hashfile D:\QLSX\backend\middleware\auth.js MD5` — bản nguồn trước v11.31 có MD5 bắt đầu `f80f3e4e`.

## §107. v11.32 — DANH MỤC MÃ RẬP (tab mới trong Quản lý sản xuất) — **có migration_v937**

> Nguyen 23/12/2026: *"Quản lý sản xuất thêm chức năng: danh mục mã rập gồm các trường: Loại hàng (list từ danh mục
> loại hàng), Cột thẻ kho (list lấy từ danh mục thẻ kho), Mã rập, ảnh có thể kéo thả ảnh vào hoặc dán, tải ảnh lên.
> Chi tiết, ghi chú. Có chức năng lọc theo từng cột"*.

**Grep trước khi viết**: "mã rập" đã có trong phần mềm nhưng là **của lệnh** (`TienDoSanXuat.MaRap`, `utils/maRapCuaDon.js`,
`lanToaMaRap.js`) — không có sổ danh mục. "Danh mục loại hàng" = tab *Loại hàng* ở Danh mục (bảng `DanhMucNhomSanPham`);
"danh mục thẻ kho" = tab *Danh mục thẻ kho* (bảng `TheKhoDanhMuc`). Hai FK trỏ đúng vào hai bảng đó, `ON DELETE SET NULL`.

**Sản phẩm**
- `database/migration_v937.sql`: `DanhMucMaRap` (MaRap UNIQUE, NhomSanPhamID, TheKhoDanhMucID, ChiTiet, GhiChu, NguoiTaoID),
  `DanhMucMaRapAnh` (nhiều ảnh / mã rập, CASCADE), `ChucNang QLSX/marap`. Gác IF OBJECT_ID, chạy lại an toàn, chỉ `--`.
- `backend/routes/marap.js` (mount `/api/marap`, nạp lười + try như khoanvay): danh sách / thêm / sửa / xoá / tải ảnh (nhiều
  ảnh một lần, field `anh`) / xoá ảnh / xem ảnh. Chưa chạy migration ⇒ **mọi route 503** nói rõ file phải chạy (§0.1-3).
  Quyền = phân hệ QLSX + chức năng `QLSX/marap`. `GET /danhmuc` trả Loại hàng + Thẻ kho **bằng quyền QLSX** — kỹ thuật không
  cần quyền phân hệ Danh mục.
- 🔴 **Ảnh rập là tài liệu nội bộ ⇒ KHÔNG nằm dưới `/uploads` công khai (CLAUDE.md §7)**: file ở `backend\marap_files\`
  (đã vào `.gitignore`), xem qua `GET /api/marap/anh/:ten` có đăng nhập; tên file chỉ nhận đúng dạng route tự sinh
  (`<id>_<ms>_<8hex>[_nho].jpg|png`, chạy thật regex trong bộ kiểm) — không có chuyện `../`. Mỗi ảnh có bản `_nho` 160px cho
  ô ảnh trong bảng; tên mang thời điểm nên cache 7 ngày.
- **Một phép nén ảnh**: tách khối sharp của `routes/upload.js` (v6.07) nguyên văn thành `utils/nenAnh.js` (rotate EXIF → 1600px
  không phóng to → JPEG q82 mozjpeg / giữ PNG nếu có alpha); `upload.js` gọi lại nó, **không còn gọi sharp trực tiếp** — ảnh
  rập và ảnh sản phẩm nén y hệt nhau, sửa một chỗ. Bộ kiểm chạy thật nenAnh với ảnh sharp sinh ra: PNG 2400×1200 alpha ⇒
  PNG 1600×800; JPEG 500 ⇒ không phóng to; canh 160 ⇒ 160×96; rác ⇒ ném lỗi.
- `common.js` → `ganNhanAnh(vung, xuLy, tuyChon)` dùng chung: kéo-thả / dán Ctrl+V / bấm chọn; **dán chữ vào ô nhập không bị
  chặn** (chỉ chặn khi clipboard có ảnh); kéo-thả lọc chỉ file ảnh; trả về hàm gỡ listener. Các màn dán ảnh cũ (ảnh màu lệnh,
  tài liệu kỹ thuật) vẫn chạy mã riêng — chưa đụng.
- `frontend/js/module.marap.js` (tab *Danh mục mã rập* trong QLSX, uỷ quyền như Tem nhãn): bảng STT · Ảnh (3 ảnh nhỏ + "+N",
  bấm = lightbox `xemAnh`) · Mã rập · Loại hàng · Thẻ kho · Chi tiết · Ghi chú · Sửa/Xoá theo quyền. **Hàng lọc `tr.hang-loc`
  dưới tiêu đề**: chữ = chứa, không phân biệt dấu/hoa thường (`boDau`); Loại hàng / Thẻ kho = chọn một giá trị, có "(chưa
  gán)"; nhiều ô = VÀ; nút Xoá lọc; bộ lọc giữ nguyên qua mỗi lần lưu/xoá. Form: ảnh đã có xoá ngay trên máy chủ (hỏi lại);
  ảnh mới xếp hàng, **lưu dòng xong mới tải** (dòng mới chưa có ID). Lỗi tải ảnh sau khi đã tạo dòng thì nói rõ "đã tạo mã rập
  … nhưng tải ảnh lỗi" — không mất dòng, không báo mập mờ.

**Bộ kiểm** `kiem_danh_muc_ma_rap.js` (79 phép): migration (FK/CASCADE/UNIQUE/ChucNang/chỉ `--`), route (không `/uploads`,
quyền, cổng gác, basename + regex, cache, 2 bản nén, multer ảnh, 507 hết đĩa, thứ tự xoá dòng→file), nenAnh chạy thật, upload.js
không còn sharp, `locDong` chạy thật với `boDau` thật (6 ca), `ganNhanAnh` chạy thật với DOM giả (7 ca), qlsx.js tab + uỷ
quyền, server.js mount, hai trang cùng `?v=` + script trước app.js, `.gitignore`, `.bat`, `kiem_cot_migration` có v937.
`server.js` nạp thử: route mới lên, không cảnh báo. A/B 63 bộ kiểm đọc common.js / qlsx.js / upload.js: **giống hệt**.
14 bộ kiểm trong `.bat` ĐẠT (74 file). `common.js?v=11.32`, `module.qlsx.js?v=11.32`, `module.marap.js?v=11.32`.

**Nguyen làm**
1. `sqlcmd -S server -d QLNoiBo -i "database\migration_v937.sql"` (hoặc chạy trong SSMS) — thấy "XONG".
2. `COPY_LEN_MAY_CHU.bat` → **`pm2 restart all`** → Ctrl+F5. Kiểm trên máy chủ: `cd /d D:\QLSX\backend && node utils\kiem_cot_migration.js`.
3. Muốn giới hạn ai thấy tab: *Người dùng → Phân quyền chức năng → QLSX → "Danh mục mã rập"* (thiếu dòng = ai có QLSX đều thấy).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | QLSX → tab **Danh mục mã rập** (chưa chạy migration) | bảng báo rõ "chạy database\migration_v937.sql", không trắng màn |
| 2 | Thêm mã rập: chọn Loại hàng, Thẻ kho, gõ chi tiết, **dán** ảnh chụp màn hình (Ctrl+V), **kéo** 2 ảnh từ máy, bấm vùng chọn 1 ảnh → Lưu | dòng mới có 4 ảnh nhỏ (3 + "+1"); bấm ảnh mở to |
| 3 | Mở ảnh bằng link `/api/marap/anh/…` ở trình duyệt **chưa đăng nhập** | 401 — ảnh rập không công khai |
| 4 | Gõ "be gai" vào ô lọc Chi tiết | ra đúng dòng "Bộ cộc bé gái…" (không cần dấu) |
| 5 | Chọn Loại hàng ở hàng lọc + gõ mã rập | lọc VÀ; "Xoá lọc" trả về đủ |
| 6 | Sửa: xoá 1 ảnh cũ (✕), thêm 1 ảnh mới → Lưu | ảnh cũ mất khỏi máy chủ, ảnh mới có |
| 7 | Xoá mã rập có ảnh | hỏi lại; xoá xong file trong `backend\marap_files` cũng mất |
| 8 | Thêm mã rập trùng mã đã có | báo "đã có trong danh mục", không tạo |
| 9 | Dán ảnh sản phẩm ở Lệnh SX / tài liệu kỹ thuật (đường cũ) | y như trước — upload.js chỉ đổi chỗ gọi hàm nén |

**Giả định — anh bác được**
1. "Cột thẻ kho" = chọn một dòng của **Danh mục thẻ kho** (TheKhoDanhMuc), không phải chọn mã hàng. Nếu ý anh là mã hàng
   (Hàng hoá) thì nói tôi — đổi FK sang `TheKhoHangHoa` là việc nhỏ.
2. Một mã rập **nhiều ảnh** (anh viết "ảnh" số ít — tôi làm số nhiều, một ảnh vẫn dùng bình thường).
3. Ảnh rập để **nội bộ** (phải đăng nhập). Nếu anh muốn công khai như ảnh sản phẩm, chuyển sang `/uploads` là một dòng.
4. Danh mục này **chưa nối** vào ô "Mã rập" của lệnh sản xuất (TienDoSanXuat.MaRap) — bước sau nếu anh muốn ô đó gợi ý từ danh mục.
5. Thư mục mới `backend\marap_files` là chỗ thứ tư phình ổ đĩa (CLAUDE.md §6) — ảnh đã nén nên vài trăm KB/ảnh.

## §108. v11.33 — TEM NHÃN NHIỀU TEM MỘT HÀNG: MỘT HÀNG = MỘT TRANG IN TƯỜNG MINH

> Nguyen 23/12/2026 (ảnh cuộn tem 3 cột): *"Tem nhãn in ra cần 3 cái 1 hàng nhưng đang thành 3 cái 3 hàng"*.

**Nguyên nhân** — mẫu tem đã có *Tem / hàng* (`SoTemMotHang`, v10.47) nhưng khi > 1, `inHangLoat` khai `@page{size:auto}` rồi
để trình duyệt tự xếp các tem `inline-block`. `auto` = **khổ giấy của driver máy in**; driver khai khổ **một tem** (chuyện
thường với máy in nhiệt) thì mỗi trang chỉ vừa một tem ⇒ mỗi tem một hàng, hai cột còn lại trắng; driver có đặt "cột" thì
tem rơi vào cột nhưng mỗi trang lệch dần theo lề (đúng ảnh tem so le). Ngoài ra `LeTrenMm / LeTraiMm / GapNgangMm` có cột
trong CSDL từ v921 mà **không có ô nhập** ở màn Thiết kế — không ai khai được khe giữa các tem.

**Sửa** (`module.temnhan.js`)
- `khoTrangIn(mau)` (hàm thuần): N = Tem/hàng (kẹp 1–10); **rộng = lề trái×2 + N×tem + (N−1)×khe ngang; cao = tem + lề trên×2**;
  N = 1 ⇒ đúng khổ tem như trước. `chiaHang(ds, N)` chia danh sách tem thành từng hàng.
- `inHangLoat`: N > 1 ⇒ mỗi hàng một `.tn-hang` đúng khổ trang (`@page{size:R×C;margin:0}`), từng tem đặt **tuyệt đối** tại
  `lề trái + i×(tem + khe)`, hàng cuối thiếu tem thì ô đó trống, `.tn-hang:last-child` không ngắt trang (không đẻ tờ trắng —
  bài học v11.29). Khoảng cách **dọc** giữa các hàng không nằm trong trang: máy in nhiệt tự nhảy theo khe tem (cảm biến).
  N = 1 ⇒ nhánh cũ nguyên vẹn.
- Màn *Thiết kế mẫu tem → Khổ tem*: thêm **K.cách ngang (mm)**, **Lề trái (mm)**, **Lề trên (mm)** và dòng xanh **"Khổ trang in:
  R × C mm (N tem / hàng) — đặt khổ giấy của máy in đúng số này"**, cập nhật ngay khi đổi số. Xem trước cũng ghi khổ trang in.

**Đã đo thật** (trang thử dựng từ CHÍNH `inHangLoat` với tem giả, mở trong trình duyệt): mẫu 35×22, 3 tem/hàng, khe 2, lề trái
1.5 ⇒ `@page 112×22mm`; 7 tem ⇒ 3 hàng (3+3+1); tem đặt tại **1.5 / 38.5 / 75.5 mm**, cao 22, thân trang 66mm = đúng 3 hàng.
Bộ kiểm `kiem_tem_nhieu_cot.js` (27 phép) chạy thật `khoTrangIn`/`chiaHang` (kể cả số bậy, chuỗi, mẫu cũ thiếu trường), soi
CSS bản in (không còn `size:auto`/inline-block trong mã), ô nhập + dòng khổ trang, `?v=` hai trang, `.bat`. A/B 5 bộ kiểm đọc
module.temnhan.js: giống hệt (riêng `kiem_kho_giay_ban_in` nới cửa sổ rà 2.500 → 4.000 ký tự vì `inHangLoat` dài hơn).
15 bộ kiểm trong `.bat` ĐẠT (75 file). `module.temnhan.js?v=11.33`.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 (chỉ frontend). Rồi ở *Tem nhãn → Thiết kế mẫu tem*: **Tem / hàng = 3**, đo cuộn tem
thật để khai **K.cách ngang** (khe giữa hai tem, thường 2–3 mm) và **Lề trái** (mép cuộn tới tem đầu), 💾 Lưu; đọc dòng "Khổ
trang in: R × C mm" và **đặt đúng khổ đó ở driver máy in** (Printing preferences → Paper/Label size; khe dọc để máy tự dò).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Thiết kế: Tem/hàng 3, khe 2, lề trái 1.5, tem 35×22 | dòng xanh "Khổ trang in: 112 × 22 mm (3 tem / hàng)" |
| 2 | In 7 tem | 3 hàng: 3 + 3 + 1, tem đúng cột, không tờ trắng cuối |
| 3 | Tem lệch cột | chỉnh K.cách ngang / Lề trái vài phần mười mm, in lại — không cần sửa mẫu |
| 4 | Mẫu tem 1 tem/hàng (70×50) | in y như trước |

**Giả định** — anh bác được: (1) cuộn tem nhiệt (máy tự nhảy hàng theo khe), không phải **tờ A4** nhiều hàng — in tờ thì nói, tôi
thêm chế độ "nhiều hàng một tờ"; (2) khổ giấy ở driver là việc **một lần** của anh — phần mềm không với tới được driver; (3) khe
dọc (`GapDocMm`) vẫn lưu nhưng không dùng khi in cuộn.

## §109. v11.34 — PHÂN BỔ KHÁCH VIP / THÂN THIẾT THEO MỐC DOANH THU NHÀ PHÂN PHỐI — **có migration_v938**

> Nguyen 23/12/2026 (ảnh quy chế): *"Thẻ kho hàng hóa thêm chức năng phân bổ khách hàng vip, thân thiết tính theo mốc
> doanh thu của các nhà phân phối. thêm các khách được áp dụng theo chương trình này. Tính tổng doanh thu và phân chia.
> Có các mốc số tiền tự điền"*. Quy chế: NPP đạt 220.000.000 (sau CK 33%) ⇒ 1 khách VIP; đạt 130.000.000 ⇒ 1 khách thân
> thiết; ví dụ 2 tỷ ⇒ 08 VIP + 01 thân thiết.

🔴 **Quy chế viết không khớp ví dụ của chính nó** (bài học v10.76: đưa SỐ ra bàn, không im lặng chọn hộ):
- Chia **mốc cao trước** (đúng chữ 2.1/2.2): 2 tỷ = 9×220tr + 20tr dư ⇒ **9 VIP + 0 thân thiết**; đúng 220tr ⇒ 1 VIP.
- **Dành một suất mốc thấp trước** rồi chia mốc cao (đúng VÍ DỤ): 2 tỷ − 130tr = 1,87 tỷ ⇒ **8 VIP + 1 thân thiết**; nhưng NPP
  đúng 220tr chỉ được 1 thân thiết (lệch 2.1).
Phần mềm làm **cả hai**, mặc định *mốc cao trước*; Nguyen chọn ở nút *⚙️ Mốc & cách chia* — hộp đó có ô "Thử với doanh thu"
tính ngay bằng máy chủ để nhìn số trước khi lưu.

**Doanh thu NPP = số đã sau chiết khấu, không trừ 33% lần hai**: `PhieuBanHang.TienTruocVAT = TongTienHang − TienCKNPP`
— chính là "Doanh thu (chưa VAT)" của Dashboard. Route dùng CÙNG câu SQL định nghĩa (SUM(TienTruocVAT), phiếu chưa huỷ,
nhóm theo LTRIM(RTRIM(TenKhach)), trừ hàng trả lại PhieuNhapLai), bộ kiểm so ba mảnh câu với dashboard.js. Cột **CK NPP**
hiện tiền + % thật trên phiếu để đối chiếu với 33% của quy chế (ô "% CK NPP" trong cấu hình chỉ để ghi nhớ).

**Sản phẩm**
- `utils/phanBoKhachVip.js` — hàm thuần: `chuanHoaCauHinh` (mốc > 0, xếp giảm dần, khách không trùng), `phanBo(doanhThu, cfg)`
  (mốc là **mảng** — thêm hạng thứ ba vẫn chia được), `tinhBang`.
- `routes/phanbovip.js` (`/api/phanbovip`, quyền KHOHANG + chức năng `KHOHANG/phanbovip`): `GET/PUT /cauhinh` (lưu **từng phần**
  — hộp Mốc và hộp Khách không ghi đè nhau), `GET /khach` (KhachHang ∪ tên đã có trên phiếu, kèm số phiếu / DT lũy kế để nhận
  ra NPP), `POST /thu` (ví dụ), `GET /bang?tuNgay&denNgay`. Cấu hình = JSON trong `CauHinh` (Khoa `PHAN_BO_KHACH_VIP`) —
  **không bảng mới**.
- `module.phanbovip.js` — tab **Phân bổ khách VIP** trong Thẻ kho hàng hoá (uỷ quyền như nhapkho/kygui): kỳ từ–đến (mặc định đầu
  năm → hôm nay), thẻ tổng (tổng doanh thu tính mốc, số VIP, số thân thiết, NPP đạt mốc), bảng từng NPP: số phiếu · DT trước CK ·
  CK NPP (%) · trả lại · **DT tính mốc** · cột **từng mốc** · còn dư · ghi chú (chưa đạt / không có phiếu). Hộp ⚙️ mốc tự điền
  (thêm/bỏ hạng), hai cách chia, ví dụ sống; hộp 👥 tick khách áp dụng (tìm, chọn hết/bỏ hết). In A4 ngang.
- `database/migration_v938.sql`: chỉ dòng ChucNang `KHOHANG/phanbovip` (+ gác bảng CauHinh). Thiếu dòng = ai có KHOHANG đều thấy.

**Bộ kiểm** `kiem_phan_bo_vip.js` (59 phép) **chạy thật** phép chia: hai cách chia với 2 tỷ / 220tr / 130tr / 350tr / 100tr, số
bậy, ba mốc nhập lộn thứ tự, chuẩn hoá cấu hình (khách trùng, % kẹp), `tinhBang` với 3 NPP (trừ trả lại bật/tắt, % CK thật = 33,
tổng); route cùng định nghĩa Dashboard + không nhân % CK; màn hình không chép phép chia (ví dụ gọi máy chủ), in qua
khoGiay/chieuGiay; tab + uỷ quyền + mount + hai trang cùng `?v=` + migration + `.bat`. `server.js` nạp thử OK. A/B 28 bộ kiểm đọc
module.khohang.js: giống hệt. 16 bộ kiểm trong `.bat` ĐẠT (80 file). `module.khohang.js?v=11.34`, `module.phanbovip.js?v=11.34`.

**Nguyen làm**
1. `sqlcmd -S server -d QLNoiBo -i "database\migration_v938.sql"` (và v937 nếu chưa) — thấy "XONG".
2. `COPY_LEN_MAY_CHU.bat` → **`pm2 restart all`** → Ctrl+F5.
3. Thẻ kho hàng hoá → **Phân bổ khách VIP** → 👥 tick các nhà phân phối → ⚙️ xem mốc (sẵn 220tr / 130tr), **chọn cách chia** sau khi
   nhìn ô "Thử với doanh thu 2.000.000.000" → 🔄 Tính.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | ⚙️ gõ thử 2.000.000.000, chuyển qua lại hai cách chia | "9 VIP + 0 TT, dư 20tr" ↔ "8 VIP + 1 TT, dư 110tr" |
| 2 | NPP có DT tính mốc 350tr (mốc cao trước) | 1 VIP + 1 thân thiết, dư 0 |
| 3 | So cột "DT tính mốc" với Dashboard → thẻ Doanh thu thuần của cùng khách, cùng kỳ | bằng nhau |
| 4 | Cột CK NPP | đúng 33% với phiếu lập CK NPP 33% |
| 5 | Thêm mốc thứ ba "Kim cương 500tr" | bảng mọc thêm cột, chia đúng |
| 6 | Người không có quyền KHOHANG/phanbovip | không thấy tab |

**Giả định — anh bác được**: (1) mặc định **mốc cao trước** — nếu ví dụ 8 + 1 mới là ý quy chế thì đổi một radio; (2) doanh thu
theo **ngày phiếu bán hàng** trong kỳ, trừ hàng trả lại (tắt được); (3) chưa tự tick NPP "đạt mốc" — anh tick tay (nút Chọn hết có
lọc); (4) chưa lưu "khách VIP cụ thể là ai" — bước sau nếu anh muốn gắn tên khách lẻ được hưởng vào từng NPP.

## §110. v11.35 — PHÂN BỔ KHÁCH VIP: DOANH THU TÍNH MỐC = DÒNG "TỔNG CỘNG" CỦA PHIẾU (sửa lại §109)

> Nguyen 23/12/2026: *"doanh thu tính mốc là doanh thu trên phiếu bán hàng đã CK 33% trước thuế, không phải sau 17%"* — kèm
> ảnh phiếu PX261234 khoanh đỏ dòng **TỔNG CỘNG 5.542.800**, nằm TRÊN dòng "CK NPP (17% × tổng cộng) 942.276".

**Tôi hiểu sai ở §109.** Phiếu bán hàng có **hai lớp chiết khấu** (`routes/banhang.js`): từng dòng trừ **CK shop** (`CK_SHOP`,
quy chế 33%; khuyến mãi có thể khác — phiếu mẫu là 38%) ⇒ `ThanhTien`, cộng lại = `TongTienHang` = dòng **TỔNG CỘNG**; rồi chân
phiếu trừ **CK NPP** (`CK_NPP` mặc định **17%**) ⇒ `TienTruocVAT`; cộng VAT ⇒ `TongThanhToan`. §109 lấy `TienTruocVAT` — tức sau cả
17% — thấp hơn số quy chế muốn. Đúng phải là **`SUM(TongTienHang)`**: đã CK shop, **trước CK NPP 17%, trước VAT**.

**Sửa**: route `/bang` và `/khach` đổi cột sang `SUM(TongTienHang) AS DoanhThu`; hàng trả lại trừ **cùng lớp**
(`PhieuNhapLai.TongTienHang`); `TienCKNPP` và `TienTruocVAT` vẫn trả về nhưng **chỉ để đối chiếu** (cột "CK NPP (đối chiếu)" với %
thật — thường 17% — và "DT trước VAT" = con số Dashboard gọi là doanh thu). Bảng đổi cột: *Tổng cộng (đã CK shop)* → Trả lại → **DT
tính mốc** → các mốc → Còn dư → CK NPP (đối chiếu) → DT trước VAT. Chú thích dưới bảng nói rõ lớp nào đã trừ, lớp nào chưa, và vì
sao Dashboard thấp hơn. Ô "% CK đã trừ (quy chế)" chỉ để ghi nhớ — không nhân vào đâu.

🔴 **Cố ý KHÁC Dashboard kinh doanh** (Dashboard = `TienTruocVAT`, sau cả 17%): bộ kiểm ghi nhận cả hai định nghĩa để sau này không ai
"sửa cho khớp"; chỉ còn chung cách gom khách (`LTRIM(RTRIM(TenKhach))`) và lọc phiếu huỷ.

**Bộ kiểm** `kiem_phan_bo_vip.js` 65 phép (+6): `SUM(TongTienHang) AS DoanhThu` ở cả hai route; **phép kiểm ngược** — định nghĩa cũ
`SUM(TienTruocVAT) AS DoanhThu` và `TienTruocVAT` cho hàng trả lại đã biến mất khỏi mã (bài học v10.74: đổi hành vi thì đổi phép
kiểm thành phép ngược, không xoá); `tinhBang` với dòng giả (TongTienHang 2,01 tỷ, CK NPP 17% = 341,7tr) ⇒ 2 tỷ ⇒ 9 VIP, % đối chiếu
= 17; cột bảng mới. 16 bộ kiểm trong `.bat` ĐẠT. Không đổi `?v=` (v11.34 chưa chép lên máy chủ).

**Nghiệm thu thêm**: mở một phiếu bán hàng của NPP, cột *Tổng cộng (đã CK shop)* của NPP đó (kỳ chỉ gồm phiếu ấy) **= dòng TỔNG CỘNG**
trên phiếu (5.542.800 ở ảnh), không phải 4.600.524.

**Giả định**: hàng trả lại cũng trừ ở lớp "Tổng cộng" (trước CK NPP) — cùng lớp với doanh thu; nếu quy chế không trừ hàng trả lại
thì tắt ở ⚙️.

## §111. v11.36 — PHÂN BỔ KHÁCH VIP: KỲ THEO THÁNG · SƠ ĐỒ KỸ THUẬT: MÃ RẬP CHỌN TỪ DANH MỤC

> Nguyen 23/12/2026: *"thêm mốc thời gian để tính từ tháng nào đến tháng nào. ghi tiến độ công đoạn kỹ thuật trường mã rập chọn
> từ list mã rập bên danh mục mã rập"* (ảnh: form "Thêm sơ đồ" — Kiểu / Mét sơ đồ / Khổ vải sơ đồ / **Mã rập** / Ghi chú).

### 1. Phân bổ khách VIP — kỳ "từ tháng … đến tháng …"
- Thanh công cụ thay hai ô ngày bằng **Từ tháng [1–12][năm] đến tháng [1–12][năm]** (ô chọn trong `.toolbar` nên tự ngắn vừa chữ —
  v11.18). `thangSangNgay()` (hàm thuần) đổi tháng ⇒ ngày đầu / ngày cuối tháng, tính bằng UTC để không lệch một ngày vì múi giờ
  (29/02 năm nhuận, 31/12). Route `/bang` **vẫn nhận ngày** — không đổi API.
- **💾 Lưu kỳ** (quyền sửa) ghi `kyTu/kyDen` ('YYYY-MM', `chuanHoaCauHinh` kiểm định dạng) vào cấu hình ⇒ mọi người mở tab ra cùng
  một kỳ; dòng tóm tắt hiện "kỳ đã lưu 1/2026 → 12/2026". Chặn tháng bắt đầu sau tháng kết thúc.

### 2. Ghi tiến độ → Kỹ thuật → sơ đồ: ô Mã rập chọn từ Danh mục mã rập (v11.32)
- `module.qlsx.js` (file đang chạy thật — sửa **4 chỗ**, tối thiểu): `napDsMaRap()` nạp `/api/marap` **một lần** khi mở khối Kỹ thuật
  (nạp xong mới vẽ khối sơ đồ — vẽ một lần, không vẽ lại đè lên ô đang gõ); `sdMaRapOHtml(cls, giaTri)` dùng cho **cả dòng thêm lẫn
  dòng sửa**. Option ghi "Mã — Loại hàng · Thẻ kho"; combobox gõ-để-tìm của `enhanceOneSelect` tự áp.
- **Lùi an toàn (§0.1-4)**: nạp lỗi (chưa chạy migration_v937, hoặc nhóm không được xem danh mục) ⇒ ô **gõ tay như cũ**; **mã cũ không
  có trong danh mục** vẫn giữ bằng một option ghi "(không có trong danh mục)" ⇒ sửa dòng cũ không mất mã. Danh mục trống ⇒ ô chọn chỉ
  có dòng trống (tạo mã ở Danh mục mã rập).
- Giá trị lưu vẫn là chuỗi `DonHangChiTietSoDo.MaRap` — **không đổi CSDL, không đổi route**; `lanToaMaRap` và mọi màn đọc MaRap y nguyên.

**Bộ kiểm**: `kiem_phan_bo_vip` +10 (chạy thật `thangSangNgay`: 1→2/2026 ⇒ 01/01→28/02, nhuận 29/02, 31/12, tham số bậy; kyTu/kyDen
kiểm định dạng; 4 ô tháng/năm, Lưu kỳ, không còn ô ngày) = 75; `kiem_danh_muc_ma_rap` +9 (chạy thật `sdMaRapOHtml`: null ⇒ input,
có danh mục ⇒ select chọn sẵn, mã cũ ⇒ option riêng, danh mục trống; hai chỗ dùng; nạp xong mới vẽ) = 88. A/B 40 bộ kiểm đọc
module.qlsx.js: **giống hệt**. 16 bộ kiểm trong `.bat` ĐẠT. `module.qlsx.js?v=11.36`, `module.phanbovip.js?v=11.36`.

**Nguyen làm**: vẫn như §109/§110 — migration v937 + v938 → `.bat` → `pm2 restart all` → Ctrl+F5.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Phân bổ khách VIP: chọn tháng 1/2026 → 6/2026, 🔄 Tính | thẻ tổng ghi kỳ 01/01/2026 → 30/06/2026 |
| 2 | 💾 Lưu kỳ, F5, mở lại tab | kỳ vẫn 1/2026 → 6/2026; tóm tắt có "kỳ đã lưu" |
| 3 | Ghi tiến độ → Kỹ thuật → Thêm dòng sơ đồ | ô Mã rập là ô chọn, gõ vài ký tự lọc được, nhãn "Mã — Loại hàng" |
| 4 | Sửa sơ đồ cũ có mã không nằm trong danh mục | ô chọn hiện sẵn mã đó "(không có trong danh mục)", lưu lại không mất |
| 5 | Nhóm không được xem Danh mục mã rập mở Kỹ thuật | ô Mã rập là ô gõ tay như cũ, không báo lỗi |

**Giả định**: (1) danh sách chọn là **toàn bộ** mã rập (không lọc theo loại hàng của lệnh — lệnh chưa gắn loại hàng); (2) người
Kỹ thuật phải **tạo mã ở Danh mục mã rập** trước rồi mới chọn — không gõ tay khi danh mục có dữ liệu (đúng ý "chọn từ list").

## §112. v11.37 — TEM NHÃN: TRANG IN THEO ĐÚNG KHUÔN BarTender (hàng × cột + hướng trang) — sửa lại §108

> Nguyen 23/12/2026: *"lỗi in tem"* + ba ảnh: (1) BarTender Page Setup → Layout: **Rows 3 × Columns 1**, lề/khe 0,
> Template 40×30, Page Size **40 × 90**; (2) cuộn tem in ra: cột phải đúng (một tem một ô, bản v11.33 "1 tem/hàng"),
> cột trái có một ô chứa **ba tem tí hon**; (3) Page tab: **Landscape**.

**Vì sao §108 chưa đủa**: v11.33 chỉ có "N tem một hàng, trang dọc" và dựng trang 112×22 (3 cột × 1 hàng). Cuộn này BarTender
khai **1 cột × 3 hàng trên trang 40×90, in NGANG** — driver nhận trang 90×40 xoay. Trang 112×22 của ta không khớp bất kỳ khổ nào
của driver ⇒ Chrome co cả hàng vào một tem ⇒ ba tem tí hon.

**Sửa** (`module.temnhan.js` + `utils/temNhan.js`)
- Mẫu tem thêm **Hàng / trang** (`SoHangMotTrang`, 1–50), **K.cách dọc** (cột `GapDocMm` sẵn có, nay có ô), **Hướng trang in**
  (`HuongTrang`: Dọc / Ngang / Ngang 180 — đúng Portrait / Landscape / Landscape 180 của BarTender). Hai số mới lưu trong
  `DuLieuJson` dạng `{ khoi, trang: { soHang, huong } }` — **không cột mới**; `mauTuDong` đọc được cả mẫu cũ (mảng khối thuần).
- `khoTrangIn`: lưới dọc rộng = lề trái×2 + N×tem + (N−1)×khe ngang, cao = lề trên×2 + R×tem + (R−1)×khe dọc; in ngang ⇒ @page
  **hoán chiều**. `inHangLoat`: mỗi trang một `.tn-trang-in` chứa lưới `.tn-luoi`; tem thứ k ở cột k % N, hàng ⌊k/N⌋; in ngang ⇒
  **xoay cả lưới** `rotate(−90°)` (Ngang) hoặc `rotate(+90°)` (Ngang 180), neo đúng góc nên lưới nằm trọn trong trang. Một tem một
  trang dọc = nhánh cũ nguyên vẹn. Dòng "Khổ trang in" ở Thiết kế nói bằng ngôn ngữ Page Setup: *"Page 40 × 90, Landscape, Rows 3 ×
  Columns 1"* để anh đối chiếu từng số.

**Đã đo thật trong trình duyệt** (trang dựng từ chính `inHangLoat`, tem giả): mẫu 40×30, 1 cột × 3 hàng, **Ngang** ⇒ @page **90×40**,
lưới 90×40 nằm trọn, ba tem tại left **0 / 30 / 60 mm**, mỗi tem 30 rộng × 40 cao (đã xoay); **Ngang 180** ⇒ thứ tự 60 / 30 / 0; 5
tem ⇒ 2 trang (3 + 2). Bộ kiểm `kiem_tem_nhieu_cot.js` viết lại (46 phép): ca BarTender, ca v11.33 (112×22 vẫn đúng), 3×2 có lề/khe,
số bậy, mẫu cũ thiếu trường; chạy thật `chuanHoaMau`/`mauTuDong` (JSON cũ, mới, hỏng). A/B 6 bộ kiểm đọc temNhan: giống hệt
(`kiem_kho_giay_ban_in` đổi cửa sổ rà @page sang "tới hết lời gọi printHtml kế tiếp", không khoá cứng số ký tự). `module.temnhan.js?v=11.37`.

**Nguyen làm** (cùng lượt `.bat` + `pm2 restart all` — backend `utils/temNhan.js` đổi): *Tem nhãn → Thiết kế mẫu tem*, chép y hộp
Page Setup của BarTender: **Rộng 40, Cao 30, Tem/hàng 1, Hàng/trang 3, khe 0, lề 0, Hướng: Ngang** → 💾 Lưu → in thử 5 tem.
Nếu tem ra **ngược chiều / lộn thứ tự** thì đổi sang **Ngang 180** (BarTender cũng có hai lựa chọn này vì driver mỗi hãng xoay
một chiều). Khổ giấy ở driver giữ đúng như BarTender đang dùng (40 × 90).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Thiết kế: 1 cột × 3 hàng, Ngang | dòng xanh "Khổ trang in: 40 × 90 mm (1 cột × 3 hàng = 3 tem / trang) — in NGANG: máy in nhận 90 × 40 (như BarTender: Page 40 × 90, Landscape, Rows 3 × Columns 1)" |
| 2 | In 5 tem | hàng 1 đủ 3 tem đúng cỡ, hàng 2 có 2 tem, không tem tí hon, không tờ trắng |
| 3 | Tem ngược chiều | đổi Ngang ↔ Ngang 180, in lại |
| 4 | Mẫu cũ 70×50 một tem/trang | y như trước |

**Giả định**: driver vẫn đặt khổ 40 × 90 như khi dùng BarTender; chiều xoay "Ngang" = Landscape của BarTender — sai chiều thì một
lần đổi sang Ngang 180.

## §113. v11.38 — DASHBOARD SẢN XUẤT: CỘT ẢNH · DASHBOARD KINH DOANH: BẤM THẺ QUỸ ⇒ SỔ QUỸ

> Nguyen 23/12/2026: *"dashboard sản xuất thêm cột ảnh"* và *"Dashboard kinh doanh phần tiền các sổ quỹ click vào xem chi tiết"*.

### 1. Dashboard sản xuất — cột Ảnh
`/api/qlsx/dashboard` đã trả `AnhSanPham` từ v5.42, chỉ chưa vẽ. Hai bảng (lệnh đang sản xuất + hộp danh sách khi bấm thẻ/số)
thêm cột **Ảnh** sau Mã ĐH: ảnh nhỏ 40px qua `anhNho()` (không tải ảnh gốc vài MB cho một ô), bấm ảnh ⇒ `xemAnh` xem to —
`stopPropagation` để không mở chi tiết lệnh (cả dòng đang là `clickable-row`). Một hàm `anhLenhTd()` + `ganXemAnhLenh()` cho cả hai
bảng. `module.qlsx.js` (file chạy thật) sửa 8 chỗ nhỏ, không đụng SQL.

### 2. Dashboard kinh doanh — thẻ quỹ bấm được
v7.78 anh chốt "không cần chi tiết" ⇒ thẻ không bấm; nay đổi ý. Thẻ quỹ (tiền mặt, từng tài khoản ngân hàng, chưa gán, cả thẻ
"Chuyển thẳng") mang `class="db-quy" data-loai data-id`, bấm (hoặc Enter/Space) ⇒ **`ModuleCongNo.soChiTietQuy(loai, id)`** — chính
sổ quỹ chi tiết của tab Sổ quỹ (có lọc kỳ, Xem, In, Excel) mở đè lên dashboard, **không vẽ sổ thứ hai** (§0.2). `module.congno.js`
chỉ thêm `soChiTietQuy` vào export. Thẻ chỉ hiện khi `/api/congno/soquy` trả được (đã có quyền CONGNO/soquy) nên không kiểm quyền
lại; `module.congno.js` còn cache cũ ⇒ lùi về mở tab Sổ quỹ kèm nhắc Ctrl+F5.

**Bộ kiểm**: `kiem_dashboard_the_chi_tiet` +3 (thẻ quỹ `db-quy` ở cả hai nhóm thẻ, `ganMoSoQuy` một hàm, congno xuất
`soChiTietQuy`); `kiem_so_quy_tren_dashboard` (v7.78) **đổi phép kiểm thành phép NGƯỢC** — trước đòi "không cursor:pointer", nay
đòi thẻ bấm được (bài học v10.74: đổi hành vi thì đổi phép kiểm, không xoá); `kiem_kho_giay_ban_in` đổi "export đúng đuôi chuỗi"
thành "export CÓ bangCongNoHtml" (đỏ oan vì export thêm tên). A/B 64 bộ kiểm đọc dashboard/congno/qlsx: giống hệt. 16 bộ kiểm
ĐẠT. `module.qlsx.js?v=11.38`, `module.congno.js?v=11.38`, `module.dashboard.js?v=11.38`.

**Nguyen làm**: cùng lượt `.bat` → Ctrl+F5.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | QLSX → Dashboard | cột Ảnh sau Mã ĐH, ảnh 40px; bấm ảnh ⇒ xem to, KHÔNG mở lệnh; bấm chỗ khác trên dòng ⇒ mở lệnh |
| 2 | Bấm thẻ số (Hoàn thành…) ⇒ hộp danh sách | cũng có cột Ảnh |
| 3 | Dashboard kinh doanh → bấm thẻ "Quỹ tiền mặt" | sổ quỹ tiền mặt mở đè, có kỳ / In / Excel như tab Sổ quỹ |
| 4 | Bấm thẻ tài khoản ngân hàng / "Chuyển thẳng" | sổ đúng tài khoản đó / danh sách chuyển thẳng |

**Giả định**: lệnh không có ảnh ⇒ ô trống (không ảnh thay thế); sổ quỹ mở toàn bộ phát sinh (chưa lọc kỳ) — chọn kỳ ngay trong sổ.

## §114. v11.39 — DANH MỤC MÃ RẬP: Ô TÌM CHUNG "GÕ KÝ TỰ BẤT KỲ, LỌC NGAY" — và LUẬT CHUNG cho mọi ô tìm

> Nguyen 23/12/2026: *"Danh mục mã rập thêm chức năng tìm kiếm ký tự bất kỳ, khi gõ tự lọc luôn. Bạn lưu vào bộ nhớ rằng tất cả
> các tìm kiếm đều gõ ký tự bất kỳ và lọc luôn khi gõ"*.

🔴 **LUẬT CHUNG (đã ghi vào lưu nhớ của Claude, áp cho mọi màn từ nay)**: ô tìm/lọc nào cũng (1) khớp **chứa** chuỗi con ở bất kỳ vị
trí, so bằng `boDau()` (không dấu, không hoa/thường); (2) lọc **ngay từng phím** (sự kiện `input`), không Enter, không nút Tìm;
(3) không viết luật so khớp thứ hai — dùng `themOTimTuDong` / `ganTimSong` của common.js hoặc hàm lọc thuần cùng luật.

**Sản phẩm**: thanh công cụ Danh mục mã rập thêm ô **🔍 Tìm bất kỳ** (mã rập, loại hàng, thẻ kho, chi tiết, ghi chú). `locDong` thêm
`tim`: so trên **mọi cột chữ gộp lại** (kể cả Loại hàng / Thẻ kho — hai cột chỉ có ô CHỌN, nay gõ tên cũng ra), cùng luật với ô lọc
từng cột và **VÀ** với chúng; "Xoá lọc" xoá cả ô này. Bảng vẫn `data-khongtim` (ô tìm chung do chính `locDong` lo, không để
`themOTimTuDong` chèn ô thứ hai lọc theo DOM lệch với lọc theo dữ liệu).

**Bộ kiểm** `kiem_danh_muc_ma_rap` +7 (95 phép): chạy thật `locDong` với `tim`: "ngo" ⇒ Quần ngố; "tre em" ⇒ khớp tên Loại hàng;
"the kho ao" ⇒ khớp Thẻ kho; "7T06" ⇒ khớp mẩu giữa mã; VÀ với lọc cột; ô lọc bằng sự kiện `input`. `module.marap.js?v=11.39`.

**Nguyen làm**: cùng lượt `.bat` → Ctrl+F5. Nghiệm thu: gõ "7t06" vào ô tìm ⇒ còn BH7T065X ngay khi gõ, không bấm gì thêm.

## §115. v11.40 — CHỐNG DÒ MẬT KHẨU KHI BỎ OTP CLOUDFLARE ACCESS: chặn IP (10/15') + KHOÁ TÀI KHOẢN (5/15') + Telegram — **có migration_v939**

> Nguyen 23/12/2026: bỏ lớp OTP 30 ngày của Cloudflare Access ⇒ nhân viên vào thẳng `qlnb.thoitrangmoyn.id.vn`; cần rate
> limit 10 lần/15 phút/IP (IP thật từ `cf-connecting-ip`), khoá tài khoản 5 lần/15 phút trong SQL Server, một câu "Sai tài khoản
> hoặc mật khẩu", cookie phiên đúng cờ + 1 năm, Telegram khi khoá.

**Grep trước khi viết — dự án đã có hơn nửa**: `utils/chongDoMatKhau.js` (v5.66.1) = bộ đếm theo IP và IP+tên trong RAM, 429 tiếng
Việt — chính là lớp "rate limit" (file đó ghi rõ cố ý không dùng express-rate-limit). `TRUST_PROXY` (.env, khuyên `loopback`) đã có
từ v5.66.1 — `app.set('trust proxy', …)` đọc từ đó. Session đã `httpOnly` + `sameSite:'lax'` + `secure:'auto'`. bcryptjs đã dùng.
Telegram đã có ở PCCC. ⇒ **Không cài express-rate-limit** (hai bộ đếm IP song song, hai thông báo — §0.2); chỉnh bộ sẵn có.

**Sản phẩm**
1. `utils/chongDoMatKhau.js`: ngưỡng từ `.env` (`CHONG_DO_SO_LAN` mặc định **10**, `CHONG_DO_PHUT` **15**); `layIP()` lấy
   `cf-connecting-ip` **chỉ khi hop gửi đến là proxy đáng tin theo TRUST_PROXY** (`req.app.get('trust proxy fn')`) — máy LAN tự gắn
   header giả không né được bộ đếm; không có header ⇒ `req.ip` như cũ.
2. `database/migration_v939.sql`: `Users.FailedLoginAttempts INT NOT NULL DEFAULT 0`, `Users.LockoutUntil DATETIME2 NULL` (gác
   `COL_LENGTH`; DATETIME2 + SYSDATETIME theo quy ước mọi cột thời gian của dự án).
3. `utils/khoaTaiKhoan.js` (mới): `coCotKhoa()` dò cột một lần; `COT_KHOA_SQL` tính **số giây còn khoá ngay trong SQL**; `ghiNhanSai()`
   = **một câu UPDATE có OUTPUT** (+1, khoá đã hết hạn thì đếm lại từ 1, đủ `KHOA_TK_SO_LAN`=5 ⇒ `LockoutUntil = DATEADD(MINUTE,
   KHOA_TK_PHUT=15, SYSDATETIME())`); `ghiNhanDung()` về 0/NULL; `baoKhoa()` log + Telegram, **không await** ở route; mọi SQL
   `request.input(...)`.
4. `routes/auth.js` (`POST /login`): chặn IP → tìm user → `IsActive` → **đang khoá ⇒ 429 "Tài khoản đang tạm khoá… Thử lại sau N
   phút", không so mật khẩu, không đếm thêm** → bcrypt → sai ⇒ `ghiNhanSai` (vừa khoá ⇒ Telegram) → đúng ⇒ `ghiNhanDung`. **Một
   câu "Sai tài khoản hoặc mật khẩu."** cho cả không có tên lẫn sai mật khẩu. Chưa chạy v939 ⇒ vẫn đăng nhập được (chỉ còn lớp IP) +
   một dòng warn.
5. `utils/telegram.js` (mới, dùng chung): `guiTinNhan(text)` — `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (trống ⇒ lùi về
   `TELEGRAM_PCCC_GROUP_ID`); thiếu ⇒ bỏ qua êm; timeout 8 s; không ném. Nội dung: tài khoản, số lần, 15 phút, **IP thật**, giờ VN.
6. `server.js`: `rolling: true`, `maxAge` = `SESSION_MAX_AGE_DAYS` (mặc định **365**) — `secure:'auto'` GIỮ NGUYÊN (qua Cloudflare HTTPS
   cookie có Secure; LAN `http://server:3000` vẫn vào — đặt `true` cứng là LAN không đăng nhập nổi). Phiên dài an toàn vì v11.31 đã nạp
   lại quyền / đá phiên khi khoá-xoá tài khoản.
7. `routes/users.js`: quản trị đặt lại mật khẩu ⇒ `FailedLoginAttempts=0, LockoutUntil=NULL` (cách mở khoá sớm, ngoài chờ 15 phút).

**Bộ kiểm** `kiem_khoa_tai_khoan_dang_nhap.js` (58 phép) **chạy thật**: chongDo 9 lần chưa chặn / lần 10 chặn 15 phút / đổi tên vẫn chặn /
đúng xoá đếm; `layIP` tin cf-connecting-ip chỉ khi hop đáng tin; `ghiNhanSai` với pool giả (lần 4 chưa khoá, lần 5 vuaKhoa, tham số
@id/@max/@phut qua input); câu Telegram đủ tên/lần/phút/IP; Telegram lỗi ⇒ nuốt; auth.js đúng thứ tự + một thông báo + câu cũ biến mất;
server.js cờ cookie; migration gác cột; `.env.example`; `.bat`. `server.js` nạp thử OK. A/B 20 bộ kiểm đọc auth/server/chongDo: giống hệt.
17 bộ kiểm trong `.bat` ĐẠT (86 file).

**Nguyen làm**
1. `backend\.env` trên máy chủ — gõ tay, không dán vào chat: `TRUST_PROXY=loopback` (nếu chưa), `TELEGRAM_CHAT_ID=<id chat/nhóm nhận
   cảnh báo>` (bot của PCCC, thêm bot vào nhóm), tuỳ chọn `SESSION_MAX_AGE_DAYS`, `CHONG_DO_SO_LAN`, `CHONG_DO_PHUT`, `KHOA_TK_SO_LAN`,
   `KHOA_TK_PHUT`. Kiểm `SESSION_SECRET` đã là chuỗi dài ngẫu nhiên.
2. `sqlcmd -S server -d QLNoiBo -i "database\migration_v939.sql"` → `COPY_LEN_MAY_CHU.bat` → **`pm2 restart all`** (mọi người đăng nhập lại
   một lần). Rồi mới tắt OTP ở Cloudflare Access.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Một tài khoản, gõ sai 4 lần rồi gõ đúng | vào được; `Users.FailedLoginAttempts` về 0 |
| 2 | Gõ sai lần 5 | 401 "Sai tài khoản hoặc mật khẩu."; Telegram nhận tin 🔒 có tên + IP thật; `LockoutUntil` = +15' |
| 3 | Lần 6 (kể cả đúng mật khẩu) | 429 "Tài khoản đang tạm khoá… Thử lại sau N phút" |
| 4 | Đổi IP (4G) thử tiếp | vẫn 429 (khoá theo tài khoản trong CSDL) |
| 5 | Từ một IP thử 10 tên khác nhau sai | lần 10 ⇒ 429 "Sai quá nhiều lần… 15 phút" (lớp IP) |
| 6 | Quản trị đặt lại mật khẩu cho tài khoản đang khoá | đăng nhập được ngay |
| 7 | DevTools → cookie `connect.sid` qua qlnb.thoitrangmoyn.id.vn | HttpOnly, Secure, SameSite=Lax, Expires ≈ +1 năm |
| 8 | Máy chủ chưa chạy v939 | vẫn đăng nhập; log `[login] Chua chay database\migration_v939.sql` |

Thử nhanh bằng curl (từ ngoài, qua Cloudflare): `curl -s -X POST https://qlnb.thoitrangmoyn.id.vn/api/auth/login -H "Content-Type:
application/json" -d "{\"username\":\"thu\",\"password\":\"sai\"}"` lặp 5 lần ⇒ lần 6 trả 429.

**Giả định — anh bác được**: (1) giữ bộ đếm IP sẵn có thay vì express-rate-limit (muốn thư viện thì `npm install express-rate-limit`
+ một `app.use('/api/auth/login', rateLimit({ windowMs: 15*60*1000, max: 10, keyGenerator: chongDo.layIP, message: {…} }))` — nhưng sẽ
có hai bộ đếm); (2) `secure:'auto'` thay vì `true` để LAN còn vào; (3) tài khoản `IsActive=0` vẫn báo "Tài khoản đã bị khóa" (403) như cũ
— là khoá chủ động của quản trị, khác khoá tạm; (4) phiên trong RAM — pm2 restart là đăng nhập lại (kho phiên bền là việc khác).

## §116. v11.41 — PCCC: BỘ v10.90 CHƯA BAO GIỜ SANG MÁY CHỦ — đưa vào `.bat`, bump `?v=`, sửa 5 phép kiểm đỏ, `PCCC_TEN_LOP`, hướng dẫn cài lại từ đầu

> Nguyen 23/12/2026: *"hướng dẫn lại cài đặt pccc hôm trc tôi chưa làm"* · *"pccc có thể lấy các camera theo đầu ghi không. load các camera từ đầu ghi hik"*

**Kiểm máy chủ trước khi viết (server:3000, không cần đăng nhập)** — `js/module.pccc.js` trả 200 nhưng **32.904 byte = bản v10.88**
(nguồn v10.90: 45.700 byte; bản máy chủ không có `pcDauGhi`/`pcQuet`/`pcThu`, dòng trạng thái vẫn "Worker đang chạy… pm2 logs
pccc-worker"), trong khi `index.html`/`m.html` trên máy chủ ghi `?v=10.90` (md5 trùng nguồn). Route chỉ có ở v10.90 — `GET /api/pccc/hang`,
`POST /api/pccc/quet`, `POST /api/pccc/cameras/daughi`, `POST /api/pccc/giamsat/bat` — trả **404**; đối chứng `/api/pccc/cameras`,
`/trangthai`, `/cauhinh`, `/alerts/moi` trả 401, đường bịa trả 404. ⇒ máy chủ đang chạy **PCCC v10.88 (bản worker Python)**. Nguyên nhân:
v10.90 giao ngày 13/12 bằng danh sách copy tay (§88.6); `COPY_LEN_MAY_CHU.bat` sinh ngày 16/12 **không có dòng nào** cho PCCC ⇒ không bao
giờ sang — đúng cái bẫy §1 đã ghi, lần này lộ ở một bản giao TRƯỚC khi có `.bat`. Thứ không kiểm được từ ngoài: `migration_v930` đã chạy
chưa, `onnxruntime-node` đã cài chưa, `.env` — nói rõ ở "Nguyen làm".

**Trả lời câu đầu ghi**: có, **đã có từ v10.90**: **📼 Thêm từ đầu ghi** (`POST /api/pccc/cameras/daughi`) — khai một lần hãng (Hikvision
mặc định; có EZVIZ, Dahua, "Khác — tự dán đường dẫn") + IP + tài khoản + mật khẩu + số kênh (1–64) + tên gợi nhớ + khu vực ⇒ dựng link
sub-stream `rtsp://user:pass@ip:554/Streaming/Channels/{k}02` từng kênh, **thử thật** từng kênh (RTSP OPTIONS/DESCRIBE + digest, `net`+`crypto`,
không thư viện), phân biệt sai mật khẩu (401) / sai kênh (404) / không mở cổng; chỉ lưu kênh có luồng, bỏ kênh trùng; tên "Đầu ghi — Kênh k",
bật ngay, ngưỡng 0,65; giám sát nhận **ngay**. Ảnh nhận dạng lấy qua ISAPI `/ISAPI/Streaming/channels/{k}02/picture` (cổng 80, tự thử 8080).
Kèm **🔍 Quét mạng nội bộ** (ONVIF WS-Discovery + cổng 554, chỉ dải RFC1918) và **🔌 Thử kết nối** (RTSP và ảnh HTTP, hai dòng riêng).
**Chưa có**: đọc **tên kênh** từ đầu ghi (`/ISAPI/ContentMgmt/InputProxy/channels`) — tên hiện là "Đầu ghi — Kênh k", sửa tay ở ✏️. Muốn
thì nói: một route nhỏ + một nút "Lấy tên từ đầu ghi".

**Sản phẩm v11.41** (không đổi nghiệp vụ — chỉ để bộ v10.90 sang được máy chủ và chạy đúng)
1. `COPY_LEN_MAY_CHU.bat`: +17 dòng DS (`backend\routes\pccc.js`; 7 file `backend\utils\pccc*.js`; `kiem_pccc.js`; `frontend\js\module.pccc.js`;
   `database\migration_v930.sql`; `ecosystem.config.js`; `services\fire_detector\` fire_worker.py + requirements.txt + setup.cmd + README.md;
   `.gitignore`) ⇒ **103 file**; vòng bộ kiểm thêm `kiem_pccc.js` ⇒ **18 bộ**.
2. `index.html` + `m.html`: `module.pccc.js?v=11.41` — bắt buộc: trình duyệt đang giữ bản v10.88 dưới đúng thẻ `10.90`; chép file mới mà không
   đổi thẻ là vẫn chạy bản cũ.
3. `kiem_pccc.js`: đang **101 đạt / 5 trượt từ v10.90** (đỏ 10 ngày, không ai đọc — §2). Cả 5 đều là bẫy "phủ định theo nguyên văn":
   `!/ffmpeg/` trúng ghi chú *"KHÔNG có ffmpeg"*; `!/raise SystemExit/` trúng ghi chú *"CỐ Ý KHÔNG raise SystemExit"*; `!/io\(/` trúng
   `moAudio(`; `/kieu: 'camera'/` trong khi mã là `m.kieu === 'camera'`; `/OPTIONS ${t.uri} RTSP\/1.0/` trong khi mã là
   `${method} ${t.uri} RTSP/1.0`. Đổi sang phép kiểm **cú pháp** (`spawn('ffmpeg`/`require('…ffmpeg`, dòng mã `^\s*raise SystemExit`,
   `\bio\(['"]`/`require('socket.io`, `m.kieu === 'camera'`, `gui('DESCRIBE'`). Thêm mục 11: 16 dòng `.bat`, vòng lặp, `?v=` hai trang bằng nhau
   và ≠ 10.90, `PCCC_TEN_LOP`, `kiem_cot_migration` biết v930. **128/128**. A/B 19 bộ kiểm (17 trong `.bat` + kiem_pccc + kiem_mobile_m):
   trước 18 OK / 1 lỗi (kiem_pccc) → sau 19 OK, không bộ nào khác đổi trạng thái.
4. `utils/pcccGiamSat.js`: biến mới `PCCC_TEN_LOP` = tên lớp **theo chỉ số** của model. Lý do: `pcccYolo.docTenLop` chỉ chạy khi
   onnxruntime-node đưa metadata `names` ra (chưa chắc có), và kể cả có thì ultralytics ghi `{0: 'smoke', 1: 'fire'}` (không phải JSON) ⇒
   `JSON.parse` ném ⇒ lùi về `tenLopLui` = FIRE_CLASSES rồi SMOKE_CLASSES = **0=fire, 1=smoke**. Model D-Fire khuyên dưới đây là **0=smoke,
   1=fire** ⇒ không khai thì nhãn FIRE/SMOKE **tráo nhau** (vẫn báo, nhưng `LoaiCanhBao` ghi ngược, Telegram nói "LỬA" khi là khói). Trống ⇒
   y như cũ.
5. `utils/kiem_cot_migration.js`: +2 dòng v930 (`CameraPCCC.RtspUrl`, `CanhBaoChay.LoaiCanhBao`) — câu lệnh một dòng trên máy chủ nay kiểm cả PCCC.
6. `.env.example`: `# PCCC_TEN_LOP=smoke,fire` + ghi chú `PCCC_INTERNAL_KEY` **không cần** từ v10.90 (chỉ cho worker Python ngoài).
   `services\fire_detector\README.md`: 3 dòng đầu "v10.90 trở đi không cần Python" (file đó vẫn hướng dẫn cài venv — gây hiểu nhầm).

**Model cháy/khói — nguồn thật, không bịa** (tìm 23/12/2026): `huggingface.co/tanzfisch/fire-smoke-yolov8n-onnx` — file
**`fire-smoke-yolov8n.onnx`**, SHA-256 `e0f424ebecedd80ba9be95e06d22a68015098762ceecade0eebfd3029a35f48c`, input `images [1,3,640,640]` float32,
**opset 12**, xuất bằng ultralytics 8.4.244 (`export(format='onnx', imgsz=640, opset=12)`) — đúng định dạng `pcccYolo` chờ (`[1, 4+nc, N]`).
Gốc: `huggingface.co/rabahdev/fire-smoke-yolov8n` (YOLOv8n, D-Fire 14.122 ảnh huấn luyện; test mAP50 **0,754**, P 0,766, R 0,688; khói tốt
hơn lửa: mAP50-95 0,499 / 0,362). Lớp **0=smoke, 1=fire**. Giấy phép **AGPL-3.0** (kế thừa ultralytics) — dùng nội bộ nhà máy, không phân phối
thì không vướng; bán/phát hành phần mềm kèm model thì phải xem lại. Tôi **không tải được** trong phiên này (sandbox chặn tải file nhị phân) ⇒
Nguyen tải, kiểm bằng `certutil -hashfile fire_smoke.onnx SHA256`. Chất lượng với camera xưởng (IR ban đêm, bàn là hơi) **chưa ai đo** —
model khởi điểm; báo giả nhiều thì vùng loại trừ → ngưỡng → rồi mới nghĩ tới huấn luyện lại bằng ảnh "Báo giả".

**Nguyen làm — đúng thứ tự** (gõ trên máy chủ; `.env` không dán vào chat — §3)
1. `node -v` trên máy chủ (ghi lại — onnxruntime-node cần ≥ 18; máy LIVE Node 26 **chưa thử được** vì npm trong sandbox lỗi quyền cache).
2. `cd /d D:\QLSX\backend && npm install onnxruntime-node` — ~300 MB, bản biên dịch sẵn win32-x64 (cố ý không ghi vào `package.json`). Lỗi
   thì màn PCCC vẫn báo rõ, ERP không sao.
3. Tải model → `D:\QLSX\services\fire_detector\models\fire_smoke.onnx` (tự tạo thư mục `models`); kiểm SHA-256.
4. `backend\.env` (gõ tay): `PCCC_MODEL=services/fire_detector/models/fire_smoke.onnx` · `PCCC_TEN_LOP=smoke,fire` · `TELEGRAM_BOT_TOKEN`
   (đã có) · `TELEGRAM_PCCC_GROUP_ID=-100…` (bot đã vào nhóm). **Không cần** `PCCC_INTERNAL_KEY`, `PCCC_OPENVINO`, `PCCC_ODBC_DRIVER`. Tuỳ
   chọn Web Push cho người không mở trang: `node utils\taoVapidKeys.js` rồi dán 2 khoá vào `.env`.
5. `sqlcmd -S . -E -d QLNoiBo -i database\migration_v930.sql` — ảnh chụp 23/12 (màn Camera hiện bảng trống "Chưa có camera nào", không
   báo thiếu migration) cho thấy **đã chạy rồi**; chạy lại vô hại. Nếu chạy thì **TRƯỚC** `.bat` (`.bat` tự restart; migration sau restart thì
   `coBang` nhớ "không có" — §7).
6. `COPY_LEN_MAY_CHU.bat` (103 file, tự `pm2 restart all`, 18 bộ kiểm). KHÔNG cần `pm2 start ecosystem.config.js` — `pm2 restart all` giữ
   tên app đang có; ecosystem chỉ cần khi muốn `max_memory_restart 2500M` + `kill_timeout 8s` (lúc đó `pm2 delete <tên cũ>` trước, một lần).
7. Kiểm: `cd /d D:\QLSX\backend && node utils\kiem_cot_migration.js` (phải có ✓ hai dòng v930).
8. Trong phần mềm: Ctrl+F5 → Quản lý User › Phân quyền → tick **PCCC** cho nhóm (Admin thấy sẵn) → **PCCC › Camera**: dòng trạng thái phải là
   **● Đang giám sát (trong QLNoiBo) (model fire_smoke.onnx · lớp: smoke, fire)** — nếu vàng "Đã bật nhưng CHƯA giám sát được" thì đọc đúng
   dòng lý do ở đó (thiếu onnxruntime / thiếu model / chưa migration), sửa, **đợi ≤ 30 s**, không restart → **📼 Thêm từ đầu ghi** (IP đầu ghi
   Hikvision, admin + mật khẩu, số kênh) → **🔌 Thử kết nối** phải xanh cả hai dòng RTSP **và** Ảnh HTTP (đầu ghi: Configuration › Network ›
   Advanced › Integration Protocol: bật **Hikvision-CGI/ISAPI**, và **ONVIF** nếu muốn quét; cổng HTTP 80) → đợi ảnh snapshot → **🖼️ Vùng
   loại trừ** → **PCCC › Kênh báo**: user gửi Zalo + thread nhận → **📨 Gửi thử**.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Sau `.bat`: `curl -s -o NUL -w "%{http_code}" http://server:3000/api/pccc/hang` | **401** (trước v11.41: 404); `js/module.pccc.js` ≈ 45.700 byte |
| 2 | `index.html` + `m.html` trên máy chủ | `module.pccc.js?v=11.41`, md5 trùng nguồn |
| 3 | `node utils\kiem_cot_migration.js` | ✓ `CameraPCCC.RtspUrl`, ✓ `CanhBaoChay.LoaiCanhBao` |
| 4 | PCCC › Camera, chưa cài onnxruntime | vàng: *"Chưa cài onnxruntime-node. Chạy: cd backend && npm install onnxruntime-node"* — ERP khác chạy bình thường |
| 5 | Cài xong, đặt `.onnx`, đợi ≤ 30 s | xanh **● Đang giám sát (trong QLNoiBo)** · lớp: **smoke, fire** (đúng thứ tự `PCCC_TEN_LOP`) |
| 6 | 📼 Thêm từ đầu ghi 8 kênh, 6 kênh có camera | "6/8", liệt kê 2 kênh hỏng kèm lý do; 6 dòng "Đầu ghi — Kênh k" |
| 7 | 🔌 Thử kết nối một kênh | RTSP ✓ và Ảnh HTTP ✓; Ảnh HTTP ✗ ⇒ bật ISAPI/CGI trên đầu ghi, kênh đó chưa giám sát được |
| 8 | Đốt giấy trước camera (ngoài vùng loại trừ) | ≤ ~2 s popup đỏ + còi mọi máy; Telegram nhận ảnh khung đỏ; Lịch sử ghi FIRE (khói ⇒ SMOKE, không tráo) |
| 9 | Bấm ✅ Đã xử lý | popup tắt mọi máy |
| 10 | `node utils\kiem_pccc.js` trên máy chủ | 128/128 |

**Giả định — anh bác được**: (1) `onnxruntime-node` trên Node của máy chủ **vẫn là rủi ro chưa kiểm** (từ v10.90) — hỏng thì ERP vẫn chạy,
đường lùi là worker Python (`services\fire_detector\`, nay cũng theo `.bat`). (2) Model D-Fire là model khởi điểm, AGPL-3.0, chất lượng ở
xưởng chưa đo. (3) `PCCC_TEN_LOP` chỉ ảnh hưởng nhãn khi metadata không đọc được — màn PCCC hiện "lớp: smoke, fire" là đúng. (4) Không
đọc tên kênh từ đầu ghi — tính năng nhỏ, làm khi anh cần. (5) Mật khẩu đầu ghi nằm chữ thường trong `CameraPCCC.RtspUrl` (từ v10.90, chưa đổi).

**Đã kiểm sau khi Nguyen chạy `.bat` (23/12/2026 ~22:50, từ máy LIVE vào server:3000)**: `GET /api/pccc/hang` và `POST /api/pccc/cameras/daughi`
trả **401** (đường bịa 404) ⇒ routes v10.90 đã nạp; md5 `js/module.pccc.js`, `index.html`, `m.html` **trùng nguồn**, cả hai trang
`module.pccc.js?v=11.41`. Ảnh Nguyen gửi: màn Camera đủ nút 📼/🔍/▶, dòng đỏ "Không thấy model: D:\QLSX\services\fire_detector\models\fire_smoke.onnx"
⇒ `onnxruntime-node` **đã cài được trên máy chủ** (rủi ro treo từ v10.90 đã qua: `thieuGi()` hỏi onnxruntime trước, thiếu nó là báo câu khác);
sau đó ảnh Explorer cho thấy `fire_smoke.onnx` đã đặt đúng thư mục lúc 22:47. Còn lại Nguyen tự xác nhận trên màn hình: trạng thái xanh +
"lớp: smoke, fire" (thiếu `PCCC_TEN_LOP` trong `.env` thì hiện "fire, smoke" ⇒ thêm dòng rồi `pm2 restart all`, vì `.env` chỉ đọc lúc khởi động).

## §117. v11.42 — PCCC: `.env` trỏ `fire_smoke.pt` (cách khai v10.88) trong khi file là `.onnx` — tự dùng `.onnx` cùng tên + nói rõ lỗi

> 23/12/2026 ~23:00, sau khi v11.41 lên máy chủ: Nguyen tải model đúng (cmd: `curl` 11,6 MB, `certutil` SHA-256 khớp
> `e0f424eb…f48c`, đặt `D:\QLSX\services\fire_detector\models\fire_smoke.onnx`), đã **📼 Thêm từ đầu ghi** được camera "Đầu ghi — Kênh 1"
> (`rtsp://…@192.168.1.211:554/Streaming/Channels/102`, Kết nối "chờ worker"). Nhưng màn PCCC vẫn đỏ: *"Không thấy model:
> D:\QLSX\services\fire_detector\models\fire_smoke.**pt**"* ⇒ `backend\.env` trên máy chủ đang khai `PCCC_MODEL=…fire_smoke.pt` — đúng
> dòng mẫu của README/.env.example **v10.88** (bản Python), chưa đổi sang `.onnx` khi lên v10.90.

**Sửa ngay cho Nguyen (không cần bản mới)**: `backend\.env` đổi `PCCC_MODEL=services/fire_detector/models/fire_smoke.onnx` (+ thêm
`PCCC_TEN_LOP=smoke,fire` nếu chưa có) rồi `pm2 restart all` — `.env` chỉ đọc lúc khởi động.

**Sản phẩm v11.42** (`backend\utils\pcccGiamSat.js`, đã có trong `.bat`; không đổi `?v=`):
1. `duongModel()`: `PCCC_MODEL` trỏ file `.pt` **không có** mà có file `.onnx` cùng tên cạnh đó ⇒ dùng `.onnx` luôn, ghi một dòng log
   nhắc sửa `.env`. File `.pt` có thật thì **không** tự đổi đường (không đoán mò).
2. `thieuGi()`: không thấy model mà đường là `.pt` ⇒ nói thêm *"PCCC_MODEL đang trỏ file .pt (cách khai của bản v10.88) — bản này chỉ chạy
   .onnx: đổi thành …fire_smoke.onnx rồi pm2 restart all"*; file có nhưng không phải `.onnx` ⇒ *"PCCC_MODEL phải là file .onnx"* + lệnh xuất.
   Trước đây ca này lọt qua `thieuGi()` rồi chết trong luồng phụ với lỗi protobuf khó hiểu.
3. `kiem_pccc.js` +2 phép (130/130). Chạy thật `thu_v1142.js` với `pcccYolo` giả: 7/7 (.pt thiếu + .onnx có ⇒ chạy; thiếu cả hai ⇒ câu .pt;
   .pt có thật ⇒ "phải là .onnx"; đường .onnx bình thường ⇒ như cũ, không nhắc .pt).

**Nguyen làm**: sửa `.env` như trên → `pm2 restart all` (đủ để chạy ngay). Lần tới bấm `.bat` là có v11.42 (guard cho người sau).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Sửa `.env` + restart, mở PCCC › Camera | **● Đang giám sát (trong QLNoiBo) (model fire_smoke.onnx · lớp: smoke, fire)**; cột Kết nối của "Đầu ghi — Kênh 1" đổi từ "chờ worker" sang ● nối / hoặc lý do |
| 2 | (v11.42) cố tình để `.env` trỏ `.pt` không có, có `.onnx` | vẫn xanh, log `[pccc] PCCC_MODEL tro file .pt khong co; dung …onnx` |
| 3 | (v11.42) `.env` trỏ `.pt` có thật | vàng: "PCCC_MODEL phải là file .onnx…" |

**Giả định**: `.env` máy chủ còn mang các dòng `PCCC_OPENVINO`, `PCCC_ODBC_DRIVER`, `PCCC_INTERNAL_KEY` của v10.88 — vô hại, bỏ hay giữ tuỳ anh.

## §118. v11.43 — `fire_worker.py` "chạy lên thoát luôn": từ v10.90 không cần chạy nó — thêm cổng gác nói rõ thay vì biến mất

> Nguyen 23/12/2026: *"cái fire_worker.py tôi chạy lên nó thoát luôn"*

**Vì sao thoát**: dòng 45 `import cv2` (rồi numpy, pyodbc, requests, dotenv) chạy **trước mọi cổng gác**; máy chủ chưa `setup.cmd` (không có
`.venv`, không có thư viện) ⇒ `ModuleNotFoundError` ⇒ traceback ⇒ cửa sổ đóng ngay, không đọc được gì. Cổng gác "không tự thoát" của
v10.88a (`thu_san_sang`, thử lại 30 s) nằm **sau** các import nên không cứu được ca này.

**Vì sao không cần sửa gì để chạy PCCC**: từ v10.90 giám sát chạy **trong Node** (`pcccGiamSat.js`, luồng phụ), `pm2 ls` một dòng; file Python
chỉ là đường lùi khi `onnxruntime-node` không cài được — mà trên máy chủ nó **đã cài được** (§116). Nếu worker Python chạy được thật, nó sẽ
là **bộ nhận dạng thứ hai** chạy song song: cần model `.pt`, ODBC, `PCCC_INTERNAL_KEY`, và báo trùng.

**Sản phẩm v11.43** (`services\fire_detector\fire_worker.py`, `.env.example`, `kiem_pccc.js` — cả ba đã trong `.bat`; không đổi `?v=`)
1. Trước `import cv2`: hàm `_bat_worker_ngoai()` đọc `PCCC_WORKER_NGOAI` từ môi trường hoặc tự đọc tay `backend\.env` (vì `dotenv` có thể
   chưa cài). Không bật ⇒ in khối chữ ASCII *"TU v10.90 KHONG CAN CHAY FILE NAY… xem man PCCC > Camera: Dang giam sat… muon dung that: setup.cmd
   → PCCC_WORKER_NGOAI=1 → .venv\Scripts\python fire_worker.py"* rồi thoát mã 0. Chạy từ cửa sổ (stdin là TTY) thì **chờ Enter** để chữ không mất.
2. Các import nặng bọc `try/except ImportError` ⇒ *"THIEU THU VIEN PYTHON (No module named 'cv2'). Chua chay setup.cmd…"* + chờ Enter + mã 1.
3. `.env.example`: `# PCCC_WORKER_NGOAI=1` kèm giải thích. `kiem_pccc.js` +3 phép: cổng gác đứng **trước** `import cv2`, except ImportError + isatty,
   `.env.example`. Phép cũ `!/^[ \t]*raise SystemExit/m` vẫn giữ (dùng `sys.exit`, và thoát ở đây là "không được phép chạy", khác "thiếu điều
   kiện lúc đang chạy" của v10.88a — PM2 không còn app `pccc-worker` nên không có vòng restart).
4. Chạy thật trên máy LIVE (Python 3.14, không có cv2): không env ⇒ in banner, mã 0; `PCCC_WORKER_NGOAI=1` ⇒ *"THIEU THU VIEN PYTHON (No module
   named 'cv2')"*, mã 1; `py_compile` sạch. `kiem_pccc.js` 133/133; 19 bộ kiểm không bộ nào đổi.

**Nguyen làm**: **không làm gì với file Python**. Tiếp tục §117: sửa `.env` (`PCCC_MODEL=…onnx`, `PCCC_TEN_LOP=smoke,fire`) → `pm2 restart all` →
màn PCCC › Camera xanh. Bản v11.43 theo `.bat` lần tới.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Bấm đúp `fire_worker.py` (hoặc `python fire_worker.py`) | cửa sổ **đứng lại** với khối chữ "TU v10.90 KHONG CAN CHAY FILE NAY…", Enter mới đóng |
| 2 | `set PCCC_WORKER_NGOAI=1` rồi chạy bằng python hệ thống (không .venv) | "THIEU THU VIEN PYTHON (No module named 'cv2')… setup.cmd", Enter mới đóng |
| 3 | PCCC › Camera | xanh "Đang giám sát (trong QLNoiBo)" — không liên quan gì tới file Python |

**Giả định**: không ai dùng đường lùi Python trên máy chủ này (Python ở đó chưa chắc 3.10–3.12). Nếu một ngày cần, làm theo đúng ba bước in ra.

**Bổ sung v11.43 (cùng ngày)**: `python -W error -m py_compile` lộ lỗi có sẵn từ v10.88: docstring đầu `fire_worker.py` là chuỗi thường chứa
`backend\.env`, `services\fire_detector`, `\alert_` ⇒ Python 3.12+ in `SyntaxWarning: "\." is an invalid escape sequence` **mỗi lần chạy** (và
`\f`, `\a` bị hiểu là form-feed/bell). Sửa thành `r"""` (docstring thô). Compile `-W error` sạch; hai ca chạy thật không còn dòng warning.

**Kết quả thật 23/12/2026 ~23:30 (ảnh Nguyen + "đã xanh")**: sau khi sửa `.env` + `pm2 restart all`, PCCC › Camera: **● Đang giám sát (trong
QLNoiBo) (model fire_smoke.onnx · lớp: smoke, fire)**; **📼 Thêm từ đầu ghi** lấy đủ **12 kênh** từ đầu ghi Hikvision `192.168.1.238`
(`/Streaming/Channels/102 … 1202`), cột Kết nối **● nối** cả 12, ngưỡng 65%, chưa có vùng loại trừ, Khu vực trống. ⇒ Toàn bộ chuỗi
v10.90 → v11.43 chạy thật trên máy chủ, kể cả `onnxruntime-node` (rủi ro treo từ 13/12).

🔴 **Lưu ý tải CPU — Nguyen tự quyết**: 12 camera × `PCCC_FPS=2,5` = 30 lần suy luận/giây trên CPU máy chủ đang chạy SQL Server + Node,
ONNX bị ghim 2 luồng (cố ý, §88.6). YOLOv8n 640 trên CPU ~50–150 ms/khung ⇒ máy **không theo kịp**, luồng phụ tự chậm lại (bỏ khung), không
sập, nhưng CPU có thể đứng cao liên tục. Cách giảm, theo thứ tự: (1) `PCCC_FPS=1` (hoặc `0.5`) trong `.env` + restart — với lửa thật, 1 khung/giây
× 4 khung liên tiếp = báo sau ~4 s, vẫn chấp nhận được; (2) **Tắt** kênh ở nơi không có nguy cơ cháy (văn phòng, cổng) — nút Tắt, giám sát nhận
ngay; (3) hạ `PCCC_IMGSZ=416`. Theo dõi bằng Task Manager / `pm2 monit` vài giờ đầu. Việc còn lại trên màn hình: điền **Khu vực** (Sửa), vẽ
**🖼️ Vùng loại trừ** cho bàn là hơi / cửa sổ nắng / đèn, **Kênh báo** → **📨 Gửi thử**, rồi thử lửa thật an toàn (bật lửa / đốt giấy trong khay
kim loại) trước một camera để nghiệm thu popup + còi + Telegram, bấm **✅ Đã xử lý**.

Danh sách camera đang sắp theo chữ ("Kênh 1, Kênh 10, Kênh 11, Kênh 12, Kênh 2…") — chỉ là thứ tự hiển thị; muốn sắp theo số thì nói, một dòng sort.

## §119. v11.44 — PCCC › Kênh báo: "lấy threadId ở đâu" → nút 📋 Chọn từ hội thoại Zalo (không gõ số tay)

> Nguyen 23/12/2026 (kèm ảnh Kênh báo + Zalo bán hàng): *"lấy theardid ở đâu"*

**Phân tích**: gợi ý trên màn (v10.88) *"số ở thanh địa chỉ / nút ⋮ › Thông tin"* **sai**: `module.zalo.js` không có nút Thông tin, không
nút sao chép, và chỉ **đọc** `#KHOHANG/zalo/<tid>` lúc tải trang chứ không ghi threadId lên thanh địa chỉ khi bấm hội thoại ⇒ người dùng
không thể lấy threadId bằng tay. Dữ liệu đã có sẵn: `GET /api/zalocanhan/hoithoai` (bảng `UserZaloThreads`: ThreadID, LaNhom, TenHienThi,
TenZalo, TenKhachHang; TOP 300 gần nhất, `?q=` LIKE trên tên) — **dùng lại**, không đẻ route (§0.2). Ràng buộc có sẵn phải tôn trọng: route đó
chỉ trả hội thoại của **chính người đang đăng nhập** (đầu `zalocanhan.js`: "không ai đọc được hội thoại của người khác, kể cả Admin") ⇒ chỉ
chọn được khi "Gửi từ tài khoản Zalo của" = mình; người gửi là người khác thì người đó tự vào chọn, hoặc gõ tay.

**Sản phẩm** (`frontend\js\module.pccc.js`, `index.html` + `m.html` → `module.pccc.js?v=11.44`, `kiem_pccc.js`; cả ba đã trong `.bat`)
1. Nút **📋 Chọn từ hội thoại Zalo** cạnh ô gõ tay. Bấm ⇒ nạp 300 hội thoại gần nhất của mình, mở hộp: ô tìm **gõ ký tự bất kỳ, lọc ngay**
   (`boDau`, chứa chuỗi con trên TenHienThi / TenZalo / TenKhachHang / ThreadID — đúng luật ô tìm của dự án), gõ ≥ 2 ký tự thì hỏi thêm
   máy chủ `?q=` qua `ganTimSong` (debounce 300 ms, chống trả lời lộn thứ tự) và **trộn** kết quả không trùng. Bấm một dòng ⇒ thêm vào
   danh sách nhận (threadId + tên + 👥/👤 là nhóm), dòng đổi thành "✓ đã thêm", bấm lại không thêm trùng; chọn nhiều rồi ✕, bấm 💾 Lưu.
2. "Gửi từ tài khoản Zalo của" đang "— Không gửi Zalo —" mà mình có trong danh sách ⇒ tự đặt = mình (toast nói rõ). Đang là người khác ⇒
   chặn + toast *"Chỉ chọn được từ hội thoại Zalo của CHÍNH BẠN…"*, không mở hộp.
3. Gợi ý sai thay bằng *"Bấm 📋 … Gõ tay threadId chỉ khi đã biết sẵn số"*. Dòng **"Webhook worker ● thiếu PCCC_INTERNAL_KEY"** đỏ oan từ
   v10.90 (không còn worker Python) ⇒ "○ không dùng — giám sát chạy trong Node".
4. Hai hàm thuần `tenHoiThoai`, `locHoiThoai` xuất qua `__kiem`; `kiem_pccc.js` mục 12 chạy thật chúng với `boDau` **thật** cắt từ `common.js`
   (vm): "quan" ra cả "Quản lý" lẫn "Quân", "VĂN QU" ra Quân, tìm theo tên khách gắn / tên Zalo gốc / threadId. **146/146**. 19 bộ kiểm 0 lỗi.
   🔴 Tự vấp bẫy §2 ngay trong bản này: ghi chú trong `module.pccc.js` trích lại câu gợi ý cũ ⇒ phép kiểm `!/thanh địa chỉ \/ nút ⋮/` đỏ oan
   ⇒ đổi sang kiểm cú pháp span cũ (`!/Lấy <code>threadId<\/code>: mở hội thoại/`).
5. **Chạy thật trong trình duyệt** (máy chủ tĩnh ở scratchpad, `apiGet` giả, `common.js` + `module.pccc.js` thật): mở hộp 5 dòng, người gửi tự
   đặt = 1; gõ "quan" → 3 dòng; "VĂN QU" → 1; bấm dòng → danh sách nhận có "👤 Nguyễn Văn Quân 1234567890123456 ✕", dòng "✓ đã thêm",
   bấm lại không trùng; gõ "hateco" → lọc tại chỗ 1 dòng ngay, ~300 ms sau máy chủ trả thêm "Hateco Kho xa (ngoài 300)" ⇒ 2 dòng, có gọi
   `?q=hateco`; đổi người gửi sang Hoài rồi bấm 📋 → toast chặn, không mở hộp thứ hai. Console không lỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (có v11.42 + v11.43 đi kèm) → Ctrl+F5 → PCCC › Kênh báo → **📋 Chọn từ hội thoại Zalo** → gõ tên
nhóm quản lý / người nhận → bấm dòng → ✕ → **💾 Lưu** → **📨 Gửi thử Telegram + Zalo**.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Kênh báo, "Gửi từ" = Nguyễn Văn Quân (● đang nối), bấm 📋 | hộp liệt kê hội thoại Zalo của anh, mới nhất trên đầu |
| 2 | Gõ "quan" | lọc ngay, không dấu cũng ra "QUÂN - BBAngel…", "Nguyễn Văn Quân", "Xưởng May Quân…" |
| 3 | Bấm một nhóm | hiện dưới "Người / nhóm nhận" với 👥 + threadId; dòng trong hộp thành "✓ đã thêm" |
| 4 | ✕ → 💾 Lưu → 📨 Gửi thử | Zalo: OK (n) và nhóm đó nhận tin thử |
| 5 | "Gửi từ" = Hoài rồi bấm 📋 | toast "Chỉ chọn được từ hội thoại Zalo của CHÍNH BẠN…", không mở hộp |
| 6 | Dòng "Webhook worker ngoài" | "○ không dùng", không còn đỏ |

**Giả định — anh bác được**: (1) chỉ chọn từ hội thoại của chính mình — muốn Admin chọn thay người khác thì phải mở một lối đọc danh sách
hội thoại người khác (tên, không phải nội dung), đi ngược luật ở `zalocanhan.js`; nói thì tôi làm có gác quyền riêng. (2) 300 hội thoại gần
nhất + `?q=` là đủ cho nhóm quản lý; hội thoại rất cũ thì gõ tên để máy chủ tìm. (3) Không đụng `module.zalo.js`.

## §120. v11.45 — Telegram PCCC **không cần nhóm**: gửi vào chat riêng với bot; chữ mẫu trong `.env` coi như trống. "Gọi điện" qua bot/Zalo: không làm được, đề xuất kênh gọi riêng

> 23/12/2026 sau v11.44: Gửi thử ra *"Telegram: LỖI — Bad Request: chat not found · Zalo: OK (1)"*. Ảnh `.env`: `TELEGRAM_PCCC_GROUP_ID=<id nhóm,
> dạng -100xxxxxxxxxx>` còn nguyên **chữ mẫu**; `TELEGRAM_CHAT_ID=1440570515` là chat riêng của anh với bot. Nguyen: *"bỏ nhóm telegram đi"* →
> *"tôi không có nhóm telegram. chuyển thành gọi telegram qua bot là đc, nhắn và gọi zalo, telegram"*.

**Phân tích**
- Trước v11.45 PCCC chỉ đọc `TELEGRAM_PCCC_GROUP_ID`; chữ mẫu được gửi nguyên văn làm `chat_id` ⇒ Telegram trả "chat not found". Không có cách
  nào trên màn hình biết `.env` còn chữ mẫu.
- **Gọi điện**: Bot API của Telegram **không có** lệnh gọi; zca-js (Zalo cá nhân) **không** tạo được cuộc gọi (chỉ đọc được sự kiện cuộc gọi — `laCuocGoi`).
  "Nhắn" thì cả hai đã có. Muốn **chuông reo thật** phải qua dịch vụ gọi tự động: dự án đã có eSMS / SpeedSMS cho OTP (`guiOtp.js`,
  `SMS_PROVIDER`) — cả hai có API gọi thoại (eSMS Voice, SpeedSMS Voice OTP) nhưng cần **bật dịch vụ gọi + mẫu nội dung đăng ký trước +
  số dư**; mỗi cảnh báo (kể cả báo giả lúc đêm) là một cuộc gọi tính tiền tới từng số. ⇒ **chưa làm**, chờ Nguyen chốt (xem cuối).

**Sản phẩm v11.45** (`utils/telegram.js`, `utils/pcccCauHinh.js`, `utils/pcccThongBao.js`, `module.pccc.js` + hai HTML `?v=11.45`, `.env.example`,
`kiem_pccc.js`, `kiem_khoa_tai_khoan_dang_nhap.js` — đều đã trong `.bat`)
1. `telegram.chatIdHopLe(v)`: số (nhóm âm, chat riêng dương) hoặc `@kênh`; mọi thứ khác (chữ mẫu, chữ thường) = trống. Dùng chung cho cảnh báo
   bảo mật (`cauHinh()`: `TELEGRAM_CHAT_ID` → `TELEGRAM_PCCC_GROUP_ID`, thứ tự không đổi) và PCCC.
2. `pcccCauHinh.telegramChatIdPccc()`: **`TELEGRAM_PCCC_GROUP_ID` (nhóm) → không có thì `TELEGRAM_CHAT_ID` (chat riêng)** — một hàm, `guiTelegram`
   không tự đọc `.env` nữa. `trangThaiKenh()` trả thêm `telegramChatId`, `telegramLaNhom`, `telegramEnvHong` (`.env` có ghi mà không phải id),
   `coToken`.
3. Màn Kênh báo: *"● gửi tới 1440570515 (chat riêng với bot — TELEGRAM_CHAT_ID, không cần nhóm)"* / *"nhóm — TELEGRAM_PCCC_GROUP_ID"*; `.env`
   còn chữ mẫu ⇒ dòng đỏ *"không phải id (còn nguyên chữ mẫu?) — đang bỏ qua, xoá dòng đó"*; nói thẳng **bot Telegram không gọi điện được**
   + cách làm chuông to (Thông báo của chat bot › âm dài, cho phép khi Không làm phiền).
4. Bộ kiểm: `kiem_pccc.js` mục 13 chạy thật với `.env` giả y như máy chủ 23/12 (GROUP_ID chữ mẫu + CHAT_ID riêng ⇒ PCCC vào chat riêng, báo env
   hỏng; có nhóm thật ⇒ vào nhóm, bảo mật vẫn CHAT_ID; không có gì ⇒ "chưa cấu hình", không "chat not found"). Phép kiểm v11.40 trong
   `kiem_khoa_tai_khoan_dang_nhap.js` đổi theo (§5: đổi hành vi thì sửa phép kiểm cũ, không để đỏ).

**Nguyen làm**
1. 🔴 Token bot đã lộ trong ảnh chat (§3): @BotFather → `/revoke` → dán token mới vào `TELEGRAM_BOT_TOKEN`. Xoá dòng `PCCC_INTERNAL_KEY` (không
   dùng từ v10.90) và dòng `TELEGRAM_PCCC_GROUP_ID=<id nhóm…>` (chữ mẫu).
2. Trong Telegram mở bot → bấm **Start** một lần (chat riêng chỉ nhận được sau khi Start; chưa Start cũng ra "chat not found").
3. `COPY_LEN_MAY_CHU.bat` (tự restart) → PCCC › Kênh báo phải thấy *"● gửi tới 1440570515 (chat riêng với bot…)"* → **📨 Gửi thử**: Telegram OK · Zalo OK.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | `.env` còn chữ mẫu ở GROUP_ID, có CHAT_ID | Kênh báo: gửi tới CHAT_ID + dòng đỏ "không phải id… xoá dòng đó"; Gửi thử Telegram **OK** |
| 2 | Xoá dòng GROUP_ID, restart | dòng đỏ biến mất, vẫn gửi tới CHAT_ID |
| 3 | Chưa bấm Start với bot | Gửi thử: Telegram LỖI "chat not found" ⇒ bấm Start rồi thử lại |
| 4 | Đốt giấy thử | Telegram chat riêng nhận ảnh khung đỏ; Zalo nhận; popup + còi |

**Giả định — anh bác được**: (1) "gọi telegram qua bot" = nhận tin trong chat riêng với bot (bot không gọi được). (2) **Kênh gọi điện thật**:
nếu anh muốn, tôi làm kênh thứ 5 "📞 Gọi" qua eSMS/SpeedSMS (cùng tài khoản OTP đang có): danh sách số trong `PCCC_GOI_SDT`, gọi lần lượt,
nội dung đọc máy *"Cảnh báo cháy tại <camera>, <khu vực>"* — cần anh (a) xác nhận nhà cung cấp đang dùng (esms hay speedsms) và tài khoản đã
bật dịch vụ gọi, (b) chốt danh sách số, (c) chấp nhận mỗi cảnh báo (kể cả báo giả) là N cuộc gọi tính tiền. Chưa chốt thì chưa làm.

## §121. v11.46 — PCCC kênh 5: **GỌI ĐIỆN** khi có cháy qua **eSMS / SpeedSMS** (chuông reo thật) — cấu hình trên màn, có Gọi thử

> Nguyen 23/12/2026: *"ok làm thêm cả 2 esms và speedsms"* (sau khi nghe bot Telegram và Zalo cá nhân không gọi được — §120).

**Tra tài liệu của chính hai nhà (23/12/2026)**
- eSMS: `GET https://voiceapi.esms.vn/MainService.svc/json/VoiceOTP?ApiKey&SecretKey&Phone&Code&Voice&Speed` (máy đọc dãy số);
  `GET …/MakeCallTemplate_V2?ApiKey&SecretKey&TemplateId&Phone&VariableListStr&Voice&Speed&RequestId` (máy ĐỌC CHỮ theo kịch bản tạo trên
  account.esms.vn, biến cách nhau `||`, RequestId chống gọi trùng 24 h). Trả `CodeResult` 100 = nhận; 101 sai khoá; 104 không có mẫu.
- SpeedSMS: `POST https://api.speedsms.vn/index.php/voice/otp`, Basic `token:x`, `{ to, content }` — **chỉ** Voice OTP (content là chữ số);
  trả `status: "success"` / `{ status:"error", code, message }`.
  ⇒ Cả hai đều cần **tài khoản bật dịch vụ gọi + số dư**; eSMS muốn đọc câu "Cảnh báo cháy tại…" thì phải **tạo kịch bản 3 biến** trước.

**Sản phẩm**
1. `utils/pcccGoiDien.js` (mới): `goiMot(sđt, cb, ch, {boQuaIm})`, `goiTatCa(cb, ch, {boQuaIm})`. Nhà cung cấp: chọn trên màn > `SMS_PROVIDER`;
   khoá: `PCCC_GOI_API_KEY/SECRET` > `SMS_API_KEY/SECRET` (dùng chung OTP — không có cấu hình thứ hai). eSMS có TemplateId ⇒ gọi mẫu với
   `loại||tên camera||khu vực` (bỏ `||`, xuống dòng; `RequestId = pccc-<mã cảnh báo>-<số>`); không có ⇒ Voice OTP đọc mã (mặc định **114**).
   SpeedSMS ⇒ Voice OTP đọc mã. Số đưa đi dạng nội địa `0…` (dùng `chuanHoaSDT` của `guiOtp.js`). **Khoảng im toàn cục** `imGiay` (mặc định 300 s):
   nhiều camera cùng thấy một đám cháy ⇒ một đợt gọi; gọi **lần lượt** từng số, số hỏng không chặn số sau; không ném lỗi; không log khoá.
2. `pcccCauHinh.chuanGoi`: `goi = { bat, nhaCungCap ('' | esms | speedsms), soDienThoai (≤10, chuẩn hoá, bỏ trùng), imGiay 60–3600, maSo 3–8 chữ số,
   esmsTemplateId }` trong CauHinh PCCC; `trangThaiKenh().goi = { khoa, nhaMacDinh }` (không trả khoá).
3. `pcccThongBao.phatTatCa`: **năm** kênh song song (`goiDien(cb, ch)` nạp lười). `routes/pccc.js`: `POST /cauhinh/goithu {so}` — gọi thử MỘT số, bỏ
   qua khoảng im, tách khỏi "Gửi thử" vì **tính tiền**.
4. Màn Kênh báo: mục **📞 Gọi điện khi có cháy — eSMS / SpeedSMS**: bật/tắt, nhà cung cấp (hiện khoá API đã có chưa), số nhận, Mẫu kịch bản eSMS,
   Mã số máy đọc, Im lặng giữa hai đợt, **📞 Gọi thử** (hỏi lại trước khi gọi). 💾 Lưu gửi kèm `goi`.
5. Bộ kiểm `kiem_pccc.js` mục 14: 9 phép tĩnh + chạy thật với `fetch` giả: chuẩn hoá cấu hình; eSMS VoiceOTP (GET voiceapi, Phone nội địa, Code=114,
   2 số = 2 cuộc gọi); gọi lại ngay ⇒ `dang-im`, không gọi; eSMS template (URL có `TemplateId`, `VariableListStr=cháy||Kênh 3||…` mã hoá URL,
   `RequestId=pccc-77-0912345678`); SpeedSMS (POST voice/otp, Basic, body `to`/`content`); tắt ⇒ `chua-cau-hinh`; thiếu khoá ⇒ nói tên biến;
   eSMS trả 104 ⇒ `{ok:false, loi:'Template not found'}`. Phép kiểm "bốn kênh" của v10.88 đổi thành "NĂM kênh" (§5). **174/174**; 19 bộ kiểm 0 lỗi.
   Chạy thật trong trình duyệt (trang thử, API giả): đủ 8 ô, 💾 Lưu gửi `goi` đúng giá trị gõ, Gọi thử trống số ⇒ toast, có số ⇒ hỏi lại ⇒ `POST
   /cauhinh/goithu {so}` ⇒ hiện "Đã tạo cuộc gọi qua speedsms (otp, id S1)". Console không lỗi.
6. `.bat` +`backend\utils\pcccGoiDien.js` (**104 file**); `?v=11.46`; `.env.example` + `PCCC_GOI_API_KEY/SECRET`.

**Nguyen làm**
1. Tài khoản eSMS hoặc SpeedSMS: bật **dịch vụ gọi thoại**, nạp tiền. eSMS muốn máy đọc câu: tạo kịch bản trên account.esms.vn với **3 biến theo
   thứ tự** (loại · tên camera · khu vực), ví dụ *"Cảnh báo {1} tại camera {2}, khu vực {3}. Vào QLNoiBo xác nhận."*, lấy TemplateId.
2. `backend\.env`: `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SECRET` (eSMS cần cả hai; SpeedSMS chỉ cần API_KEY = access token) — hoặc `PCCC_GOI_API_KEY/SECRET`
   nếu tài khoản gọi khác tài khoản OTP. Gõ tay, không dán vào chat.
3. `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 → PCCC › Kênh báo › mục 📞: tick Bật, chọn nhà, điền số, (eSMS) TemplateId → **💾 Lưu** → **📞 Gọi thử** tới
   số của anh.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Chưa có khoá trong `.env` | mục 📞 báo "Khoá API ● chưa có"; Gọi thử ⇒ "Chưa có SMS_API_KEY…" |
| 2 | Gọi thử (SpeedSMS) | máy đổ chuông trong vài giây, đọc "2-4-6-8" (hoặc 1-1-4); màn hiện "Đã tạo cuộc gọi qua speedsms (otp, id …)" |
| 3 | Gọi thử (eSMS, có TemplateId) | máy đọc câu kịch bản với "cháy / GỌI THỬ / kiểm tra kênh gọi" |
| 4 | Đốt giấy thử, 2 camera cùng thấy | **một** đợt gọi tới mọi số; lịch sử/log ghi `dang-im` cho cảnh báo thứ hai trong 5 phút |
| 5 | Sai khoá / hết tiền | Gọi thử hiện đúng câu nhà cung cấp trả (CodeResult 101 / code 300…); popup, Telegram, Zalo vẫn chạy |

**Giả định — anh bác được**: (1) API gọi lấy theo tài liệu công khai 23/12, **chưa gọi thật** (không có khoá trong phiên này) — câu trả lời thật của
nhà cung cấp hiện nguyên văn ở Gọi thử. (2) Mẫu eSMS đúng 3 biến theo thứ tự trên; muốn thêm biến (giờ, độ tin cậy) thì nói. (3) Gọi lần lượt, mỗi
cuộc chờ tối đa 15 s ⇒ 10 số tệ nhất 150 s, chạy song song với các kênh khác nên popup/Telegram/Zalo không chậm. (4) Khoảng im tính trong RAM:
`pm2 restart` xoá — chấp nhận.

## §122. v11.47 — `COPY_LEN_MAY_CHU.bat` **tự dọn danh sách sau khi chép sạch**, lịch sử ở `DA_CHEP.txt`, lưới an toàn "file sửa mà chưa vào danh sách"

> Nguyen 24/12/2026: *"file .bat khi copy rồi thì xóa cũ đi chỉ copy file mới"*

**Phân tích**: danh sách cộng dồn từ 16/12 đã 104 dòng (3.143 ký tự trong một biến cmd; giới hạn ~8.191 — cứ cộng dồn là một ngày
`set DS=` cắt cụt **mà không báo**, file cuối danh sách lặng lẽ không sang). Mỗi lần chạy chép lại cả trăm file. Nhưng xoá tay dòng cũ
là mất lưới "không sót file" — đúng cái bẫy PCCC v10.90 (§116). ⇒ Cho `.bat` **tự xoá sau khi chép sạch** + ghi lịch sử + một phép kiểm
bắt file sửa mà chưa vào danh sách.

**Sản phẩm**
1. `COPY_LEN_MAY_CHU.bat` (535 dòng, ASCII, CRLF):
   - **Bước 0**: đếm dòng danh sách bằng `findstr.exe` (tắt delayed expansion tạm để `"set DS=!DS! "` là chữ thường). Trống ⇒ *"Danh sach
     TRONG - khong co file moi nao de chep"* rồi dừng êm (mã 0). Dài hơn 7.000 ký tự ⇒ `[LOI]` chia hai lần (giới hạn biến cmd).
   - **Bước 0b**: gọi `backend\utils\kiem_danh_sach_chep.js` (mới): mốc = mtime `DA_CHEP.txt`; duyệt dự án (bỏ node_modules, .git, uploads*,
     backup, certs, pccc_alerts, zalo_files, marap_files, logs, .venv, models; bỏ ảnh/office/pdf/.bak/.log/.jsonl/.env…); file **sửa sau mốc
     mà không có trong danh sách** ⇒ liệt kê, hỏi `choice` Y/N, 30 s mặc định **N** (dừng, không chép). `CHEP_KHONG_HOI=1` = luôn N.
     Không có `DA_CHEP.txt` (lần đầu) hoặc không có node ⇒ bỏ qua có báo.
   - Sau bước 3: `DON=1` khi thiếu 0, lỗi 0, lệch 0, có file. Cuối (`:HET` → `:DON_DS`): ghi `rem ===== ngày giờ - máy - chiều - đích =====`
     + các dòng DS vào `DA_CHEP.txt`; tạo bản `.bat` mới bằng `findstr.exe /v`; **ghi đè chính nó + exit /b trong MỘT dòng lệnh cuối**
     (cmd đọc theo byte lúc chạy — đã đọc xong dòng đó trước khi thực thi nên không bao giờ đọc tiếp file đã đổi). Chạy từ bản copy
     khác thư mục nguồn thì ghi đè cả hai. Không tạo được bản mới ⇒ giữ nguyên danh sách (vô hại, lần sau chép lại).
   - `find`/`findstr` gọi bằng **đường dẫn đầy đủ** `%SystemRoot%\System32\…`: máy có Git/MSYS trong PATH thì `find` là GNU find, nó
     quét cả ổ đĩa rồi treo (vấp khi test từ Git Bash; máy chủ có Git cũng dính y hệt).
2. Sáu bộ kiểm từng đòi "`.bat` có dòng X" (`kiem_pccc`, `kiem_khoa_tai_khoan_dang_nhap`, `kiem_phan_bo_vip`, `kiem_danh_muc_ma_rap`,
   `kiem_quyen_tu_lam_moi`, `kiem_tem_nhieu_cot`) nay đọc **`.bat` + `DA_CHEP.txt`** — không đỏ sau khi dọn. `kiem_pccc.js` mục 15: 8 phép
   cho `.bat` + lưới an toàn. **182/182**; 19 bộ kiểm 0 lỗi.
3. **Thử thật** `scratchpad\thu_bat_v1147.js`: dự án nhỏ trong `%TEMP%` (đích TRỐNG, §5), 5 kịch bản, **17/17**: (1) chép sạch 2 file ⇒ sang
   đích (tạo thư mục con), `[ok]` 2/2, `DA_CHEP.txt` có ngày giờ + 2 dòng, `.bat` mới = `.bat` cũ bỏ đúng 2 dòng DS, vẫn ASCII/CRLF, không
   để file tạm; (2) chạy lại ⇒ "Danh sach TRONG", không đổi gì; (3) sửa `b.js` không trong danh sách ⇒ lưới an toàn liệt kê `b.js`, dừng mã 1,
   không chép; (4) thêm `b.js` ⇒ chép cả hai, dọn, `DA_CHEP.txt` 2 đợt; (5) thiếu file ⇒ dừng, danh sách giữ nguyên.
4. Quy ước mới cho tôi (đã ghi bộ nhớ): **thêm dòng `set DS=!DS! …` ngay dưới dòng `set DS=`** (neo cố định), ghi CRLF; sửa file nào là
   thêm ngay — lưới an toàn sẽ nhắc nếu quên.

**Nguyen làm**: bấm đúp `COPY_LEN_MAY_CHU.bat` như mọi khi. Lần này chép **105 file** (gồm v11.42–v11.47 còn chưa sang). Chép sạch xong màn
hình hiện *"Da don danh sach: 105 file ghi vao DA_CHEP.txt; file lenh chi con khung"*. Bấm lại ⇒ *"Danh sach TRONG"*. Không cần làm gì khác.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Bấm `.bat` lần này | chép 105/105, giống hệt 105/105, dòng "Da don danh sach: 105 file…" |
| 2 | Mở `COPY_LEN_MAY_CHU.bat` sau đó | không còn dòng `set DS=!DS!`, có `DA_CHEP.txt` cạnh nó với ngày giờ + 105 dòng |
| 3 | Bấm lại ngay | "Danh sach TRONG - khong co file moi nao de chep", dừng êm |
| 4 | Lần giao sau | chỉ còn vài dòng file mới; nếu tôi sửa file mà quên thêm, bước 0b liệt kê tên file và hỏi Y/N |

**Giả định — anh bác được**: (1) giữ lịch sử ở `DA_CHEP.txt` (không xoá, lớn dần vài KB/lần) — xoá tay được, bộ kiểm chỉ đỏ với file
giao trước đó; (2) lưới an toàn chỉ cảnh báo file **trong cây dự án** theo bộ loại trừ trên — tài liệu nháp/ảnh ở gốc không bị hỏi; (3) chạy
`.bat` từ máy SERVER (kéo về) vẫn dọn bản ở `\\live\…` (thư mục nguồn), như thiết kế "nguồn là nơi giữ danh sách".

## §123. v11.48 — KHO VẢI › **KIỂM VẢI BẰNG CAMERA**: soi cây vải đang chạy, báo rút sợi / sọc / bẩn, so với lỗi cũ, học dần, hỏi AI — **có migration_v940**

> Nguyen 24/12/2026: *"quản lý kho vải: thêm chức năng kiểm vải: kết nối nhiều camera để soi vào cây vải đang chạy qua phát hiện khác
> thường như rút sợi, sọc, bẩn để cảnh báo. tìm kiếm dữ liệu vải lỗi để so sánh hoặc học dần để so. kết hợp API AI để soi báo"*

**Grep trước khi viết — dùng chung được hơn nửa (§0.2)**: camera + đầu ghi Hikvision + lấy ảnh HTTP/ISAPI (`pcccAnhCamera`, `pcccQuetMang`),
luồng phụ suy luận (`worker_threads`), vẽ khung (`pcccYolo.veKhung`), bảng `CameraPCCC` (thêm cột `MucDich`, **không** đẻ bảng camera thứ hai),
lớp gọi AI Gemini/OpenAI của AI rà soát (`aiAudit/nhaCungCap`, chỉ thêm ảnh vào tham số), `sharp`, `archiver`, cây vải (`vw_TonCayVai`).

**Nói thẳng giới hạn**: không có model nhận dạng lỗi vải sẵn trong dự án. Bản này chạy được ngay bằng **phát hiện bất thường trên nền vải**
(không cần huấn luyện): vải tốt là một nền lặp đều; đầu phiên máy HỌC nền từ ~20 khung (độ sáng + độ nhám từng ô lưới 16×12), sau đó ô nào
lệch quá 3,5σ là bất thường, gom ô kề nhau thành khối, hình dáng khối quyết định loại đoán: vệt mảnh dài theo chiều vải = **rút sợi**, dải dài =
**sọc**, cục/đốm = **bẩn**. Nền tự cập nhật dần theo ô bình thường ("học dần" mức 1). Nó phát hiện "khác nền", **không hiểu vải**: hoa văn to,
đèn nhấp nháy, vải dừng/đổi cây, bóng người ⇒ báo (có chặn "cả khung đổi hẳn" và vùng loại trừ). Sợi rút cùng màu nền, mảnh dưới 1 px ở ảnh
phân tích thì không thấy. Ba lớp bù: **AI xem ảnh** (Gemini/ChatGPT xác nhận khi máy nghi, hoặc soi định kỳ), **model YOLO lỗi vải .onnx**
(khai đường dẫn là chạy, tên lớp tự ánh xạ), và **bộ dữ liệu tự gán nhãn** từ nút ✅/❌ của người đứng máy (xuất YOLO format để huấn luyện —
"học dần" mức 2).

**Sản phẩm**
1. `database/migration_v940.sql`: `CameraPCCC.MucDich` ('kiemvai' | NULL=pccc), bảng `PhienKiemVai` (cây, camera, tốc độ, bắt đầu/kết thúc, số
   khung/lỗi), bảng `VaiLoi` (loại CHECK 5 giá trị, độ tin cậy, nguồn nen/yolo/ai, ảnh, hộp tỷ lệ, **PHash** 64 bit, vị trí mét, kết luận AI, xác nhận
   người: lỗi thật/báo giả + loại chốt), ChucNang `KHOVAI/kiemvai`, CauHinh `KIEMVAI`. Gác `COL_LENGTH`/`OBJECT_ID`, chỉ chú thích `--`, đòi v930 trước.
2. `utils/kiemVaiPhanTich.js` (thuần): `thongKeO`, `taoMoHinh` (EMA mean/var, sàn phương sai, chặn khung đổi > 50%), `gomKhoi` (4 hướng),
   `phanLoai` (theo `huongVai`), `hopPixel/hopTyLe`, `aHash` 8×8 + `hamming`, `anhThu` (ảnh tổng hợp PRNG cho bộ kiểm), `thuNho` (sharp).
3. `utils/kiemVai.worker.js`: luồng phụ, mỗi camera một mô hình nền; lấy ảnh → thu nhỏ → mô hình → khối → loại → [YOLO `moiLop`] → vùng loại trừ →
   liên tiếp/cooldown → vẽ khung, ghi `loi_*.jpg` + `goc_*.jpg` (ảnh gốc cho AI và bộ dữ liệu) → `phathien` kèm aHash. Nhận `cauhinh`/`datlai`/`dung`.
4. `utils/kiemVaiGiamSat.js`: một phiên một lúc; `batDau/dung`; ghi `VaiLoi` (vị trí mét = thời gian × tốc độ); AI xác nhận có giới hạn tần suất,
   không chồng lượt, `locBaoGia` tuỳ chọn (mặc định tắt — người quyết); AI định kỳ (tốn hơn); `timTuongTu` (Hamming ≤ 20 trên lỗi đã xác nhận);
   `xuatBoDuLieu` (zip: images/ + labels/ YOLO + classes.txt + README). Luồng phụ chết tự dựng lại. Ảnh ở `backend\kiemvai_anh` (không uploads).
5. `utils/kiemVaiAI.js`: prompt QC vải ép JSON `{coLoi, loi:[{loai,x,y,w,h,moTa}], nhanXet}`, dùng khoá/model của **AI rà soát** (không cấu hình AI thứ hai);
   `aiAudit/nhaCungCap.js` thêm `anh` (Gemini inlineData base64 / OpenAI image_url data:) và `maxOutputTokens` — người gọi cũ không đổi.
6. `utils/kiemVaiCauHinh.js` (CauHinh KIEMVAI, kẹp biên): huongVai, fps, nguongZ, khungHoc, alpha, lienTiep, imGiay, lưới, rongXuLy, tốc độ, `ai{bat,
   cheDo xacnhan|dinhky, moiGiay, model, locBaoGia}`, `modelOnnx`.
7. `routes/kiemvai.js` (`/api/kiemvai`, quyền KHOVAI + chức năng kiemvai từng route): trạng thái, tìm cây (`vw_TonCayVai`, LIKE nhiều cột), phiên
   (bắt đầu/dừng/học lại/lịch sử phiên), camera (danh sách MucDich kiemvai, **📼 từ đầu ghi** dùng lại `pcccQuetMang`, thủ công, sửa, bật/tắt, xoá
   nếu chưa có lỗi, 🔌 thử RTSP + ảnh HTTP, snapshot), lỗi (lọc phiên/cây/loại/trạng thái/ngày/chữ, chi tiết + lỗi giống, ảnh, xác nhận, hỏi AI),
   thống kê, cấu hình (+ thử AI), xuất bộ dữ liệu. `server.js` mount fail-soft.
8. `frontend/js/module.kiemvai.js` (mới, tab **🔍 Kiểm vải** trong Kho vải, `module.khovai.js` uỷ quyền): 4 mục — Kiểm trực tiếp (chọn cây gõ ký tự
   bất kỳ lọc ngay, chọn camera, tốc độ, ▶/⏹, 🔁 học lại nền, ảnh từng camera, lỗi mới + bíp, ✅ Lỗi thật / ❌ Báo giả / 🤖 Hỏi AI tại chỗ; hỏi máy chủ
   mỗi 3 s, không SSE thứ hai), Lịch sử & so sánh (lọc, thống kê 30 ngày, chi tiết: ảnh + AI + **lỗi giống đã xác nhận**, 📦 xuất bộ dữ liệu), Camera
   (đầu ghi, thủ công, thử, **vẽ vùng loại trừ bằng chuột**), Cấu hình & AI (nền vải, AI, model .onnx, 🧪 thử AI với ảnh camera).
9. PCCC không bị ảnh hưởng: `pcccGiamSat.dsCameraDangBat` và `routes/pccc.js` bỏ camera `MucDich='kiemvai'` (có gác cột, chưa migration thì như cũ);
   `pcccYolo.suyLuan` thêm tuỳ chọn `moiLop` (PCCC không truyền ⇒ như cũ). `.gitignore` + `backend/kiemvai_anh/`. `kiem_cot_migration` biết v940.

**Bộ kiểm** `kiem_kiem_vai.js` **79/79**, trong đó **chạy thật** bộ phát hiện trên ảnh tổng hợp: học 20 khung ⇒ im; đốm 40×40 ⇒ 1 khối BAN, hộp bao
trùm; khung sạch ngay sau đốm ⇒ im (đốm không bị học vào nền); vệt 2 px × 200 px ⇒ RUT_SOI; dải ngang 30 px ⇒ SOC; cả khung đổi ⇒ bỏ qua;
aHash cùng lỗi gần / khác lỗi xa; chuẩn hoá cấu hình; đọc JSON AI (có ``` , loại lạ, toạ độ ngoài biên); ghép ảnh Gemini/OpenAI; tĩnh: quyền, 21
route, dùng lại pcccQuetMang/pcccAnhCamera, HTML `?v=11.48` hai trang trước app.js, `.bat`. `kiem_ai_audit.js` giữ nguyên 135/6 (6 đỏ có từ trước,
hai phép về `maxOutputTokens` đổi theo §5). `kiem_pccc` 182/182. 20 bộ kiểm trong `.bat` 0 lỗi. **Trang thử trình duyệt** (API giả, `common.js`
+ `module.kiemvai.js` thật): chọn cây "kate" ⇒ 1 dòng, bấm ⇒ "✔ KT0212260002 — Kate · Xanh"; ▶ ⇒ "Đang kiểm cây KT0212260002", thẻ camera,
⏹ ⇒ về form; Lịch sử 2 dòng, thống kê, chi tiết có ảnh + lỗi giống, ✅ ⇒ "đã chốt: lỗi thật"; Camera 2 dòng, hộp đầu ghi (Hikvision), hộp vùng
loại trừ; Cấu hình lưu đúng JSON. Console không lỗi.

**Model YOLO lỗi vải công khai (chưa kiểm chất lượng, tuỳ anh)**: [Umaar49/fabric-defect-yolov8](https://github.com/umaar49/Fabric) (best.pt),
[bola23/visioninspect-fabric-defects](https://huggingface.co/bola23/visioninspect-fabric-defects) (YOLOv8n ONNX), bộ dữ liệu TILDA-400 /
Roboflow textilev3. Tên lớp có hole/stain/thread/stripe thì worker tự ánh xạ; `.pt` thì `yolo export … format=onnx opset=12 imgsz=640`.

**Nguyen làm — đúng thứ tự**
1. `sqlcmd -S . -E -d QLNoiBo -i database\migration_v940.sql` → `COPY_LEN_MAY_CHU.bat` (116 file, tự restart, 19 bộ kiểm) → Ctrl+F5.
2. Phần cứng (quyết định 80% kết quả): camera cố định, **vuông góc mặt vải**, cách 30–50 cm, **đèn LED đều** (không nắng, không đèn nhấp nháy),
   khung hình **chỉ có vải** (mép bàn/thanh dẫn thì vẽ vùng loại trừ). Ảnh lấy qua ISAPI là main-stream ⇒ càng gần càng thấy sợi mảnh. Vải chạy
   ≤ 20 m/phút với 1 khung/giây thì mỗi đoạn 33 cm được nhìn ít nhất một lần nếu khung hình cao ≥ 35 cm — nhanh hơn thì tăng fps hoặc thêm camera.
3. Kho vải › 🔍 Kiểm vải › 📷 Camera › **📼 Thêm từ đầu ghi** (kênh camera ở máy kiểm) → 🔌 Thử (RTSP ✓, Ảnh HTTP ✓) → 🖼️ Vùng loại trừ.
4. ⚙️ Cấu hình: chiều vải chạy trong khung hình; để mặc định phần còn lại. AI: khoá đã có ở Báo cáo › AI rà soát; bật AI chế độ "chỉ hỏi khi máy
   nghi" trước, 🧪 Hỏi thử.
5. 🔍 Kiểm trực tiếp: gõ mã cây → chọn camera → ▶. Cho vải đẹp chạy ~20 giây (máy học nền) rồi soi. Mỗi lỗi: ✅/❌ ngay — đó là dữ liệu để so sánh
   và để sau này huấn luyện model riêng (📦 Xuất bộ dữ liệu).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Chưa chạy v940, mở tab Kiểm vải | báo đúng tên file migration; Kho vải khác bình thường; PCCC bình thường |
| 2 | Thêm từ đầu ghi 2 kênh máy kiểm | lưu 2 camera soi vải; **không** hiện bên PCCC › Camera |
| 3 | ▶ với vải đẹp | thẻ camera "đang học nền 1/20…" rồi "đã học nền"; không lỗi |
| 4 | Dán mẩu giấy đen / vẽ vạch bút trên vải cho chạy qua | ≤ 2 s có dòng lỗi + bíp, ảnh khung đỏ, loại BAN / RUT_SOI, vị trí mét |
| 5 | Bật AI "khi máy nghi", lỗi mới | vài giây sau dòng 🤖 "AI: CÓ lỗi — …" hoặc "không thấy lỗi" |
| 6 | ✅ Lỗi thật rồi tạo lỗi tương tự lần sau | chi tiết lỗi mới hiện "Lỗi giống đã xác nhận" với khoảng cách nhỏ |
| 7 | Tắt đèn / che camera | "khung đổi hẳn … bỏ qua", không ghi lỗi hàng loạt |
| 8 | 📦 Xuất bộ dữ liệu | zip có images/ labels/ classes.txt README |
| 9 | PCCC › Camera | vẫn 12 kênh cũ, giám sát cháy không đổi |

**Giả định — anh bác được**: (1) chưa chạy với camera + vải thật — ngưỡng 3,5σ, lưới 16×12, 320 px là điểm xuất phát, chỉnh ở Cấu hình; (2) một
máy kiểm một lúc (một phiên); (3) AI gửi ảnh vải ra Google/OpenAI, tính tiền theo ảnh — mặc định tắt; (4) "học dần" = nền tự cập nhật + dữ liệu
gán nhãn để huấn luyện ngoài, chưa tự huấn luyện trong phần mềm; (5) YOLO lỗi vải: anh chọn model, tôi không bịa link tải chất lượng.

## §124. 24/12/2026 — Gộp migration v920→v940 vào `CAI_DAT_DAY_DU.sql` (bằng `database/tao_file_cai_dat.js`) + commit GitHub

> Nguyen: *"bạn viết file migration vào file cài đầy đủ, commit github"*

- `tao_file_cai_dat.js` (công cụ sẵn có từ 24/11, §0.2): khai thêm v926→v940 vào `BO_SUNG` (v920→v925 đã khai 2/12 nhưng chưa chạy — file cài vẫn
  dừng ở v919, đúng cái lưới "bơ vơ" của script bắt được). Thứ tự bắt buộc: v930 trước v940, v933 trước v935/v936. Script tự sao lưu
  `CAI_DAT_DAY_DU.truoc_khi_gop.sql` (gitignore), đánh số lại `[n/N]`, tự kiểm nội dung từng migration có mặt nguyên văn.
- Kết quả: `CAI_DAT_DAY_DU.sql` từ 14.210 dòng lên bản có đủ v920→v940 (xem số mục in ra lúc chạy). Máy mới dựng từ file này có đủ PCCC, khoản vay,
  mã rập, phân bổ VIP, khoá tài khoản, kiểm vải.
- Git: kho `github.com/nvquangil/qlnoibo`, nhánh `main`, commit trước là 2/12 (v10.44–v10.45). Lần này commit toàn bộ v10.46→v11.48 (62 file sửa +
  ~100 file mới), KHÔNG đưa `MAU HE 2027 SỬA TÊN.xlsx` (file nghiệp vụ, không phải mã). `.gitignore` đã chặn `.env`, uploads, pccc_alerts,
  kiemvai_anh, marap_files, zalo_files, `*.jsonl`, models.
- 🔴 Lưu ý §3 (đã có từ trước, không phải do lần này): kho đang theo dõi `backend/utils/kiem_luong_cong_nhat_v945.js` (tên thật + lương),
  `hopdonglaodong*.docx/.pdf`, `quyetdinhtangluong.*`, `mau teckcombank.xlsx`, `database/123.pdf`. Kho phải là **private**; muốn xoá khỏi lịch sử
  thì là việc riêng (git filter-repo), nói tôi.

## §125. v11.49 — Phân bổ khách VIP: **bỏ phiếu hàng sale (CK NPP = 0)** khỏi doanh thu tính mốc

> Nguyen 24/12/2026: *"phân bổ khách hàng vip: thêm điều kiện doanh số trừ các phiếu bán hàng là hàng sale đi. các phiếu không có ck 17%"*
> → *"cột ck npp nếu =0 thì loại"*.

**Phân tích**: phiếu bán hàng lưu `PhieuBanHang.PhanTramCKNPP` (migration_v668) + `TienCKNPP`; hàng sale bán không chiết khấu NPP ⇒ cột này = 0.
Luật mới: **PhanTramCKNPP = 0 (hoặc NULL) ⇒ phiếu không tính** — bỏ khỏi số phiếu, doanh thu (TongTienHang), DT trước VAT, và **hàng trả lại thuộc
phiếu sale** (`PhieuNhapLai.PhanTramCKNPP` = 0, migration_v676) cũng bỏ — kẻo trả hàng sale lại trừ vào doanh thu thường. Không dùng
`TienCKNPP = 0` vì phiếu tổng 0 đồng cũng = 0.

**Sản phẩm** (`utils/phanBoKhachVip.js`, `routes/phanbovip.js`, `module.phanbovip.js` + hai HTML `?v=11.49`, `kiem_phan_bo_vip.js`)
1. Cấu hình `boPhieuSale` (mặc định **bật**; ô tick "Hàng sale" trong hộp Mốc & cách chia). Luật áp ở **một chỗ**: `tinhBang` (§0.2) — route chỉ
   ĐẾM TÁCH phần sale bằng `SUM(CASE WHEN ISNULL(PhanTramCKNPP, 0) <= 0 …)` (SoPhieuSale, DtSale; TraLaiSale ở PhieuNhapLai), không trừ ở SQL,
   nên tắt ô tick là tính lại như cũ không đổi mã. Dò cột `COL_LENGTH` — máy chủ thiếu cột ⇒ tính cả + cảnh báo trên màn.
2. Bảng thêm cột **"Phiếu sale bỏ"** (số phiếu / tiền) ở từng NPP và dòng tổng; tóm tắt cấu hình + chú thích dưới bảng ghi rõ. % CK NPP đối chiếu
   nay về đúng ~17% (trước có phiếu sale 0% kéo trung bình xuống).
3. Bộ kiểm mục 4 chạy thật `tinhBang`: NPP 14 phiếu 2,21 tỷ có 2 phiếu sale 200tr + trả lại 15tr (5tr thuộc sale) ⇒ bật: 12 phiếu, DT 2,01 tỷ, trả 10tr,
   mốc 2 tỷ ⇒ 9 VIP, % CK 17; tắt: 2,195 tỷ ⇒ 9 VIP + 1 thân thiết, dư 85tr (phần dư 215tr còn đủ một suất 130tr — mốc cao trước, dư chia xuống);
   dòng không có số liệu sale ⇒ y như trước. (Lần đầu tôi viết kỳ vọng "9 VIP dư 215tr" — sai, mã đúng; sửa phép kiểm, không sửa mã.) Tĩnh: SQL tách, gác cột, cảnh báo, UI, `?v=`.
   Các phép kiểm v11.34–v11.36 (SUM(TongTienHang) ở 2 chỗ, TraLai cùng lớp, không nhân %) vẫn đạt. 20 bộ kiểm 0 lỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 → Thẻ kho hàng hoá › Phân bổ khách VIP: bảng có cột "Phiếu sale bỏ"; mở Mốc & cách chia thấy ô
"Hàng sale" đang tick. Không cần migration.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | NPP có phiếu sale (CK NPP 0) trong kỳ | cột "Phiếu sale bỏ" hiện n / tiền; Tổng cộng và DT tính mốc **giảm** đúng số tiền đó; % CK NPP đối chiếu ≈ 17 |
| 2 | Bỏ tick "Hàng sale" → Lưu | cột biến mất, số về như v11.36 |
| 3 | NPP có phiếu trả lại của hàng sale | tiền trả lại đó KHÔNG trừ vào doanh thu thường |
| 4 | Phiếu CK NPP 17% bình thường | tính như cũ |

**Giả định — anh bác được**: (1) "hàng sale" = đúng phiếu có PhanTramCKNPP = 0; phiếu cũ trước khi có cột (mặc định 0) cũng bị coi là sale — cột
"Phiếu sale bỏ" để anh soi, thấy sai thì tắt ô tick; (2) phiếu CK NPP khác 17 (vd 15) vẫn tính (anh nói "= 0 thì loại", không nói "≠ 17").

## §126. v11.50 — Danh mục mã rập: nút **🖼️ Xem** trong cột Thao tác — ảnh to, dưới ảnh là mã rập, chi tiết, ghi chú

> Nguyen 24/12/2026: *"danh mục mã rập: cột thao tác thêm xem ảnh: trên ảnh gồm ảnh, mã rập và thông tin chi tiết, ghi chú ở dưới ảnh"*

**Sản phẩm** (`frontend/js/module.marap.js`, hai HTML `?v=11.50`, `kiem_danh_muc_ma_rap.js`): cột Thao tác thêm nút **🖼️ Xem** (mờ khi mã rập
chưa có ảnh, ai có quyền xem cũng bấm được). Hộp `xemAnhMaRap(r)`: ảnh to ở trên (bấm vào ảnh = phóng toàn màn bằng `xemAnh` dùng chung);
nhiều ảnh thì có dải ảnh nhỏ, nút ‹ ›, phím ← → (chuyển vòng tròn); **dưới ảnh**: mã rập cỡ lớn, loại hàng · cột thẻ kho, Chi tiết, Ghi chú
(giữ xuống dòng). Gỡ listener phím khi đóng. Dùng chung máy tính và điện thoại.

**Bộ kiểm**: thêm mục v11.50 — cắt thân hàm chạy kiểm thứ tự ảnh → mã rập → chi tiết → ghi chú, dải ảnh, phím, chuyển vòng tròn, gỡ listener,
`?v=` hai trang. Trang thử trình duyệt (dữ liệu giả): bấng Xem ở dòng 3 ảnh ⇒ hộp có ảnh + "BH7T065X" + chi tiết/ghi chú dưới ảnh, bấm ảnh nhỏ
thứ 2 ⇒ ảnh to đổi, "2/3", › ⇒ 3/3, › ⇒ 1/3; dòng không ảnh ⇒ nút mờ.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5 → Quản lý sản xuất › Danh mục mã rập › 🖼️ Xem.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Mã rập có 3 ảnh, bấm 🖼️ Xem | ảnh to, dải 3 ảnh nhỏ, 1/3; dưới ảnh: mã rập, loại hàng · thẻ kho, chi tiết, ghi chú |
| 2 | Bấm ảnh nhỏ / ‹ › / phím ← → | đổi ảnh to, đếm đổi theo; qua ảnh cuối quay về đầu |
| 3 | Bấm vào ảnh to | phóng toàn màn (như bấm ảnh nhỏ trong bảng) |
| 4 | Mã rập chưa có ảnh | nút 🖼️ Xem mờ, rê chuột: "Chưa có ảnh" |

## §127. v11.51 — Giờ trên cảnh báo cháy lệch +7 giờ (Telegram "16:37" khi camera 09:37) — Date của mssql là UTC

> Nguyen 24/12/2026 (ảnh Telegram + đồng hồ máy chủ 9:44): *"tin nhắn báo sai giờ. camera 9h37 tin nhắn báo 16h37"*

**Nguyên nhân**: `CanhBaoChay.ThoiGianPhatHien` = `SYSDATETIME()` (giờ máy, 09:37). Mã lấy `OUTPUT INSERTED.ThoiGianPhatHien` rồi đưa Date đó vào
caption Telegram / Zalo / push / popup. Thư viện `mssql` **đọc DATETIME2 như giờ UTC** (`useUTC` mặc định) ⇒ Date "09:37Z" ⇒ in theo giờ Việt Nam
thành 16:37. Ảnh thì đúng vì luồng phụ ghi giờ bằng `new Date()` của Node. Lịch sử PCCC đúng vì route `CONVERT(varchar(19), …, 120)` (đúng
quy ước §5 "DATETIME2 trả Date, không phải chuỗi"). Cùng lỗi ở Kiểm vải: `batDau: ins.BatDau` ⇒ `viTriMet` âm 7 giờ đầu, chữ giờ ở màn Kiểm trực
tiếp hiện UTC.

**Sửa** (không đổi `db.js` — bật `useUTC:false` là đổi nghĩa mọi Date trong cả phần mềm, §0.1):
1. `pcccGiamSat.js` + `routes/pccc.js` (/alert): `ThoiGianPhatHien: new Date()` (cùng máy với SQL Server ⇒ cùng giờ), không dùng Date của mssql.
   Một chỗ sửa chữa cả Telegram, Zalo, Web Push, popup (popup dùng `fmtDateTime(new Date(iso))` ⇒ về giờ máy).
2. `kiemVaiGiamSat.js`: `batDau: new Date()`. `module.kiemvai.js`: `gioNgan` gặp chuỗi ISO có `Z` thì đổi về giờ máy, chuỗi SQL CONVERT thì cắt như cũ.
3. Bộ kiểm: `kiem_pccc` mục 16 (hai file không còn `ins.ThoiGianPhatHien`, `dauThoiGian` chạy thật ra "09:37:45 24/12/2026"); `kiem_kiem_vai` mục 8b
   (`gioNgan` chạy thật: ISO Z ⇒ giờ máy, chuỗi SQL ⇒ cắt). 20 bộ kiểm 0 lỗi. `?v=11.51` cho module.kiemvai.js.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (tự restart) → 📨 Gửi thử ở Kênh báo hoặc đợi cảnh báo kế: giờ trên Telegram = giờ máy.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Cảnh báo cháy lúc 09:37 | Telegram/Zalo "Lúc: 09:37:xx 24/12/2026"; popup cùng giờ; ảnh cùng giờ |
| 2 | Kiểm vải, bắt đầu phiên lúc 09:40 | "bắt đầu 12-24 09:40:xx"; lỗi đầu tiên "≈ 0,x m" (không âm) |

**Bài học (ghi bộ nhớ)**: Date đọc từ cột DATETIME2 qua mssql **không được đưa vào chữ** (caption, log, tính hiệu thời gian); hoặc `CONVERT` ngay
trong SQL, hoặc dùng `new Date()` của Node khi SQL vừa ghi `SYSDATETIME()`.

## §128. v11.52 — Zalo bán hàng: nút **📊 Doanh số** — dựng ảnh doanh số của khách từ ĐÚNG bảng Phân bổ khách VIP, gửi vào hội thoại

> Nguyen 24/12/2026: *"zalo bán hàng thêm nút gửi doanh số bán hàng lấy ở dữ liệu bảng phân bổ khách vip. chụp ảnh gửi cho khách"*

**Phân tích** (`grep` trước khi viết): đã có (1) `guiAnhTuHtml()` ở `module.zalo.js` — dựng ảnh từ HTML (tiêu đề công ty + html2canvas)
rồi gửi tệp vào hội thoại (đang dùng cho ảnh phiếu bán hàng / phiếu nhập lại); (2) `/api/phanbovip/bang` tính cả bảng (mốc, trừ trả lại,
bỏ phiếu sale, kỳ); (3) hội thoại đã gắn khách (`ht.KhachHangID`, `khachCuaThread`). Thiếu đúng một thứ: lấy **một dòng** của bảng cho một
khách — và luật §0.2 cấm viết câu SQL thứ hai.

**Sản phẩm**:
1. `routes/phanbovip.js`: phần tính của `/bang` tách thành `tinhBangKy(pool, tu, den, themKhach, cfgSan)`; `/bang` gọi lại y nguyên.
   Route mới **`GET /api/phanbovip/doanhso/:khachId?kyTu=YYYY-MM&kyDen=YYYY-MM`** — quyền của người dùng Zalo bán hàng (`KHOHANG/zalo`),
   chỉ trả dòng của khách đó (không lộ cả bảng). Kỳ: tháng gửi lên > kỳ đã lưu trong cấu hình > đầu năm → tháng này. Khách không nằm
   trong "Khách áp dụng" vẫn tính được (thêm tạm vào rows, `trongDanhSach=false`); khách có trong danh sách thì gom phiếu theo tên của
   cấu hình (tên trên phiếu). Khách không có trong danh mục ⇒ 404.
2. `utils/phanBoKhachVip.js`: `thangSangNgay(kyTu, kyDen)` bản máy chủ (màn Zalo gửi THÁNG, không chép phép đổi tháng → ngày). Giả định
   nói rõ: hàm này là bản thứ hai của `thangSangNgay` ở `module.phanbovip.js` (một ở trình duyệt, một ở máy chủ — không thể dùng chung
   một file); bộ kiểm chạy thật cả hai với cùng số mong đợi.
3. `module.zalo.js` (`?v=11.52` hai trang): đầu khung chat thêm nút **📊 Doanh số** cạnh 🧾 Đơn (mờ khi hội thoại chưa gắn khách). Bấm ⇒
   hộp **xem trước** ảnh + chọn lại kỳ (từ tháng / đến tháng, "Tính lại") + cảnh báo nếu khách ngoài danh sách áp dụng ⇒ **🖼️ Gửi ảnh
   doanh số qua Zalo** đi đúng đường `guiAnhTuHtml` (tiêu đề công ty, PNG, kèm một dòng chữ "Doanh số bán hàng kỳ 1/2026 → 12/2026:
   2.000.000.000 đ — đạt 9 Khách hàng VIP"). Ảnh gồm: tiêu đề, kỳ, tên khách, Số phiếu, Doanh số (đã trừ CK shop), Hàng trả lại, **DOANH SỐ
   TÍNH MỐC**; khối chương trình (mốc theo `cfg.muc`, "Đạt: 9 suất VIP · còn dư 20tr", "Còn thiếu 110tr để thêm 1 suất thân thiết");
   dòng "Không tính N phiếu hàng sale"; "Số liệu tính đến hết ngày …". Khách ngoài danh sách: chỉ doanh số thuần, không khối mốc.
   Không in CK NPP / DT trước VAT (số đối chiếu nội bộ).
4. Bộ kiểm `kiem_phan_bo_vip.js` mục 6: chạy thật `thangSangNgay` máy chủ, cắt `htmlDoanhSo` chạy thật với 3 kịch bản (đạt 9 VIP; ngoài
   danh sách; chưa đạt), route đi qua `tinhBangKy`, vẫn đúng 2 `SUM(TongTienHang)`, quyền, `?v=`. `kiem_zalo_ca_nhan.js` giữ nguyên 267/5
   (5 đỏ có từ trước). 20 bộ kiểm 0 lỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (tự restart) → Ctrl+F5 → Zalo bán hàng › mở hội thoại đã gắn khách › **📊 Doanh số**. Không migration.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Hội thoại chưa gắn khách | nút 📊 mờ, rê chuột "Gắn khách cho hội thoại trước" |
| 2 | Khách có trong Khách áp dụng, bấm 📊 | hộp xem trước: số phiếu / doanh số / trả lại / DOANH SỐ TÍNH MỐC **bằng đúng dòng** của khách ở tab Phân bổ khách VIP (cùng kỳ đã lưu) |
| 3 | Đổi "Từ tháng / Đến tháng" → Tính lại | số đổi theo kỳ; tháng đầu > tháng cuối ⇒ báo lỗi, không gọi |
| 4 | 🖼️ Gửi ảnh doanh số qua Zalo | ảnh PNG có tiêu đề công ty hiện trong hội thoại, điện thoại khách nhận được; chữ kèm "Doanh số bán hàng kỳ …" |
| 5 | Khách không có trong Khách áp dụng | dòng vàng cảnh báo trong hộp; ảnh chỉ có doanh số thuần, không khối mốc |
| 6 | Máy không ra Internet | báo "Không tải được thư viện dựng ảnh (html2canvas)" — như ảnh phiếu bán hàng |

**Giả định để Nguyen bác**: (a) gửi cho khách cả phần chia mốc (đạt mấy suất VIP/thân thiết, còn dư, còn thiếu) — nếu chỉ muốn số doanh
số thì nói, một dòng cấu hình là tắt được khối đó; (b) không gửi CK NPP / DT trước VAT; (c) kỳ mặc định = kỳ đã lưu ở tab Phân bổ.

## §129. v11.53 — Zalo bán hàng, phần đặt hàng: **bỏ tin nhắn xác nhận**, lập phiếu xong **tự gửi ảnh phiếu**; nút đổi thành "Lên phiếu bán hàng"

> Nguyen 24/12/2026: *"zalo bán hàng phần đặt hàng nhắn tin xác nhận bỏ đi ko cần, chỉ gửi ảnh phiếu bán hàng khi lập phiếu"* ·
> *"phần kết thúc đơn đặt chuyển sang lên phiếu"*

**Trước (v10.36)**: "Gửi sang đơn đặt của khách" ⇒ lên đơn ⇒ mở hộp soạn chữ "Em xác nhận đơn đặt… anh/chị kiểm tra giúp em" (lấy từ
`/dondat/tomtat`) ⇒ sale bấm Gửi. "Kết thúc đơn đặt → lên phiếu bán hàng" ⇒ lưu phiếu ⇒ hộp soạn chữ "Em đã lập phiếu… Em cảm ơn ạ"
kèm ô tích "Gửi kèm ảnh phiếu".

**Nay (`module.zalo.js`, `?v=11.53` hai trang)**:
1. Lên đơn xong: chỉ toast "Đã lên đơn đặt cho … — hàng được giữ", **không nhắn gì cho khách**.
2. Nút đổi tên **🧾 Lên phiếu bán hàng** (vẫn mở đúng phiếu có sẵn qua `ModuleKhoHang.moPhieuTuDon`, không luồng ghi thứ hai).
3. Lưu phiếu xong ⇒ **tự gửi ảnh phiếu** vào hội thoại đang mở bằng đúng đường của nút 🖼️ ở #SốPhiếu (`guiAnhPhieu` → `guiAnhTuHtml`
   → `guiTepLenHoiThoai`; ảnh có tiêu đề công ty, chữ kèm "Phiếu bán hàng số … — tổng … đ"). Không hộp soạn, không ô tích.
   Ba trường hợp không gửi được thì phiếu **vẫn đã lưu**, toast nói rõ cách gửi tay (gõ `#SốPhiếu` trong chat ⇒ 🖼️ Gửi ảnh phiếu):
   đã chuyển hội thoại trong lúc lập phiếu; máy chủ bản cũ không trả mã phiếu; dựng/gửi ảnh lỗi (không tải được html2canvas, Zalo từ chối).
4. Hàm `soanVaGui` và ô `zlKemAnh` xoá khỏi mã. Route `/dondat/tomtat` ở máy chủ **giữ nguyên** (không sửa backend): trình duyệt còn
   cache `module.zalo.js` cũ vẫn chạy được (§0.1-4). Không migration, không restart (chỉ file tĩnh — `.bat` vẫn restart như thường).

**Bộ kiểm** `kiem_zalo_ca_nhan.js`: phép kiểm v10.36 "tin chốt đơn dùng từ /dondat/tomtat, sale xem lại rồi mới gửi" **đảo ngược** (§5):
mã JS (đã bỏ comment) không còn gọi route tóm tắt, không còn hàm soạn chữ / ô tích / hai câu chữ cũ; callback gọi thẳng
`guiAnhPhieu(kq.phieuBHID).catch(`; có hai chốt chặn; nút mang chữ mới; route máy chủ còn. Kết quả 271 đạt / 5 sai (5 sai có từ trước,
không thuộc bản này). 20 bộ kiểm 0 lỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` → Ctrl+F5.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Gom đơn → 📤 Gửi sang đơn đặt của khách | toast "Đã lên đơn đặt…", đơn sang "Đơn chờ xuất", **không** hiện hộp soạn tin, khách không nhận tin |
| 2 | 🧾 Lên phiếu bán hàng → lưu phiếu | hội thoại hiện ảnh phiếu (tiêu đề công ty + bảng hàng), điện thoại khách nhận ảnh; không hộp soạn chữ |
| 3 | Mở phiếu rồi đổi sang hội thoại khác trước khi lưu | phiếu lưu bình thường; toast đỏ "đã chuyển hội thoại — không tự gửi ảnh… gõ #SốPhiếu" |
| 4 | Gõ `#SốPhiếu` trong chat → 🖼️ Gửi ảnh phiếu | vẫn gửi được tay như trước |

**Giả định để Nguyen bác**: ảnh gửi **ngay** sau khi lưu phiếu, không hỏi lại (lưu phiếu đã là hành động chủ ý). Chữ kèm ảnh vẫn là một
dòng "Phiếu bán hàng số … — tổng … đ" như nút 🖼️ cũ; muốn bỏ luôn dòng đó thì nói.

## §130. v11.54 — PCCC **học báo giả theo HÌNH** (không theo chỗ) + **AI xác minh** ảnh trước khi báo — migration_v941

> Nguyen 24/12/2026 (sau ảnh Lịch sử: 3 báo giả 66–74 %, 1 cháy thật 68 %, ghi chú "Áo mầu đỏ"): *"pccc có cơ chế học để loại giả dần không"*
> → *"PCCC A+C nhớ báo giả nhưng chỉ theo hình ảnh, ko theo chỗ vì có thể di chuyển nhiều chỗ, ảnh gửi AI để xác minh chính xác"*

**Trước**: bấm 🚫 Báo giả chỉ ghi CSDL; luồng phát hiện không đọc lại. Ba bộ lọc đều tĩnh (ngưỡng theo camera, vùng loại trừ vẽ tay,
khung liên tiếp + cooldown). Độ tin cậy không tách được giả/thật (giả 66–74 %, thật 68 %).

**Nay — hai lớp, cùng một luật an toàn "chỉ HẠ CẤP"**:
- **A. Nhớ báo giả theo hình** (`utils/pcccHocGia.js`): mỗi cảnh báo luồng phụ ghi thêm **ảnh gốc** `goc_*.jpg` (chưa vẽ khung) và **mã băm
  aHash 64 bit của VÙNG phát hiện** trên ảnh gốc (dùng lại `kiemVaiPhanTich.thuNho/aHash/hamming`, §0.2). **Mẫu** = chính dòng
  `CanhBaoChay` mà NGƯỜI bấm 🚫 Báo giả (có `AnhHash`, `BoMau = 0`, xác nhận trong N ngày) — không bảng mới. Luồng chính đẩy mẫu sang
  luồng phụ cùng nhịp 5 phút với camera và **ngay** khi có người xác nhận / lưu cấu hình. Phát hiện mới có hash khác ≤ N bit (mặc định
  10/64) so với một mẫu bất kỳ — **không xét camera, không xét vị trí** — ⇒ `TuLoc = "Giống báo giả #12 (khác 6/64 bit)"`.
  Bấm ✅ Cháy thật trên dòng bị tự lọc ⇒ mẫu #12 **bị bỏ** (`BoMau = 1`), nạp lại ngay. Dòng máy tự lọc **không** tự thành mẫu
  (chỉ dòng người xác nhận) — máy không tự củng cố cái sai.
- **C. AI xác minh** (`utils/pcccAI.js`): chưa khớp mẫu và AI bật ⇒ gửi **ảnh gốc** + vùng (%) cho Gemini/ChatGPT (lớp nối
  `aiAudit/nhaCungCap.goi` có ảnh; nhà/khoá/model lấy từ AI rà soát qua hàm mới `aiAudit/cauHinh.nhaVaModel` — Kiểm vải v11.48 đổi sang
  dùng chung). AI trả JSON `{coChay, coKhoi, tinCay, lyDo}`. **Chỉ hạ cấp khi KHÔNG lửa, KHÔNG khói và chắc ≥ 0,7** ⇒ `TuLoc = "AI: không
  thấy lửa/khói (0.92) — áo đỏ trên bàn"`. 🔴 **Fail-open**: AI lỗi / hết giờ (mặc định 15 s) / chưa khoá / JSON hỏng / không chắc / có
  khói ⇒ **báo to như không có AI**. AI nói CÓ cháy ⇒ kết luận AI đi kèm popup, Telegram, Zalo (`🤖 AI: có lửa (0.9) — …`).
- **Hạ cấp** = vẫn ghi `CanhBaoChay` (cột `TuLoc`, `TuLocTheoId`, `AIKetLuan`), SSE nhẹ `pccc_tu_loc` ⇒ toast cho ai có mục PCCC;
  **không** popup đỏ, còi, push, Telegram, Zalo, gọi điện. Lịch sử: badge **Tự lọc** + lý do, lọc "Tự lọc (máy hạ cấp)", link **ảnh gốc**,
  nút **🤖 Hỏi AI** (thử AI với chính ảnh báo giả cũ — chỉ ghi kết luận, không đổi trạng thái), "(mẫu đã bỏ)", "máy đã lọc nhầm".
  `/alerts/moi` không kéo dòng tự lọc lên popup cho người vào muộn.
- **Một chỗ ghi**: `pcccGiamSat.ghiCanhBao` + `phatSauKhiGhi` dùng cho cả luồng phụ lẫn webhook `POST /api/pccc/alert` (worker Python
  ngoài — route không còn INSERT riêng). Thiếu cột v941 ⇒ ghi như cũ, không học, không AI, màn Kênh báo nói rõ (§0.1-3).
- **Cấu hình** (Kênh báo › 🧠 Học báo giả & AI xác minh, lưu trong CauHinh PCCC `hoc` / `ai`): bật nhớ, độ giống tối đa (bit), nhớ bao nhiêu
  ngày (30); bật AI, AI phải chắc từ (0,7), chờ tối đa (15 s), model riêng. **Mặc định bật cả hai** (Nguyen đã chấp nhận ảnh đi ra
  Google/OpenAI; chưa có khoá thì AI tự bỏ qua). Dòng trạng thái giám sát: "nhớ N mẫu báo giả · AI xác minh".
- **migration_v941.sql**: 7 cột `CanhBaoChay` (AnhHash, Hop, AnhGoc, TuLoc, TuLocTheoId, AIKetLuan, BoMau), gác COL_LENGTH, chỉ `--`;
  đã gộp vào `CAI_DAT_DAY_DU.sql` (173 mục); `kiem_cot_migration` biết v941. Không cần restart: giám sát dò cột ở cảnh báo kế tiếp.

**Bộ kiểm** `kiem_pccc.js` mục 17 (chạy thật): `soKhop`/`chuanHash`/`hopTyLe`; **chứng minh "theo hình, không theo chỗ"** bằng sharp — cùng một
vật ở hai chỗ khác nhau ⇒ hash khác ≤ 4 bit, vật khác ở cùng chỗ ⇒ khác > 10 bit; `phanTichJson`/`quyetDinh` (không chắc 0,6 hay có khói ⇒
không hạ cấp); `xacMinh` với nhaCungCap giả (gọi đúng tham số, model riêng thắng, lỗi ⇒ ném, treo ⇒ hết giờ 1 s ⇒ ném, chữ không JSON ⇒ ném);
cấu hình kẹp; worker/giamSat/route/thông báo/màn hình/migration/.bat/?v=. Ba phép kiểm cũ đổi theo (§5): 202 qua `gs.phatSauKhiGhi`,
giờ = `luc`, Lưu gửi `goi, hoc, ai`. Vấp trong phiên: (1) bộ kiểm đoán sai `ff…00` chỉ cách `ff…ff` 8 bit (≤ 10 ⇒ khớp) — sửa dữ liệu thử;
(2) `setTimeout(...).unref()` trong hẹn giờ AI làm Node **thoát giữa chừng** khi không còn việc khác (bộ kiểm) — bỏ unref, luôn clearTimeout.
Kết quả 20 bộ kiểm 0 lỗi; `kiem_ai_audit` vẫn 6 đỏ cũ.

**Nguyen làm**:
1. `COPY_LEN_MAY_CHU.bat` (20 file, tự restart).
2. Trên máy chủ: `sqlcmd -S . -E -d QLNoiBo -i database\migration_v941.sql` (hoặc chạy `CAI_DAT_DAY_DU.sql` khi cài mới). Không cần restart.
3. Khoá AI: đã có ở Báo cáo › AI rà soát (hoặc `GEMINI_API_KEY`/`OPENAI_API_KEY` trong `.env`) thì AI chạy ngay; Kênh báo hiện "Khoá AI: ● có".
4. Thử ngay với dữ liệu cũ: PCCC › Lịch sử › dòng #1/#2 (áo đỏ) › **🤖 Hỏi AI** → đọc kết luận. Bấm 🚫 Báo giả trên các dòng mới (có hash) để
   máy bắt đầu nhớ (3 báo giả cũ chưa có hash — chưa thành mẫu).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Chạy migration xong, mở Kênh báo | mục 🧠 hiện "Đang nhớ 0 mẫu", "Khoá AI: ● có (gemini · model)"; không còn dòng đỏ nhắc migration |
| 2 | Cảnh báo mới (áo đỏ) lần đầu | AI xem: nói không ⇒ toast "🛈 Tự lọc cảnh báo #n — Kênh 2: AI: không thấy lửa/khói (0.9) — áo đỏ…", **không** popup/còi/Telegram/gọi; Lịch sử badge Tự lọc |
| 3 | Dòng tự lọc đó bấm 🚫 Báo giả; áo đỏ ấy lại xuất hiện ở **bàn khác / camera khác** | Lịch sử "Giống báo giả #n (khác ≤10/64 bit)" — không gọi AI, không báo to; Kênh báo "Đang nhớ 1 mẫu" |
| 4 | Dòng bị tự lọc theo mẫu bấm ✅ Cháy thật | dòng mẫu hiện "(mẫu đã bỏ)"; cảnh báo sau cùng hình **báo to** lại |
| 5 | Tắt mạng Internet rồi tạo cảnh báo | AI hết giờ (15 s) ⇒ vẫn popup + Telegram + gọi; Lịch sử không có 🤖 |
| 6 | Cháy thật (đốt giấy trước camera) | AI nói có lửa ⇒ báo to, popup/Telegram có dòng "🤖 AI: có lửa (0.9) — …" |
| 7 | Gửi thử Telegram + Zalo ở Kênh báo | như cũ (không qua AI) |

**Giả định để Nguyen bác**: (a) mặc định bật cả hai lớp; (b) độ giống 10/64 bit — hay bỏ sót thì giảm xuống 6–8, hay lọt giả thì tăng 12–14;
(c) hạ cấp vẫn ghi lịch sử + toast, không tắt hẳn; (d) cooldown 60 s/camera vẫn áp dụng sau một cảnh báo bị tự lọc (cháy thật nổ ngay sau
một cái áo đỏ cùng camera có thể chậm tối đa 60 s) — muốn rút ngắn thì nói; (e) ảnh gốc `goc_*.jpg` giữ cùng chỗ ảnh có khung (ổ đĩa thêm
~100–300 KB mỗi cảnh báo, §6) — là dữ liệu để sau này huấn luyện lại model (D) nếu anh muốn.

## §131. v11.55 — YOLO (PCCC + Kiểm vải) nhận model có **đầu vào chữ nhật cố định**; chỉ đường tải hai model lỗi vải công khai

> Nguyen 24/12/2026: *"tôi đã tải về tạo đường dẫn như nào"* + ảnh hai thư mục `Fabric-main`, `industrial-visual-inspection-platform-main`.

**Phân tích**: hai thư mục anh tải là **mã nguồn** (main.py, README, configs…), **không có file model**. Trọng số nằm trên Hugging Face:
| Nguồn | File | Lớp | Đầu vào | Dùng được ngay? |
|---|---|---|---|---|
| `Umaar49/fabric-defect-yolov8` | `best.pt` 6,25 MB | Hole, Stain, Broken Needle, Thread, Yarn Short (5 lớp — đều ánh xạ được: Lỗ / Bẩn / Rút sợi) | 640×640 | **phải xuất .onnx** bằng ultralytics (cần Python) |
| `bola23/visioninspect-fabric-defects` | `yolov8n.onnx` 12,7 MB (còn `unet.onnx` 97 MB — không dùng) | 1 lớp `defect` ⇒ dự án ghi "Khác" | **512×640 cố định** (TSFabrics, ảnh xám 800×640) | .onnx sẵn, nhưng mã v11.48 ép 640×640 ⇒ onnxruntime từ chối |

**Sản phẩm** (`utils/pcccYolo.js` — dùng chung PCCC + Kiểm vải, §0.1 đã liệt kê hai nơi gọi): `napModel` đọc kích thước đầu vào cố định
từ `inputMetadata[0].shape` (hoặc `dimensions` bản cũ) ⇒ `kichVao {w,h}`; `tienXuLy(buf, kich, kichCao)` letterbox vào khung **chữ nhật**
(hàm thuần `tinhLetterbox` — vuông thì y hệt công thức cũ, PCCC không đổi hành vi); `suyLuan` dựng tensor `[1,3,H,W]` theo model. Số lớp
đọc từ `shape` lẫn `dimensions`. Bộ kiểm mục 18 chạy thật: letterbox 800×640→640×512 không lề, 1920×1080→640×512 lề 76, hộp trả về đúng
ảnh gốc; vuông 640 đúng số cũ (lề 140).

**Nguyen làm** (chọn một hoặc cả hai, thử cái có sẵn .onnx trước):
1. Tạo thư mục trên máy chủ: `D:\QLSX\services\kiemvai\models\` (không nằm trong repo, không chép bằng .bat — file nhị phân).
2. **Cách nhanh (bola23, không cần Python)**: tải `https://huggingface.co/bola23/visioninspect-fabric-defects/resolve/main/yolov8n.onnx`
   → đổi tên `vai_loi_bola23.onnx`, đặt vào thư mục trên.
3. **Cách có tên lỗi (Umaar49)**: tải `https://huggingface.co/Umaar49/fabric-defect-yolov8/resolve/main/best.pt`, trên máy có Python:
   `pip install ultralytics` rồi `yolo export model=best.pt format=onnx opset=12 imgsz=640` ⇒ `best.onnx` → đổi tên `vai_loi_umaar.onnx`, đặt
   vào thư mục trên.
4. Bấm `COPY_LEN_MAY_CHU.bat` (v11.55: pcccYolo.js). Kho vải › Kiểm vải › **Cấu hình & AI** › mục "Model YOLO lỗi vải" › ô Đường dẫn gõ
   `services/kiemvai/models/vai_loi_bola23.onnx` (tương đối từ `D:\QLSX`, hoặc đường dẫn đầy đủ) → 💾 Lưu → ô bên cạnh phải hiện **● có file**.
5. Model chỉ nạp **lúc bắt đầu phiên**: ▶ Bắt đầu kiểm một cây (phiên đang chạy thì ⏹ Dừng rồi bắt đầu lại). Dòng trạng thái phải ghi
   `YOLO vai_loi_bola23.onnx · lớp: defect` (Umaar: `hole, stain, broken needle, thread, yarn short`). Hiện `lớp: lop0…` là file .onnx
   không nhúng tên lớp — xuất lại bằng ultralytics.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Lưu đường dẫn | "● có file"; sai đường dẫn ⇒ "● không thấy file trên máy chủ" |
| 2 | Bắt đầu phiên với model bola23 | trạng thái "YOLO … · lớp: defect", không còn lỗi "Got invalid dimensions / expected 512" trong `pm2 logs` |
| 3 | Đưa vải có vết bẩn/lỗ qua camera | lỗi hiện với loại "Khác" (bola23) hoặc "Bẩn"/"Lỗ" (Umaar), ảnh có khung |
| 4 | PCCC vẫn chạy | Camera tab "● Đang giám sát (model fire_smoke.onnx · lớp: smoke, fire)" — không đổi |

**Giả định / rủi ro nói thẳng**: cả hai model **chưa ai kiểm chất lượng trên vải của xưởng** (bola23 học trên ảnh xám 800×640, camera màu có thể
kém hơn; 1 lớp nên không phân biệt loại lỗi). `inputMetadata` của onnxruntime-node **chưa thử trên máy chủ** — nếu không đọc được, mã lùi về
vuông 640 như cũ (model Umaar vẫn chạy; bola23 sẽ báo lỗi kích thước trong log ⇒ nói tôi, tôi thêm ô khai kích thước tay).

## §132. v11.56 — `kiem_cot_migration.js` sập trên máy chủ ("reading '1'") vì **thiếu một dấu phẩy** ⇒ .bat tưởng thiếu cột, không restart

> Nguyen 24/12/2026, ảnh màn hình .bat v11.55: *Buoc 4a … "Cannot read properties of undefined (reading '1')" … [LOI] THIEU COT tren CSDL - DUNG LAI, KHONG restart.*

**Nguyên nhân** (lỗi của tôi từ bản gộp 0198f81, nay mới lộ): dòng `PhieuChiLaiID` trong mảng `CAN_CO` **thiếu dấu phẩy cuối**. JavaScript không
báo lỗi cú pháp: hai mảng kề nhau `[...]` xuống dòng `[...]` được hiểu là **phép lấy chỉ số** (toán tử phẩy ⇒ `mảng['chuỗi cuối']`) ⇒ phần tử
thành `undefined`, dòng `CameraPCCC.RtspUrl` bị "nuốt" ⇒ `c[1]` sập. `.bat` chỉ nhìn mã thoát ≠ 0 nên in "THIẾU CỘT" và dừng, lại gợi ý
cứng `migration_v931.sql` (chuỗi cũ). Cột trên CSDL thật ra **đủ**.

**Sửa**:
1. `kiem_cot_migration.js`: thêm dấu phẩy; **tự gác hình dạng danh sách** trước khi nối CSDL (dòng nào không phải mảng 4 chuỗi ⇒ nói thẳng "lỗi
   của chính file này, thiếu dấu phẩy dòng trước", thoát **mã 2**); sập giữa chừng cũng thoát mã 2 — **khác mã 1 = thiếu cột thật**.
2. `.bat` Buoc 4a: mã 2 ⇒ `[CANH BAO] bo kiem cot bi LOI … van restart` (file đã chép xong, không restart là máy chủ chạy nửa cũ nửa mới —
   tệ hơn) rồi `goto RESTART`; mã 1 ⇒ dừng như cũ, gợi ý đổi thành "chạy đúng file ghi ở đầu mỗi dòng đỏ" (bỏ chuỗi cứng v931).
3. `kiem_pccc.js` mục 19 **chạy thật** mảng `CAN_CO` (29 dòng, dòng nào cũng 4 chuỗi, có `CameraPCCC.RtspUrl` và `CanhBaoChay.AnhHash`) +
   kiểm `.bat` có nhánh mã 2 / nhãn `:RESTART` / hết chuỗi cứng v931.

**Bài học (ghi bộ nhớ)**: mảng chữ nhiều dòng trong JS — thiếu dấu phẩy giữa hai `[...]` **không phải lỗi cú pháp**; `node --check` im lặng.
Danh sách nào bộ kiểm/bat đọc thì phải **chạy thật** (eval) trong bộ kiểm, đừng chỉ grep chuỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (2 file + docs; lần này Buoc 4a phải in dấu ✓ từng cột rồi restart). v11.55 đã chép xong từ lần trước
(pcccYolo.js — Kiểm vải nạp lại ở phiên mới, không cần restart) nhưng cứ để .bat restart cho sạch.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Bấm .bat | Buoc 4a liệt kê 29 dòng ✓ (kể cả `migration_v941 … CanhBaoChay.AnhHash` nếu đã chạy v941), rồi Buoc 4b restart |
| 2 | Chưa chạy migration_v941 | hai dòng ❌ `CanhBaoChay.AnhHash / BoMau` ⇒ dừng, không restart — đúng luật |

**Cùng bản (Nguyen 24/12: "file bat chỉ restart qlnoibo thôi, đang restart all")**: `.bat` đổi `pm2 restart all` ⇒ `pm2 restart qlnoibo` (4 chỗ) — pm2 trên máy chủ còn app `qltuyendung` (cổng 3001), không được kéo theo. 15 câu gợi ý "pm2 restart all" trong mã nguồn (PCCC, mã rập, khoản vay…) vẫn còn — chưa sửa, chỉ là chữ hướng dẫn.

## §133. v11.57 — mọi câu gợi ý "pm2 restart all" trong mã nguồn đổi thành "pm2 restart qlnoibo"

> Nguyen 24/12/2026: *"file bat chỉ restart qlnoibo thôi, đang restart all"* → *"ok sửa"* (sau khi .bat đã đổi ở v11.56).

pm2 trên máy chủ còn app `qltuyendung` (cổng 3001, bộ nhớ qltuyendung-du-an). Mọi dòng chữ bảo người dùng gõ `pm2 restart all` (18 chỗ, 13 file:
routes khoanvay / marap / pccc / phanbovip / qlsx, server.js, chotLuong, pcccGiamSat, zaloCaNhan, module.aiaudit / marap / pccc / qlsx) đổi thành
`pm2 restart qlnoibo` — thay chuỗi thuần, không đổi logic. Bốn module frontend bị đụng bump `?v=11.57` ở cả hai trang (các bộ kiểm chỉ đòi
`?v=` ≥ mốc cũ nên vẫn xanh). `docs/` giữ nguyên (lịch sử). Hai bộ kiểm cũ `kiem_cat_o_nha`, `kiem_tu_nap_gia_von` đỏ **từ trước** (đã đối chiếu
trên bản HEAD bằng worktree tạm) — không thuộc vòng 20 bộ kiểm, không liên quan bản này.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (16 file) → Ctrl+F5. Không migration.

## §134. v11.58 — Phân hệ **Sổ quỹ** (phiếu thu, phiếu chi, sổ quỹ, khoản vay tách khỏi Công nợ) + **Chuyển quỹ nội bộ nằm trong hai form**

> Nguyen 25/12/2026: *"thêm phân hệ Sổ Quỹ chuyển chức năng phiếu thu, phiếu chi, sổ quỹ, khoản vay ngân hàng trong quản lý công nợ sang.
> phần chuyển nội quỹ nội bộ không làm chức năng riêng mà làm cả 2 trong phiếu thu và phiếu chi. phiếu thu chỗ loại đối tượng thêm chuyển quỹ
> nội bộ. phiếu chi chỗ lựa chọn chi cho thêm chuyển quỹ nội bộ"* · *"chuyển quỹ nội bộ đã có trong phiếu thu nhưng là nằm riêng"*

**Phân tích** (`grep` trước khi viết): chuyển quỹ nội bộ **đã có** từ v7.95 — nút "🔄 Chuyển quỹ nội bộ" + hộp riêng trong tab Phiếu thu, gọi
`POST /api/congno/chuyenquy` (backend sinh **cặp** phiếu chi + phiếu thu buộc nhau bằng PhieuChiKemID/PhieuThuKemID, `LaChuyenQuy = 1`, chặn cùng
quỹ, kiểm tài khoản thật). Phần việc là: (1) đổi chỗ chức năng + quyền; (2) đưa lựa chọn vào hai form, **giữ nguyên route** (§0.2).

**Sản phẩm**
1. **Phân hệ SOQUY** (`migration_v942.sql`): thêm `Modules` SOQUY "Sổ quỹ"; **sao chép quyền** nhóm (`Permissions`) và quyền riêng user
   (`UserPermissions`) từ CONGNO sang SOQUY (chỉ thêm dòng chưa có) — ai đang lập được phiếu thu/chi vẫn lập được, không phải cấp lại; **đổi
   ModuleCode** của 4 dòng `ChucNang` phieuthu/phieuchi/soquy/khoanvay sang SOQUY (giữ ChucNangID ⇒ quyền chi tiết theo nhóm/user đi theo).
   Chạy lại an toàn. Ma trận phân quyền tự hiện phân hệ mới (đọc từ bảng).
2. **Máy chủ**: 12 route phieuthu / chuyenquy / phieuchi / nhanvien / soquy trong `routes/congno.js` và 9 route `routes/khoanvay.js` gate bằng
   `SOQUY` (URL `/api/congno/...`, `/api/khoanvay` **không đổi** — Dashboard, Zalo, báo cáo đang gọi). `/export`, `/chungtu`, `/so-ke-toan`
   phục vụ cả hai phân hệ ⇒ middleware mới `requirePermissionAny(['CONGNO','SOQUY'])` (auth.js). **Đường lùi** (§0.1-4): `loadUserContext`
   thấy `Modules` chưa có SOQUY (chưa chạy v942) thì quyền SOQUY = quyền CONGNO — copy mã trước migration không làm kế toán mất phiếu thu/chi;
   đã có module thì không tự cấp (quản trị tách quyền thật).
3. **Màn hình**: `module.congno.js` phục vụ hai phân hệ (không tách file — in phiếu, sổ chi tiết, danh mục dùng chung): `getTabs()` còn 4 tab
   công nợ; `getTabsSoQuy()` = phiếu thu, phiếu chi, sổ quỹ, khoản vay; `render(el, user, tab, maPhanHe)` đọc quyền theo phân hệ đang mở;
   `window.ModuleSoQuy = ModuleCongNo.soQuy`. `app.js` thêm `{ code: 'SOQUY', label: 'Sổ quỹ', icon: '🏦' }` ngay trước Công nợ và lọc mục
   thiếu mod (cache cũ không sập menu). Dashboard thẻ quỹ lùi về `#SOQUY/soquy`.
4. **Chuyển quỹ nội bộ trong form** — bỏ nút/hộp riêng v7.95:
   - Phiếu thu › Loại đối tượng › **🔄 Chuyển quỹ nội bộ (tiền từ quỹ khác chuyển vào)**: hiện ô **TỪ quỹ (bị trừ)** (két / ngân hàng + số TK,
     mặc định ngân hàng — ca "rút tiền về két"); quỹ **nhận** = Hình thức + số TK của chính phiếu; ẩn khách/NCC/phiếu BH/tài khoản thu/tên
     (tên tự điền "Chuyển quỹ nội bộ" vì ô required); không cho "Chuyển thẳng".
   - Phiếu chi › Chi cho › **🔄 Chuyển quỹ nội bộ (chuyển sang quỹ khác của mình)**: hiện ô **ĐẾN quỹ (được cộng)** (mặc định két); quỹ
     **bị trừ** = Hình thức + số TK của phiếu; ẩn NCC/gia công/nhân viên/tên/tài khoản chi.
   - Cả hai gom tham số bằng hàm thuần `thamSoChuyenQuy(chung, nguồn, đích)` (chặn cùng quỹ, ngân hàng thiếu số TK, tiền ≤ 0) rồi `guiChuyenQuy`
     ⇒ `POST /chuyenquy` — **một đường ghi**, không POST /phieuthu hay /phieuchi. Sửa phiếu của cặp cũ: form tự chọn loại chuyển quỹ và
     chặn, chỉ đường "xoá phiếu thu của cặp rồi lập lại" (đúng luật v7.95, backend chặn lần nữa). Ô chọn quỹ (`oQuyHtml`/`ganDongBoQuy`)
     dùng chung hai form.
5. **Bộ kiểm** `kiem_so_quy_phan_he.js` (mới, vào vòng .bat): chạy thật `thamSoChuyenQuy` (ngân hàng→két, két→ngân hàng, cùng quỹ, thiếu số
   TK, tiền 0), chạy thật `getTabs`/`getTabsSoQuy`, 12 + 9 route gate SOQUY, phép kiểm ngược "không còn CONGNO cho 4 chức năng", route dùng
   chung nhận cả hai, đường lùi loadUserContext, option + ô + thứ tự tham số nguồn/đích ở từng form, một `apiPost('/chuyenquy')`, nút/hộp cũ
   biến mất về cú pháp, migration (sao chép quyền NOT EXISTS, UPDATE 4 dòng, MERGE), .bat, `?v=` ba file. `kiem_so_quy_tren_dashboard` đổi
   theo (§5). 21 bộ kiểm 0 lỗi; `kiem_zalo_ca_nhan` vẫn 5 đỏ cũ.

**Nguyen làm**
1. `COPY_LEN_MAY_CHU.bat` (14 file; bước 4a vẫn qua vì v942 không thêm cột).
2. Trên máy chủ: `sqlcmd -S . -E -d QLNoiBo -i D:\QLSX\database\migration_v942.sql` (**trước hoặc sau** bước 1 đều được nhờ đường lùi).
3. Mọi người **đăng xuất, đăng nhập lại** (quyền nạp lúc đăng nhập) → menu có 🏦 **Sổ quỹ** (Phiếu thu, Phiếu chi, Sổ quỹ, Khoản vay);
   Quản lý công nợ còn Công nợ KH / NCC / gia công / Điều chỉnh. Ctrl+F5.
4. Quản lý User › Ma trận phân quyền: dòng **Sổ quỹ** đã được sao chép y như Công nợ — muốn tách (kế toán quỹ không xem công nợ, hay ngược
   lại) thì bỏ tick ở đó.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Đăng nhập tài khoản nhóm có quyền Công nợ | menu có 🏦 Sổ quỹ với 4 tab; Công nợ còn 4 tab; không ai mất phiếu thu/chi |
| 2 | Sổ quỹ › Phiếu thu › Tạo › Loại đối tượng = Chuyển quỹ nội bộ, TỪ quỹ = ngân hàng X, Hình thức = Tiền mặt, 50 tr | toast "Đã lập cặp phiếu chuyển quỹ: PC… (trừ X) và PT… (cộng Quỹ tiền mặt)"; danh sách có PT gắn 🔄; sổ quỹ két +50, X −50 |
| 3 | Phiếu chi › Chi cho = Chuyển quỹ nội bộ, Hình thức = Tiền mặt, ĐẾN quỹ = ngân hàng Y | cặp PC (két) + PT (Y); không vào công nợ, không vào chi phí |
| 4 | Chọn TỪ = ĐẾN cùng quỹ / ngân hàng chưa chọn số TK / để "Chuyển thẳng" | báo lỗi ngay trên form, không gửi; "Chuyển thẳng" bị mờ |
| 5 | Sửa phiếu thu của cặp | form tự chọn "Chuyển quỹ nội bộ", bấm Lưu báo "xoá phiếu thu của cặp rồi lập lại" |
| 6 | Tab Phiếu thu | không còn nút "🔄 Chuyển quỹ nội bộ" riêng |
| 7 | Dashboard bấm thẻ quỹ | mở sổ quỹ chi tiết như cũ (cache cũ ⇒ lùi về #SOQUY/soquy) |
| 8 | Chưa chạy migration mà đã copy mã | phiếu thu/chi vẫn dùng được dưới menu Công nợ cũ? **Không** — tab đã sang Sổ quỹ nhưng menu Sổ quỹ chỉ hiện khi có module ⇒ phải chạy migration + đăng nhập lại (đường lùi chỉ giữ API sống cho Dashboard/Zalo) |

**Giả định để Nguyen bác**: (a) quyền SOQUY khởi đầu = bản sao CONGNO (không phải "ai cũng thấy"); (b) chuyển quỹ vẫn sinh **cặp** phiếu buộc
nhau như v7.95 và vẫn không sửa trực tiếp; (c) menu Sổ quỹ đứng ngay trước Quản lý công nợ; (d) URL API giữ nguyên `/api/congno/...`.

## §135. v11.59 — Zalo bán hàng › Gửi ảnh công nợ: chọn **từ ngày → đến ngày**, xem bảng trước, rồi mới **📸 Chụp ảnh gửi**

> Nguyen 25/12/2026: *"zalo bán hàng: gửi công nợ cho khách thêm chọn thời gian từ ngày đến ngày xong mới bấm chụp ảnh gửi"*

**Trước (v11.05)**: hộp chỉ có "Tính đến ngày", bấm gửi là chụp ngay (không thấy bảng trước). Máy chủ `soLieuCongNoKhach` gọi
`soChiTietKH(pool, ten, '', denNgay)` — không có từ ngày, `duDauKy` luôn 0.

**Nay**
1. **Máy chủ** (`routes/congno.js` `soLieuCongNoKhach`): nhận thêm `tuNgay` ⇒ `soChiTietKH(pool, ten, tuNgay, denNgay)` — cắt kỳ, dư đầu/cuối kỳ
   do `catTheoKy` (v8.87) làm, **một chỗ** cho màn Công nợ, sổ kế toán và ảnh Zalo (§0.2). Trả `tuNgay`, `duDauKy` thật, `duCuoiKy` = còn nợ
   đến ngày, và `conNo` nay đúng nghĩa = **còn nợ hôm nay** (trước đây trường này bị gán số đến ngày; `conNoDenNgay` giữ số đó). Route
   `/hoithoai/:tid/congno/du-lieu` chuyển `tuNgay` của query. `tu > den` ⇒ `catTheoKy` ném lỗi nhập liệu ⇒ 400.
2. **Bảng** (`module.congno.js` `bangCongNoHtml`): bản ảnh "đến ngày" (không có từ ngày) in **còn nợ đến ngày đó** (`duCuoiKy`), không in
   còn nợ hôm nay cạnh bảng đã cắt; không chọn ngày thì `duCuoiKy = conNo` nên màn hình không đổi. Có từ ngày ⇒ đúng khuôn v8.87: "Dư cuối
   kỳ … · Còn nợ hiện tại …", dòng **DƯ ĐẦU KỲ** dưới cùng, chú thích đọc luỹ kế từ dưới lên.
3. **Hộp gửi** (`module.zalo.js`): **Từ ngày** (trống = từ đầu) + **Đến ngày** (mặc định hôm nay, không quá hôm nay) + 👁️ Xem; **bảng xem trước**
   ngay trong hộp = đúng HTML sẽ chụp; đổi ngày là bảng tải lại và nút **📸 Chụp ảnh gửi** khoá tới khi có bảng mới (kết quả về muộn của kỳ
   cũ bị bỏ). Gửi dùng **đúng số liệu đang xem**, không lấy lại. Lời nhắn mặc định theo kỳ ("từ ngày … đến ngày …: dư đầu kỳ …, dư cuối kỳ …")
   hoặc đến ngày ("còn nợ …"). Tên file `SoCongNo_<khách>_<từ>_<đến>.png`. Nút ⬇️ Tải Excel giữ nguyên, **vẫn tính đến ngày** (không theo
   kỳ) và ghi rõ trên hộp — Excel chi tiết có 3 sheet, cắt theo kỳ là bản khác, chưa làm. `kyGuiCongNo` là hàm thuần (chặn từ > đến, đến
   sau hôm nay).
4. **Bộ kiểm** `kiem_zalo_ca_nhan.js`: phép kiểm v10.96 ghim URL `du-lieu?denNgay=` đổi theo (§5) thành `du-lieu?tuNgay=`; thêm khối v11.59:
   chạy thật `kyGuiCongNo`, máy chủ truyền `tuNgay` tới `soChiTietKH`, route chuyển query, hộp có hai ô ngày + bảng xem trước + nút khoá, onclick
   không `apiGet` lại, lời nhắn theo kỳ, không còn ô `zlCnNgay` cũ. Kết quả **5 đỏ cũ** không đổi. 21 bộ kiểm 0 lỗi. Trình duyệt (stub API):
   mở hộp ⇒ bảng tải với đến-ngày hôm nay, nút khoá rồi mở; chọn từ ngày ⇒ bảng có DƯ ĐẦU KỲ + "Dư cuối kỳ · Còn nợ hiện tại"; từ > đến ⇒
   báo lỗi, không gọi máy chủ; bấm chụp ⇒ `guiAnhTuHtml` nhận đúng HTML đang xem, tên file có hai mốc.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (8 file, có backend ⇒ restart) → Ctrl+F5 → Zalo bán hàng › hội thoại đã gắn khách › 💰 Nợ › link/nút gửi.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Mở hộp gửi công nợ | bảng sổ công nợ hiện ngay (đến hôm nay), nút 📸 sáng |
| 2 | Chọn Từ ngày 01/12 → Đến ngày 25/12 | bảng tải lại: chỉ chứng từ trong kỳ, dòng DƯ ĐẦU KỲ dưới cùng, "Dư cuối kỳ … · Còn nợ hiện tại …"; lời nhắn tự đổi |
| 3 | Từ ngày > Đến ngày | dòng đỏ trong khung bảng, nút 📸 khoá, không gọi máy chủ |
| 4 | 📸 Chụp ảnh gửi | ảnh vào hội thoại đúng như bảng đang xem; toast "dư cuối kỳ 25/12: … đ (n chứng từ)" |
| 5 | Màn Công nợ › Công nợ KH › sổ chi tiết (không chọn ngày) | "Còn nợ: …" vẫn như cũ (duCuoiKy = conNo) |

**Giả định để Nguyen bác**: (a) Excel tải về vẫn "đến ngày", chưa theo kỳ; (b) lời nhắn mặc định nêu dư đầu/cuối kỳ; (c) không có nút
"Xem" tách rời bước gửi — bảng tự tải khi đổi ngày, nút 👁️ chỉ để tải lại tay.

## §136. v11.60 — PCCC: (a) giờ ghi CSDL lệch −7 h từ v11.54 (lỗi của tôi) + script sửa dữ liệu; (b) gom các lần tự lọc trùng; (c) nút loại trừ vùng từ cảnh báo

> Nguyen 26/12/2026 (ảnh Lịch sử 471 cảnh báo, Kênh 2 mỗi phút một dòng "Tự lọc · giống báo giả #421 (khác 0/64 bit)"): *"một điểm này đã
> báo cháy giả rất nhiều lần nhưng vẫn cảnh báo"* · (ảnh phóng to: danh sách 06:20:16, chữ trên ảnh và camera 13:20:16) *"thời gian không khớp
> với thời gian camera"*

**(a) Giờ lệch −7 h — lỗi của v11.54.** `ghiCanhBao` (v11.54) đưa giờ dạng `Date` vào tham số `@luc` kiểu DATETIME2; driver mssql (useUTC mặc
định) **ghi Date ra UTC** y như lúc đọc (bài học v11.51, §127) ⇒ lưu sớm 7 giờ. Trước v11.54 cột này là `SYSDATETIME()` nên đúng. Nay:
`.input('luc', sql.VarChar(19), gioChuoi(luc))` + `CONVERT(DATETIME2, @luc, 120)` — **không còn Date nào đi qua driver ở cột giờ**;
`gioChuoi` là hàm thuần (bộ kiểm chạy thật). **Dữ liệu đã lệch** (24/12 ~17:00 → lúc chép v11.60): `database\sua_gio_canhbao_v1160.sql` —
nhận ra dòng hỏng **không theo khoảng ngày** mà theo dấu vết: tên file ảnh `alert_<cam>_<YYYYMMDDHHmmss>.jpg` do worker đặt bằng
`toISOString()` (luôn UTC); dòng ghi đúng lệch tên file đúng 7 giờ, dòng ghi sai **trùng** tên file (±2 s) ⇒ chỉ sửa dòng trùng. Sao lưu giờ
cũ vào `CanhBaoChay_GioCu_v1160` rồi `UPDATE … JOIN` bảng sao lưu, chỉ dòng còn nguyên giờ cũ ⇒ chạy lại không cộng chồng; có câu đối chiếu
cuối (`ConTrungUTC` phải = 0) và câu hoàn tác trong đầu file. **Chạy một lần, sau khi chép v11.60.**

**(b) Gom lần lọc trùng.** Máy có nhận ra (các dòng "Tự lọc"), nhưng mỗi phút hết cooldown lại thêm một dòng + một toast ⇒ với anh vẫn là "cảnh
báo". Nay (`migration_v943`: `TuLocSoLan`, `TuLocLanCuoi`): cùng camera + cùng mẫu trong cửa sổ `hoc.gomPhut` (mặc định 60 phút, 5..1440) chỉ
ghi **một dòng**; luồng chính báo worker "im" tới hết cửa sổ ⇒ worker chỉ **đếm** (tin `tulocdem`: không ghi ảnh, không đẻ dòng, không toast),
luồng chính cộng `TuLocSoLan` + `TuLocLanCuoi` (SYSDATETIME) vào dòng đó. Lịch sử hiện "Giống báo giả #421 (khác 0/64 bit) · **lặp 37 lần**,
đến 07:12". Restart mất cửa sổ ⇒ lần khớp kế tiếp ghi dòng mới (chấp nhận). Dòng trạng thái giám sát: "gom N lần lọc trùng". Cooldown 60 s
vẫn giữ. Thiếu cột v943 ⇒ như v11.54 (một dòng mỗi lần).

**(c) 🚫 Loại trừ vùng này.** Dòng nào có hộp phát hiện (`Hop`, từ v11.54) có nút thêm hộp đó vào **vùng loại trừ** của camera (route mới
`PUT /cameras/:id/vungloaitru/them`, dùng lại `chuanZones`, nới 3 %, tối đa 20 vùng, giám sát nhận ngay). Màn hình hỏi lại và nói thẳng: mù cả
cháy thật trong vùng; hộp ≥ 50 % khung thì cảnh báo "gần như tắt camera" — đúng ca Kênh 2 trong ảnh (hộp phủ gần cả phòng): với ca đó nên để
máy lọc theo mẫu (đã lọc 0/64 bit) hoặc **nâng ngưỡng tin cậy của camera** (các lần giả 69–80 %).

**Nhận xét thêm từ ảnh**: không dòng nào có kết luận 🤖 ⇒ **AI xác minh chưa chạy** (chưa có khoá AI_AUDIT hoặc đang tắt) — kiểm Kênh báo ›
"Khoá AI".

**Bộ kiểm** `kiem_pccc.js` mục 20: `gioChuoi` chạy thật; không còn `sql.DateTime2` trong pcccGiamSat; script sửa giờ có sao lưu + JOIN + điều kiện
chạy lại; cấu hình `gomPhut` kẹp; giamSat gom (UPDATE đếm, xoá 2 ảnh, `gom:true` ⇒ không phát, tin `im`, `demTuLoc`); worker băm trước, "im" ⇒
đếm và return trước khi ghi ảnh; route vùng; màn hình; migration; cài đặt (không gộp file sửa dữ liệu); .bat; `?v=`. 21 bộ kiểm 0 lỗi.

**Nguyen làm** (đúng thứ tự):
1. `COPY_LEN_MAY_CHU.bat` (restart).
2. `sqlcmd -S . -E -d QLNoiBo -i D:\QLSX\database\migration_v943.sql`
3. `sqlcmd -S . -E -d QLNoiBo -i D:\QLSX\database\sua_gio_canhbao_v1160.sql` — in ra "sao lưu thêm N dòng / đã sửa N dòng / ConTrungUTC = 0".
4. Ctrl+F5 → PCCC › Lịch sử: giờ các dòng từ 24/12 trở đi khớp giờ trên ảnh; Kênh 2 từ giờ mỗi tiếng tối đa một dòng "Tự lọc… lặp N lần".

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Chạy sua_gio… | "đã sửa N dòng", "ConTrungUTC 0"; chạy lại lần 2: "sao lưu thêm 0", "đã sửa 0" |
| 2 | Lịch sử dòng cũ 06:20:16 | thành 13:20:16, khớp chữ trên ảnh |
| 3 | Cảnh báo mới | giờ Lịch sử = giờ trên ảnh = giờ camera |
| 4 | Kênh 2 cứ báo giả cùng hình | một dòng "Tự lọc … lặp N lần, đến hh:mm" mỗi giờ, một toast mỗi giờ, không thêm ảnh |
| 5 | Bấm 🚫 Loại trừ vùng này ở dòng có hộp nhỏ | hỏi lại ⇒ Camera › Vùng loại trừ có thêm 1 vùng; dòng mới ở vùng đó không còn |
| 6 | Bấm ở dòng hộp ≥ 50 % | hộp thoại cảnh báo "gần như tắt camera" |

**Giả định để Nguyen bác**: (a) cửa sổ gom 60 phút; (b) vùng loại trừ nới 3 % mỗi cạnh; (c) tôi không tự chạy script sửa dữ liệu — anh chạy
sau khi chép (chạy trước thì dòng ghi tiếp bằng mã cũ lại lệch).

## §137. v11.61 — Vùng loại trừ **theo lớp** (chỉ bỏ KHÓI, LỬA thật vẫn báo) + AI tự động lỗi phải **nhìn thấy được**

> Nguyen 26/12/2026: *"AI phải bấm hỏi AI mới chạy. nếu loại bỏ vùng đó, khi có khói thật, lửa thật ở vùng đó có báo được không"*

**Trả lời thẳng**: với vùng loại trừ cũ — **không**. Vùng bỏ mọi phát hiện có tâm nằm trong đó, không phân biệt khói/lửa, không phân biệt độ tin cậy;
cháy thật ở đó camera này sẽ im, chỉ camera khác còn thấy mới báo. Vì thế v11.61 cho vùng mang **lớp**:
- `IgnoreZones` nhận phần tử thứ 5 tuỳ chọn `'SMOKE' | 'FIRE'` (`chuanZones` chuẩn hoá, bỏ nhãn lạ); không nhãn = bỏ mọi lớp như trước — dữ liệu cũ
  không đổi nghĩa. Worker (`trongVungLoaiTru(hop, zones, W, H, loai)`) chỉ bỏ phát hiện **cùng lớp** với nhãn của vùng; Python worker ngoài
  cũng sửa cho cùng luật (`loai=None` = chỉ khớp vùng không nhãn — hướng an toàn).
- Lịch sử › 🚫 Loại trừ vùng này: mở hộp chọn, **mặc định chỉ bỏ lớp của cảnh báo đó** (ca Kênh 2: chỉ bỏ KHÓI ⇒ **lửa thật ở đó vẫn báo**); "bỏ
  mọi phát hiện" phải tự chọn và được nói rõ là mù hẳn. Hộp ≥ 50 % khung vẫn cảnh báo "gần như tắt phần phát hiện đó".
- Tab Camera: ô vùng ghi "N vùng (k chỉ khói, j chỉ lửa)"; hộp vẽ vùng có ô "Vùng mới: bỏ mọi / chỉ KHÓI / chỉ LỬA", nhãn vẽ trên canvas, chip
  liệt kê có lớp; vùng cũ giữ nguyên khi sửa (`z.slice()` giữ phần tử thứ 5).

**AI "phải bấm Hỏi AI mới chạy"**: AI tự động vẫn chạy ở `phatSauKhiGhi` cho cảnh báo **không khớp mẫu**, nhưng khi lỗi (hết giờ 15 s, chưa khoá,
SDK, JSON) chỉ ghi `pm2 logs` rồi báo to (fail-open) — Lịch sử không có dòng 🤖 nào ⇒ nhìn như không chạy. Nay: lỗi ghi **"AI lỗi (báo như thường):
…"** vào `AIKetLuan` của dòng (hiện ở Ghi chú) và `tt.aiCuoi`; Kênh báo hiện "AI tự động lần gần nhất: OK (x s) / LỖI: …"; dòng trạng thái giám sát
cũng ghi. Hết giờ mặc định **15 → 25 s** (kẹp 5..90): mô hình có ảnh qua mạng xưởng hay quá 15 s. Gọi điện/Telegram chậm thêm tương ứng — ghi rõ
trên ô. Nếu hoá ra Kênh báo đang **tắt** AI thì cũng thấy ngay ở đó.

**Bộ kiểm** `kiem_pccc.js` mục 21: chạy thật `chuanZones` (cắt ra, vm) với nhãn hợp lệ / lạ / vùng 4 số; worker có tham số `loai` và điều kiện
`(!z[4] || z[4] === loai)`; call site truyền `d.loai`; Python đổi theo; route nhận `loai`; UI hộp chọn lớp (`pcLtLop`), mặc định lớp của cảnh báo;
`ghiAILoi` + `tt.aiCuoi`; hết giờ 25/90 (phép kiểm v11.54 đổi theo, §5); catch vẫn rơi xuống `phatTatCa` (fail-open giữ nguyên). 21 bộ kiểm 0 lỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (restart) → Ctrl+F5. Không migration (vùng lưu trong cột JSON cũ). Nếu đã bấm "Loại trừ vùng này" ở v11.60
cho Kênh 2 thì vào tab Camera › Vùng loại trừ xoá vùng đó rồi thêm lại kiểu "chỉ KHÓI".

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Lịch sử › dòng KHÓI › 🚫 Loại trừ vùng này | hộp chọn, mặc định "Chỉ bỏ qua KHÓI — LỬA thật vẫn báo"; Thêm ⇒ Camera "1 vùng (1 chỉ khói)" |
| 2 | Đốt giấy trong vùng đó | vẫn báo LỬA (popup/Telegram) |
| 3 | Khói giả trong vùng | không ghi dòng nào |
| 4 | Kênh báo | "AI tự động lần gần nhất: …" — OK kèm giây, hoặc LỖI kèm lý do; ô chờ AI 25 s |
| 5 | Cảnh báo mới khi AI lỗi | vẫn báo to; Ghi chú có "🤖 AI lỗi (báo như thường): …" |

**Giả định để Nguyen bác**: (a) mặc định hộp chọn là "chỉ bỏ lớp của cảnh báo"; (b) 25 s chờ AI; (c) vùng cũ (không nhãn) giữ nghĩa cũ.

## §138. v11.62 — Lọc báo giả **chỉ theo ảnh**: bỏ nút "Loại trừ vùng này", khớp mẫu ⇒ **im hẳn**

> Nguyen 26/12/2026: *"sao ko chỉ bỏ ảnh đó, chứ bỏ vùng đó khi có khói ko báo cũng ko được"* — *"so sánh ảnh nếu giống báo giả thì bỏ qua"*

**Phân tích.** Đúng ý anh là đường v11.54 đang chạy: worker băm vùng phát hiện (dHash 64 bit) ⇒ so với các ảnh anh đã bấm 🚫 Báo giả ⇒ khớp
≤ 10 bit thì **không popup / còi / Telegram / gọi**; khói/lửa trông khác thì không khớp ⇒ báo to (an toàn về phía báo). Hai chỗ tôi làm lệch:
1. v11.60 thêm nút **"🚫 Loại trừ vùng này"** ở Lịch sử (v11.61 cho chọn lớp) — là bỏ theo **chỗ**, mù cháy thật ở đó. Anh bác ⇒ **bỏ nút + route**
   `PUT /cameras/:id/vungloaitru/them`. Hộp vẽ vùng tay ở tab Camera (v10.90) **giữ** cho vật đứng yên (bàn là hơi nước, đèn sưởi); nhãn lớp
   v11.61 giữ; hộp ghi rõ "chỉ cho vật đứng yên — báo giả thường thì bấm Báo giả".
2. v11.54 cho cảnh báo khớp mẫu hiện **toast 9 giây** cho mọi người có mục PCCC — Kênh 2 khớp 471 lần = 471 toast = cái anh gọi "vẫn cảnh
   báo". v11.62: **im hẳn** — không toast; nếu tab Lịch sử đang mở thì bảng tự làm tươi để dòng "Tự lọc" hiện ra. Vẫn ghi dòng (v11.60 gộp
   một dòng/giờ) để kiểm lại và bấm ✅ Cháy thật nếu máy lọc nhầm.

Chữ ở nút Báo giả và toast sau khi bấm nói thẳng: *máy đã nhớ hình này; lần sau giống sẽ bỏ qua, chỉ ghi dòng Tự lọc; khói/lửa trông khác vẫn báo*.

**Bộ kiểm** `kiem_pccc.js` mục 22 + 5 phép kiểm cũ (v11.54 toast, v11.60 nút/route, v11.61 hộp lớp/route loai) đổi thành phép kiểm **ngược** (§5).
Đường lọc theo ảnh được kiểm còn nguyên (hashVung → soKhop → phatTuLoc; không khớp → phatTatCa). 21 bộ kiểm 0 lỗi.

**Nguyen làm**: `COPY_LEN_MAY_CHU.bat` (gồm cả v11.58 → v11.62) → migration v942, v943, rồi `sua_gio_canhbao_v1160.sql` → đăng nhập lại → Ctrl+F5.
Với Kênh 2: dòng #421 đã bấm Báo giả là đủ — không cần làm gì thêm; nếu đã lỡ thêm vùng loại trừ ở v11.60/v11.61 thì vào Camera › Vùng loại trừ xoá.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Lịch sử | không còn nút "Loại trừ vùng này"; còn ✅ Cháy thật / 🚫 Báo giả / 🤖 Hỏi AI |
| 2 | Bấm 🚫 Báo giả một dòng | toast "máy đã nhớ hình này; lần sau giống sẽ bỏ qua…" |
| 3 | Khói giả cùng hình lặp lại | không popup, không còi, không toast, không Telegram; Lịch sử có 1 dòng "Tự lọc · lặp N lần" |
| 4 | Khói thật trông khác ở cùng chỗ | báo to như thường |
| 5 | Camera › Vùng loại trừ | hộp vẽ còn, chữ đỏ "Chỉ dành cho vật đứng yên…" |

**Giả định để Nguyen bác**: (a) vẫn **ghi** dòng Tự lọc (gộp theo giờ) chứ không bỏ hẳn — để đếm và sửa khi lọc nhầm; (b) hộp vẽ vùng tay ở tab Camera
giữ lại; (c) ngưỡng giống 10/64 bit (Kênh báo › Học báo giả) giữ nguyên.

## §139. v11.63 — TEM NHÃN **IN TRỰC TIẾP MÁY IN TEM** (TSPL / ZPL): khổ tem + DPI → lệnh máy in, **không qua driver**

> Nguyen 30/12/2026: *"Mẫu tem vẫn đang lỗi. bạn tham khảo phần thiết kế tem như này"* — ảnh phần mềm thiết kế tem (khổ 1 tem 50 × 30,
> Cột 2, Hàng 1, lề / khoảng cách, DPI 203, "TSC sắc nét", nút **IN TRỰC TIẾP**) + hai ảnh cuộn tem in ra: cuộn 2 cột có một ô **ba tem tí
> hon**, cuộn 3 cột tem **lệch nửa ô**, một cột **xoay ngang**.

**Vì sao v11.33 / v11.37 vẫn hỏng**: cả hai bản chỉ chỉnh `@page` cho khớp khổ giấy mà driver đang nhớ. Trình duyệt đưa trang cho driver,
driver tự co / xoay / dịch theo khổ, lề và chiều của nó — mỗi máy một kiểu, phần mềm không nhìn thấy và không với tới được. Phần mềm anh
tham khảo không đi đường đó: nó tính **mm × DPI = chấm**, dựng ảnh rồi **gửi thẳng lệnh** cho máy in (SIZE / GAP / BITMAP / BARCODE / PRINT).

**Grep trước khi viết — dự án đã có đường này từ v5.45**: tem cây vải (Kho vải) in qua máy in mạng bằng TSPL/ZPL, cấu hình `CauHinh
'MAY_IN_TEM'` (IP, cổng 9100, loại lệnh, DPI), gửi bằng socket raw, dựng ảnh 1 bit cho chữ có dấu (v5.45.7). Tem nhãn sản phẩm (v10.47)
ghi rõ ở §54.6 *"Chưa làm: in qua máy in tem mạng"*. v11.63 làm nốt phần đó, **dùng chung** cấu hình + hàm gửi (§0.2).

**Sản phẩm**
- `utils/mayInTem.js` (mới) — tách từ `routes/khovai.js`: `getPrinterConfig` / `chuanCauHinh` / `luuCauHinh` (gộp: hộp Kho vải lưu không xoá
  hai ô mới `xoay180`, `duongChiaSe`), `sendToPrinter` (đóng tử tế `end` → `close`, lệnh dài không mất đuôi), `testPrinter`, **mới**
  `ghiChiaSe` (máy in cắm USB vào một máy trong mạng, bật Share ⇒ máy chủ `copy /b` vào `\\TENMAY\TenShare`, không thư viện native),
  `guiTheoCauHinh` (có IP ⇒ TCP, không thì share). `khovai.js` chỉ còn require — tem cây vải in y như cũ.
- `utils/temTruc.js` (mới, hàm thuần): `tinhMaVach` (vạch hẹp = **số chấm nguyên** lớn nhất vừa khối, căn giữa, chừa chỗ chữ), `chuanKho`
  (khe 0 ⇒ 2 mm), `chuanTrang`, `dungTspl` (BITMAP **đảo bit**, BARCODE EAN13/128, PRINT 1,n, DIRECTION theo xoay 180), `dungZpl` (^GFA,
  ^BE 12 số, ^BC, ^PQ, ^POI).
- `routes/temnhan.js`: `GET/PUT /may-in`, `POST /may-in/thu`, `POST /in-truc-tiep` (≤ 10 trang / yêu cầu, mỗi yêu cầu một kết nối 30 s).
- `module.temnhan.js`: nút **🏷️ In trực tiếp máy in tem** + **⚙️ Máy in tem** + dòng trạng thái ở màn In; nút cũ đổi tên *In qua trình
  duyệt* (iPad / AirPrint vẫn dùng). `inTrucTiep`: ảnh dựng từ **chính `veTemHtml`** (luật 1 của file) bằng html2canvas tỷ lệ dpi/96,
  ép về bề rộng chia hết cho 8, `gopBit` 1 = đen; **khối mã vạch để trống trong ảnh** (chữ ghép "/số màu" thì vẽ chữ vào ảnh), máy in tự
  vẽ vạch — "sắc nét"; lưới trang = `khoTrangIn` qua `viTriTemMm` (một công thức cho cả in trình duyệt), `HuongTrang` không dùng (chuyện
  của driver). `noiDungMaVach` = một chỗ cho luật ghép mã. Gửi theo lô 10 trang, hộp tiến độ, lỗi giữa chừng nói đã in tới trang nào;
  gửi xong tự đánh dấu "đã in" (không có nút Huỷ như hộp thoại in). Dòng "Khổ trang in" ở Thiết kế ghi thêm SIZE / GAP.
- `common.js`: `napHtml2Canvas()` dùng chung (trước nằm trong `module.zalo.js`, nay zalo chỉ uỷ quyền — một bộ nạp, một CDN).

**Đã đo thật trong trình duyệt** (trang thử dựng từ chính `inTrucTiep`, mẫu 35 × 22, 3 tem / hàng, khe 2, lề trái 1,5, 4 tem): 2 yêu cầu
`/in-truc-tiep`, khổ 112 × 22 mm GAP 2, mỗi trang **112 byte × 176 hàng = 896 × 176 chấm** (203 dpi), mã vạch tại x = 14,5 / 51,5 / 88,5
mm (= lề 1,5 + cột + 13), ảnh dựng 0,4 s; ảnh 1 bit đổi ra PNG xem bằng mắt: chữ có dấu, giá, hợp quy đúng chỗ, ô mã vạch trống. Ngưỡng mực
160/255 (không phải 128): nét SVG mảnh của khung hợp quy ở 128 rụng thành chấm chấm, 160 thì liền.
**Bộ kiểm** `kiem_tem_in_truc_tiep.js` (87 phép) chạy thật: `temTruc` (EAN-13 trong khối 30 × 10 @203 ⇒ hẹp 2 chấm, 190 chấm, x 41, cao
52; Code 128 "…/1" 200 mô-đun; BITMAP đảo bit đúng từng byte; ZPL hex không đảo), `mayInTem` (gộp cấu hình, `sendToPrinter` gửi 5 byte
nhị phân tới máy chủ TCP giả nguyên vẹn + FIN, `testPrinter` cổng đóng ⇒ lỗi có mã), `gopBit` / `base64Bytes` / `noiDungMaVach` /
`maVachTrucTiep` cắt từ module chạy thật, route, `?v=`, `.bat`. Ba phép cũ đổi theo (§5): `kiem_tem_nhieu_cot` (vị trí tem qua
`viTriTemMm`), `kiem_tem_nhan` (luật ghép mã ở `noiDungMaVach`), `kiem_zalo_ca_nhan` (bộ nạp html2canvas ở common.js). 22 bộ kiểm 0 lỗi.

**Nguyen làm**
1. `COPY_LEN_MAY_CHU.bat` (có backend ⇒ restart) → Ctrl+F5. Không migration.
2. *Tem nhãn › In tem theo lệnh › ⚙️ Máy in tem*: máy in có cổng mạng thì **IP** (cổng 9100); máy in cắm **USB** vào một máy thì trên máy đó
   Share máy in (Printer properties › Sharing, ví dụ tên `TSC`) rồi điền **`\\TENMAY\TSC`**; Loại lệnh **TSPL** (TSC/Xprinter/Godex),
   DPI theo máy (TSC TE210/244 = 203), tích **Bật** → 🔌 Thử kết nối → 💾 Lưu.
3. *Thiết kế mẫu tem › Khổ tem*: đo cuộn thật — Rộng/Cao một tem, Tem/hàng, **K.cách ngang**, **K.cách dọc** (khe giữa hai hàng, thường 2–3),
   Lề trái. Hướng trang in không ảnh hưởng in trực tiếp.
4. In thử 3 tem bằng **🏷️ In trực tiếp**. Tem ra ngược chiều ⇒ ⚙️ tích **Xoay 180°**. Lệch ngang ⇒ chỉnh Lề trái / K.cách ngang 0,5 mm; lệch
   dọc ⇒ K.cách dọc đúng khe thật (máy in đo khe bằng cảm biến — cuộn mới thì bấm calibrate trên máy một lần).

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | ⚙️ Máy in tem › Thử kết nối | "Kết nối được máy in …" |
| 2 | In trực tiếp 7 tem, mẫu 3 tem / hàng | 3 hàng (3 + 3 + 1), đúng ô, không tí hon, không lệch, không xoay |
| 3 | Máy quét đọc mã vạch | ra đúng 13 số; vạch đều |
| 4 | Chữ tiếng Việt, giá, dấu hợp quy | như Xem trước |
| 5 | Kho vải › in tem cây vải qua máy in mạng | y như trước |
| 6 | Zalo bán hàng › gửi ảnh phiếu | vẫn dựng ảnh (bộ nạp html2canvas đã chuyển sang common.js) |
| 7 | 🖨️ In qua trình duyệt (iPad) | như v11.37 |

**Giả định để Nguyen bác**: (a) máy in là loại TSPL (TSC) — Zebra thì chọn ZPL; (b) khối mã vạch **xoay** vẫn đi qua ảnh (hiếm); (c) máy in
chia sẻ Windows chưa thử được ở đây (không có máy in) — thử xong báo tôi; (d) gửi xong là ghi "đã in" ngay.

## §140. v11.64 — In qua trình duyệt: nhắc **ba điều kiện của driver** ngay lúc bấm In

> Nguyen 30/12/2026: *"vẫn lỗi như vậy, chưa thay đổi. in qua trình duyệt"* · *"in qua trình duyệt thì sao"* · *"máy in đang cáp usb"* ·
> *"HPRT HT330 - ZPL"* — máy in tem là **HPRT HT330, chế độ ZPL, cáp USB** vào máy anh (chưa đi được đường in trực tiếp của v11.63),
> tờ in: nội dung co còn ~70 %, mỗi tem dính đầu tem sau. v11.64 thêm cho ZPL: `^MNY` (dò khe bằng cảm biến), hex `^GFA` chữ HOA.

**Phân tích.** Đường trình duyệt chỉ đúng khi **ba thứ** khớp nhau: (1) khổ giấy khai trong **driver** (Printing preferences › Page Setup › Stock)
= khổ trang của mẫu (một tem = 40 × 30, khe 3); (2) hộp thoại in Chrome chọn đúng khổ đó, **Margins: None**; (3) **Scale: 100** (không
"fit"). Thiếu một là Chrome co trang vào vùng in của driver ⇒ tí hon / lệch / trôi. Phần mềm không đọc được driver nên không tự sửa được —
chỉ nhắc đúng lúc. Mẫu phải để **Hàng/trang 1** (mỗi tem một trang); "3 hàng/trang 40 × 90" là mẹo BarTender, qua Chrome càng dễ lệch.

**Sản phẩm**: `module.temnhan.js` — bấm *🖨️ In qua trình duyệt* ⇒ toast 15 giây ghi đúng số: *"Khổ giấy = R × C mm (khai trước trong driver…,
khe g mm), Margins: None, Scale: 100, bỏ Headers and footers… Khỏi phụ thuộc driver: dùng In trực tiếp"*. `kiem_tem_in_truc_tiep.js` +1 phép,
`?v=` tách theo file. `module.temnhan.js?v=11.64`.

**Nguyen làm**: `.bat` → Ctrl+F5. Máy in USB: cách chắc nhất là **cắm USB vào SERVER** rồi Share tên `TSC` ⇒ ⚙️ Máy in tem điền `\\localhost\TSC`
(§139 cách 1); giữ ở máy anh thì Share + `net use` từ SERVER (§139 cách 2). In qua trình duyệt tạm thời: driver Stock 40 × 30 khe 3, Chrome
chọn đúng khổ, Margins None, Scale 100, mẫu Hàng/trang 1.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Bấm 🖨️ In qua trình duyệt | toast nhắc "Khổ giấy = 40 × 30 mm … Margins: None, Scale: 100" |
| 2 | Driver Stock 40 × 30 + Chrome đúng ba thứ | tem đúng cỡ, không trôi |
| 3 | 🏷️ In trực tiếp sau khi Share máy in | như §139 |

## §141. v11.65 — In trực tiếp: **Hướng Dọc / Ngang xoay cả trang**, mã vạch vẽ lên ảnh bằng chấm nguyên, hình "tem ra khỏi máy in" ở Thiết kế

> Nguyen 30/12/2026: *"ok tôi đã cắm dây mạng vào máy in"* · *"máy in 192.168.1.7"* · *"khi chọn dọc, ngang thì tem cũng phải thay đổi theo,
> đây không thấy thay đổi gì"* · *"đúng của tôi là in ngang"* + ảnh tem BarTender (ngang, chữ chạy theo cạnh dài) + ảnh cuộn 3 cột in trực
> tiếp (đúng ô, không trôi, nhưng nội dung chỉ chiếm phần trên tem).

**Đã kiểm thật với máy in**: quét LAN thấy HPRT ở `192.168.1.7:9100`, máy chủ QLNoiBo ở `192.168.1.66` cùng mạng; gửi một tem ZPL thử
("QLNoiBo ZPL OK" + EAN-13 vạch 2 chấm) từ máy Nguyen ⇒ máy in ra đúng (ảnh). Đường ZPL qua TCP 9100 hoạt động với HPRT HT330.

**Vì sao "không thấy thay đổi gì"**: v11.63 cố ý bỏ qua *Hướng trang in* khi in trực tiếp (coi là chuyện của driver). Với cuộn của anh, tem
nằm NGANG so với chiều ra giấy ⇒ phải xoay cả trang 90° như BarTender "Landscape". v11.65 làm đúng điều đó, cùng chiều với đường trình
duyệt (v11.37): *Ngang* = xoay −90°, *Ngang 180* = xoay +90°; SIZE gửi máy in là khổ **đã xoay** (`kho.rong × kho.cao`).

**Mã vạch không còn gửi lệnh BARCODE** (v11.63) mà **vẽ thẳng lên ảnh** bằng JsBarcode trên canvas: vẽ lần 1 với 1 chấm / mô-đun để đo số
mô-đun, lần 2 với vạch hẹp = số chấm nguyên lớn nhất vừa khối (căn giữa). Nét đều như máy in tự vẽ, lại xoay được cả trang và không
phụ thuộc cú pháp BARCODE từng hãng (HPRT giả lập ZPL). Chữ dưới vạch, kể cả "/số màu", do JsBarcode vẽ. Khối hẹp quá (vạch 1 chấm =
0,125 mm) ⇒ in xong báo: *nới khối ≥ 24 mm (2 chấm) hoặc ≥ 36 mm (3 chấm)*. `utils/temTruc.js` vẫn nhận `maVach` (trình duyệt gửi rỗng).

**Màn Thiết kế**: dưới dòng "Khổ trang in" có hình **tem ra khỏi máy in** xoay theo Hướng (canvas sửa vẫn dọc để kéo thả); dòng khổ ghi
"SIZE (đã xoay), GAP, xoay ±90°".

**Bộ kiểm** `kiem_tem_in_truc_tiep.js`: `veMaVachCanvas` chạy thật với JsBarcode giả (EAN-13 khối 30 × 10 @203 ⇒ vẽ 2 lần, 95 mô-đun, vạch
2 chấm, dx 25; Code 128 "…/2" 200 mô-đun trong 20 mm ⇒ 1 chấm), `xoayTrangCanvas` chạy thật với canvas giả (ngang: 896×176 ⇒ 176×896,
translate(0, 896) + rotate −90°; ngang 180: đệm bội 8, rotate +90°; dọc ⇒ nguyên), inTrucTiep không gửi BARCODE, khổ đã xoay, cảnh
báo khối hẹp, veXemHuong. Phép kiểm v11.63 về `chuRieng` / `maVachTrucTiep` đổi thành phép ngược (§5). `module.temnhan.js?v=11.65`.

**Nguyen làm**: `.bat` → Ctrl+F5. ⚙️ Máy in tem: IP `192.168.1.7`, cổng 9100, **ZPL**, **300 dpi** (xem §142), Bật. Mẫu tem: đo tem thật trên
cuộn, Hàng/trang 1, K.cách dọc = khe thật; **Hướng Dọc** (tem thử "THU DOC" ra đúng chiều, "THU NGANG" ra chữ dọc — "in ngang" của anh là
chuyện BarTender/driver). Khối mã vạch ≥ 24 mm.

## §142. v11.66 — HPRT HT330 là máy **300 dpi**: khai 203 là tem co còn 68 %

> Nguyen 30/12/2026, ảnh tem 40 × 30 in trực tiếp: nội dung chỉ cao ~20 mm, rộng ~27 mm, nằm giữa tem, trên trống ~10 mm. 203 / 300 = 0,68.
> Tem thử "THU 300 DPI" (vạch ở 10 / 20 mm và 10 / 20 / 30 mm tính theo 300 dpi) đo bằng thước ra đúng ⇒ máy 300 dpi. Tem T1 / T2 (ZPL
> không / có `^MNY`) đều in từ đỉnh tem ⇒ `^MNY` không gây tụt; T3 (TSPL) không ra tem ⇒ máy chỉ nhận ZPL.

Không đổi thuật toán: ảnh đã dựng theo `dpi` của cấu hình (tỷ lệ dpi/96, ^PW/^LL theo dpi). Chỉ: ô DPI ghi tên máy (203: TE210 / TTP-244 /
HT300; 300: HT330 / TE310 / TTP-344) và dòng nhắc "DPI sai là tem co nhỏ". `module.temnhan.js?v=11.66`, bộ kiểm +1.

**Nguyen làm**: `.bat` → Ctrl+F5 → ⚙️ Máy in tem chọn **300 dpi** → Lưu → in trực tiếp 1 tem: phủ đủ 40 × 30, không còn trống trên. Mẫu "không
địa chỉ, không CR": khung Mã SP rộng ≥ 14 mm (đang cắt "BH7G00"), Tên sản phẩm đặt dưới mã vạch (đang đè nhau), mã vạch ≥ 24 mm.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Thiết kế › đổi Hướng Dọc ↔ Ngang | hình "tem ra khỏi máy in" xoay theo, dòng SIZE hoán chiều |
| 2 | In trực tiếp 3 tem, Ngang | tem đúng chiều, đúng ô, không trôi |
| 3 | Máy quét | đọc mã vạch, vạch đều |
| 4 | Khối mã vạch 20 mm | in xong có cảnh báo "vạch 1 chấm" |

**Giả định**: (a) chiều xoay "Ngang" = −90° như đường trình duyệt — ngược thì một lần đổi sang Ngang 180; (b) khổ tem anh tự đo, phần mềm
không đoán từ ảnh; (c) GAP = K.cách dọc cho cả in ngang.

## §143. v11.67 — Cuộn tem **không khe**: ô "Cuộn tem" (có khe / tem liền / vạch đen) quyết định máy in canh đầu tem bằng gì

> Nguyen 30/12/2026: *"tem đang bị giật xuống dần"* · *"tem thứ 3 mất năm sản xuất"* · *"không có khe"* — cuộn 40 × 30 của anh là tem liền,
> không có khe; mỗi tem tụt thêm ~3 mm, tem thứ ba mất dòng "Năm sx" ở đáy.

**Vì sao**: lệnh in luôn bảo máy "dò khe" (`^MNY` / `GAP g`). Cuộn không khe thì cảm biến không bắt được gì, máy kéo theo chiều dài trang
nhưng không có mốc để canh lại ⇒ sai số cộng dồn. Với cuộn liền chỉ có hai cách canh: **kéo đúng bước tem** mỗi trang (giấy liền, `^MNN` /
`GAP 0`) hoặc **dò vạch đen** in sẵn ở mặt sau liner (`^MNM` / `BLINE`).

**Sản phẩm**: mẫu tem có thêm **Cuộn tem** (Khổ tem): *Có khe (máy dò khe)* — mặc định, như cũ · *Không khe — tem liền (máy kéo đúng Cao mỗi
tem)* · *Vạch đen mặt sau liner (máy dò vạch)*. Lưu trong `DuLieuJson.trang.kieuCuon` (không cột mới; mẫu cũ ⇒ có khe). `temTruc.chuanKho`
nhận `kieuCuon`: tem liền ⇒ khe 0, Cao giữ 0,1 mm; vạch đen ⇒ ô K.cách dọc = chiều cao vạch. TSPL: `GAP g` / `GAP 0` / `BLINE h`; ZPL:
`^MNY` / `^MNN` / `^MNM`. Dòng "Khổ trang in" ghi rõ cách canh. Bộ kiểm `kiem_tem_in_truc_tiep` mục 2b + 5 (chạy thật chuanKho / dungTspl /
dungZpl / chuanHoaMau / mauTuDong), `kiem_tem_nhieu_cot` phép kiểm hình dạng DuLieuJson đổi theo (§5). `module.temnhan.js?v=11.67`.

**Nguyen làm**: `.bat` (có backend ⇒ restart) → Ctrl+F5. Lật mặt sau cuộn xem có **vạch đen** không:
- Có vạch đen ⇒ Cuộn tem: *Vạch đen*, K.cách dọc = chiều cao vạch (thường 2–3 mm), Cao = chiều cao tem. Giữ FEED hiệu chuẩn để máy sang chế
  độ vạch đen.
- Không có ⇒ Cuộn tem: *Không khe — tem liền*, **Cao = bước tem đo thật**: đo 10 tem liền nhau bằng thước rồi chia 10 (ví dụ 305 mm ⇒ 30,5).
  Sai 0,1 mm là 100 tem lệch 10 mm, nên đo kỹ. Khối dưới cùng kết thúc cách mép ≥ 1,5 mm.
- In 10 tem liền: tem đầu và tem cuối phải cùng vị trí.

| # | Nghiệm thu | Mong đợi |
|---|---|---|
| 1 | Khổ tem › Cuộn tem: Không khe | dòng xanh "tem LIỀN không khe: máy kéo đúng 30,5 mm mỗi trang…" |
| 2 | In trực tiếp 10 tem | không tụt dần, "Năm sx" đủ ở tem cuối |
| 3 | Mẫu cũ chưa chọn | vẫn "GAP … (máy dò khe)" như trước |

**Giả định**: (a) cuộn liền không có vạch đen (anh kiểm mặt sau); (b) bước tem đo được chính xác tới 0,1 mm; (c) HPRT nhận `^MNN` / `^MNM`.

## §144. v11.68 — Thước đo bước tem: cuộn "40 × 30" thật ra bước **40 mm**; ô **Dịch dọc (mm)** ở ⚙️ Máy in tem

> Nguyen 30/12/2026, ảnh thước 150 mm in liền (script `thu_thuoc.js`, `^MNN`, vạch mỗi 5 mm): mép giữa các tem rơi ở ≈ 25 / 65 / 105 / 145
> ⇒ **bước tem 40 mm**, tem ~40 × 40, trong khi mẫu khai Cao 30 ⇒ máy kéo thiếu 10 mm mỗi tem, nội dung chỉ chiếm phần trên.

**Cách đo bước tem cuộn liền** (ghi lại để dùng về sau): in một trang giấy liền dài 150 mm có vạch mm (ZPL `^MNN`, `^LL` 150 mm), đọc số ở mép
tem ⇒ bước tem, chính xác 0,5 mm mà không cần thước thật. Khai **Cao = bước tem** ở Khổ tem, Cuộn tem = *Không khe*.

**Sản phẩm**: ⚙️ Máy in tem thêm **Dịch dọc (mm)** (−10..10, bước 0,5; lưu cùng cấu hình MAY_IN_TEM): âm = in lên, dương = xuống. ZPL `^LT`
(label top, chấm, kẹp ±120) sau `^MN`; TSPL `SHIFT y` trước `CLS`. Cuộn liền không có mốc, in lệch đều thì chỉnh ở đây thay vì sửa mẫu.
Bộ kiểm mục 2c (+4). `module.temnhan.js?v=11.68`.

**Nguyen làm**: `.bat` → Ctrl+F5. Mẫu "không địa chỉ, không CR": **Cao 40**, Cuộn tem *Không khe*, Hàng/trang 1, Dọc; kéo các khối xuống cho
đầy 40 mm (khối cuối kết thúc ≤ 38). In 10 tem: tem đầu = tem cuối. Nếu cả loạt lệch đều vài mm ⇒ ⚙️ Dịch dọc (âm là lên). Xé tem ở vạch xé
rồi in tiếp mà lệch ⇒ máy không kéo lùi, bấm FEED một lần trước khi in lô mới.

**Giả định**: (a) bước tem đọc trên thước ≈ 40,0 (anh đọc lại số ở mép tem 2 và 3); (b) HPRT nhận `^LT`; (c) cuộn liền thì máy kéo đúng
`^LL`, sai số ±0,1 mm/tem chấp nhận với lô ≤ 50 tem.

## §145. v11.69 — Tem liền nhiều hàng / trang: hàng cách nhau đúng một bước tem, bỏ K.cách dọc

> Nguyen 30/12/2026: *"mặt sau không có vạch đen, các tem thì không bị lệch nhưng 3 hàng/1 trang bị lệch nhau dần từ hàng 2"* — với
> Hàng/trang 1 tem đã đúng; Hàng/trang 3 thì hàng 2 lệch 3 mm, hàng 3 lệch 6 mm = đúng ô K.cách dọc 3.

`khoTrangIn`: cuộn liền ⇒ `gD = 0` (các hàng trong trang cách đúng Cao; trang 3 hàng = 120 mm), cuộn có khe giữ như cũ. Áp cho cả in trình
duyệt (`inHangLoat`) lẫn ảnh in trực tiếp (`viTriTemMm`). Dòng khổ trang nói rõ "K.cách dọc không áp dụng". Bộ kiểm chạy thật khoTrangIn hai
ca. `module.temnhan.js?v=11.69`. **Nguyen làm**: `.bat` → Ctrl+F5; cuộn liền nên để Hàng/trang 1 cho đơn giản, 3 cũng được.

## §146. v11.70 — Số dưới mã vạch không được rộng hơn dãy vạch

> Nguyen 30/12/2026: *"Hàng mã vạch đang quá ngắn so với số ở dưới, mã vạch phải dài hơn số"*.

Vạch chỉ dài theo **bậc nguyên** (95 mô-đun × 1, 2, 3… chấm: ở 300 dpi = 8 / 16 / 24 mm), còn cỡ số lấy theo cỡ chữ của khối ⇒ khối 24 mm
cho vạch 16 mm nhưng số 13 chữ ở cỡ 2,8 mm rộng tới 20 mm ⇒ JsBarcode nới canvas theo chữ, nhìn như vạch ngắn. v11.70: cỡ số = min(cỡ cũ,
(bề rộng vạch − 4) / (số ký tự × 0,6)), tối thiểu 10 chấm ⇒ số luôn nằm gọn dưới vạch. In xong còn nhắc *"nới khối lên X mm là vạch dài
thêm một bậc"* khi khối chỉ thiếu < 1,5 mm tới bậc kế (ví dụ 24 → 24,2 mm ở 300 dpi cho vạch 3 chấm = 24 mm). Bộ kiểm +2 (khối 13 mm ⇒ cỡ
số 11; khối 30 mm giữ 22). `module.temnhan.js?v=11.70`. **Nguyen làm**: `.bat` → Ctrl+F5; muốn vạch dài 24 mm thì khối mã vạch **≥ 24,2 mm**.

## §147. v11.71 — In trực tiếp **luôn mỗi hàng một trang**; ô Hàng/trang chỉ còn cho in qua trình duyệt

> Nguyen 30/12/2026, ảnh cuộn 3 cột in trực tiếp với Hàng/trang 3: *"vẫn bị mất năm sx, cái thứ 3 mất 1 nửa thành phần"* — hàng 1 đúng, hàng
> 2 thấp hơn chút, hàng 3 mất đáy: ba hàng gộp một trang nên sai số khe (K.cách dọc khác khe thật) cộng dồn xuống hàng 3.

Với máy in nhiệt, một trang = một lần kéo giấy; cuộn có khe thì máy **dò khe canh lại từng trang**, nên trang nhiều hàng là tự bỏ mốc canh
của hàng 2, 3. v11.71: `inTrucTiep` tính khổ với **Hàng/trang = 1** bất kể ô khai (cuộn liền cũng kéo đúng một bước tem mỗi lần — cùng kết
quả, không phụ thuộc K.cách dọc). Dòng "Khổ trang in" ghi *"mỗi HÀNG một trang (Hàng/trang N chỉ dùng cho in qua trình duyệt)"* + SIZE của một
hàng. In qua trình duyệt giữ nguyên (driver cần trang như BarTender). Bộ kiểm +2. `module.temnhan.js?v=11.71`.

**Nguyen làm**: `.bat` → Ctrl+F5 → in lại 3 hàng: cả ba hàng cùng vị trí, đủ "Năm sx". Chữ sát mép trên thì ⚙️ Dịch dọc +1,5.

## §148. v11.72 — In trực tiếp: số tem CẠNH NHAU trên cuộn theo Hướng; in Ngang lấy Hàng/trang (v11.71 ép về 1 ⇒ chỉ ô giữa có chữ)

> Nguyen 30/12/2026: *"tôi cần in tem rộng 40mm x 30mm. cuộn giấy 1 hàng 3 tem như ảnh. mỗi lần in tối thiểu 3 tem"*, *"3 tem 3 hàng 2 ô bên cạnh ko có
> nội dung"*, *"in thử 6 tem vẫn ra 1 hàng 1 ô giữa có nội dung"*, *"tối thiểu tôi in 3 tem. 3 ô 1 hàng cần có chữ. nếu in 1 tem thì 1 ô có chữ"*, *"sao
> bạn ko tìm hiểu cấu hình của bartender"* — BarTender của anh: **Page 40 × 90, Rows 3 × Columns 1, Landscape** (anh đã nói từ đầu: *"cả 3 tem khổ rộng
> 40 cao 90 chia 3 hàng thành 40 x30"*, *"đúng của tôi là in ngang"*).

**Cuộn thật** (ảnh chụp rộng, giấy chạy ngang từ máy ra): cuộn rộng ≈ 94 mm = **3 tem nằm CẠNH NHAU, mỗi tem 30 mm ngang cuộn × 40 mm theo chiều giấy
chạy**; tem thiết kế 40 × 30 nên chữ phải chạy dọc theo chiều giấy ⇒ **Hướng Ngang**. Máy HPRT **căn giữa** khổ nhận được trong đầu in: phần mềm gửi
30 × 40 (một tem) thì chỉ ô giữa có chữ, hai ô hai bên trống — đúng ảnh "3 tem 3 hàng, 2 ô bên cạnh không có nội dung" (3 lần kéo giấy, mỗi lần một ô giữa).

**Lỗi do tôi**: v11.71 ép **Hàng/trang = 1** cho mọi lần in trực tiếp. Đúng với in Dọc (hàng nằm theo chiều giấy chạy), nhưng in Ngang thì lưới xoay 90°
⇒ **hàng của lưới chính là các tem cạnh nhau trên cuộn** ⇒ ép về 1 là còn một ô. Trước v11.71, Tem/hàng 1 × Hàng/trang 3 × Ngang in "3 tem 1 hàng" đúng
(anh: *"đang 3 tem 1 hàng giờ thành 1 tem"*, *"tự nhiên sửa thành 3 tem 3 hàng"*). Tôi còn chốt sai trong tài liệu / bộ nhớ rằng cuộn là "3 cột 120 mm,
Hướng Dọc" và "Hướng Ngang là nguyên nhân" — bỏ cả hai; cấu hình Tem/hàng 3 × Dọc gửi khổ 124 × 30 lên cuộn 94 mm là ảnh "bị cắt" anh gửi.

**v11.72** — một hàm `khoTrucTiep(mau)` cho cả `inTrucTiep` lẫn dòng "Khổ trang in" (§0.2 — số ghi trên màn là số máy in nhận): khổ MỘT lần kéo giấy =
**đúng một tem theo chiều giấy chạy × số tem cạnh nhau trên cuộn**. Dọc: cạnh nhau = Tem/hàng, ép Hàng/trang 1 (như v11.71). Ngang / Ngang 180: ép
Tem/hàng 1, cạnh nhau = **Hàng/trang**; Hàng/trang = 1 mà Tem/hàng > 1 thì lấy Tem/hàng (khi mỗi lần kéo đúng một tem, số đó không còn nghĩa nào khác —
khỏi bắt đổi ô). Khe gửi máy in (TSPL `GAP`, dòng mô tả cuộn) = khe **theo chiều giấy chạy** (`gapGiay`: Dọc = K.cách dọc, Ngang = K.cách ngang); K.cách dọc
khi in Ngang = khe giữa hai tem cạnh nhau (viTriTemMm xếp hàng trong lưới dọc rồi xoay — không đổi). Dòng "Khổ trang in" ghi *"mỗi lần kéo giấy 3 tem CẠNH
NHAU trên cuộn (ô Hàng/trang), SIZE 94 × 40 mm, GAP 3 mm, xoay −90° — in ngang: số tem cạnh nhau = Hàng/trang…"*; toast sau in ghi số tem cạnh nhau. In
qua trình duyệt không đổi. Bộ kiểm: 2 phép v11.71 lật ngược (§5), +7 phép chạy thật `khoTrucTiep`. `module.temnhan.js?v=11.72`.

**Cấu hình cho cuộn của anh** (mẫu "không địa chỉ, không CR"): Rộng **40**, Cao **30**, Tem/hàng **1**, Hàng/trang **3**, Hướng **Ngang**, Cuộn **Có khe**,
**K.cách dọc = khe giữa hai tem cạnh nhau** (đo: bề rộng cả cuộn trừ 90, chia 2 — thường 2 hoặc 3), **K.cách ngang = khe giữa hai tem theo chiều giấy**
(2–3), Lề 0. Dòng "Khổ trang in" phải ghi *SIZE 94 (hoặc 96) × 40*. Để Tem/hàng 3 × Hàng/trang 1 cũng ra cùng kết quả. ⚙️ giữ nguyên: 192.168.1.7, ZPL, 300 dpi.

**Nguyen làm**: `.bat` → Ctrl+F5 → Thiết kế mẫu: đặt như trên, nhìn dòng "Khổ trang in" ghi *"3 tem CẠNH NHAU… SIZE 94 × 40"* → Lưu → in 3 tem.

| Nghiệm thu | Mong đợi |
|---|---|
| In 3 tem (Tem/hàng 1 × Hàng/trang 3 × Ngang) | **một** lần kéo giấy, **cả 3 ô cùng hàng có chữ**, chữ chạy theo chiều giấy như ảnh BarTender |
| In 1 tem | 1 ô có chữ, 2 ô kia trống (không tránh được) |
| In 6 tem | 2 lần kéo, đủ 6 ô |
| Tem/hàng 3 × Hàng/trang 1 × Ngang | như dòng 1 |
| Tem 2, 3 lệch ngang so với ô | sửa K.cách dọc ±1 (khe thật giữa hai tem cạnh nhau) |

**Giả định để anh bác**: (1) máy căn giữa khổ `^PW` trong đầu in — ảnh "chỉ ô giữa" chứng minh; (2) khe giữa hai tem cạnh nhau ≈ 2 mm; (3) thứ tự tem trái →
phải trên cuộn = thứ tự danh sách (xoay −90°) — chỉ thấy khác khi in nhiều màu một lần; (4) đầu in HT330 phủ đủ 94 mm (BarTender đã in 3 ô đầy).

**Nguyen xác nhận in thật đúng (30/12, "ok")** — cấu hình trên là chuẩn cho máy HT330 + cuộn 3 tem cạnh nhau.

## §149. v11.73 — Thẻ kho hàng hoá: cột **Vị trí trong kho (dãy / kệ)** — `TheKhoHangHoa.ViTriKho`, migration_v944

> Nguyen 30/12/2026: *"thẻ kho hàng hóa thêm cột vị trí dãy hàng. tôi sẽ đưa sơ đồ lên để đánh dấu vị trí"*.

**Phân tích.** `grep` ViTri / DayHang / KeHang trong khohang, nhapkho, migration: chưa có gì (§5 "grep trước khi viết"). Vị trí là thuộc tính của
**mã hàng** (một mã = một chỗ), nên là MỘT cột trên `TheKhoHangHoa`, không đẻ bảng (§0.2). Người gọi `PUT /api/khohang/items/:id` ngoài tab Thẻ
kho (phiếu nhập kho "Tạo thẻ kho", Zalo bán hàng…) không gửi `viTriKho` ⇒ giữ nguyên (chỉ ghi khi form CÓ gửi, khuôn `TenHoaDon` v7.46) — §0.1-1.
"Sơ đồ" là bước 2: khi anh đưa ảnh sơ đồ kho lên, mỗi **tên vị trí** sẽ được gắn một điểm (x, y) trên ảnh; vì vậy bước 1 phải làm cho cùng một chỗ
luôn là **cùng một chuỗi** (gợi ý từ các vị trí đã dùng + `chuanViTriKho` gọt khoảng trắng thừa).

**Sản phẩm.**
- `database/migration_v944.sql`: `ALTER TABLE TheKhoHangHoa ADD ViTriKho NVARCHAR(100) NULL` (gác COL_LENGTH, chạy lại an toàn, chỉ chú thích `--`).
- `backend/routes/khohang.js`: `coCotViTriKho` (🔴 chỉ cache khi ĐÃ có cột — chạy migration sau `pm2 restart` vẫn nhận ra) + `chuanViTriKho` dùng
  cho MỌI đường ghi; `GET /items` trả `ViTriKho` (NULL khi chưa có cột) + cờ `coViTriKho`; `POST /items`, bổ sung mã đã có, `PUT /items/:id` ghi khi
  có cột, chưa có thì **báo trong message** ("Vị trí kho CHƯA lưu được — chạy database\migration_v944.sql"); route riêng **`PUT /items/:id/vitri`**
  (một cột, khai trước `/items/:id`, 503 nêu file khi chưa có cột); Xuất Excel thêm cột "Vị trí kho (dãy / kệ)".
- `frontend/js/module.khohang.js?v=11.73`: tab Thẻ kho thêm cột **Vị trí kho** sau Danh mục, **sửa ngay tại dòng** (✎ → ô gõ có gợi ý → 💾, như Mã
  vạch v9.51), bộ lọc "-- Vị trí kho --", ô tìm khớp cả vị trí; form Sửa/Tạo thẻ kho thêm ô "Vị trí trong kho (dãy / kệ)" (gửi cả khi rỗng = xoá
  được). Chưa chạy migration: cột ghi "— chưa có cột —", không có ✎, ô trong form readonly kèm câu `sqlcmd` (§0.1-3).
- `backend/utils/kiem_cot_migration.js` +1 dòng v944; bộ kiểm mới `backend/utils/kiem_vi_tri_kho.js` (45 phép: chạy thật `chuanViTriKho`, thứ tự route, 4 đường
  ghi); `kiem_ma_vach_the_kho.js` lật 2 phép theo §5 (data-search có ViTriKho; colspan 19/18 — phép colspan đã đỏ từ v10.49 mà chưa ai lật).
  Đã chạy 33 bộ kiểm đọc khohang: đỏ còn lại là lỗi cũ không dính bản này (`kiem_quyen_route_chi_doc` hopdong/khoanvay/payroll; `kiem_anh_mau_lenh`
  sập vì khai trùng `fTN` — tách việc riêng; `kiem_gia_nhap_ma_hang` thiếu jsdom; `kiem_ton_am` cần CSDL).

**Nguyen làm** (đúng thứ tự): (1) `COPY_LEN_MAY_CHU.bat`; (2) trên máy chủ `sqlcmd -S . -E -d QLNoiBo -i database\migration_v944.sql`; (3) `pm2 restart
qlnoibo` (đổi file backend); (4) Ctrl+F5 → Thẻ kho hàng hoá. Tôi tự kiểm: `PUT /api/khohang/items/1/vitri` không đăng nhập ⇒ 401, đường bịa ⇒ 404, md5.

| Nghiệm thu | Mong đợi |
|---|---|
| Tab Thẻ kho, bấm ✎ cột Vị trí kho, gõ "Dãy A - Kệ 3", Enter | ô đổi ngay, toast "…vị trí = Dãy A - Kệ 3", không vẽ lại bảng |
| Mã thứ hai bấm ✎ | gợi ý sẵn "Dãy A - Kệ 3" |
| Ô lọc "-- Vị trí kho --" chọn "Dãy A - Kệ 3" | chỉ còn các mã ở đó; gõ "kệ 3" vào ô tìm cũng ra |
| Sửa thẻ kho → ô "Vị trí trong kho" xoá trắng → Lưu | cột về "— chưa có —" |
| Chưa chạy migration_v944 | cột ghi "— chưa có cột —", không có ✎; form readonly + câu sqlcmd; lưu form vẫn OK (các ô khác không mất) |
| Xuất Excel | có cột "Vị trí kho (dãy / kệ)" |

**Giả định để anh bác**: (1) vị trí theo **mã hàng**, không theo màu/size (nếu một mã nằm hai chỗ theo màu thì nói, sẽ chuyển xuống `TheKhoChiTietMau`);
(2) chữ tự do, không bắt chọn từ danh mục dãy/kệ cố định — bước sơ đồ sẽ biến các chuỗi này thành điểm trên ảnh; (3) phiếu bán hàng / soạn hàng chưa
hiện vị trí — làm khi anh cần (cột đã có sẵn trong `GET /items` nên chỉ là một ô hiển thị).

**Nguyen chốt ngay sau đó (30/12)**: *"vị trí theo mã hàng"* — giả định (1) đúng; và vị trí nhập **ở công đoạn Kho nhập của Ghi tiến độ** → §150.

## §150. v11.74 — Vị trí kho nhập **ngay ở công đoạn Kho nhập (Ghi tiến độ)**; phiếu nhập kho có cột **SL kho nhập theo màu** để đối chiếu

> Nguyen 30/12/2026: *"vị trí theo mã hàng, vị trí nhập khi công đoạn kho nhập ở ghi tiến độ nhập vào"* và *"Thẻ kho hàng hóa: phiếu nhập thêm
> cột sl kho nhập ở từng mầu, lấy số liệu từ công đoạn khoa nhập để đối chiếu"*.

**Phân tích.** Công đoạn Kho nhập = `CongDoanSanXuat.MaCongDoan = 'KN'`, số lượng theo màu ở `TienDoChiTietMau` (CÁI, cộng dồn nhiều đợt theo
`utils/khoNhapHieuLuc`). Lúc ghi Kho nhập, mã hàng **có thể chưa có thẻ kho** (phiếu nhập kho lập sau mới sinh mã — `timHoacTaoMaHang`), nên vị
trí phải có chỗ nằm ở **lệnh** rồi chép sang thẻ kho khi phiếu nhập sinh mã. "Thẻ kho của lệnh" đã có luật ở `anhMauLenh.goiYTheKhoTuLenh`
(MaHang = MaSanPham, rồi `TheKhoHangHoa.DonHangID` = lệnh) — không viết luật thứ hai. SL kho nhập theo màu đã có `getStageActualQtyByColor`
(chính số form Ghi tiến độ hiện) — export ra, không chép CTE; phiếu quy CÁI đã có `QUY_VE_CAI` (`utils/slNhapKhoChungTu`) — thêm bản theo màu
cùng công thức. Hai file đang chạy thật (`qlsx.js`, `nhapkho.js`) chỉ **thêm hook sau khi lưu xong**, có `try/catch`, không đổi câu SQL nào đang có (§0.1-5).

**Sản phẩm.**
- `database/migration_v944.sql` (mở rộng, chạy lại an toàn): + `DonHangSanXuat.ViTriKho NVARCHAR(100) NULL`. `kiem_cot_migration.js` +1 dòng.
- **Mới `backend/utils/viTriKho.js`** — một luật: dò 2 cột (chỉ cache khi đã có), `chuanViTriKho`, `timTheKhoCuaLenh` (luật v10.44, `anhMauLenh`
  gọi lại), `viTriKhoCuaLenh` (thẻ kho > lệnh + gợi ý), `ghiViTriKhoNhap` (ghi lệnh + thẻ kho; rỗng = không đụng; thiếu cột ⇒ `thieuCot`, không
  ném), `dongBoTuLenh` (chép sang thẻ kho **chưa có** vị trí — không ghi đè). `khohang.js` bỏ bản riêng, chỉ gọi util; mọi `require` có gác.
- `qlsx.js`: `GET /orders/:maDH` trả `viTriKho`; `POST /orders/:maDH/tiendo` công đoạn KN nhận `viTriKho`, ghi **sau** khi tiến độ đã lưu, trả
  `data.viTri`; export `slKhoNhapTheoMauCuaLenh`.
- `module.qlsx.js?v=11.74`: form Ghi nhận tiến độ › Kho nhập có ô **"Vị trí trong kho (dãy / kệ)"** (điền sẵn vị trí hiện có, gợi ý, nói sẽ ghi vào
  thẻ kho nào hay chỉ vào lệnh) ngay trên ô "Đã hoàn thành"; sau Gửi, thông báo ghi rõ *"📍 Vị trí kho "…": đã ghi vào thẻ kho X"*.
- `nhapkho.js` + `utils/slNhapKhoChungTu.js`: `docPhieu` / `GET /phieu/:id` / `GET /donhang/:id/goiy` kèm `doiChieu` (KN theo màu + phiếu khác theo
  màu quy CÁI); POST/PUT `/phieu` (từ SX) sau commit chép vị trí từ lệnh sang thẻ kho còn trống, báo trong message.
- `module.nhapkho.js?v=11.74`: form phiếu **từ sản xuất** có cột **"SL kho nhập (CÁI, đối chiếu)"** ở từng dòng màu: *KN · phiếu khác · dòng này ≈*
  ⇒ **còn / đủ / THỪA** (tính lại ngay khi gõ); màn xem phiếu có cột "SL KHO NHẬP (+ phiếu khác)" và tổng — **bản in không đổi**.
- Bộ kiểm `kiem_vi_tri_kho.js` viết lại cho cả v11.73 + v11.74 (9 mục).

**Nguyen làm** (đúng thứ tự): (1) `COPY_LEN_MAY_CHU.bat`; (2) máy chủ: `sqlcmd -S . -E -d QLNoiBo -i D:\QLSX\database\migration_v944.sql` (đã chạy
bản sáng thì **chạy lại** — chỉ thêm cột lệnh); (3) `pm2 restart qlnoibo`; (4) Ctrl+F5. Tôi tự kiểm md5 + 401/404 sau khi anh báo.

| Nghiệm thu | Mong đợi |
|---|---|
| Ghi tiến độ › lệnh đang ở Kho nhập › ô "Vị trí trong kho" gõ "Dãy A - Kệ 3" › Gửi | toast "📍 Vị trí kho "Dãy A - Kệ 3": đã ghi vào thẻ kho <mã>"; tab Thẻ kho cột Vị trí đổi theo |
| Lệnh mà mã **chưa có** thẻ kho | toast "mã chưa có thẻ kho — đã ghi vào lệnh…"; lập phiếu nhập kho từ lệnh ⇒ message "Vị trí kho của <mã>: … (lấy từ công đoạn Kho nhập)" |
| Mở lại form Kho nhập của lệnh đó | ô điền sẵn vị trí đang có; để trống rồi Gửi ⇒ vị trí **giữ nguyên** |
| Lập phiếu nhập kho › chọn lệnh đã ghi KN | cột "SL kho nhập" hiện KN từng màu; gõ số lượng ⇒ "còn / đủ / THỪA" đổi ngay; đổi loại sang NCC ⇒ cột ẩn |
| Xem phiếu từ SX đã lưu | cột SL KHO NHẬP + "phiếu khác"; In phiếu ⇒ khuôn in như cũ |
| Chưa chạy migration (lại) | ô vị trí readonly + câu sqlcmd; Gửi KN vẫn ghi tiến độ bình thường, toast nêu thiếu cột |

**Giả định để anh bác**: (1) để trống ô vị trí lúc ghi Kho nhập = **giữ nguyên** (xoá vị trí thì xoá ở Thẻ kho); (2) ghi đợt sau với vị trí khác =
**đổi** sang chỗ mới (mã nằm một chỗ); (3) sửa một đợt KN đã ghi (nút Sửa trong "Kho nhập đã ghi") **không** có ô vị trí — ghi vị trí qua Gửi
đợt mới hoặc ở Thẻ kho; (4) "dòng này ≈" quy CÁI theo ĐVT đang chọn (chọn Ri ⇒ × tỷ lệ) — khớp cách máy chủ quy khi lưu.

## §151. v11.75 — Lệnh nhập kho mà chưa khai Mã sản phẩm: gắn ngược từ phiếu (tự động từ nay + script chạy một lượt cho phiếu cũ)

> Nguyen 30/12/2026 (ảnh phiếu NK260368 / form phiếu mới / Tem nhãn của lệnh DH2611145): *"sao lại lệch như này. có thể mã này đã nhập kho trước khi
> có tem nhãn và số kho nhập đối chiếu. giờ chạy lại các phiếu nhập đã nhập để đồng bộ lại cả phần tem nhãn"*.

**Phân tích — ba thứ "lệch" trong ảnh có MỘT gốc.** Lệnh DH2611145 **không có `MaSanPham`**. Phiếu NK260368 (từ SX, 14/12) đã sinh mã
**BC27CT05D** (`timHoacTaoMaHang`) nhưng không ai ghi ngược mã về lệnh. Mà *mọi* chỗ đều tra thẻ kho bằng `MaHang = MaSanPham` (luật v10.44):
Tem nhãn báo "chưa khai Mã sản phẩm / mã vạch chưa có / chưa có giá" dù thẻ kho có; form phiếu nhập lần 2 gợi ý "mã mới" + tên lệnh "Bộ bé trai
Rolado 2-7Y" thay vì "Bộ cộc tay bé trai Ronaldo size 2-7" / ĐVT Bộ của thẻ kho; vị trí kho (v11.74) không tìm ra thẻ kho. Cột "SL kho nhập"
ghi "— chưa ghi KN —" là **chuyện khác**: lệnh này chưa từng ghi công đoạn Kho nhập ở Ghi tiến độ (hàng vào thẳng phiếu), nên không có số để
đối chiếu — đúng sự thật, không phải lỗi.

**Sản phẩm.**
- `utils/viTriKho.timTheKhoCuaLenh` (luật "thẻ kho của lệnh", dùng bởi `goiYTheKhoTuLenh` + vị trí kho): thêm **nguồn thứ ba** = mã hàng trên
  phiếu nhập (từ SX, chưa huỷ) gần nhất của lệnh — cùng mối nối cột "Nguồn hàng" ở Thẻ kho đang dùng. Hệ quả tức thì (không cần sửa dữ liệu):
  form phiếu nhập lần 2 của DH2611145 gợi ý đúng BC27CT05D + tên/ĐVT/tỷ lệ của thẻ kho; vị trí kho ghi đúng thẻ kho.
- **Mới `utils/maSanPhamTuPhieu.js`**: lệnh chưa khai `MaSanPham` + các phiếu từ SX của lệnh dùng **đúng một** mã ⇒ gắn mã đó, ghi qua
  `thongTinSanPham.ghiThongTinSP` (đường ghi duy nhất; vẫn nhắc "mã trùng lệnh khác" như khi khai tay). Đã khai mã **khác** phiếu ⇒ `lech`, không
  đụng, nhắc người xem; ≥ 2 mã ⇒ `nhieu_ma`, không đoán. Trả thêm thẻ kho có giá / mã vạch chưa — để biết tem còn thiếu gì.
- `nhapkho.js` POST/PUT (từ SX): sau commit gọi gắn mã (trước bước chép vị trí), message *"Đã gắn Mã sản phẩm BC27CT05D cho lệnh DH… (tem nhãn
  dùng mã này)"* hoặc *"⚠️ Lệnh … khai Mã sản phẩm X nhưng phiếu dùng mã Y"*. require có gác, lỗi không chặn phiếu.
- **Script chạy một lượt** `backend/utils/dong_bo_ma_sp_tu_phieu_nhap.js`: đi qua mọi lệnh có phiếu từ SX; mặc định **xem trước**, `--ghi` mới ghi;
  `--lenh=DH2611145` để thử một lệnh. In từng dòng: gắn / khớp / LỆCH / nhiều mã + "tem: thẻ kho chưa có giá bán / mã vạch". Thoát 1 khi có LỆCH.
  **Không tạo công đoạn Kho nhập từ phiếu** — tiến độ là dữ liệu sản xuất, bịa từ phiếu là so phiếu với chính nó.
- Bộ kiểm `kiem_vi_tri_kho.js` + mục 5b. Không đổi frontend ⇒ không bump `?v=`.

**Nguyen làm**: (1) `.bat`; (2) `pm2 restart qlnoibo`; (3) trên máy chủ:
```
cd /d D:\QLSX\backend
node utils\dong_bo_ma_sp_tu_phieu_nhap.js --lenh=DH2611145          (xem thử một lệnh)
node utils\dong_bo_ma_sp_tu_phieu_nhap.js                           (xem toàn bộ — chưa ghi)
node utils\dong_bo_ma_sp_tu_phieu_nhap.js --ghi                     (ghi)
```
(4) Tem nhãn › In tem theo lệnh › DH2611145: Mã sản phẩm = BC27CT05D; giá / mã vạch lấy từ thẻ kho — thẻ kho chưa có mã vạch thì cấp ở Dải mã vạch GS1
hoặc ✎ cột Mã vạch; chưa có giá thì khai Giá bán ở Thẻ kho (hoặc Giá bán lẻ ở Thông tin sản phẩm). Thành phần vải vẫn khai tay (phiếu không có).

| Nghiệm thu | Mong đợi |
|---|---|
| `--lenh=DH2611145` (xem) | dòng *"DH2611145: gắn Mã sản phẩm BC27CT05D · tem: …"* |
| `--ghi` rồi mở Tem nhãn DH2611145 | hết cảnh báo "chưa khai Mã sản phẩm"; Mã vạch / Giá theo thẻ kho BC27CT05D |
| Lập phiếu nhập › chọn DH2611145 | dòng điền mã BC27CT05D, tên "Bộ cộc tay bé trai Ronaldo size 2-7", ĐVT Bộ (thẻ kho đã có) |
| Phiếu mới từ SX cho lệnh chưa khai mã | message "Đã gắn Mã sản phẩm …" |
| Lệnh khai mã A, phiếu dùng mã B | không đổi gì; script in LỆCH, phiếu lưu vẫn báo ⚠️ |

**Giả định để anh bác**: (1) tên trên tem **không** tự chép từ tên thẻ kho (tem đang lấy `TenSanPhamTem`, trống thì tên lệnh) — muốn tem in
"Bộ cộc tay bé trai Ronaldo size 2-7" thì khai Tên sản phẩm trên tem, hoặc anh nói "lấy tên thẻ kho khi trống" tôi thêm một dòng; (2) không tạo
tiến độ Kho nhập cho lệnh cũ — nếu anh vẫn muốn có số đối chiếu cho phiếu cũ, nói rõ, tôi viết script riêng tạo **một đợt KN = tổng phiếu** (nhưng
khi đó cột đối chiếu luôn "đủ", không còn ý nghĩa kiểm tra).

> **Sửa lại (cùng ngày, §152)**: lệnh DH2611145 **ĐÃ** ghi Kho nhập (ảnh Ghi tiến độ) — "chưa ghi KN" ở §151 là kết luận sai của tôi, nguyên nhân
> thật là hai hệ màu. Giả định (2) vì thế không còn đặt ra.

## §152. v11.76 — Đối chiếu Kho nhập trên phiếu: **hai hệ màu** (màu vải ở Cắt ≠ màu thành phẩm) ⇒ so theo dòng khi cùng màu, luôn so theo **tổng cả lệnh**

> Nguyen 30/12/2026 (ảnh Ghi nhận tiến độ › Kho nhập DH2611145: Chì 109 **198**, Đỏ 40 **200**, Tím than 78 **191**, Xanh 133 **192**): *"công đoạn
> nhập cho lệnh 145 đã có. bạn đọc lại quy tắc khi công đoạn kho nhập nhập thì mới hiện lệnh sx ở phiếu nhập kho mà"*.

**Phân tích — tôi sai ở đâu.** Cột v11.74 khớp theo `MauSacID`. Kho nhập ghi theo **màu vải** của công đoạn Cắt (`getCatMauList` ← cây vải ←
`DanhMucVai.MauSacID`: "Chì 109", "Đỏ 40"…), còn phiếu nhập / tem dùng **màu thành phẩm** khai tay ở Tem nhãn (`DonHangAnhMau`: "Kem Chì", "Kem
đỏ"…). Hai bộ `MauSacID` khác nhau, CSDL **không có mối nối** (DonHangAnhMau chỉ có MauSacID thành phẩm), và theo §5 (v10.75) **không được đoán khớp
theo tên** ("Kem Chì" ≈ "Chì 109"? "Thiên thanh" ≈ "Tím than 78"?). Nên không dòng nào khớp, và câu "— chưa ghi KN —" là sai sự thật. Chính vì
hai hệ màu này mà luật "lệnh hiện ở phiếu nhập khi đã ghi Kho nhập" (v9.09, `locLenhChoPhieuNhap`) từ trước đã so **tổng cái**, không so theo màu.

**Sản phẩm.**
- Dòng: cùng `MauSacID` (màu chép từ vải, hoặc lệnh không cắt ở nhà) ⇒ so theo dòng như v11.74; khác ⇒ *"— khác hệ màu, xem tóm tắt —"* (tooltip
  giải thích); chỉ khi lệnh **thật sự** chưa ghi Kho nhập mới ghi *"— lệnh chưa ghi Kho nhập —"*.
- **Tóm tắt cả lệnh** dưới bảng (form Lập/Sửa — tính lại khi gõ; màn Xem — không in): *Kho nhập đã ghi (theo màu ở Cắt): Chì 109 198 · Đỏ 40 200 ·
  Tím than 78 191 · Xanh 133 192 = 781 cái · phiếu khác 0 · phiếu này 774 ⇒ còn 7* — tổng thì luôn so được, và người kho nhìn tên màu vải cạnh
  tên màu thành phẩm tự đối chiếu được từng màu (Kem Chì 198 ↔ Chì 109 198).
- Máy chủ (`nhapkho.js dungDoiChieu`): KN kèm **tên màu** + tổng; phiếu khác + tổng; "phiếu này" quy CÁI bằng **cùng** `QUY_VE_CAI`
  (`slPhieuNhapTheoMauCuaDon` thêm `chiPhieuNKID`). Không migration. `module.nhapkho.js?v=11.76`. Bộ kiểm lật phép v11.74 (§5).

**Nguyen làm**: `.bat` → `pm2 restart qlnoibo` → Ctrl+F5 → Thẻ kho › Phiếu nhập kho › mở NK260368 (Xem) và Lập phiếu chọn DH2611145.

| Nghiệm thu | Mong đợi |
|---|---|
| Xem NK260368 | dưới bảng: *Kho nhập đã ghi: Chì 109 198 · Đỏ 40 200 · Tím than 78 191 · Xanh 133 192 = 781 cái · phiếu khác 0 · phiếu này 774 ⇒ còn 7* |
| Lập phiếu › chọn DH2611145 › gõ số | cột từng dòng ghi "khác hệ màu, xem tóm tắt"; tóm tắt đổi ngay theo số gõ |
| Lệnh có màu chép từ vải | cột từng dòng so được như v11.74 |
| In phiếu | không có tóm tắt |

**Giả định để anh bác**: muốn so **từng màu** khi hai hệ màu khác nhau thì phải có bảng nối "màu vải ↔ màu thành phẩm" của lệnh (một ô chọn ở Tem nhãn ›
Thông tin sản phẩm cạnh mỗi màu) — làm được, anh nói thì tôi làm; chưa làm vì là dữ liệu mới phải khai tay cho từng lệnh.

**Quy ước mới (anh chốt 30/12)**: tôi **không tự đẩy GitHub**; mỗi bản vẫn commit cục bộ, chỉ `git push` khi anh báo "commit github / đưa lên".
Bản v11.76 này: **chưa đẩy**.

## §153. v11.77 — Mối nối **màu thành phẩm ↔ màu vải** của lệnh (`DonHangAnhMau.MauVaiID`, migration_v945) ⇒ phiếu nhập đối chiếu Kho nhập **từng màu**

> Nguyen 31/12/2026: *"cần một mối nối "màu vải ↔ màu thành phẩm" khai ở Tem nhãn › Thông tin sản phẩm (một ô chọn cạnh mỗi màu"*.

**Phân tích.** Kho nhập ghi theo màu VẢI của sổ Cắt (`getCatMauList`: Chì 109, Đỏ 40…), phiếu / tem theo màu THÀNH PHẨM khai tay (`DonHangAnhMau`:
Kem Chì, Kem đỏ…). Mối nối là dữ liệu **người quyết định** (§5: không đoán theo tên) ⇒ một cột trên chính bảng màu thành phẩm của lệnh:
`DonHangAnhMau.MauVaiID` (FK MauSac). Màu thành phẩm **chính là** một màu vải (chép từ vải, cùng `MauSacID`) thì nối **ngầm**, không cần khai.
Hai màu thành phẩm có thể cùng một màu vải (cắt chung vải, in khác) ⇒ khi so thì **gộp** các dòng cùng màu vải rồi so với Kho nhập của màu vải đó.

**Sản phẩm.**
- `database/migration_v945.sql`: `ALTER TABLE DonHangAnhMau ADD MauVaiID INT NULL` + FK (gác v918, COL_LENGTH, chạy lại an toàn). `kiem_cot_migration` +1.
- `utils/anhMauLenh.js`: `coCotMauVai` (cache khi đã có), `anhMauCuaLenh` trả `MauVaiID`, `mauVaiCuaLenh` (sổ Cắt ∪ dòng vải Chính), `datMauVaiChoMau`
  (gác cột nêu file; màu vải phải thuộc lệnh; rỗng = bỏ nối), `noiMauVai` (bản đồ cho phiếu: khai tay > nối ngầm).
- `routes/temnhan.js`: `GET /ttsp/:id/mau` kèm `mauVai` + `coCotMauVai`; **`PUT /ttsp/:id/mau/:mauSacID/mau-vai`** (quyền SUA).
- `module.temnhan.js?v=11.77` — 🎨 Màu: cột **"Màu vải (Cắt)"** với ô chọn cạnh mỗi màu (*— chưa nối —* / Chì 109 / Đỏ 40 /… ; màu chỉ có ở dòng vải
  ghi "(dòng vải)"); đổi là ghi ngay; chưa chạy v945 ⇒ ghi "chưa có cột — chạy migration_v945".
- `routes/nhapkho.js` + `module.nhapkho.js?v=11.77`: `doiChieu` kèm bản đồ `mauVai` / `tenMauVai` và phiếu gộp theo màu vải; dòng phiếu so với Kho nhập
  của **màu vải đã nối** (ghi tên màu vải cạnh số khi khác tên), gộp "N dòng cùng màu vải"; tóm tắt ghi *"Chì 109 198 (phiếu 198 ⇒ đủ)"* từng màu; dòng
  chưa nối ghi *"— chưa nối màu vải, xem tóm tắt —"* và chỉ đúng chỗ nối. Thiếu cột / thiếu util ⇒ bản đồ rỗng ⇒ hành vi v11.76.
- Bộ kiểm `kiem_vi_tri_kho.js` mục 8b (+ lật 3 phép v11.76 theo §5); `kiem_tem_in_truc_tiep.js` đổi `?v=` temnhan.

**Nguyen làm**: (1) `.bat` (13 file); (2) `sqlcmd -S . -E -d QLNoiBo -i D:\QLSX\database\migration_v945.sql`; (3) `pm2 restart qlnoibo`; (4) Ctrl+F5 →
Tem nhãn › Thông tin sản phẩm › DH2611145 › 🎨 Màu: nối Kem Chì → Chì 109, Kem đỏ → Đỏ 40, Thiên thanh → Tím than 78, Xanh → Xanh 133 → mở phiếu
NK260368 (Xem) / Lập phiếu chọn DH2611145.

| Nghiệm thu | Mong đợi |
|---|---|
| 🎨 Màu của DH2611145 | mỗi màu có ô chọn màu vải; chọn xong toast *"Kem Chì ↔ màu vải Chì 109…"*; mở lại vẫn giữ |
| Xem NK260368 sau khi nối | cột SL KHO NHẬP: Kem đỏ 200 (Đỏ 40), Thiên thanh 191 (Tím than 78), Xanh 192 (Xanh 133), Kem Chì 198 (Chì 109); tóm tắt từng màu *"(phiếu … ⇒ còn/đủ)"* |
| Lập phiếu › DH2611145 › gõ số | từng dòng ra *còn / đủ / THỪA* theo màu vải; dòng chưa nối ghi "chưa nối màu vải" |
| Lệnh có màu chép từ vải | không cần nối, ô chọn đã sẵn chọn chính màu đó (nối ngầm) |
| Chưa chạy v945 | ô chọn thay bằng chữ "chưa có cột — chạy migration_v945"; phiếu vẫn đối chiếu theo tổng |

**Giả định để anh bác**: (1) mối nối theo **lệnh** (cùng tên màu thành phẩm ở lệnh khác phải nối lại — vì màu vải mỗi lệnh khác); (2) một màu thành
phẩm nối **một** màu vải; nhiều màu thành phẩm cùng một màu vải thì gộp khi so; (3) không tự gợi ý theo tên.

Bản v11.77: **chưa đẩy GitHub** (quy ước 30/12). **Giả định (2) bị bác ngay (§154)**: một màu thành phẩm nối được 2–3 màu vải.

## §154. v11.78 — **Một màu thành phẩm nối NHIỀU màu vải** (tích chọn), mỗi màu vải thuộc **một** màu; bảng `DonHangMauVai` (migration_v946); đối chiếu theo **nhóm**

> Nguyen 31/12/2026 (ảnh 🎨 Màu DH2612249: Đen = Đen + Đen 02): *"1 mầu có thể nối được 2 hoặc 3 mầu vải cắt"*; (ảnh DH2612241, ô chọn mờ) *"sao lại mờ
> không nối được"*; rồi chốt cách làm: *"1 mầu nối được nhiều mầu vải cắt: chọn mầu rồi tích vào các mầu nối vào, mầu vải tích nối màu này rồi thì không
> nối vào mầu khác nữa"*.

**Phân tích.** (a) Quan hệ 1–N ⇒ cột đơn `DonHangAnhMau.MauVaiID` (v945) không đủ, cần **bảng nối** `DonHangMauVai (DonHangID, MauSacID, MauVaiID)`;
v945 vừa chạy sáng nay ⇒ v946 **chép** mối nối đã khai từ cột sang bảng, **không xoá cột** (mã không ghi cột nữa, đọc lùi khi chưa có bảng).
(b) "Mờ không nối được": ô chọn của v11.77 bị khoá khi lệnh **không ra màu vải nào** — DH2612241 sổ Cắt không đọc ra màu và không khai dòng vải Chính.
Thêm nguồn thứ ba: **màu mà công đoạn Kho nhập đã ghi** (cùng hàm `slKhoNhapTheoMauCuaLenh` của phiếu) — đó mới là thứ cần nối tới. (c) Mỗi màu vải
thuộc tối đa **một** màu thành phẩm: màn hình làm mờ + ghi tên màu đang giữ, máy chủ chặn (kể cả nối ngầm). (d) Đơn vị so sánh = **nhóm** liên thông
(`anhMauLenh.nhomHoa`, union-find thuần): Kho nhập của nhóm = Σ màu vải trong nhóm ("Đen" nối Đen + Đen 02 ⇒ KN = KN(Đen) + KN(Đen 02)).

**Sản phẩm.**
- `database/migration_v946.sql`: tạo bảng (UNIQUE lệnh+màu+vải, cascade theo lệnh, FK MauSac ×2), chép từ cột v945 (chạy lại không nhân đôi).
- `utils/anhMauLenh.js`: `coBangMauVai`, `lienKetMauVai` (bảng › lùi cột v945), `anhMauCuaLenh` trả `MauVaiIDs` (mảng) + `MauVaiID` (tương thích),
  `mauVaiCuaLenh` += màu Kho nhập đã ghi, `datMauVaiChoMau(pool, lệnh, màu, mảng)` thay cả bộ trong transaction + **chặn màu vải đã thuộc màu khác**,
  `nhomHoa` (thuần, bộ kiểm chạy thật), `noiMauVai` trả `nhomDs / nhomTP / nhomVai`.
- `routes/temnhan.js`: GET kèm `coBangMauVai`; PUT nhận `{ mauVaiIds: [...] }` (vẫn nhận `mauVaiId` đơn).
- `module.temnhan.js?v=11.78` 🎨 Màu: ô "Màu vải (Cắt)" = **dãy ô tích** các màu vải của lệnh; tích/bỏ tích là ghi ngay; màu vải đã thuộc màu khác
  **mờ** + ghi "(tên màu đang giữ)"; màu chép từ vải tích sẵn "(chính nó)". Lệnh không có màu vải ⇒ ghi "lệnh chưa có màu vải" (không còn ô mờ khó hiểu).
  Chưa chạy v946 ⇒ "chưa có bảng — chạy migration_v946".
- `routes/nhapkho.js` + `module.nhapkho.js?v=11.78`: `doiChieu` theo nhóm (`nhomDs` = { id, ten "Đen + Đen 02", knTong }); dòng phiếu so với Kho nhập của
  nhóm; tóm tắt liệt kê theo nhóm; màu Kho nhập chưa ai nối vẫn liệt kê riêng. Máy chủ cũ (không `nhomDs`) ⇒ màn hình lùi về từng màu như v11.76.
- Bộ kiểm `kiem_vi_tri_kho.js` mục 8c (+ chạy thật `nhomHoa`; lật các phép v11.77 đổi hành vi — §5). `kiem_cot_migration` +1 dòng v946.

**Nguyen làm**: (1) `.bat`; (2) `sqlcmd -S . -E -d QLNoiBo -i D:\QLSX\database\migration_v946.sql` (chép luôn mối nối đã khai bằng v945);
(3) `pm2 restart qlnoibo`; (4) Ctrl+F5 → 🎨 Màu DH2612249: dòng Đen tích "Đen" và "Đen 02"; DH2612241: giờ có ô tích (màu Kho nhập đã ghi).

| Nghiệm thu | Mong đợi |
|---|---|
| 🎨 Màu DH2612249, dòng Đen tích Đen rồi Đen 02 | toast *"Đen ↔ màu vải Đen + Đen 02"*; ở các dòng khác, Đen / Đen 02 **mờ** và ghi "(Đen)"; mở lại vẫn giữ |
| Bỏ tích Đen 02 ở dòng Đen | dòng khác lại tích được Đen 02 |
| DH2612241 (hôm qua mờ) | có ô tích theo các màu Kho nhập đã ghi của lệnh |
| Phiếu nhập kho lệnh DH2612249 | dòng Đen: KN = KN(Đen) + KN(Đen 02), ghi "(Đen + Đen 02)"; tóm tắt *"Đen + Đen 02 N (phiếu … ⇒ …)"* |
| Mối nối đã khai bằng v945 (DH2611145) | sau v946 vẫn còn (đã chép sang bảng) |
| Chưa chạy v946 | 🎨 Màu ghi "chưa có bảng"; phiếu vẫn dùng mối nối cũ ở cột v945 (đọc lùi) |

**Giả định để anh bác**: (1) lệnh **không cắt ở nhà** (Kho nhập ghi theo màu thành phẩm) thì không cần nối — hai hệ màu trùng nhau, phiếu tự so theo dòng;
(2) cột v945 để nguyên, không còn ghi; (3) không gợi ý theo tên.

Bản v11.78: **chưa đẩy GitHub**.

**v11.78c (31/12, lỗi thật anh gặp ngay khi tích)**: toast *"Lỗi máy chủ: Ambiguous column name 'MauSacID'"* — câu kiểm "màu thành phẩm khác" trong
`datMauVaiChoMau` viết `SELECT MauSacID, TenMau` khi JOIN `DonHangAnhMau` với `MauSac` (hai bảng cùng cột). Sửa `a.MauSacID, s.TenMau`; bộ kiểm thêm phép
bắt câu JOIN không ghi bí danh. Chỉ đổi `backend/utils/anhMauLenh.js` ⇒ **`.bat` → `pm2 restart qlnoibo`** là tích được (không migration, không `?v=`).

## §155. v11.79 — Lệnh **chưa cắt** vẫn nối được màu vải: thêm nguồn "vải đã xuất", "chỉ định vải", dòng vải gõ tự do khớp tên; ô trống nói rõ **vì sao**

> Nguyen 31/12/2026 (ảnh 🎨 Màu DH2612248: cả 4 màu ghi "lệnh chưa có màu vải"): *"cột mầu sắc vải cắt bị mờ không nối được là sao"*.

**Phân tích.** DH2612248 là lệnh mới: chưa ghi Cắt, chưa ghi Kho nhập, và dòng vải ở Ra lệnh SX **gõ màu tự do** (`DonHangChiTietVai.TenMauTuDo`,
`MauSacID` NULL — từ v10.75 màu ở Ra lệnh SX chỉ tham khảo) ⇒ ba nguồn của v11.78 đều trống, mà chữ "lệnh chưa có màu vải" không nói phải làm gì.
Vải của lệnh **trước khi cắt** vẫn biết được từ hai chỗ có `MauSacID` thật: **vải đã xuất cho lệnh** (`PhieuXuatVai → VaiCay → DanhMucVai.MauSacID` —
chính cây sẽ cắt, chính màu Kho nhập sẽ ghi theo) và **chỉ định vải SX** (`ChiDinhVaiSX.MauSacID`). Dòng vải gõ tự do mà **khớp đúng tên** một màu trong
danh mục màu thì dùng (cùng miền "màu vải", không phải đoán thành phẩm ↔ vải — §5); không khớp thì ghi tên ra để người dùng biết. Lệnh **không cắt ở
nhà** (giao gia công / đóng gói): Kho nhập ghi theo chính màu thành phẩm ⇒ nói "không cần nối".

**Sản phẩm.** `anhMauLenh.mauVaiCuaLenhChiTiet` (6 nguồn + `nguon` đếm từng nguồn + `catONha`; `mauVaiCuaLenh` = `.ds`); `qlsx.__raSoat` export thêm
`lenhCatONha`; `GET /ttsp/:id/mau` trả `mauVaiNguon`; `module.temnhan.js?v=11.79` 🎨 Màu: ô trống ghi *"chưa có màu vải để nối — sổ Cắt: chưa ghi ·
Kho nhập: chưa ghi · vải đã xuất: 0 · chỉ định vải: 0 · dòng vải Chính có màu danh mục: 0 (gõ tự do: Nâu, Da… — không khớp tên màu nào trong danh mục).
Nối được sau khi xuất vải / ghi Cắt; hoặc ở Ra lệnh SX chọn màu dòng vải từ danh mục"*. Bộ kiểm mục 8d.

**Nguyen làm**: `.bat` (9 file) → `pm2 restart qlnoibo` → Ctrl+F5 → 🎨 Màu DH2612248. Không migration.

| Nghiệm thu | Mong đợi |
|---|---|
| DH2612248 đã **xuất vải** cho lệnh | có ô tích theo màu các cây vải đã xuất |
| DH2612248 chưa xuất vải, chưa cắt, dòng vải gõ tự do | dòng chữ nêu rõ từng nguồn + tên màu gõ tự do + việc phải làm (xuất vải / ghi Cắt / chọn màu từ danh mục) |
| Lệnh giao gia công đóng gói | "không cắt ở nhà — không cần nối" |
| DH2612249 (đã nối hôm nay) | không đổi |

**Giả định để anh bác**: (1) màu gõ tự do chỉ dùng khi **trùng đúng tên** danh mục (không "gần giống"); (2) chỉ định vải chỉ lấy dòng Chính; (3) vải đã
xuất không lọc phiếu huỷ (`getVaiCayDaXuatChoDon` của qlsx cũng không) — nếu kho hay huỷ phiếu xuất thì nói, tôi thêm điều kiện.

Bản v11.79: **chưa đẩy GitHub**.

**v11.80 (31/12, anh chốt ngay sau)**: *"lệnh giao gia công đóng gói cũng nối lấy từ pxk kho vải, lấy vải chính. các lệnh đã xuất vải lấy theo vải chính
không lấy vải phụ"*. (a) Nguồn "vải đã xuất" chỉ lấy dòng phiếu xuất khai **KieuVai = Chính**; lệnh chưa khai Kiểu ở dòng nào thì lấy hết — đúng mốc L3
của `cayThanhPham.donCoKhaiKieuVai` (cùng luật với sổ Cắt, không chép bộ lọc riêng). (b) **Bỏ** nhánh "không cắt ở nhà — không cần nối" của v11.79: lệnh
đóng gói cũng nối theo vải chính trên PXK; ô trống chỉ ghi chú thêm "lệnh không cắt ở nhà — nối theo vải chính trên phiếu xuất kho vải".
`module.temnhan.js?v=11.80`. **Nguyen làm**: `.bat` (7 file) → `pm2 restart qlnoibo` → Ctrl+F5. Giả định: dòng PXK không khai Kiểu (NULL) ở lệnh ĐÃ khai Kiểu
dòng khác ⇒ coi là không-chính (bỏ) — muốn coi là chính thì nói.

**v11.80b (31/12, Nguyen: *"nhớ viết các migration vào cài đầy đủ"*)**: thêm `migration_v944/v945/v946` vào `BO_SUNG` của `database/tao_file_cai_dat.js`
(thứ tự bắt buộc v945 < v946) rồi chạy `node database\tao_file_cai_dat.js` ⇒ `CAI_DAT_DAY_DU.sql` gộp thành **178 mục** (176–178), tự kiểm đủ mục / nguyên
văn / không lẫn script một lần. Bộ kiểm `kiem_vi_tri_kho.js` mục 1 thêm 4 phép canh việc này. Máy chủ đang chạy KHÔNG chạy file cài đặt — chỉ máy mới.
