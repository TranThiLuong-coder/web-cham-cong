const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// KẾT NỐI ĐẾN "NHÀ KHO" MYSQL

app.use(express.json()); // Bật bộ giải mã dữ liệu JSON gửi từ Frontend
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root', // Tên đăng nhập mặc định của MySQL
    password: '55555',
    database: 'smartcheck_pro' // Tên nhà kho cậu đã tạo
});

db.connect((err) => {
    if (err) {
        console.error('❌ Lỗi kết nối Database:', err);
        return;
    }
    console.log('✅ Đã kết nối thành công với nhà kho MySQL!');
});

// KHỞI ĐỘNG SERVER


// KỸ NĂNG 1: LẤY DANH SÁCH NHÂN VIÊN (Lệnh GET)

app.get('/api/nhanvien', (req, res) => {
    // 1. Lấy chìa khóa mở kho, tìm bảng 'users'
    const sql = "SELECT * FROM users";
    
    db.query(sql, (err, results) => {
        if (err) {
            console.log("❌ Lỗi lấy dữ liệu:", err);
            res.status(500).json({ thongbao: "Bị lỗi khi vào kho" });
        } else {
            // 2. Gói dữ liệu thành JSON và gửi trả lại cho khách
            res.status(200).json(results);
        }
    });
});

app.listen(3000, () => {

    // KỸ NĂNG 2: XỬ LÝ ĐĂNG NHẬP (Lệnh POST)

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const sql = "SELECT * FROM users WHERE email = ? AND password = ?";
    
    db.query(sql, [email, password], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: "Lỗi hệ thống!" });
        
        if (results.length > 0) {
            res.status(200).json({ success: true, user: results[0] });
        } else {
            res.status(401).json({ success: false, message: "Sai email hoặc mật khẩu!" });
        }
    });
});


// KỸ NĂNG 3: XỬ LÝ ĐĂNG KÝ (Lệnh POST)

app.post('/api/register', (req, res) => {
    const { name, email, password, role } = req.body;
    
    // 1. Kiểm tra xem Email đã bị ai dùng chưa
    const checkSql = "SELECT * FROM users WHERE email = ?";
    db.query(checkSql, [email], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: "Lỗi kiểm tra dữ liệu!" });
        if (results.length > 0) return res.status(400).json({ success: false, message: "Email này đã tồn tại!" });
        
        // 2. Tạo Mã nhân viên tự động 
        const prefix = role === 'admin' ? 'QL' : 'NV';
        const id = prefix + Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        
        // 3. Cất vào kho
        const insertSql = "INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)";
        db.query(insertSql, [id, name, email, password, role], (err, result) => {
            if (err) return res.status(500).json({ success: false, message: "Lỗi tạo tài khoản!" });
            res.status(200).json({ success: true, message: "Đăng ký thành công!" });
        });
    });
});

// KỸ NĂNG 4: LƯU GIỜ CHECK-IN

app.post('/api/checkin', (req, res) => {
    const { user_id, name, ca, checkIn, date, status, late, startTime } = req.body;
    const sql = "INSERT INTO attendance (user_id, name, ca, checkIn, date, status, late, startTime) VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
    db.query(sql, [user_id, name, ca, checkIn, date, status, late, startTime], (err, result) => {
        if (err) return res.status(500).json({ success: false, message: "Lỗi ghi nhận Check-in!" });
        res.status(200).json({ success: true, message: "Check-in thành công!" });
    });
});


// KỸ NĂNG 5: LƯU GIỜ CHECK-OUT

app.put('/api/checkout', (req, res) => {
    const { user_id, date, checkOut, status } = req.body;
    const sql = "UPDATE attendance SET checkOut = ?, status = ? WHERE user_id = ? AND date = ? AND status = 'danglam'";
    db.query(sql, [checkOut, status, user_id, date], (err, result) => {
        if (err) return res.status(500).json({ success: false, message: "Lỗi ghi nhận Check-out!" });
        res.status(200).json({ success: true, message: "Check-out thành công!" });
    });
});

// KỸ NĂNG 6: LẤY LỊCH SỬ CHẤM CÔNG (Dành cho cả NV và Admin)

app.get('/api/attendance', (req, res) => {
    const sql = "SELECT * FROM attendance ORDER BY id DESC";
    db.query(sql, (err, results) => {
        if (err) return res.status(500).json({ success: false });
        res.status(200).json({ success: true, data: results });
    });
});

    console.log('🚀 Server Backend đang chạy tại http://localhost:3000');
});