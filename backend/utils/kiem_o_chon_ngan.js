/* ==================================================================================================
   Bộ kiểm v11.18 — Ô CHỌN RỘNG VỪA ĐỦ CHỮ

   Nguyen 22/12/2026: *"rà soát lại hết các chức năng có ô nào như vậy sửa lại hết"*

   🔴 VÌ SAO PHẢI CÓ BỘ KIỂM RIÊNG CHO MỘT CHUYỆN TƯỞNG NHỎ

   Chuyện này đã vá hụt **SÁU lượt** (v11.11 → v11.16). Lý do: `enhanceOneSelect()` trong common.js
   ẨN thẻ `<select>` gốc đi (`display:none`) rồi dựng một `<input class="ss-input ss-combo">` đứng
   trước. Mọi quy tắc CSS nhắm vào `select` / `#id` / `.class` của nó đều tác động lên một phần tử
   KHÔNG HIỂN THỊ — đúng cú pháp, đúng cascade, mà màn hình không đổi gì.

   Ai đó sửa lại `enhanceOneSelect` theo kiểu "gắn lớp cho sel thay vì input" là tái hiện y nguyên
   sáu lượt đó. Bộ kiểm này chặn đúng chỗ ấy.

   Chạy:  cd backend && node utils/kiem_o_chon_ngan.js — KHÔNG dùng CSDL.
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

/* Đọc hết ở ĐẦU (CLAUDE.md §2). */
const GOC = path.resolve(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8') : '';
const srcCommon = doc('frontend', 'js', 'common.js');
const srcCss = doc('frontend', 'css', 'style.css');
const idx = doc('frontend', 'index.html');
const mob = doc('frontend', 'm.html');

let loi = 0;
const ok = (dung, ten, them) => {
  if (dung) console.log('  [OK] ' + ten);
  else { loi++; console.log('  [SAI] ' + ten + (them ? '  — ' + them : '')); }
};

/* Bỏ chú thích TRƯỚC khi soi: chính khối ghi chú ở đây trích lại câu đang cấm để giải thích vì sao
   cấm — soi bản thô là bắt nhầm chính câu nói rằng mình đã bỏ nó (CLAUDE.md §2, đã vấp 5 lần). */
const MO = '/' + '*', DONG = '*' + '/';
function boComment(x) {
  let s = String(x), ra = '', i = 0;
  while (i < s.length) {
    const a = s.indexOf(MO, i);
    if (a < 0) { ra += s.slice(i); break; }
    ra += s.slice(i, a);
    const b = s.indexOf(DONG, a + 2);
    if (b < 0) break;
    i = b + 2;
  }
  return ra.replace(/^\s*\/\/.*$/gm, '');
}
const cm = boComment(srcCommon);
const css = boComment(srcCss);

/* Thân hàm enhanceOneSelect — mọi phép kiểm dưới đây chỉ soi trong đó. */
const bd = cm.indexOf('function enhanceOneSelect');
const than = bd < 0 ? '' : cm.slice(bd, cm.indexOf('\nfunction ', bd + 10));

console.log('\n=== 1. GẮN LỚP VÀO ĐÚNG PHẦN TỬ ĐANG HIỂN THỊ ===');
ok(bd >= 0, 'tìm thấy enhanceOneSelect()');
ok(/sel\.style\.display = 'none'/.test(than),
   'xác nhận: <select> gốc VẪN bị ẩn (đây là lý do mọi quy tắc nhắm vào select đều vô tác dụng)');
ok(/input\.classList\.add\('o-ky'\)/.test(than),
   "🔴 lớp 'o-ky' gắn vào INPUT (thứ đang hiển thị)");
ok(!/sel\.classList\.add\('o-ky'\)/.test(than),
   "🔴 KHÔNG gắn 'o-ky' vào SEL — sel đang display:none, gắn vào đó là vô nghĩa");
ok(/input\.size = /.test(than),
   'đặt input.size — với <input>, width:auto đo theo size chứ không đo nội dung');
ok(/Math\.min\(40,/.test(than), 'có chặn trên (40 ký tự) để lựa chọn dài bất thường không kéo ô ra cả dòng');
ok(/Math\.max\(6,/.test(than), 'có chặn dưới (6 ký tự) để ô rỗng vẫn bấm được');

console.log('\n=== 2. BỐN NGỮ CẢNH PHẢI GIỮ FULL WIDTH ===');
const mGiu = /const GIU_FULL = '([^']+)'/.exec(than);
ok(!!mGiu, 'có khai danh sách ngữ cảnh giữ full width');
['.form-row', 'td', 'th', '.lap-table', 'tr.hang-loc'].forEach(k => {
  ok(!!mGiu && mGiu[1].split(',').map(x => x.trim()).includes(k), `giữ nguyên: ${k}`);
});
ok(/sel\.closest\s*\(\s*GIU_FULL\s*\)/.test(than), 'quyết theo NGỮ CẢNH DOM THẬT (closest), không đoán theo tên id');
ok(/sel\.dataset\.rong == null/.test(than), 'có lối thoát data-rong cho ô muốn giữ full width');
/* closest() ném khi selector hỏng ⇒ phải bọc try/catch, không được làm chết cả hàm nâng cấp. */
ok(/try \{[^}]*closest/.test(than.replace(/\n/g, ' ')), 'closest() bọc trong try — hỏng selector không làm chết enhanceSelects');

console.log('\n=== 3. CSS ĐI KÈM ===');
ok(/\.ss-input\s*\{[^}]*width:\s*100%/.test(css),
   'xác nhận .ss-input vẫn là width:100% (nền của vấn đề, giữ nguyên cho mọi ô khác)');
const mOky = /\.ss-input\.o-ky\s*\{([^}]*)\}/.exec(css);
ok(!!mOky, '🔴 có quy tắc .ss-input.o-ky');
ok(!!mOky && /width:\s*auto\s*!important/.test(mOky[1]), 'width: auto !important');
ok(!!mOky && /flex:\s*0 0 auto\s*!important/.test(mOky[1]),
   '🔴 flex cũng phải !important — flex-grow kéo giãn bất kể width (bài học v11.13)');
ok(!!mOky && /max-width:\s*100%/.test(mOky[1]), 'max-width:100% để ô dài không tràn ra ngoài');
/* Quy tắc .ss-input đứng TRƯỚC trong file; cùng độ ưu tiên lớp thì cái sau thắng — nhưng đừng phụ
   thuộc thứ tự dòng, phải có !important. Kiểm cả hai cho chắc. */
ok(css.indexOf('.ss-input.o-ky') > css.indexOf('.ss-input {'),
   '.ss-input.o-ky đứng SAU .ss-input (thêm một lớp bảo hiểm ngoài !important)');

console.log('\n=== 4. BUMP ?v= ===');
['common.js', 'style.css'].forEach(f => {
  const mau = new RegExp(f.replace(/\./g, '\\.') + '\\?v=([0-9.]+)');
  const a = (idx.match(mau) || [])[1], b = (mob.match(mau) || [])[1];
  ok(!!a && a === b, `${f}: index.html và m.html CÙNG một ?v=`, `index=${a} m=${b}`);
});

/* ---------- v11.28: bảng gợi ý LẬT LÊN khi dưới hết chỗ (Nguyen 23/12: "ko kéo hết xuống đc") ---------- */
console.log('\n— v11.28: .ss-dropdown lật lên khi sát đáy màn —');
ok((srcCommon.match(/^function __ssDatPanel\(panel, r, rongMin\) \{/mg) || []).length === 1, 'common.js: có ĐÚNG MỘT __ssDatPanel(panel, r, rongMin)');
ok((srcCommon.match(/__ssDatPanel\(panel, (?:input|textEl)\.getBoundingClientRect\(\), (?:200|260)\)/g) || []).length === 3,
   'cả BA chỗ dựng .ss-dropdown (enhanceOneSelect, ô số-có-danh-sách, ganGoiY) đặt vị trí qua __ssDatPanel — một luật một hàm');
ok(/panel\.style\.bottom = \(vh - r\.top \+ 2\) \+ 'px'/.test(srcCommon) && /panel\.style\.maxHeight = cao \+ 'px'/.test(srcCommon),
   'lật lên = neo bằng bottom (không cần biết bảng cao bao nhiêu); max-height co theo chỗ trống');
{
  const iDd = srcCss.indexOf('.ss-dropdown {');
  ok(iDd >= 0 && /position: fixed;/.test(srcCss.slice(iDd, iDd + 120)) && /max-height: 260px/.test(srcCss.slice(iDd, iDd + 300)),
     'style.css: .ss-dropdown vẫn position:fixed + max-height 260px (khớp hằng CAO_MAX trong JS)');
}
/* Chạy THẬT hàm trong vm với window giả — đo hành vi, không đoán theo chữ. */
{
  const vm = require('vm');
  const m = srcCommon.match(/function __ssDatPanel\(panel, r, rongMin\) \{[\s\S]*?\n\}/);
  const lam = (vh) => { try { return vm.runInNewContext('(' + m[0] + ')', { window: { innerHeight: vh }, document: { documentElement: { clientHeight: vh } }, Math }); } catch (e) { return null; } };
  const f = m ? lam(800) : null;
  ok(typeof f === 'function', 'trích được __ssDatPanel để chạy thử');
  const thu = (fn, top, bottom, w) => { const p = { style: {} }; const len = fn(p, { left: 10, top, bottom, width: w || 150 }, 200); return Object.assign({ len }, p.style); };
  if (f) {
    const a = thu(f, 100, 130);
    ok(a.len === false && a.top === '132px' && a.bottom === 'auto' && a.maxHeight === '260px' && a.width === '200px' && a.left === '10px', 'ô phía trên màn: mở XUỐNG, cao 260, rộng tối thiểu 200', JSON.stringify(a));
    const b = thu(f, 700, 730);
    ok(b.len === true && b.bottom === '102px' && b.top === 'auto' && b.maxHeight === '260px', 'ô sát đáy (dưới còn 62px): LẬT LÊN, bottom = vh − r.top + 2', JSON.stringify(b));
    const c = thu(f, 560, 590);
    ok(c.len === true && c.maxHeight === '260px', 'dưới 202px (<260) mà trên đủ 260 ⇒ lật lên để thấy trọn bảng', JSON.stringify(c));
    const d = thu(f, 400, 430);
    ok(d.len === false && d.top === '432px' && d.maxHeight === '260px', 'dưới 362px ⇒ giữ mở xuống (không nhảy)', JSON.stringify(d));
    const e = thu(f, 120, 150, 400);
    ok(e.len === false && e.width === '400px', 'ô rộng 400 ⇒ bảng rộng bằng ô', JSON.stringify(e));
    const f2 = lam(300);
    const g = f2 ? thu(f2, 150, 180) : null;
    ok(!!g && g.len === true && g.maxHeight === '142px' && g.bottom === '152px', 'màn thấp 300px, hai bên đều chật (dưới 112 / trên 142) ⇒ bên rộng hơn, max-height co = 142', JSON.stringify(g));
    const h = f2 ? thu(f2, 20, 50) : null;
    ok(!!h && h.len === false && h.maxHeight === '242px' && h.top === '52px', 'màn thấp, ô sát đỉnh ⇒ mở xuống, max-height co = 242', JSON.stringify(h));
  }
}

/* Lớp ký tự dựng bằng String.fromCharCode — không gõ thẳng vào file này. */
const LOP = '[' + String.fromCharCode(0) + '-' + String.fromCharCode(8) + String.fromCharCode(11)
          + String.fromCharCode(12) + String.fromCharCode(14) + '-' + String.fromCharCode(31) + ']';
[['common.js', srcCommon], ['style.css', srcCss], ['chính bộ kiểm này', fs.readFileSync(__filename, 'utf8')]]
  .forEach(([t, s]) => ok(!new RegExp(LOP).test(s), `${t} không có ký tự điều khiển thô`));

console.log(loi ? `\n${loi} mục SAI` : '\nTẤT CẢ PHÉP KIỂM ĐẠT');
process.exit(loi ? 1 : 0);
