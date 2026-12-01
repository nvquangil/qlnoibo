/* ================================================================================================
   kiem_tran_sau_cat.js — bo tu kiem v10.08 (Nguyen 24/11/2026):
     "Them dieu kien cac cong doan sau cong doan cat khong duoc nhap qua so luong tong so cat
      cua ban do."

   Chay:  node backend\utils\kiem_tran_sau_cat.js        (KHONG can CSDL)

   🔴 DAY LA MOT GATE CHAN NGUOI DUNG NHAP LIEU. Chan oan = ca to ngung ghi tien do, nang hon la cho
   lot mot con so sai. Nen bo kiem nay CHAY THAT bo tinh (utils/tranSauCat.js) voi du lieu gia cho
   TUNG truong hop, thay vi so chuoi.

   Muc kiem:
     1. Bien dich 3 file (tranSauCat.js, routes/qlsx.js, frontend/js/module.qlsx.js).
     2. tranCuaDong(): 3 truong hop tran (khong tach / tach DAI / tach MAU) + dong khong gan dai.
     3. timDongVuotTran(): bang/duoi tran -> cho qua; vuot -> bao dung dong; chua ghi so cat -> KHONG
        chan; mau khong co trong so cat -> bo qua; cong don vs khong cong don; tach MAU gop theo mau.
     4. cauVuotTran(): noi du ba so (da ghi / lan nay / tran) + con lai.
     5. routes/qlsx.js: gate dat o CA BA duong ghi, TRUOC moi lenh INSERT, tra 409.
     6. Man hinh: chan han (khong con confirm "Van ghi?"), goi MOT lan cho moi cong doan sau Cat,
        van dung chung conLaiCuaDong (khong de doi tran), ?v= da bump.
     7. CLI ra_soat_vuot_so_cat.js: mac dinh XEM TRUOC, do bang dung ham cua phan mem, CHI GIAM,
        bo qua lenh tach MAU, co backup + transaction, UPDATE co dieu kien chong ghi de.
   ================================================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const GOC = path.join(__dirname, '..', '..');
const doc = (...p) => fs.existsSync(path.join(GOC, ...p)) ? fs.readFileSync(path.join(GOC, ...p), 'utf8').replace(/\r\n/g, '\n') : '';
let sai = 0, dat = 0;
function kiem(ten, dung, td) {
  if (dung) { dat++; console.log('  ✓ ' + ten); }
  else { sai++; console.log('  ❌ ' + ten + (td !== undefined ? ' — ' + (typeof td === 'string' ? td : JSON.stringify(td)) : '')); }
}
const boComment = (s) => s.replace(/image\/\*/g, 'image/').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

console.log('\n=== 1. BIEN DICH ===');
['backend/utils/tranSauCat.js', 'backend/routes/qlsx.js', 'frontend/js/module.qlsx.js'].forEach(f => {
  const s = doc(...f.split('/'));
  if (!s) { sai++; console.log('  ❌ ' + f + ' KHONG DOC DUOC'); return; }
  try { new vm.Script(s, { filename: f }); dat++; console.log('  ✓ ' + f); }
  catch (e) { sai++; console.log('  ❌ ' + f + ' VO CU PHAP: ' + e.message); }
});

const T = require(path.join(GOC, 'backend', 'utils', 'tranSauCat.js'));

/* Du lieu gia: mot lenh 2 mau.
     mau 7  "Do"    : cat 108 cai, 18 lop
     mau 9  "Xanh"  : cat  60 cai, 10 lop  */
const CAT = [
  { MauSacID: 7, TenMau: 'Đỏ', SoLuong: 108, TongSoLop: 18 },
  { MauSacID: 9, TenMau: 'Xanh', SoLuong: 60, TongSoLop: 10 }
];
const DAI_DAI = [{ ID: 1, TenDai: '2-7', HeSo: 6, LoaiTach: 'DAI' }, { ID: 2, TenDai: '8-12', HeSo: 5, LoaiTach: 'DAI' }];
const DAI_MAU = [{ ID: 11, TenDai: 'In chó', HeSo: 6, LoaiTach: 'MAU' }, { ID: 12, TenDai: 'In thỏ', HeSo: 6, LoaiTach: 'MAU' }];
const ct7 = CAT[0];

console.log('\n=== 2. tranCuaDong() — tran cua "ban do" ===');
kiem('lenh KHONG tach dai -> tran = SL cat cua mau (108)', T.tranCuaDong(ct7, null, [], false) === 108);
kiem('tach DAI: dai 2-7 (he so 6) -> 18 lop x 6 = 108', T.tranCuaDong(ct7, DAI_DAI[0], DAI_DAI, false) === 108);
kiem('tach DAI: dai 8-12 (he so 5) -> 18 x 5 = 90', T.tranCuaDong(ct7, DAI_DAI[1], DAI_DAI, false) === 90);
/* 🔴 Hai mau an CHUNG mot ban cat ⇒ tran la CUA CA MAU, khong phai cong hai mau lai (v9.23). */
kiem('tach MAU: tran GOP theo mau = max cac dai = 108 (KHONG phai 216)',
  T.tranCuaDong(ct7, DAI_MAU[0], DAI_MAU, true) === 108 && T.tranCuaDong(ct7, DAI_MAU[1], DAI_MAU, true) === 108);
kiem('tach dai nhung dong KHONG gan dai (JS cu) -> lui ve tran ca mau (108), khong chan oan',
  T.tranCuaDong(ct7, null, DAI_DAI, false) === 108);
kiem('laTachMau() nhan dung ca hai kieu', T.laTachMau(DAI_MAU) === true && T.laTachMau(DAI_DAI) === false && T.laTachMau([]) === false);

console.log('\n=== 3. timDongVuotTran() ===');
const vuot = (daGhi, ds, daiList) => T.timDongVuotTran(CAT, daiList || [], daGhi || {}, ds);

kiem('ghi DUNG bang tran (108/108) -> cho qua', vuot({}, [{ mauSacId: 7, soLuong: 108 }]).length === 0);
kiem('ghi duoi tran (100/108) -> cho qua', vuot({}, [{ mauSacId: 7, soLuong: 100 }]).length === 0);
const v1 = vuot({}, [{ mauSacId: 7, soLuong: 109 }]);
kiem('ghi 109 > 108 -> VUOT, bao dung 1 dong', v1.length === 1 && v1[0].tran === 108 && v1[0].them === 109, v1);
kiem('cau bao co ten mau', v1.length === 1 && /Đỏ/.test(v1[0].ten), v1[0] && v1[0].ten);

/* Cong doan CONG DON (KN/QC/DG): da ghi + lan nay. */
const v2 = vuot({ '7|': 100 }, [{ mauSacId: 7, soLuong: 9 }]);
kiem('cong don: da ghi 100 + them 9 = 109 > 108 -> VUOT', v2.length === 1 && v2[0].daGhi === 100, v2);
kiem('cong don: da ghi 100 + them 8 = 108 -> vua du, cho qua', vuot({ '7|': 100 }, [{ mauSacId: 7, soLuong: 8 }]).length === 0);
/* Cong doan KHONG cong don (May, La...): ban ghi moi THAY luy ke cu ⇒ cho goi truyen daGhi = {}. */
kiem('khong cong don: daGhi rong ⇒ chi so lan nay (108) -> cho qua', vuot({}, [{ mauSacId: 7, soLuong: 108 }]).length === 0);

/* Nhieu dong cung mot khoa (vua nhap Ri vua nhap le, hoac 2 dong cung mau) phai CONG lai. */
const v3 = vuot({}, [{ mauSacId: 7, soLuong: 60 }, { mauSacId: 7, soLuong: 60 }]);
kiem('hai dong cung mau cong lai 120 > 108 -> VUOT', v3.length === 1 && v3[0].them === 120, v3);

/* Mau khong co trong so cat: khong co moc de so ⇒ bo qua o day (khong chan oan). */
kiem('mau la (99) khong co trong so cat -> bo qua', vuot({}, [{ mauSacId: 99, soLuong: 999 }]).length === 0);
/* Lenh CHUA ghi so cat nao ⇒ KHONG chan (giu dung tien le v7.57). */
kiem('chua ghi so cat (catMauList rong) -> KHONG chan',
  T.timDongVuotTran([], [], {}, [{ mauSacId: 7, soLuong: 9999 }]).length === 0);
kiem('so cat toan 0 -> KHONG chan',
  T.timDongVuotTran([{ MauSacID: 7, TenMau: 'Đỏ', SoLuong: 0, TongSoLop: 0 }], [], {}, [{ mauSacId: 7, soLuong: 50 }]).length === 0);
kiem('lan ghi khong co so luong (0 / rong) -> KHONG chan',
  vuot({}, [{ mauSacId: 7, soLuong: 0 }]).length === 0 && vuot({}, []).length === 0);

/* TACH DAI: moi dai la phan RIENG, tran rieng tung dai. */
kiem('tach DAI: dai 8-12 ghi 90 -> cho qua; 91 -> VUOT',
  vuot({}, [{ mauSacId: 7, soLuong: 90, daiSizeId: 2 }], DAI_DAI).length === 0
  && vuot({}, [{ mauSacId: 7, soLuong: 91, daiSizeId: 2 }], DAI_DAI).length === 1);
kiem('tach DAI: dai nay vuot KHONG keo dai kia vuot theo',
  (() => { const r = vuot({ '7|1': 108 }, [{ mauSacId: 7, soLuong: 90, daiSizeId: 2 }], DAI_DAI); return r.length === 0; })());

/* 🔴 TACH MAU: hai mau chung mot ban ⇒ GOP. Day la bay v9.23. */
const vMau = vuot({}, [{ mauSacId: 7, soLuong: 108, daiSizeId: 11 }, { mauSacId: 7, soLuong: 108, daiSizeId: 12 }], DAI_MAU);
kiem('🔴 tach MAU: 108 + 108 cho mot ban 108 -> VUOT (gop theo mau, khong lot)',
  vMau.length === 1 && vMau[0].them === 216 && vMau[0].tran === 108, vMau);
kiem('tach MAU: 60 + 48 = 108 -> vua du, cho qua',
  vuot({}, [{ mauSacId: 7, soLuong: 60, daiSizeId: 11 }, { mauSacId: 7, soLuong: 48, daiSizeId: 12 }], DAI_MAU).length === 0);
kiem('tach MAU: "da ghi" theo khoa mau|dai cung duoc GOP lai (60 o dai 11 + 60 o dai 12 = 120 > 108)',
  vuot({ '7|11': 60, '7|12': 50 }, [{ mauSacId: 7, soLuong: 10, daiSizeId: 11 }], DAI_MAU).length === 1);
kiem('ten dong noi ro "chung mot ban cat" khi tach MAU', vMau.length === 1 && /chung một bàn cắt/.test(vMau[0].ten), vMau[0] && vMau[0].ten);

/* daGhi am (truong hop tru dot dang sua ra) khong duoc lam tran rong them. */
kiem('daGhi am (sua dot) -> coi nhu 0, khong cong them tran',
  vuot({ '7|': -50 }, [{ mauSacId: 7, soLuong: 109 }]).length === 1);

console.log('\n=== 4. cauVuotTran() ===');
const cau = T.cauVuotTran('Kho nhập', [{ ten: 'Đỏ', tran: 108, daGhi: 100, them: 9 }]);
kiem('cau co ten cong doan', /Kho nhập/.test(cau), cau);
kiem('cau noi du: da ghi 100 + lan nay 9 = 109 > so cat 108, con 8',
  /100/.test(cau) && /9/.test(cau) && /109/.test(cau) && /108/.test(cau) && /còn 8/.test(cau), cau);
kiem('cau noi phai lam gi (sua so / ghi them so cat)', /sổ cắt chưa ghi đủ/.test(cau));

console.log('\n=== 5. routes/qlsx.js — gate o CA BA duong ghi ===');
const be = doc('backend', 'routes', 'qlsx.js');
const beSach = boComment(be);
kiem('require utils/tranSauCat (khong tu viet lai cong thuc tran)', /require\('\.\.\/utils\/tranSauCat'\)/.test(beSach));
kiem('co ham doc CSDL kiemTranSauCat()', /async function kiemTranSauCat\(pool, donHangId, stage, chiTietMau, opts\)/.test(beSach));
kiem('kiemTranSauCat goi bo tinh chung timDongVuotTran', /tranSauCat\.timDongVuotTran\(catMauList, daiList, daGhi, ds\)/.test(beSach));
kiem('tran lay tu getCatMauList + getDaiSizeList (cung nguon voi man hinh)',
  /await getCatMauList\(pool, donHangId, catStageId\)/.test(beSach) && /await getDaiSizeList\(pool, donHangId\)/.test(beSach));
kiem('"da ghi" lay tu getStageQtyByColorDai (cung quy tac effectiveTienDoIds)', /getStageQtyByColorDai\(pool, donHangId, stage\.StageID\)/.test(beSach));
kiem('🔴 chi cong don khi cong doan o che do CONG DON (khong thi ban ghi moi THAY luy ke cu)',
  /else if \(await coCheDoCongDon\(pool, stage\.StageID\)\)/.test(beSach));
kiem('cong doan CAT / truoc CAT -> khong ap (so ThuTu)',
  /Number\(stage\.StageID\) === Number\(catStageId\)/.test(beSach) && /if \(!\(Number\(tCur\) > Number\(tCat\)\)\) return \[\];/.test(beSach));
const soGoi = (beSach.match(/await kiemTranSauCat\(/g) || []).length;
kiem('goi o DU BA duong ghi (Gui tien do · sua dot May · sua dot KN\/QC\/DG)', soGoi === 3, 'dang ' + soGoi + ' cho');
const soc409 = (beSach.match(/cauVuotTranSauCat\([^)]*\), data: \{ vuotTran \} \}\)/g) || []).length;
kiem('ca ba cho deu tra 409 kem danh sach dong vuot', soc409 === 3, 'dang ' + soc409);
kiem('ca ba cho dung status 409 (khong phai 400/401)',
  (beSach.match(/status\(409\)[\s\S]{0,120}?cauVuotTranSauCat/g) || []).length === 3);
/* 🔴 Gate PHAI nam TRUOC moi lenh ghi cua POST /tiendo — chan sau khi da INSERT la phai di go ra. */
const iGate = beSach.indexOf('await kiemTranSauCat(pool, order.DonHangID, stage, chiTietMau');
const iPost = beSach.indexOf("router.post('/orders/:maDH/tiendo'");
const iInsertDau = beSach.indexOf('INSERT INTO TienDoSanXuat', iPost);
kiem('🔴 gate cua POST /tiendo dat TRUOC lenh INSERT dau tien', iGate > iPost && iGate < iInsertDau, { iPost, iGate, iInsertDau });
/* Hai duong SUA phai TRU phan cua chinh dot dang sua, neu khong thi sua 100 -> 100 cung bi chan. */
kiem('hai duong SUA truyen boQuaTienDoId (tru chinh dot dang sua)',
  (beSach.match(/boQuaTienDoId: id/g) || []).length === 2);
kiem('dot dang sua KHONG nam trong so dang duoc tinh -> khong chan (chan la chan oan)',
  /if \(!idsTinh\.includes\(Number\(opts\.boQuaTienDoId\)\)\) return \[\];/.test(beSach));
kiem('timTienDoMay tra them StageID + TenCongDoan (de PUT May kiem duoc tran)',
  /SELECT td\.TienDoID, td\.DonHangID, td\.StageID, c\.MaCongDoan, c\.TenCongDoan FROM TienDoSanXuat td/.test(beSach));

console.log('\n=== 6. Man hinh: CHAN han, mot phep kiem chung ===');
const fe = doc('frontend', 'js', 'module.qlsx.js');
const feSach = boComment(fe);
kiem('doi ten thanh chanVuotSoCat (ten noi dung viec: CHAN, khong phai canh bao)',
  /function chanVuotSoCat\(chiTietMau, ma\)/.test(feSach) && !/function canhBaoVuotSoCat\(/.test(feSach));
const thanChan = (feSach.match(/function chanVuotSoCat\(chiTietMau, ma\)[\s\S]*?\n    function laCongDoanSauCat\(/) || [''])[0];
kiem('cat duoc than chanVuotSoCat', thanChan.length > 200, thanChan.length);
kiem('🔴 KHONG con confirm("… Van ghi?") — vuot la KHONG ghi duoc', !/confirm\(/.test(thanChan) && /return false;/.test(thanChan));
kiem('van tinh tran bang conLaiCuaDong (cung cong thuc voi o "Con lai" tren man hinh)',
  /con: conLaiCuaDong\(ma, ct, dai\)/.test(thanChan));
kiem('van GOM THEO MAU khi lenh tach MAU (bay v9.23)', /const gom = laTachMau;/.test(thanChan));
kiem('co laCongDoanSauCat() so theo ThuTu, cung luat voi backend',
  /function laCongDoanSauCat\(ma\)/.test(feSach) && /Number\(cur\.ThuTu\) > Number\(cat\.ThuTu\)/.test(feSach));
/* MOT lan goi cho MOI cong doan — khong con 3 ban roi rac (QC, DG, va ban rieng cua Kho nhap). */
const soGoiFe = (feSach.match(/chanVuotSoCat\(/g) || []).length - 1;   // tru dong khai bao ham
kiem('goi DUNG MOT lan, dat sau ca chuoi if/else (cong doan them moi cung duoc bao)', soGoiFe === 1, 'dang ' + soGoiFe);
kiem('phep kiem gac bang laCongDoanSauCat(stageCode)',
  /laCongDoanSauCat\(stageCode\) && !chanVuotSoCat\(payload\.chiTietMau, stageCode\)\) return;/.test(feSach));
/* Khoi canh bao RIENG cua Kho nhap (v7.56, doc data-conlai tren o Tong) phai GO — hai ban chep tay
   chinh la thu bat v9.23 phai di gop theo mau hai lan o hai cho. */
kiem('go khoi canh bao rieng cua Kho nhap (khong con theoKhoaKN / themCai)',
  !/theoKhoaKN/.test(feSach) && !/themCai/.test(feSach));
kiem('KHONG con cau hoi "Vẫn ghi?" nao trong ca file (ca QC/DG lan KN)', !/Vẫn ghi\?/.test(feSach));
/* O "Con lai" + data-conlai VAN PHAI CON: nguoi dung phai nhin thay con so ma ho se bi chan boi no. */
kiem('o Tong cua Kho nhap van mang data-conlai (nguoi dung thay truoc con so bi chan)',
  /data-conlai="\$\{conLaiCua\(ct, dai\)\}"/.test(fe));
const v = /module\.qlsx\.js\?v=([\d.]+)/.exec(doc('frontend', 'index.html'));
kiem('index.html module.qlsx.js ?v >= 10.08', !!v && parseFloat(v[1]) >= 10.08, v && v[1]);

console.log('\n=== 7. CLI ra soat lenh DA ghi vuot tu truoc (ra_soat_vuot_so_cat.js) ===');
const cli = doc('backend', 'utils', 'ra_soat_vuot_so_cat.js');
kiem('co file CLI', !!cli);
try { new vm.Script(cli, { filename: 'ra_soat_vuot_so_cat.js' }); dat++; console.log('  ✓ CLI bien dich duoc'); }
catch (e) { sai++; console.log('  ❌ CLI VO CU PHAP: ' + e.message); }
const cliSach = boComment(cli);
kiem('🔴 KHONG co --ghi thi KHONG dong vao CSDL (mac dinh xem truoc)',
  /if \(!ts\.ghi\) \{/.test(cliSach) && /DAY CHI LA XEM TRUOC/.test(cli));
kiem('do bang DUNG ham cua phan mem (__raSoat), khong chep cong thuc so cat bang SQL',
  /require\('\.\.\/routes\/qlsx'\)/.test(cliSach) && /qlsx\.__raSoat/.test(cliSach)
  && /RS\.getCatMauList\(pool, lenh\.DonHangID, catStageId\)/.test(cliSach)
  && /RS\.effectiveTienDoIds\(pool, lenh\.DonHangID, st\.StageID\)/.test(cliSach));
kiem('tran lay tu CHINH bo tinh tranSauCat (khong viet lai)',
  /require\('\.\/tranSauCat'\)/.test(cliSach) && /tranSauCat\.tranCuaDong\(ct, dai, daiList, tachMau\)/.test(cliSach));
kiem('🔴 CHI GIAM, khong bao gio tang (cat tu dot MOI NHAT lui dan)',
  /sort\(\(a, b\) => b\.TienDoID - a\.TienDoID \|\| b\.ID - a\.ID\)/.test(cliSach) && /Math\.min\(thua, cu\)/.test(cliSach));
kiem('⛔ lenh tach MAU chi LIET KE, KHONG tu sua (tran dung chung giua cac mau)',
  /if \(tachMau\) \{ boQuaTachMau\.push/.test(cliSach));
kiem('chi xet lenh DA CO so cat (chua cat thi khong co moc)', /WHERE EXISTS \(SELECT 1 FROM TienDoSanXuat t WHERE t\.DonHangID = d\.DonHangID AND t\.StageID = @cat\)/.test(cliSach));
kiem('co backup .json + .sql hoan tac truoc khi ghi',
  /hoan_tac_vuot_so_cat_/.test(cliSach) && /vuot_so_cat_truoc_khi_sua_/.test(cliSach));
kiem('ghi trong MOT transaction, loi thi rollback', /new sql\.Transaction\(pool\)/.test(cliSach) && /tran\.rollback\(\)/.test(cliSach));
kiem('🔴 UPDATE co "AND SoLuongLuyKe = @cu" (ai vua sua giua chung thi bo qua, khong ghi de)',
  /SET SoLuongLuyKe = @moi WHERE ID = @id AND SoLuongLuyKe = @cu/.test(cliSach));
kiem('chi dung UPDATE TienDoChiTietMau (khong DELETE, khong dung bang khac)',
  !/DELETE FROM/.test(cliSach) && !/UPDATE (?!TienDoChiTietMau)/.test(cliSach));
kiem('noi ro QC an vao luong / gia thanh', /AN VAO LUONG/.test(cli) && /RA SOAT LAI GIA THANH \/ BANG LUONG/.test(cli));
kiem('routes/qlsx.js co export __raSoat du 6 ham CLI can',
  /module\.exports\.__raSoat = \{[\s\S]{0,200}getCatStageId, getCatMauList, getDaiSizeList, effectiveTienDoIds, getStageQtyByColorDai, coCheDoCongDon/.test(be));

console.log(`\n=== KET QUA: ${dat} dat, ${sai} sai ===`);
process.exit(sai ? 1 : 0);
