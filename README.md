# Hướng dẫn chạy Hệ thống Chấm công

### Bước 1: Khởi tạo Cơ sở dữ liệu (Database)
- Tải file `.sql` có sẵn trong kho mã nguồn này về máy.
- Mở phần mềm MySQL Workbench (hoặc XAMPP/phpMyAdmin) và Import file `.sql` đó vào để tạo bảng và dữ liệu mẫu.
- (Lưu ý: Nếu cần, vui lòng vào code kiểm tra lại phần kết nối MySQL để đổi `tên đăng nhập` và `mật khẩu` cho khớp với máy của thầy).

### Bước 2: Cài đặt các thư viện (Dependencies)
- Mở Terminal/Command Prompt tại thư mục chứa code.
- Chạy lệnh sau để tải các công cụ cần thiết (đã được lược bỏ thư mục node_modules):
  `npm install`

### Bước 3: Khởi chạy Server
- Sau khi cài đặt xong, gõ lệnh sau để bật hệ thống:
  `node server.js`
- Mở trình duyệt và truy cập vào đường dẫn: `http://localhost:3000` (hoặc cổng cấu hình trong code) để trải nghiệm!
