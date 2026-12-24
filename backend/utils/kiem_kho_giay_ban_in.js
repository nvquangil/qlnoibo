/* ================================================================================================
   Bộ kiểm v11.03 — KHỔ GIẤY + CHIỀU GIẤY CHO BẢN IN

   Nguyen 21/12/2026: *"các bản in đều chọn được khổ giấy và chiều của giấy ngang, dọc"*
   → chốt cách làm: *"mỗi màn đặt sẵn + nút đổi khi cần"*.

   🔴 HAI THỨ BỘ KIỂM NÀY CANH:

   (1) BA CHỖ, MỘT NGUỒN. printHtml TỰ CHIA TRANG (để in được "Trang k / n" — Chrome không đánh số
       trang bằng CSS được). Đã tự chia trang thì phải tự biết khổ giấy, và khổ đó dùng ở BA chỗ:
         · @page{size:…}            · bề ngang iframe để ĐO     · chiều cao một trang để CẮT
       Sửa một chỗ mà quên chỗ khác ⇒ giấy xoay nhưng nội dung vẫn cắt theo A4 dọc ⇒ TRÀN TRANG và
       số trang sai. Phép kiểm dưới đây CHẠY THẬT kichThuocGiay() và soi cả ba chỗ.

   (2) MẶC ĐỊNH KHÔNG ĐƯỢC ĐỔI. Không truyền gì ⇒ phải vẫn là A4 DỌC 210×297, đúng từng milimét
       như trước — printHtml dùng cho MỌI bản in của nhà máy (phiếu thu/chi, phiếu lương, sổ công nợ,
       phiếu bán hàng, phiếu nhập/xuất kho, HRM, tem…). Lệch mặc định là lệch tất cả cùng lúc.

   Chạy:  cd backend && node utils/kiem_kho_giay_ban_in.js
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/* Đọc hết file ở ĐẦU (CLAUDE.md §2) — khai const giữa file rồi dùng ở mục trên là TDZ. */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.readFileSync(path.join(GOC, ...p), 'utf8');
const fC = doc('frontend', 'js', 'common.js');
const fK = doc('frontend', 'js', 'module.khovai.js');
const idx = doc('frontend', 'index.html');
const m = doc('frontend', 'm.html');
const fH = doc('frontend', 'js', 'module.khohang.js');   // v11.29
/* v11.29: đọc MỌI module ở đầu (CLAUDE.md §2) để rà @page riêng. */
const DS_MODULE = fs.readdirSync(path.join(GOC, 'frontend', 'js')).filter(f => /^module\..*\.js$/.test(f)).map(f => [f, doc('frontend', 'js', f)]);

let loi = 0;
const ok = (dk, nhan, them) => { if (!dk) loi++; console.log((dk ? '[OK] ' : '[!!] ') + nhan + (!dk && them ? '  -> ' + them : '')); };
const cmpV = (a, b) => {
  const A = String(a || 0).split('.').map(Number), B = String(b || 0).split('.').map(Number);
  for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d; }
  return 0;
};

/* Cắt bảng khổ giấy + hàm quy đổi ra chạy THẬT — grep chỉ chứng minh "có chữ đó". */
const a = fC.indexOf('const KHO_GIAY = {');
const b = fC.indexOf('\n}\n', fC.indexOf('function kichThuocGiay'));
const ctx = { console };
if (a >= 0 && b > a) { vm.createContext(ctx); vm.runInContext(fC.slice(a, b + 3), ctx); }

console.log('=== 1. CHẠY THẬT kichThuocGiay() ===');
ok(typeof ctx.kichThuocGiay === 'function', 'cắt được kichThuocGiay để chạy thật');
if (typeof ctx.kichThuocGiay === 'function') {
  const md = ctx.kichThuocGiay();
  ok(md.rong === 210 && md.cao === 297,
     '🔴 KHÔNG truyền gì ⇒ vẫn A4 DỌC 210×297 — mọi bản in đang chạy KHÔNG đổi một milimét',
     JSON.stringify(md));
  const ngang = ctx.kichThuocGiay('A4', 'ngang');
  ok(ngang.rong === 297 && ngang.cao === 210, 'A4 ngang ⇒ 297×210 (xoay đúng)', JSON.stringify(ngang));
  ok(ctx.kichThuocGiay('A5', 'doc').rong === 148, 'A5 dọc ⇒ 148×210');
  ok(ctx.kichThuocGiay('A3', 'doc').cao === 420, 'A3 dọc ⇒ 297×420');
  ok(ctx.kichThuocGiay('Letter', 'ngang').rong === 279, 'Letter ngang ⇒ 279×216');
  const bay = ctx.kichThuocGiay('KhongCoThat', 'lung tung');
  ok(bay.rong === 210 && bay.cao === 297,
     '🔴 khổ/chiều lạ ⇒ LÙI VỀ A4 DỌC, không ném lỗi làm chết cả bản in', JSON.stringify(bay));
}

console.log('\n=== 2. BA CHỖ phải cùng một nguồn ===');
ok(/const giay = kichThuocGiay\(opts\.khoGiay, opts\.chieuGiay\);/.test(fC),
   'printHtml tính kích thước MỘT lần từ opts');
ok(/iframe\.style\.width = \(giay\.rong - 20\) \+ 'mm';/.test(fC), 'bề ngang iframe lấy từ `giay` (trừ hai lề)');
ok(/@page\{size:\$\{giay\.rong\}mm \$\{giay\.cao\}mm;margin:10mm;\}/.test(fC),
   '@page khai bằng mm cụ thể, lấy từ `giay` — không dùng từ khoá "A4 landscape" (trình duyệt hiểu khác nhau)');
ok(/const caoTrang = Math\.round\(\(giay\.cao - 20\) \* MM\);/.test(fC),
   '🔴 chiều cao CẮT TRANG cũng lấy từ `giay` — đây là chỗ dễ quên nhất, quên là tràn trang + sai số trang');
ok(!/@page\{size:A4;margin:10mm;\}/.test(fC) && !/Math\.round\(\(297 - 20\) \* MM\)/.test(fC),
   '🔴 không còn chỗ nào khoá cứng A4 trong printHtml');

console.log('\n=== 3. Ô chọn đặt cạnh nút In, nhớ riêng từng màn ===');
ok(/function oChonKhoGiayHtml\(khoa, macDinhKho, macDinhChieu\)/.test(fC), 'có hàm dựng ô chọn dùng chung');
ok(/function docChonKhoGiay\(khoa, macDinhKho, macDinhChieu\)/.test(fC), 'có hàm đọc lựa chọn dùng chung');
ok(/localStorage\.getItem\('khoGiay_' \+ khoa\)/.test(fC) && /localStorage\.setItem\('khoGiay_' \+ khoa/.test(fC),
   '🔴 nhớ RIÊNG theo từng màn (`khoa`) — nhớ chung một chỗ là sổ công nợ đổi thì phiếu thu cũng đổi theo');
ok(/catch \(e\) \{ \/\* trình duyệt chặn localStorage: dùng mặc định, không được ném lỗi \*\/ \}/.test(fC),
   'trình duyệt chặn localStorage thì lùi về mặc định, KHÔNG làm chết nút In');
ok(/oChonKhoGiayHtml\('kvTonCay', 'A4', 'ngang'\)/.test(fK),
   'màn Tồn theo cây có ô chọn, mặc định NGANG (bảng 15 cột)');
ok(/const kg = docChonKhoGiay\('kvTonCay', 'A4', 'ngang'\);/.test(fK)
   && /printHtml\('Ton theo cay', than, \{ khoGiay: kg\.kho, chieuGiay: kg\.chieu,/.test(fK),
   '🔴 bản in đọc ĐÚNG ô chọn đó — cùng một `khoa`, không lệch tên');

console.log('\n=== 3b. v11.05 — ẢNH CÔNG NỢ CHỤP ĐÚNG BẢNG CỦA MÀN CÔNG NỢ + GIẤY NGHỈ PHÉP A5 NGANG ===');
const fP = doc('frontend', 'js', 'module.payroll.js');
const fZ = doc('frontend', 'js', 'module.zalo.js');
const fCN = doc('frontend', 'js', 'module.congno.js');
/* 🔴 Lý do có mục này: v10.96 dựng một bảng HTML THỨ HAI cho ảnh công nợ trong module.zalo.js, trong
   khi màn Công nợ đã có bảng của nó. Trong vòng MỘT ngày hai bên đã lệch (nền vàng + câu chú thích
   dòng gửi mẫu có ở màn, không có ở ảnh). Nguyen bắt đúng chỗ đó. Phép kiểm này canh để không tái diễn. */
ok(/function bangCongNoHtml\(d, khach, opt\)/.test(fCN), 'module.congno.js có bangCongNoHtml — một hàm dựng bảng');
/* v11.38: export của ModuleCongNo có thêm soChiTietQuy — kiểm "CÓ bangCongNoHtml trong export" thay vì đòi đúng đuôi chuỗi. */
ok(/return \{[^}]*\bbangCongNoHtml\b[^}]*\};/.test(fCN), 'export để màn Zalo gọi được (bangCongNoHtml có trong export)');
ok(/\$\{bangCongNoHtml\(d, khach\)\}/.test(fCN), 'chính modal sổ công nợ cũng gọi hàm đó (một hàm, hai nơi dùng)');
ok(/mcn\.bangCongNoHtml\(d, d\.ten, \{ choAnh: true \}\)/.test(fZ),
   '🔴 ảnh công nợ gọi THẲNG hàm của phân hệ Công nợ — đúng đường mà ảnh phiếu bán hàng vẫn đi');
ok(!/<th>Phát sinh<\/th>/.test(fZ) && !/Dòng nền vàng là/.test(fZ),
   '🔴 module.zalo.js KHÔNG còn dựng bảng công nợ nào nữa — bảng thứ hai đã bị xoá hẳn');
ok(/chưa có bangCongNoHtml — copy lại/.test(fZ),
   'bản module.congno.js cũ ⇒ nói THẲNG phải copy file nào, không dựng tạm bảng khác (§0.1-4)');
ok(/const coKyThat = coKy && !\(o\.choAnh && !d\.tuNgay\);/.test(fCN),
   '🔴 bản ẢNH bỏ dòng "DƯ ĐẦU KỲ 0" và hai số trùng nhau — MÀN HÌNH giữ nguyên (v8.87 cố ý hiện cả hai)');
ok(/background:#fffbe6;-webkit-print-color-adjust:exact/.test(fCN) && /nhanGuiMau\(r\)/.test(fCN),
   'dòng gửi mẫu: nền vàng + nhãn chữ-có-viền — ảnh và màn dùng CHUNG một chỗ nên không thể lệch');
ok(fP.indexOf("khoGiay: 'A5', chieuGiay: 'ngang', khongSoTrang: true, extraStyle: CO_LAI_A5") >= 0,
   'giấy nghỉ phép in A5 NGANG, bỏ số trang, có CSS co lại cho vừa MỘT trang (Nguyen 22/12/2026)');
/* 🔴 Thân phiếu khai style NGAY TRÊN THẺ (inline) nên CSS co lại không có !important thì vô tác dụng —
   in ra vẫn tràn sang trang hai mà nhìn mã thì tưởng đã sửa rồi. */
ok(/const CO_LAI_A5 = /.test(fP) && (fP.match(/!important/g) || []).length >= 4,
   '🔴 CSS co lại dùng !important ở đủ các mức (body / table / h2 / p / td)');
ok(fP.indexOf('font-size:13px;border:0;margin-top:0;') >= 0,
   '🔴 THÂN PHIẾU GIỮ NGUYÊN — co bằng CSS, không sửa chữ trong giấy tờ người ta ký');

console.log('\n=== 4. Chung ===');
[['common', '11.03'], ['module.khovai', '11.03'], ['module.congno', '11.05'],
 ['module.zalo', '11.05'], ['module.payroll', '11.04']].forEach(([ten, san]) => {
  const re = new RegExp(ten.replace('.', '\\.') + '\\.js\\?v=([0-9.]+)');
  const x = (idx.match(re) || [])[1], y = (m.match(re) || [])[1];
  ok(x === y && cmpV(x, san) >= 0, `?v= ${ten}.js giống nhau và >= ${san} (index=${x}, m=${y})`);
});
/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng ký tự điều khiển vào chính file này. */
/* ---------- v11.29: BẢN IN TỰ KHAI KHỔ GIẤY KHÁC A4 DỌC thì phải NÓI CHO printHtml BIẾT ---------- */
console.log('\n=== v11.29. Khổ giấy riêng trong extraStyle ⇔ khongSoTrang hoặc khoGiay (tem vải tràn 2 trang) ===');
{
  /* (a) Tem QR cây vải: giấy A6 khai trong extraStyle ⇒ PHẢI khongSoTrang (cùng luật module.temnhan.js).
     Thiếu nó: printHtml rót tem vào .p-page cao theo A4 (≈1021px) ⇒ tràn sang tờ 2 trên A6 (vùng in ≈514px). */
  const iTem = fK.indexOf('function printTemHangLoat(');
  const goiTem = iTem < 0 ? '' : fK.slice(iTem, fK.indexOf('extraStyle:', iTem) + 20);
  ok(iTem >= 0 && /khongSoTrang: true/.test(goiTem), 'printTemHangLoat: printHtml(... khongSoTrang: true) — tem là giấy MỘT trang, không rót vào .p-page');
  ok(/@page \{ size: \$\{pageSize\}; margin: 6mm; \}/.test(fK) && /height: \$\{ngang \? '92mm' : '135mm'\}/.test(fK),
     'tem QR: khổ A6 lề 6mm + .tem-card 135mm/92mm (≤ vùng in 136mm/93mm) giữ nguyên');
  /* (b) Bảng kê đơn đặt hàng (khohang): A4 ngang đi qua khoGiay/chieuGiay của v11.03, không tự khai khổ nữa. */
  const iBK = fH.indexOf("printHtml('Bảng kê đơn đặt hàng'");
  const goiBK = iBK < 0 ? '' : fH.slice(iBK, fH.indexOf('});', iBK) + 3);
  ok(iBK >= 0 && /khoGiay: 'A4', chieuGiay: 'ngang'/.test(goiBK), "Bảng kê đơn đặt hàng: khoGiay 'A4' + chieuGiay 'ngang' (ba chỗ một nguồn)");
  ok(iBK >= 0 && !/@page/.test(goiBK), 'Bảng kê đơn đặt hàng: không còn tự khai @page trong extraStyle', goiBK.slice(-160));
  /* (c) RÀ MỌI MODULE: chỗ nào khai @page với size KHÁC A4 dọc thì lời gọi printHtml quanh đó phải có
     khongSoTrang: true (giấy một trang) hoặc khoGiay: (để printHtml cắt trang đúng khổ). */
  let soXet = 0; const dsLoi = [];
  DS_MODULE.forEach(([f, s]) => {
    const re = /@page\s*\{[^}]*size:\s*([^;}]+)/g; let mm;
    while ((mm = re.exec(s))) {
      const size = mm[1].trim();
      if (/^A4\s*$/.test(size)) continue;            // A4 dọc = mặc định của printHtml, không cần khai
      soXet++;
      const truoc = s.lastIndexOf('printHtml(', mm.index);
      /* v11.37: cửa sổ rà = từ lời gọi printHtml gần nhất TRƯỚC @page tới hết lời gọi printHtml gần nhất SAU @page —
         css của tem nhãn dựng xong mới gọi printHtml ở cuối hàm, độ dài thay đổi theo bản, đừng khoá cứng số ký tự. */
      const sau = s.indexOf('printHtml(', mm.index); const cuoi = sau >= 0 ? s.indexOf('});', sau) : -1;
      const cua = s.slice(Math.max(0, truoc), cuoi > 0 ? cuoi + 3 : mm.index + 4000);
      if (!/khongSoTrang: true|khoGiay:/.test(cua)) dsLoi.push(f + ' → size:' + size);
    }
  });
  ok(soXet >= 2 && !dsLoi.length, `rà ${DS_MODULE.length} module: ${soXet} chỗ khai khổ khác A4 dọc đều có khongSoTrang/khoGiay`, dsLoi.join(' | ') || ('soXet=' + soXet));
}

const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['common.js', fC], ['module.khovai.js', fK], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
