/* ================================================================================================
   migration_v930.sql  (v10.88)  —  PCCC: GIÁM SÁT & CẢNH BÁO CHÁY/KHÓI QUA CAMERA IP (AI)

   Nguyen 13/12/2026: tích hợp module giám sát cháy/khói bằng camera RTSP + YOLO vào QLNoiBo.

   HAI BẢNG MỚI (đúng yêu cầu, chỉ đổi kiểu dữ liệu cho khớp SQL Server 2017):
     CameraPCCC    danh mục camera (RTSP, khu vực, bật/tắt, vùng loại trừ, ngưỡng tin cậy)
     CanhBaoChay   nhật ký cảnh báo (loại, độ tin cậy, ảnh, thời điểm, xác nhận xử lý)

   + Module PCCC trong ma trận phân quyền (Modules / ChucNang) — Admin thấy sẵn, KHÔNG tự cấp
     cho nhóm nào (đúng khuôn migration_v893 HOPDONG).
   + Khoá CauHinh 'PCCC' (JSON) — cấu hình kênh báo (Zalo: user gửi + thread nhận). KHÔNG đẻ bảng
     cấu hình mới (CLAUDE.md §0.2, khuôn AI_AUDIT / TEM_GS1).

   🔴 Ảnh hiện trường KHÔNG lưu dưới /uploads (thư mục CÔNG KHAI — CLAUDE.md §3). Worker ghi vào
   backend\pccc_alerts\, Node phục vụ qua route có đăng nhập. Cột DuongDanAnh lưu TÊN FILE.

   Chạy lại an toàn (gác OBJECT_ID / COL_LENGTH). Không xoá/đổi gì đã có.
   Chạy:  sqlcmd -S . -E -d QLNoiBo -i database\migration_v930.sql
   🔴 PHẢI có -d QLNoiBo.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v930: PCCC (CameraPCCC, CanhBaoChay, Module PCCC, CauHinh PCCC) ---';
GO

IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
    RAISERROR(N'Khong tim thay bang Users - dang chay nham CSDL? Phai co -d QLNoiBo.', 16, 1);
END
GO

/* ---------- 1. CameraPCCC ---------- */
IF OBJECT_ID('dbo.CameraPCCC', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CameraPCCC (
        Id            INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CameraPCCC PRIMARY KEY,
        TenCamera     NVARCHAR(100)  NOT NULL,
        RtspUrl       NVARCHAR(500)  NOT NULL,
        KhuVuc        NVARCHAR(100)  NULL,
        TrangThai     BIT            NOT NULL CONSTRAINT DF_CameraPCCC_TrangThai DEFAULT 1,
        /* JSON mảng các hộp [x1,y1,x2,y2] theo TỶ LỆ 0..1 của khung hình — không phụ thuộc độ phân
           giải sub-stream/main-stream. Ví dụ: [[0.70,0.10,0.95,0.40],[0.0,0.8,0.2,1.0]] */
        IgnoreZones   NVARCHAR(MAX)  NULL,
        NguongTinCay  FLOAT          NOT NULL CONSTRAINT DF_CameraPCCC_NguongTinCay DEFAULT 0.65,
        CreatedAt     DATETIME2      NOT NULL CONSTRAINT DF_CameraPCCC_CreatedAt DEFAULT SYSDATETIME(),
        UpdatedAt     DATETIME2      NULL
    );
    PRINT N'Da tao bang CameraPCCC.';
END
ELSE PRINT N'Bang CameraPCCC da ton tai, bo qua.';
GO

/* ---------- 2. CanhBaoChay ---------- */
IF OBJECT_ID('dbo.CanhBaoChay', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CanhBaoChay (
        Id               INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_CanhBaoChay PRIMARY KEY,
        CameraId         INT            NOT NULL,
        LoaiCanhBao      VARCHAR(10)    NOT NULL,   -- 'FIRE' | 'SMOKE'
        DoTinCay         FLOAT          NOT NULL,
        DuongDanAnh      NVARCHAR(260)  NULL,       -- ten file trong backend\pccc_alerts\
        ThoiGianPhatHien DATETIME2      NOT NULL CONSTRAINT DF_CanhBaoChay_TG DEFAULT SYSDATETIME(),
        DaXacNhan        BIT            NOT NULL CONSTRAINT DF_CanhBaoChay_DaXacNhan DEFAULT 0,
        /* 1 = cháy thật đã xử lý; 0 = báo giả. NULL khi chưa xác nhận. */
        LaChayThat       BIT            NULL,
        NguoiXacNhan     INT            NULL,       -- Users.UserID
        ThoiGianXacNhan  DATETIME2      NULL,
        GhiChuXuLy       NVARCHAR(500)  NULL,
        CONSTRAINT FK_CanhBaoChay_Camera FOREIGN KEY (CameraId) REFERENCES dbo.CameraPCCC(Id),
        CONSTRAINT CK_CanhBaoChay_Loai CHECK (LoaiCanhBao IN ('FIRE', 'SMOKE'))
    );
    CREATE INDEX IX_CanhBaoChay_ThoiGian ON dbo.CanhBaoChay (ThoiGianPhatHien DESC);
    CREATE INDEX IX_CanhBaoChay_Camera   ON dbo.CanhBaoChay (CameraId, ThoiGianPhatHien DESC);
    PRINT N'Da tao bang CanhBaoChay.';
END
ELSE PRINT N'Bang CanhBaoChay da ton tai, bo qua.';
GO

/* ---------- 3. Module PCCC + chuc nang ----------
   KHONG tu cap quyen cho nhom nao. Admin thay san; Admin vao Phan quyen tick cho nhom can.
   Canh bao KHAN (popup + coi) phat cho MOI nguoi dang online bat ke quyen — do la an toan, khong
   phai chuc nang. Quyen nay chi quyet dinh ai vao duoc TRANG quan ly camera / lich su. */
IF OBJECT_ID('dbo.Modules', 'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Modules WHERE ModuleCode = N'PCCC')
BEGIN
    INSERT INTO dbo.Modules (ModuleCode, TenModule, ThuTu) VALUES (N'PCCC', N'PCCC — Giám sát cháy/khói', 95);
    PRINT '  + Module PCCC';
END ELSE PRINT '  = Module PCCC da co (hoac chua co bang Modules)';
GO

IF OBJECT_ID('dbo.ChucNang', 'U') IS NOT NULL AND COL_LENGTH('dbo.ChucNang', 'MacDinhCho') IS NOT NULL
BEGIN
    MERGE dbo.ChucNang AS t
    USING (VALUES
        ('PCCC', 'camera', N'Danh sách & cấu hình camera', 1, 1),
        ('PCCC', 'lichsu', N'Lịch sử cảnh báo cháy/khói', 2, 1),
        ('PCCC', 'cauhinh', N'Cấu hình kênh báo (Telegram / Zalo)', 3, 1)
    ) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu, MacDinhCho)
         VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu, s.MacDinhCho);
    PRINT '  + ChucNang PCCC/camera, lichsu, cauhinh';
END
GO

/* ---------- 4. CauHinh 'PCCC' ----------
   zaloNguoiGuiUserId : UserID (QLNoiBo) co phien Zalo ca nhan dang dang nhap — tin Zalo gui TU tai
                        khoan nay. 0 = khong gui Zalo.
   zaloThreads        : [{ threadId, laNhom, ten }] — nhung nguoi/nhom NHAN canh bao.
   Telegram KHONG o day: token nam trong backend\.env (TELEGRAM_BOT_TOKEN, TELEGRAM_PCCC_GROUP_ID) —
   CLAUDE.md §3: khong de khoa trong CSDL dang chu thuong. */
IF OBJECT_ID('dbo.CauHinh', 'U') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.CauHinh WHERE Khoa = N'PCCC')
BEGIN
    INSERT INTO dbo.CauHinh (Khoa, GiaTri)
    VALUES (N'PCCC', N'{"zaloNguoiGuiUserId":0,"zaloThreads":[],"coiBaoDong":true}');
    PRINT '  + CauHinh PCCC';
END ELSE PRINT '  = CauHinh PCCC da co (hoac chua co bang CauHinh)';
GO

/* ---------- 5. Kiem lai ---------- */
IF OBJECT_ID('dbo.CameraPCCC', 'U') IS NOT NULL AND OBJECT_ID('dbo.CanhBaoChay', 'U') IS NOT NULL
    PRINT N'OK: CameraPCCC + CanhBaoChay san sang.';
ELSE
    RAISERROR(N'LOI: thieu bang sau khi chay migration_v930.', 16, 1);
GO

PRINT '--- migration_v930 xong ---';
GO
