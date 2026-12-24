/* ================================================================================================
   migration_v925.sql  (v10.61)  —  TRỢ LÝ AI RÀ SOÁT & BÁO CÁO DỮ LIỆU (Dual-AI: Gemini + ChatGPT)

   Nguyen 5/12/2026: *"xây dựng phân hệ Trợ lý AI Rà soát & Báo cáo Dữ liệu tích hợp đồng thời
   Google Gemini API và OpenAI ChatGPT API … lưu lịch sử báo cáo … chỉ phân quyền cho Giám đốc/Admin"*.

   Ba việc:
     1. Bảng AIAuditReports — lịch sử MỌI lần AI chạy (rà soát toàn diện lẫn hỏi-đáp), kèm trạng
        thái để màn hình THĂM DÒ (AI trả lời mất 20–120 giây, vượt quá 30 giây timeout của apiFetch
        ⇒ không thể chờ trong một request; phải chạy nền + poll).
     2. ChucNang BAOCAO/aiaudit với MacDinhCho = 0 — 🔴 ẨN MẶC ĐỊNH. Mọi chức năng khác mặc định
        "cho" (ai có quyền xem Báo cáo là thấy), riêng cái này đẩy dữ liệu công ty ra ngoài Google /
        OpenAI nên phải CẤP TAY cho đúng Giám đốc, không được tự mở cho cả phòng.
     3. CauHinh 'AI_AUDIT' — model đang dùng, nhà cung cấp mặc định, khoá API (nếu không đặt trong
        .env). Giữ đúng khuôn 'TEM_GS1' của migration_v921: một dòng JSON, không đẻ bảng cấu hình mới.

   Không đụng bảng nào đang có. Chạy lại an toàn (gác IF / MERGE).
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v925.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v925: Tro ly AI Ra soat & Bao cao (AIAuditReports + ChucNang + CauHinh) ---';
GO

/* ---------- 1. Lịch sử báo cáo AI ---------- */
IF OBJECT_ID('dbo.AIAuditReports', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.AIAuditReports (
    ReportID      INT IDENTITY(1,1) PRIMARY KEY,
    Loai          VARCHAR(20)   NOT NULL,          -- 'full' (rà soát toàn diện) | 'ask' (hỏi-đáp)
    PhamVi        VARCHAR(200)  NOT NULL,          -- 'kho,banhang,nhansu' hoặc 'all'
    NhaCungCap    VARCHAR(20)   NOT NULL,          -- 'gemini' | 'openai' | 'cahai'
    ModelGemini   VARCHAR(80)   NULL,
    ModelOpenAI   VARCHAR(80)   NULL,
    CauHoi        NVARCHAR(2000) NULL,             -- chỉ với Loai = 'ask'
    TrangThai     VARCHAR(20)   NOT NULL CONSTRAINT DF_AIAR_TrangThai DEFAULT 'dang_chay',
                  /* 'dang_chay' | 'xong' | 'loi' — màn hình poll cột này */
    KetQuaGemini  NVARCHAR(MAX) NULL,              -- Markdown AI trả về
    KetQuaOpenAI  NVARCHAR(MAX) NULL,
    DoiChieu      NVARCHAR(MAX) NULL,              -- chế độ 'cahai': phần đối chiếu hai bên (do máy ghép)
    LoiGemini     NVARCHAR(1000) NULL,
    LoiOpenAI     NVARCHAR(1000) NULL,
    DuLieuGui     NVARCHAR(MAX) NULL,              -- JSON ĐÃ LÀM SẠCH thực sự gửi đi (để kiểm lại sau)
    SoKyTuGui     INT NULL,                        -- kích thước gói dữ liệu — theo dõi chi phí
    TokenGemini   INT NULL, TokenOpenAI INT NULL,  -- token dùng, nếu API trả về
    MsGemini      INT NULL, MsOpenAI INT NULL,     -- thời gian trả lời (ms)
    NguoiChayID   INT NULL,
    BatDauLuc     DATETIME2 NOT NULL CONSTRAINT DF_AIAR_BatDau DEFAULT SYSDATETIME(),
    XongLuc       DATETIME2 NULL
  );
  CREATE INDEX IX_AIAuditReports_Moi ON dbo.AIAuditReports(BatDauLuc DESC);
  PRINT '  + Bang AIAuditReports';
END
ELSE PRINT '  = AIAuditReports da co';
GO

/* ---------- 2. Chức năng BAOCAO/aiaudit — 🔴 ẨN MẶC ĐỊNH ----------
   key PHẢI trùng key tab ở module.baocao.js getTabs() (luật ghi ở CAI_DAT_DAY_DU.sql:1144). */
IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL
BEGIN
  IF COL_LENGTH('dbo.ChucNang', 'MacDinhCho') IS NOT NULL
  BEGIN
    MERGE dbo.ChucNang AS t
    USING (VALUES ('BAOCAO', 'aiaudit', N'Trợ lý AI rà soát & báo cáo dữ liệu (Gemini / ChatGPT)', 90, 0))
          AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang BAOCAO/aiaudit (MacDinhCho = 0 — phai cap tay cho Giam doc)';
  END
  ELSE
  BEGIN
    /* Máy chưa có cột MacDinhCho (trước migration thêm cột đó): vẫn tạo chức năng, nhưng khi đó nó
       mặc định "cho" ⇒ IN RA CẢNH BÁO để người quản trị tự tắt cho các nhóm không phải Giám đốc. */
    MERGE dbo.ChucNang AS t
    USING (VALUES ('BAOCAO', 'aiaudit', N'Trợ lý AI rà soát & báo cáo dữ liệu (Gemini / ChatGPT)', 90))
          AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
       ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN
      INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu)
      VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  !! ChucNang BAOCAO/aiaudit tao xong nhung bang ChucNang CHUA co cot MacDinhCho';
    PRINT '     => chuc nang nay dang MO cho moi nguoi co quyen Bao cao. Vao Phan quyen TAT cho cac nhom khong phai Giam doc.';
  END
END
ELSE PRINT '  !! KHONG co bang ChucNang — bo qua phan quyen (sai CSDL?)';
GO

/* ---------- 3. Cấu hình AI_AUDIT (một dòng JSON, khuôn TEM_GS1) ----------
   Khoá API ĐỂ TRỐNG ở đây — ưu tiên đặt trong backend\.env (GEMINI_API_KEY / OPENAI_API_KEY).
   Màn Cấu hình cho Giám đốc nhập khoá vào CSDL nếu không muốn đụng .env; khoá trong .env luôn thắng. */
IF OBJECT_ID('dbo.CauHinh', 'U') IS NOT NULL
BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = N'AI_AUDIT')
  BEGIN
    INSERT INTO dbo.CauHinh (Khoa, GiaTri)
    VALUES (N'AI_AUDIT', N'{"nhaCungCap":"gemini","geminiModel":"gemini-4-hydrogen","openaiModel":"gpt-5.1","geminiKey":"","openaiKey":"","soDongToiDa":40,"ngayGoc":"","soNgaySoSanh":30}');
    PRINT '  + CauHinh AI_AUDIT (mac dinh gemini-4-hydrogen, khoa de trong — doi duoc o man Cau hinh)';
  END
  ELSE PRINT '  = CauHinh AI_AUDIT da co';
END
ELSE PRINT '  !! KHONG co bang CauHinh — chay migration tao CauHinh truoc';
GO

/* Câu kiểm cuối — dò bằng OBJECT_ID, không đếm thẳng vào bảng (Msg 208 nuốt PRINT). */
IF OBJECT_ID('dbo.AIAuditReports', 'U') IS NOT NULL
   AND EXISTS (SELECT 1 FROM dbo.ChucNang WHERE ModuleCode = 'BAOCAO' AND MaChucNang = 'aiaudit')
  PRINT '--- migration_v925: XONG. Tiep theo: npm install @google/genai openai  (trong thu muc backend) roi pm2 restart. ---';
ELSE
  PRINT '  !! migration_v925 CHUA du — xem thong bao phia tren.';
GO
