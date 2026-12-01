/* ================================================================================================
   migration_v914.sql  (v10.36)  —  ZALO CÁ NHÂN CHO NHÂN VIÊN SALE

   Nguyen 27/11/2026: mỗi sale nối Zalo CÁ NHÂN của mình vào QLNoiBo để chat 1-1 với khách, tra tồn,
   lên ĐƠN ĐẶT cho khách đang chat rồi báo lại qua Zalo; kết thúc đơn đặt thì mở đúng phiếu bán hàng
   có sẵn. Không bot, không gửi hàng loạt.

   BỐN BẢNG + MỘT DÒNG ChucNang. An toàn chạy lại nhiều lần. KHÔNG đụng vào bảng nào đang có.

   ⚠️ ĐỌC TRƯỚC KHI SỬA:
     · `UserZaloSessions.DuLieuMaHoa` là cookie + IMEI + userAgent của TÀI KHOẢN ZALO CÁ NHÂN của
       nhân viên — tức là toàn quyền tài khoản đó. Cột này LUÔN được mã hoá AES-256-GCM bằng khoá
       `ZALO_SESSION_KEY` trong backend\.env (utils/zaloCaNhan.js). KHÔNG có màn hình nào đọc ra
       được bản rõ, kể cả Admin. Mất khoá .env = mọi người phải quét QR lại, KHÔNG mất gì khác.
     · Tin nhắn chỉ lưu từ lúc nối trở đi (Zalo không cho kéo lịch sử cũ qua đường này). Trước đó
       xem trên điện thoại.
     · `KhachHangZalo` là bảng DÙNG CHUNG toàn công ty (không theo sale): một khách Zalo nhắn cho
       hai sale thì cả hai cùng thấy khách đó đã gắn với dòng nào trong Danh mục khách hàng.
     · CỐ Ý không khai khoá ngoại tới Users (cùng lý do migration_v913: PushSubscription cascade
       sẽ chặn xoá tài khoản). Khoá ngoại tới KhachHang thì CÓ, vì xoá khách khỏi danh mục mà còn
       dòng gắn Zalo là rác thật.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v914: Zalo ca nhan cho Sale ---';
GO

/* ------------------------------------------------- 1. UserZaloSessions — phiên Zalo của từng người */
IF OBJECT_ID('dbo.UserZaloSessions', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserZaloSessions (
      UserID        INT NOT NULL PRIMARY KEY,
          /* Một nhân viên = tối đa MỘT tài khoản Zalo. Muốn đổi tài khoản thì Ngắt rồi quét lại. */
      ZaloUID       VARCHAR(30) NULL,
      TenZalo       NVARCHAR(150) NULL,
      AnhDaiDien    NVARCHAR(500) NULL,
      DuLieuMaHoa   NVARCHAR(MAX) NULL,
          /* base64( iv 12 byte + tag 16 byte + AES-256-GCM( JSON{cookie, imei, userAgent} ) ). */
      TrangThai     NVARCHAR(30) NOT NULL CONSTRAINT DF_UZS_TrangThai DEFAULT N'Chưa nối',
          /* 'Chưa nối' · 'Đang nối' · 'Mất kết nối' · 'Bị đè bởi Zalo Web' · 'Cần quét lại' · 'Đã ngắt'.
             Chỉ 'Đang nối' / 'Mất kết nối' / 'Bị đè bởi Zalo Web' được tự khôi phục khi pm2 restart. */
      LoiCuoi       NVARCHAR(500) NULL,
      NoiLuc        DATETIME2 NULL,
      CapNhatLuc    DATETIME2 NOT NULL CONSTRAINT DF_UZS_CapNhatLuc DEFAULT SYSDATETIME()
  );
  PRINT '  + Bang UserZaloSessions';
END
ELSE PRINT '  = UserZaloSessions da co';
GO

/* ----------------------------------------------- 2. UserZaloThreads — hội thoại của từng người */
IF OBJECT_ID('dbo.UserZaloThreads', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserZaloThreads (
      UserID        INT NOT NULL,
      ThreadID      VARCHAR(30) NOT NULL,
          /* Zalo UID của người đối diện (chat 1-1) hoặc ID nhóm. */
      LaNhom        BIT NOT NULL CONSTRAINT DF_UZT_LaNhom DEFAULT 0,
      TenHienThi    NVARCHAR(150) NULL,
      AnhDaiDien    NVARCHAR(500) NULL,
      TinCuoi       NVARCHAR(300) NULL,
      TinCuoiLuc    BIGINT NULL,
          /* Mili-giây epoch do Zalo cấp (`ts`). Giữ nguyên dạng số để sắp xếp, không đổi sang DATETIME2
             (tránh bẫy +7 giờ đã trả giá ở v9.46 và v10.29). */
      ChuaDoc       INT NOT NULL CONSTRAINT DF_UZT_ChuaDoc DEFAULT 0,
      CapNhatLuc    DATETIME2 NOT NULL CONSTRAINT DF_UZT_CapNhatLuc DEFAULT SYSDATETIME(),
      CONSTRAINT PK_UserZaloThreads PRIMARY KEY (UserID, ThreadID)
  );
  CREATE INDEX IX_UserZaloThreads_Moi ON dbo.UserZaloThreads(UserID, TinCuoiLuc DESC);
  PRINT '  + Bang UserZaloThreads';
END
ELSE PRINT '  = UserZaloThreads da co';
GO

/* ------------------------------------------------- 3. UserZaloMessages — tin nhắn (từ lúc nối) */
IF OBJECT_ID('dbo.UserZaloMessages', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.UserZaloMessages (
      ID            BIGINT IDENTITY(1,1) PRIMARY KEY,
      UserID        INT NOT NULL,
      ThreadID      VARCHAR(30) NOT NULL,
      MsgID         VARCHAR(40) NULL,
          /* ID do Zalo cấp. Dùng để KHÔNG lưu trùng (tin mình gửi qua API sẽ vọng lại qua listener). */
      TuToi         BIT NOT NULL CONSTRAINT DF_UZM_TuToi DEFAULT 0,
          /* 1 = do tài khoản Zalo của nhân viên gửi (từ QLNoiBo HOẶC từ điện thoại — cả hai đều về đây). */
      NguoiGuiUID   VARCHAR(30) NULL,
      TenNguoiGui   NVARCHAR(150) NULL,
      LoaiTin       VARCHAR(30) NOT NULL CONSTRAINT DF_UZM_LoaiTin DEFAULT 'text',
          /* 'text' · 'chat.photo' · 'share.file' · 'chat.sticker' · 'chat.voice' · 'chat.video.msg' · 'khac'
             — giữ nguyên msgType của Zalo để sau này thêm kiểu mới không phải đổi dữ liệu cũ. */
      NoiDung       NVARCHAR(MAX) NULL,
          /* Chữ của tin. Với ảnh/file là tiêu đề/tên file. Lưu NGUYÊN VĂN, chống XSS lúc hiển thị. */
      DinhKemUrl    NVARCHAR(1000) NULL,
      DinhKemThumb  NVARCHAR(1000) NULL,
          /* Link trên CDN của Zalo. Trình duyệt KHÔNG mở thẳng link này mà đi qua
             GET /api/zalocanhan/anh?u=... (có đăng nhập, chỉ cho host của Zalo) — xem routes. */
      ThoiGianZalo  BIGINT NULL,
      DaThuHoi      BIT NOT NULL CONSTRAINT DF_UZM_DaThuHoi DEFAULT 0,
      NhanLuc       DATETIME2 NOT NULL CONSTRAINT DF_UZM_NhanLuc DEFAULT SYSDATETIME()
  );
  CREATE INDEX IX_UserZaloMessages_Thread ON dbo.UserZaloMessages(UserID, ThreadID, ID DESC);
  CREATE UNIQUE INDEX UX_UserZaloMessages_Msg ON dbo.UserZaloMessages(UserID, MsgID) WHERE MsgID IS NOT NULL;
  PRINT '  + Bang UserZaloMessages';
END
ELSE PRINT '  = UserZaloMessages da co';
GO

/* -------------------------------------------- 4. KhachHangZalo — khách Zalo ↔ Danh mục khách hàng */
IF OBJECT_ID('dbo.KhachHangZalo', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.KhachHangZalo (
      ZaloUID       VARCHAR(30) NOT NULL PRIMARY KEY,
      KhachHangID   INT NOT NULL,
      TenZalo       NVARCHAR(150) NULL,
      SoDienThoai   NVARCHAR(30) NULL,
      GanBoiUserID  INT NULL,
      GanLuc        DATETIME2 NOT NULL CONSTRAINT DF_KHZ_GanLuc DEFAULT SYSDATETIME(),
      CONSTRAINT FK_KhachHangZalo_KH FOREIGN KEY (KhachHangID)
          REFERENCES dbo.KhachHang(KhachHangID) ON DELETE CASCADE
  );
  CREATE INDEX IX_KhachHangZalo_KH ON dbo.KhachHangZalo(KhachHangID);
  PRINT '  + Bang KhachHangZalo';
END
ELSE PRINT '  = KhachHangZalo da co';
GO

/* ---------------------- 5. ChucNang KHOHANG/zalo (key PHẢI trùng key tab ở module.khohang.js getTabs) ---------------------- */
/* 🔴 Đây cũng là CÁI CỔNG để thử rủi ro: chỉ cấp chức năng này cho MỘT người (tài khoản Zalo phụ)
   trong 1–2 tuần trước, chưa khoá thì mới cấp cho cả đội sale. Cấp ở Phân quyền › KHOHANG › Zalo. */
IF EXISTS (SELECT 1 FROM sys.tables WHERE name = 'ChucNang')
BEGIN
    MERGE ChucNang AS t
    USING (VALUES ('KHOHANG', 'zalo', N'Zalo bán hàng (chat khách, tra tồn, lên đơn đặt)', 10)) AS s (ModuleCode, MaChucNang, TenChucNang, ThuTu)
    ON t.ModuleCode = s.ModuleCode AND t.MaChucNang = s.MaChucNang
    WHEN NOT MATCHED THEN INSERT (ModuleCode, MaChucNang, TenChucNang, ThuTu) VALUES (s.ModuleCode, s.MaChucNang, s.TenChucNang, s.ThuTu);
    PRINT '  + ChucNang KHOHANG/zalo';
END
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra:';
SELECT
  (SELECT COUNT(*) FROM sys.tables WHERE name IN ('UserZaloSessions','UserZaloThreads','UserZaloMessages','KhachHangZalo')) AS SoBangDaTao,
  (SELECT COUNT(*) FROM ChucNang WHERE ModuleCode = 'KHOHANG' AND MaChucNang = 'zalo') AS CoChucNangZalo;
PRINT '--- migration_v914 XONG (SoBangDaTao phai = 4, CoChucNangZalo = 1) ---';
PRINT 'Buoc tiep (TREN MAY CHU):';
PRINT '  1. cd /d D:\QLSX\backend  &&  npm install zca-js            (goi DUY NHAT phai cai them)';
PRINT '  2. Tao khoa:  node -e "console.log(require(''crypto'').randomBytes(32).toString(''hex''))"';
PRINT '     roi tu go vao backend\.env mot dong:  ZALO_SESSION_KEY=<64 ky tu hex vua in ra>';
PRINT '  3. copy backend\utils\zaloCaNhan.js + backend\routes\zalocanhan.js + server.js + frontend, pm2 restart';
PRINT '  4. Phan quyen > KHOHANG > "Zalo ban hang" cho MOT nguoi thu truoc.';
GO
