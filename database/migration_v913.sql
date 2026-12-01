/* ================================================================================================
   migration_v913.sql  (v10.25)  —  CHAT NỘI BỘ THỜI GIAN THỰC

   Nguyen 26/11/2026: chat 1-1 và chat nhóm bộ phận cho văn phòng / kho / xưởng, có đính kèm ảnh
   (mẫu vải, hàng lỗi, phiếu kho), gắn thẻ #MaDon / #MaHang, và đẩy thông báo khi người nhận không
   mở phần mềm.

   BA BẢNG. An toàn chạy lại nhiều lần. KHÔNG đụng vào bảng nào đang có.

   ⚠️ GHI CHÚ VỀ KHOÁ NGOẠI — đọc trước khi sửa:
     · `ChatMembers.RoomID` và `ChatMessages.RoomID` CÓ khoá ngoại + ON DELETE CASCADE: xoá một
       phòng là dọn sạch thành viên và tin nhắn của phòng đó, không để lại rác.
     · `UserID` / `SenderID` CỐ Ý **không** khai khoá ngoại tới `Users`. Lý do: `PushSubscription`
       (migration_v659) đã có `ON DELETE CASCADE` về `Users`; thêm khoá ngoại ở đây sẽ CHẶN việc xoá
       tài khoản đang chạy được (SQL Server báo lỗi ràng buộc), tức là một tính năng mới đi làm hỏng
       một tính năng cũ. Đổi lại, lịch sử chat không bị xoá theo người — đó là điều MONG MUỐN: tin
       nhắn bàn công việc phải còn để tra lại.
     · Hệ quả: người đã xoá tài khoản vẫn còn tên trong lịch sử chat. Phần mềm hiện "Người dùng đã
       xoá" cho những dòng không tra được `Users`.
   ================================================================================================ */
SET NOCOUNT ON;
PRINT '--- migration_v913: Chat noi bo thoi gian thuc ---';
GO

/* ------------------------------------------------------------------ 1. ChatRooms — phòng chat */
IF OBJECT_ID('dbo.ChatRooms', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChatRooms (
      RoomID      INT IDENTITY(1,1) PRIMARY KEY,
      RoomName    NVARCHAR(150) NULL,
          /* NULL với phòng 1-1: tên hiển thị chính là tên người đối diện, tuỳ người xem là ai.
             Phòng nhóm thì bắt buộc có tên ("Nhóm Kho", "Nhóm Xưởng May"...). */
      RoomType    VARCHAR(10) NOT NULL,
          /* 'PRIVATE' = 1-1  ·  'GROUP' = nhóm. Ràng buộc bằng CHECK ở dưới. */
      KhoaCap     VARCHAR(40) NULL,
          /* 🔴 CHỈ dùng cho PRIVATE: khoá định danh CẶP người, dạng 'u<nhỏ>-u<lớn>' (vd 'u7-u23').
             UNIQUE để hai người bấm chat với nhau cùng lúc KHÔNG tạo ra hai phòng song song —
             lỗi kinh điển của chat 1-1, về sau mỗi người nhắn vào một phòng và không ai thấy ai. */
      CreatedBy   INT NULL,
      CreatedAt   DATETIME2 NOT NULL CONSTRAINT DF_ChatRooms_CreatedAt DEFAULT SYSDATETIME(),
      TinCuoiID   INT NULL,
      TinCuoiLuc  DATETIME2 NULL,
          /* Hai cột trên là BẢN SAO có chủ đích của tin nhắn mới nhất. Không có chúng thì mỗi lần
             mở danh sách phòng phải JOIN + MAX() trên cả bảng tin nhắn — màn hình mở ra chậm dần
             theo thời gian dùng. Cập nhật ngay trong giao dịch gửi tin. */
      CONSTRAINT CK_ChatRooms_Type CHECK (RoomType IN ('PRIVATE', 'GROUP'))
  );
  CREATE UNIQUE INDEX UX_ChatRooms_KhoaCap ON dbo.ChatRooms(KhoaCap) WHERE KhoaCap IS NOT NULL;
  PRINT '  + Bang ChatRooms';
END
ELSE PRINT '  = ChatRooms da co';
GO

/* --------------------------------------------------------- 2. ChatMembers — ai ở trong phòng */
IF OBJECT_ID('dbo.ChatMembers', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChatMembers (
      RoomID            INT NOT NULL,
      UserID            INT NOT NULL,
      LastReadMessageID INT NULL,
          /* Tin nhắn cuối người này đã đọc. Số chưa đọc = đếm tin trong phòng có MessageID lớn hơn
             số này VÀ không phải do chính mình gửi. */
      LaQuanTri         BIT NOT NULL CONSTRAINT DF_ChatMembers_QT DEFAULT 0,
          /* Người tạo nhóm = quản trị nhóm: thêm/bớt thành viên, đổi tên nhóm. Phòng 1-1 không dùng. */
      VaoLuc            DATETIME2 NOT NULL CONSTRAINT DF_ChatMembers_VaoLuc DEFAULT SYSDATETIME(),
      CONSTRAINT PK_ChatMembers PRIMARY KEY (RoomID, UserID),
      CONSTRAINT FK_ChatMembers_Room FOREIGN KEY (RoomID)
          REFERENCES dbo.ChatRooms(RoomID) ON DELETE CASCADE
  );
  CREATE INDEX IX_ChatMembers_User ON dbo.ChatMembers(UserID) INCLUDE (RoomID, LastReadMessageID);
  PRINT '  + Bang ChatMembers';
END
ELSE PRINT '  = ChatMembers da co';
GO

/* ------------------------------------------------------------------ 3. ChatMessages — tin nhắn */
IF OBJECT_ID('dbo.ChatMessages', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.ChatMessages (
      MessageID      INT IDENTITY(1,1) PRIMARY KEY,
      RoomID         INT NOT NULL,
      SenderID       INT NOT NULL,
      Content        NVARCHAR(MAX) NULL,
          /* Lưu NGUYÊN VĂN người gõ, KHÔNG lọc HTML ở đây. Việc chống XSS làm ở lúc HIỂN THỊ
             (escapeHtml rồi mới gắn link #Ma...). Lọc lúc lưu là mất chữ của người ta và vẫn
             không an toàn — xem feedback "Lọc HTML: DỰNG LẠI theo danh sách trắng". */
      AttachmentUrl  NVARCHAR(400) NULL,
          /* Đường dẫn NỘI BỘ dạng '/api/chat/file/<tên file>' — KHÔNG phải '/uploads/...'.
             🔴 Thư mục /uploads của phần mềm là CÔNG KHAI, không cần đăng nhập (server.js:174).
             Ảnh hàng lỗi, phiếu kho, mẫu vải mà nằm trong đó thì ai có link cũng xem được. */
      AttachmentName NVARCHAR(200) NULL,
      AttachmentSize INT NULL,
      RefType        VARCHAR(20) NULL,
      RefCode        NVARCHAR(50) NULL,
          /* Thẻ gắn kèm khi gõ #MaDon / #MaHang. RefType: 'DONHANG' | 'MAHANG' | 'PHIEUKHO'.
             CỐ Ý không khai khoá ngoại: mã có thể bị xoá/đổi sau này, và một tin nhắn cũ nhắc tới
             mã đã xoá vẫn phải đọc được. Bấm vào mà không còn thì phần mềm báo "không tìm thấy". */
      DaXoa          BIT NOT NULL CONSTRAINT DF_ChatMessages_DaXoa DEFAULT 0,
          /* Thu hồi tin = đánh dấu, KHÔNG xoá dòng: số chưa đọc và LastReadMessageID của người khác
             vẫn tham chiếu tới MessageID này. */
      CreatedAt      DATETIME2 NOT NULL CONSTRAINT DF_ChatMessages_CreatedAt DEFAULT SYSDATETIME(),
      CONSTRAINT FK_ChatMessages_Room FOREIGN KEY (RoomID)
          REFERENCES dbo.ChatRooms(RoomID) ON DELETE CASCADE
  );
  /* Truy vấn nóng nhất: "lấy 30 tin mới nhất của phòng X" và "đếm tin chưa đọc". */
  CREATE INDEX IX_ChatMessages_Room ON dbo.ChatMessages(RoomID, MessageID DESC);
  PRINT '  + Bang ChatMessages';
END
ELSE PRINT '  = ChatMessages da co';
GO

/* ---------------- KIỂM TRA (chỉ đọc) ---------------- */
PRINT '';
PRINT '>>> Kiem tra:';
SELECT
  (SELECT COUNT(*) FROM sys.tables WHERE name IN ('ChatRooms','ChatMembers','ChatMessages')) AS SoBangDaTao,
  (SELECT COUNT(*) FROM dbo.ChatRooms)    AS SoPhong,
  (SELECT COUNT(*) FROM dbo.ChatMessages) AS SoTinNhan,
  (SELECT COUNT(*) FROM dbo.Users WHERE IsActive = 1) AS SoNguoiDungDangHoatDong;
PRINT '--- migration_v913 XONG (SoBangDaTao phai = 3) ---';
PRINT 'Buoc tiep: copy backend\routes\chat.js + backend\utils\chatBus.js + server.js + frontend,';
PRINT 'roi pm2 restart. Chat KHONG can cai them thu vien nao.';
GO
