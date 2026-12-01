/* ================================================================================================
   ĐỌC CẤU TRÚC MỘT FILE EXCEL MẪU (chỉ đọc, in ra màn hình)                                v10.09
   ------------------------------------------------------------------------------------------------
   Dùng khi cần dựng một file xuất ĐÚNG MẪU của bên thứ ba (ngân hàng, cơ quan thuế, khách hàng):
   phải biết CHÍNH XÁC tên sheet, dòng tiêu đề nằm ở đâu, tên từng cột, kiểu dữ liệu — đoán là file
   bị bên kia từ chối.

   Chạy TRONG thư mục backend:

     node utils/doc_mau_excel.js "D:\\mau teckcombank.xlsx"
     node utils/doc_mau_excel.js "D:\\mau.xlsx" --dong 30        (in 30 dòng đầu, mặc định 15)
     node utils/doc_mau_excel.js "D:\\mau.xlsx" --sheet "Sheet1"

   ⚠️ CHỈ ĐỌC. Không ghi, không sửa, không đụng CSDL. Chạy bao nhiêu lần cũng được.
   ================================================================================================ */
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const args = process.argv.slice(2);
let file = null, soDong = 15, chiSheet = null;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--dong') soDong = parseInt(args[++i], 10) || 15;
  else if (a === '--sheet') chiSheet = args[++i];
  else if (!a.startsWith('--') && !file) file = a;
}
if (!file) {
  console.log('Thieu duong dan file.\n  node utils/doc_mau_excel.js "D:\\mau teckcombank.xlsx"');
  process.exit(1);
}
const duongDan = path.resolve(file);
if (!fs.existsSync(duongDan)) { console.log('Khong thay file: ' + duongDan); process.exit(1); }

const wb = XLSX.readFile(duongDan, { cellDates: true, cellStyles: true });
console.log('='.repeat(100));
console.log('FILE : ' + duongDan);
console.log('SHEET: ' + wb.SheetNames.map(s => '"' + s + '"').join(', '));
console.log('='.repeat(100));

const chuCot = (i) => {           // 0 -> A, 25 -> Z, 26 -> AA
  let s = '', n = i;
  do { s = String.fromCharCode(65 + (n % 26)) + s; n = Math.floor(n / 26) - 1; } while (n >= 0);
  return s;
};
const hienO = (v) => {
  if (v == null) return '';
  if (v instanceof Date) return v.toLocaleDateString('vi-VN');
  return String(v);
};

(chiSheet ? [chiSheet] : wb.SheetNames).forEach(ten => {
  const ws = wb.Sheets[ten];
  if (!ws) { console.log(`\n--- SHEET "${ten}": KHONG CO trong file`); return; }
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, blankrows: true });
  console.log(`\n${'-'.repeat(100)}`);
  console.log(`SHEET "${ten}"  —  ${aoa.length} dong, vung du lieu: ${ws['!ref'] || '(rong)'}`);
  if (ws['!merges'] && ws['!merges'].length) {
    console.log(`  O GOP (merge): ${ws['!merges'].slice(0, 12).map(m =>
      `${chuCot(m.s.c)}${m.s.r + 1}:${chuCot(m.e.c)}${m.e.r + 1}`).join(', ')}`
      + (ws['!merges'].length > 12 ? ` ... (${ws['!merges'].length} o gop)` : ''));
  }
  if (ws['!cols'] && ws['!cols'].length) {
    console.log(`  DO RONG COT: ${ws['!cols'].map((c, i) => c && (c.wch || c.width)
      ? `${chuCot(i)}=${Math.round(c.wch || c.width)}` : null).filter(Boolean).join(' ')}`);
  }
  console.log('-'.repeat(100));
  aoa.slice(0, soDong).forEach((row, r) => {
    const o = (row || []);
    const coGiaTri = o.some(x => x != null && String(x).trim() !== '');
    if (!coGiaTri) { console.log(`  dong ${String(r + 1).padStart(3)} | (trong)`); return; }
    console.log(`  dong ${String(r + 1).padStart(3)} | `
      + o.map((x, c) => `${chuCot(c)}: ${JSON.stringify(hienO(x))}`).filter((_, c) => o[c] != null && String(o[c]).trim() !== '').join('  ·  '));
  });
  if (aoa.length > soDong) console.log(`  ... con ${aoa.length - soDong} dong nua (them --dong ${aoa.length})`);
  /* Kieu du lieu + dinh dang so cua tung o dong tieu de + dong du lieu dau tien — ngan hang hay bat
     dung dinh dang (so tai khoan phai la CHU, khong phai so, keo mat so 0 dau). */
  const ref = ws['!ref'] ? XLSX.utils.decode_range(ws['!ref']) : null;
  if (ref) {
    console.log('  KIEU O (t: s=chuoi, n=so, d=ngay · z=dinh dang so):');
    for (let r = ref.s.r; r <= Math.min(ref.e.r, ref.s.r + 4); r++) {
      const mo = [];
      for (let c = ref.s.c; c <= ref.e.c; c++) {
        const o = ws[XLSX.utils.encode_cell({ r, c })];
        if (o) mo.push(`${chuCot(c)}${r + 1}:${o.t}${o.z ? '/' + o.z : ''}`);
      }
      if (mo.length) console.log('    ' + mo.join(' '));
    }
  }
});
console.log('\nXONG (chi doc, khong sua gi).');
