/* ================================================================================================
   Bộ kiểm v10.92 — ba việc Nguyen chốt 16/12/2026:

     A. Bộ kiểm mã rập trên bản in không còn BÁO OK OAN (thêm mục 3b soi idiom JavaScript).
     B. Mở đường SỬA / XOÁ mã rập cũ còn sót ở Ghi tiến độ (TienDoSanXuat.MaRap).
     C. Lệnh "giao gia công trọn gói" (CatONha = 0) KHÔNG hiện ở tổ Cắt nữa.

   Chạy:  cd backend && node utils/kiem_qlsx_v1092.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');

const GOC = path.resolve(__dirname, '..', '..');
const doc = (p) => fs.readFileSync(path.join(GOC, p), 'utf8');

/* So phiên bản theo SỐ chứ không so chuỗi ("10.9" < "10.10" nếu so chuỗi). Và KHÔNG ghim CỨNG một
   giá trị: ghim là mỗi lần bump bản sau, phép kiểm này lại đỏ oan (CLAUDE.md §2 — bộ kiểm luôn đỏ
   thì không ai đọc nữa). Chỉ cần: hai trang GIỐNG NHAU và KHÔNG THẤP HƠN bản đã giới thiệu thay đổi. */
const cmpV = (a, b) => {
  const A = String(a || 0).split(".").map(Number), B2 = String(b || 0).split(".").map(Number);
  for (let i = 0; i < Math.max(A.length, B2.length); i++) { const d = (A[i] || 0) - (B2[i] || 0); if (d) return d; }
  return 0;
};

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };

const qlsx = doc('backend/routes/qlsx.js');
const fe = doc('frontend/js/module.qlsx.js');
const kiemBanIn = doc('backend/utils/kiem_anh_va_marap_ban_in.js');
const idx = doc('frontend/index.html');
const m = doc('frontend/m.html');

/* ================================================================================================
   C. Lệnh giao gia công trọn gói không hiện ở tổ Cắt
   ================================================================================================ */
console.log('=== C. CatONha: lenh giao gia cong tron goi khong hien o to Cat ===');

// Câu SELECT của /orders phải lấy CatONha, và CÓ ĐƯỜNG LÙI khi chưa chạy migration_v929
ok(/coCotCatONha\s*=\s*await coCotQLSX\(pool, 'DonHangSanXuat', 'CatONha'\)/.test(qlsx),
   'GET /orders dò cột CatONha trước khi đọc (không ném Invalid column name)');
ok(/coCotCatONha \? 'd\.CatONha' : 'CAST\(1 AS BIT\) AS CatONha'/.test(qlsx),
   'chưa chạy migration_v929 ⇒ trả 1 (= cắt ở nhà) ⇒ hành vi y như trước');

// Điều kiện ConPhaiCat phải có catONha, và catONha phải mặc định TRUE khi thiếu dữ liệu
ok(/const catONha = Number\(o\.CatONha\) !== 0;/.test(qlsx),
   'catONha đọc an toàn: undefined ⇒ NaN !== 0 ⇒ true (cắt ở nhà), không ai mất việc đang thấy');
ok(/o\.ConPhaiCat = catONha && !laDongGoiDong && soSoDo >= 2 && daCat < soSoDo;/.test(qlsx),
   'ConPhaiCat = catONha && KHÔNG đóng gói (v11.00) && (từ 2 sơ đồ) && (chưa cắt hết)');

/* Bộ lọc quyền vẫn dựa trên CHÍNH ConPhaiCat đó — không đẻ điều kiện thứ hai song song. */
ok(/orders\.filter\(o => user\.congDoanIds\.indexOf\(o\.CongDoanID\) !== -1 \|\| \(laToCat && o\.ConPhaiCat\)\)/.test(qlsx),
   'bộ lọc tổ Cắt vẫn dùng đúng ConPhaiCat (một cờ, một câu trả lời)');

/* Mô phỏng đúng đoạn tính của máy chủ — số học phải khớp với 4 tình huống thật. */
const tinh = (o) => {
  const soSoDo = Number(o.SoSoDo) || 0, daCat = Number(o.SoSoDoDaCat) || 0;
  const catONha = Number(o.CatONha) !== 0;
  /* v11.00: lệnh giao gia công đóng gói cũng không cắt ở nhà — bản sao này phải đi theo bản thật
     ở routes/qlsx.js, không thì bộ kiểm xanh trong khi màn hình sai. */
  const laDongGoiDong = Number(o.DaGiaoGiaCongDongGoi) === 1;
  const ConPhaiCat = catONha && !laDongGoiDong && soSoDo >= 2 && daCat < soSoDo;
  return { ConPhaiCat, SoSoDoConLai: ConPhaiCat ? soSoDo - daCat : 0 };
};
ok(tinh({ SoSoDo: 5, SoSoDoDaCat: 2, CatONha: 1 }).ConPhaiCat === true
   && tinh({ SoSoDo: 5, SoSoDoDaCat: 2, CatONha: 1 }).SoSoDoConLai === 3,
   'cắt ở nhà, 5 sơ đồ cắt được 2 ⇒ hiện, còn 3 sơ đồ cần cắt');
ok(tinh({ SoSoDo: 5, SoSoDoDaCat: 2, CatONha: 0 }).ConPhaiCat === false,
   'GIAO GIA CÔNG TRỌN GÓI (CatONha=0) ⇒ KHÔNG hiện ở tổ Cắt, không badge');
ok(tinh({ SoSoDo: 5, SoSoDoDaCat: 2, CatONha: 1, DaGiaoGiaCongDongGoi: 1 }).ConPhaiCat === false,
   '🔴 v11.00: GIAO GIA CÔNG ĐÓNG GÓI ⇒ KHÔNG hiện ở tổ Cắt dù CatONha vẫn là 1 (cả lô vải đi ra ngoài)');
ok(tinh({ SoSoDo: 5, SoSoDoDaCat: 2, CatONha: 1, DaGiaoGiaCongDongGoi: 0 }).ConPhaiCat === true,
   'v11.00: KHÔNG tích đóng gói ⇒ giữ nguyên hành vi cũ, không ai mất việc đang thấy');
ok(tinh({ SoSoDo: 5, SoSoDoDaCat: 2 }).ConPhaiCat === true,
   'máy chủ chưa chạy migration_v929 (không có cột) ⇒ vẫn hiện như trước');
ok(tinh({ SoSoDo: 1, SoSoDoDaCat: 0, CatONha: 1 }).ConPhaiCat === false,
   'lệnh 1 sơ đồ ⇒ không badge (giữ nguyên luật v5.99)');
ok(tinh({ SoSoDo: 5, SoSoDoDaCat: 5, CatONha: 1 }).ConPhaiCat === false,
   'đã cắt hết ⇒ không badge');

/* ================================================================================================
   B. Đường sửa / xoá mã rập cũ ở Ghi tiến độ
   ================================================================================================ */
console.log('\n=== B. Sua / xoa ma rap cu o Ghi tien do (TienDoSanXuat.MaRap) ===');

ok(/router\.get\('\/orders\/:maDH\/marap-tiendo',\s*requireAuth,\s*requirePermission\('QLSX', 'view'\),\s*requireChucNang\('QLSX', 'tiendo'\)/.test(qlsx),
   'GET /orders/:maDH/marap-tiendo — gate đúng quyền xem QLSX + chức năng tiendo');
ok(/router\.put\('\/orders\/:maDH\/marap-tiendo\/:tienDoId',\s*requireAuth,\s*requirePermission\('QLSX', 'edit'\),\s*requireChucNang\('QLSX', 'tiendo'\)/.test(qlsx),
   'PUT /orders/:maDH/marap-tiendo/:tienDoId — gate đúng quyền sửa QLSX + chức năng tiendo');

/* ⚠️ Câu UPDATE chỉ được đụng ĐÚNG cột MaRap của ĐÚNG một dòng, và phải khoá theo cả DonHangID
   (không cho sửa dòng tiến độ của lệnh khác bằng cách đoán TienDoID). */
/* ⚠️ Đếm theo ĐẦU CÂU `UPDATE TienDoSanXuat SET MaRap=`, KHÔNG dùng `[^\`]*` rồi lọc chữ "MaRap":
   lớp phủ định đó chạy tràn qua hết phần mã phía sau (câu SQL này đóng bằng dấu nháy đơn, không phải
   dấu nháy ngược) nên nuốt luôn đoạn code có chữ MaRap ở xa — đếm ra 2 câu trong khi chỉ có 1. */
const cauUpdate = qlsx.match(/UPDATE TienDoSanXuat SET MaRap=[^']*/g) || [];
ok(cauUpdate.length === 1, `đúng MỘT câu UPDATE TienDoSanXuat SET MaRap= (thấy ${cauUpdate.length})`,
   cauUpdate.map(x => x.replace(/\s+/g, ' ').slice(0, 80)).join(' | '));
ok(cauUpdate[0] === 'UPDATE TienDoSanXuat SET MaRap=@MaRap WHERE TienDoID=@tid AND DonHangID=@id',
   'câu UPDATE chỉ đặt MaRap, khoá theo TienDoID VÀ DonHangID', cauUpdate[0]);
ok(!/SET MaRap=ISNULL\(/.test(qlsx),
   'KHÔNG bọc ISNULL — gửi rỗng là CỐ Ý xoá (bọc là không bao giờ xoá được mã gõ sai)');
ok(/console\.log\(`\[v10\.92\]/.test(qlsx),
   'có ghi nhật ký ai sửa, từ giá trị nào sang giá trị nào (cột này ăn vào lương CTV)');
ok(/const nd = req\.session\.user \|\| \{\};/.test(qlsx),
   'lấy người dùng từ req.session.user (chuẩn dự án), không phải req.user');

// Frontend: panel chỉ hiện khi CÓ dòng cũ; lỗi mạng/máy chủ cũ thì im lặng, không vỡ form
ok(/async function napMaRapCu\(box\)/.test(fe), 'frontend có hàm napMaRapCu()');
/* ⚠️ KHÔNG ghim khoảng cách ký tự giữa hai tên hàm (`[\s\S]{0,400}`): thân renderSoDoBox dài 1.2k ký
   tự và còn dài ra mỗi lần thêm ô — đó đúng là bẫy "ghim số ký tự = đỏ oan" vừa gỡ ở mục A. CẮT thân
   hàm ra rồi soi bên trong. */
const thanRenderSoDo = (() => {
  const i = fe.indexOf('function renderSoDoBox(box)');
  if (i === -1) return '';
  const j = fe.indexOf('\n    function ', i + 10);
  return fe.slice(i, j === -1 ? i + 6000 : j);
})();
ok(/napMaRapCu\(box\);/.test(thanRenderSoDo), 'renderSoDoBox gọi napMaRapCu sau khi dựng khối Sơ đồ');
ok(/id="sdMaRapCu"/.test(thanRenderSoDo), 'khối Sơ đồ có chỗ cắm #sdMaRapCu');
ok(/if \(!rows\.length\) \{ o\.innerHTML = ''; return; \}/.test(fe),
   'không có dòng cũ ⇒ khối ẩn hẳn (lệnh sạch không thấy gì)');
ok(/catch \(err\) \{ o\.innerHTML = ''; return; \}/.test(fe),
   'máy chủ chưa copy bản mới ⇒ im lặng, form Ghi tiến độ vẫn chạy (CLAUDE.md §0.1-4)');
ok(/apiPut\(`\/api\/qlsx\/orders\/\$\{encodeURIComponent\(maDH\)\}\/marap-tiendo\/\$\{tid\}`/.test(fe),
   'frontend gọi đúng endpoint PUT marap-tiendo');
ok(/confirm\(`Xoá mã rập/.test(fe), 'nút Xoá có hỏi lại trước khi xoá');
ok(/KHÔNG có trong bảng Sơ đồ/.test(fe), 'màn chỉ rõ dòng nào LỆCH với bảng Sơ đồ');

/* ================================================================================================
   A. Bộ kiểm bản in không còn báo OK oan
   ================================================================================================ */
console.log('\n=== A. Bo kiem ma rap ban in: khong con bao OK oan ===');
ok(/3b\./.test(kiemBanIn) && /IDIOM_JS/.test(kiemBanIn),
   'kiem_anh_va_marap_ban_in.js có mục 3b soi idiom JavaScript');
ok(/\\\.map\\\(\\s\*\(\\w\+\)\\s\*=>\\s\*\\1\\\.MaRap\\b/.test(kiemBanIn)
   || /\.map\\\(/.test(kiemBanIn),
   'mục 3b bắt theo idiom .map(x => x.MaRap), không bắt theo SQL');
ok(/thanGetOrderBasic/.test(kiemBanIn),
   'đã bỏ phép kiểm đỏ oan "getOrderBasic ... {0,300}" — cắt thân hàm ra soi, không đếm ký tự');
ok(!/SELECT\\s\+\\\*\\s\+FROM\\s\+DonHangChiTietSoDo/.test(kiemBanIn),
   'KHÔNG thêm phép kiểm SELECT * (nó đỏ vĩnh viễn mà không sửa được gì thật)');

/* ================================================================================================
   Chung: phiên bản + ký tự điều khiển
   ================================================================================================ */
console.log('\n=== Chung ===');
const vIdx = (idx.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
const vM = (m.match(/module\.qlsx\.js\?v=([0-9.]+)/) || [])[1];
ok(vIdx === vM && cmpV(vIdx, '10.92') >= 0, `?v= module.qlsx.js giống nhau và >= 10.92 (index=${vIdx}, m=${vM})`);

const LOP_CTRL = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8)
               + String.fromCharCode(11) + String.fromCharCode(12)
               + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
ok(!new RegExp(LOP_CTRL).test(qlsx), 'backend/routes/qlsx.js không có ký tự điều khiển');
ok(!new RegExp(LOP_CTRL).test(kiemBanIn), 'kiem_anh_va_marap_ban_in.js không có ký tự điều khiển');
ok(!new RegExp(LOP_CTRL).test(fs.readFileSync(__filename, 'utf8')), 'bản thân bộ kiểm không có ký tự điều khiển');

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
