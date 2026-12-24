/* ==================================================================================================
   kiem_danh_sach_chep.js  (v11.47, 24/12/2026)  —  FILE NAO SUA SAU LAN CHEP TRUOC MA CHUA CO TRONG DANH SACH CHEP?

   Vi sao: tu v11.47 COPY_LEN_MAY_CHU.bat chep SACH xong thi TU XOA cac dong 'set DS=!DS! ...' (ghi vao DA_CHEP.txt),
   lan sau chi con file moi. Danh sach khong con cong don => quen them mot file la file do KHONG BAO GIO sang may chu,
   ma khong ai bao (dung cai bay 16/12/2026). File nay la luoi an toan: COPY_LEN_MAY_CHU.bat goi no TRUOC khi chep.

   Cach lam: moc thoi gian = mtime cua DA_CHEP.txt (ghi o cuoi lan chep sach gan nhat). Duyet thu muc du an, file nao
   sua SAU moc do ma khong nam trong danh sach dang chep => liet ke, thoat ma 2 (file .bat hoi Y/N, mac dinh N).
   Chua co DA_CHEP.txt (lan dau) => khong co moc, bo qua (ma 0).

   Chay tay:  node backend\utils\kiem_danh_sach_chep.js <thu muc du an> <file danh sach (dong 'set DS=!DS! ...')> <DA_CHEP.txt>
   Chi DOC. In ASCII (cmd.exe).
   ================================================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const BO_THU_MUC = new Set(['node_modules', '.git', 'backup', 'backups', 'certs', 'pccc_alerts', 'uploads', 'uploads_hopdong', 'uploads_hr',
  'zalo_files', 'marap_files', 'logs', '.venv', 'models', '__pycache__', '.claude']);
const BO_DUOI = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.xlsx', '.xls', '.docx', '.doc', '.pdf', '.db', '.zip', '.pt', '.onnx',
  '.bak', '.log', '.jsonl', '.tmp', '.pfx', '.cer', '.key', '.ico', '.mp3', '.wav']);
const BO_TEN = new Set(['COPY_LEN_MAY_CHU.bat', 'DA_CHEP.txt', 'Thumbs.db', 'desktop.ini', 'package-lock.json']);

function duyet(goc, thuMuc, ra) {
  let ds;
  try { ds = fs.readdirSync(thuMuc, { withFileTypes: true }); } catch (e) { return; }
  for (const d of ds) {
    const p = path.join(thuMuc, d.name);
    if (d.isDirectory()) { if (!BO_THU_MUC.has(d.name)) duyet(goc, p, ra); continue; }
    if (!d.isFile()) continue;
    if (BO_TEN.has(d.name) || d.name.startsWith('.env') || BO_DUOI.has(path.extname(d.name).toLowerCase())) continue;
    ra.push(path.relative(goc, p));
  }
}

function main() {
  const [goc, fDs, fDaChep] = process.argv.slice(2);
  if (!goc || !fDs) { console.log('  [LOI] thieu tham so: <thu muc du an> <file danh sach> [DA_CHEP.txt]'); return 1; }
  if (!fDaChep || !fs.existsSync(fDaChep)) { console.log('  (chua co DA_CHEP.txt - lan chep dau sau v11.47, chua co moc de so, bo qua phep kiem nay)'); return 0; }
  const moc = fs.statSync(fDaChep).mtimeMs;
  const trongDs = new Set(fs.readFileSync(fDs, 'latin1').split(/\r?\n/)
    .map(l => l.replace(/^set DS=!DS! /, '').trim().toLowerCase()).filter(Boolean));
  const tatCa = [];
  duyet(path.resolve(goc), path.resolve(goc), tatCa);
  const thieu = [];
  for (const rel of tatCa) {
    const chuan = rel.split('/').join('\\').toLowerCase();
    if (trongDs.has(chuan)) continue;
    let st; try { st = fs.statSync(path.join(goc, rel)); } catch (e) { continue; }
    if (st.mtimeMs > moc + 2000) thieu.push({ rel: rel.split('/').join('\\'), luc: st.mtime });
  }
  const gio = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  console.log(`  Moc lan chep truoc: ${gio(new Date(moc))} (DA_CHEP.txt) - danh sach dang chep: ${trongDs.size} file - da duyet ${tatCa.length} file.`);
  if (!thieu.length) { console.log('  [ok] Khong co file nao sua sau lan chep truoc ma thieu trong danh sach.'); return 0; }
  thieu.sort((a, b) => b.luc - a.luc);
  console.log(`  [CANH BAO] ${thieu.length} file SUA SAU lan chep truoc nhung KHONG co trong danh sach chep:`);
  for (const t of thieu.slice(0, 40)) console.log(`     - ${t.rel}   (sua ${gio(t.luc)})`);
  if (thieu.length > 40) console.log(`     ... va ${thieu.length - 40} file nua`);
  console.log('  Neu la file can chep: them dong  set DS=!DS! <duong dan>  vao COPY_LEN_MAY_CHU.bat roi bam lai.');
  console.log('  Neu la file KHONG can chep (vi du tai lieu nhap): chon Y de chep tiep.');
  return 2;
}
process.exit(main());
