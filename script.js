 const WAGE_PER_HOUR = 25000;
    let currentUser = null;
    let timerInterval = null;

    // Vẫn giữ lại LocalStorage tạm thời CHỈ để lưu dữ liệu Chấm công (Vì mình chưa tạo bảng chấm công trong MySQL)
    let attendanceStorageKey = 'smartcheck_attendance_v2';
    let dbAttendance = JSON.parse(localStorage.getItem(attendanceStorageKey)) || [];

    // HÀM TÍNH LƯƠNG & GIỜ LÀM
    function calculateShiftData(checkIn, checkOut) {
        if(!checkIn || !checkOut) return { hours: 0, wage: 0 };
        let [inH, inM] = checkIn.split(':').map(Number);
        let [outH, outM] = checkOut.split(':').map(Number);
        let totalMins = (outH * 60 + outM) - (inH * 60 + inM);
        if (totalMins < 0) totalMins += 24 * 60; 
        let hoursWorked = (totalMins / 60).toFixed(2); 
        let wage = Math.round(hoursWorked * WAGE_PER_HOUR);
        return { hours: parseFloat(hoursWorked), wage: wage };
    }

    // CHUYỂN ĐỔI MÀN HÌNH
    function showScreen(screenId) {
        document.querySelectorAll('.container > div').forEach(div => div.classList.add('hidden'));
        document.getElementById(screenId).classList.remove('hidden');
    }

    // LIÊN KẾT BACKEND: XỬ LÝ ĐĂNG KÝ
    function handleRegister() {
        const name = document.getElementById('reg-name').value.trim();
        const email = document.getElementById('reg-username').value.trim();
        const pass = document.getElementById('reg-password').value;
        const role = document.getElementById('reg-role').value;

        if (!name || !email || !pass) { alert('⚠️ Vui lòng điền đầy đủ thông tin!'); return; }

        fetch('http://localhost:3000/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name, email: email, password: pass, role: role })
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert('✅ ' + data.message);
                document.getElementById('login-username').value = email;
                showScreen('screen-login');
            } else {
                alert('❌ ' + data.message);
            }
        })
        .catch(err => alert('❌ Không kết nối được với Server!'));
    }

    // LIÊN KẾT BACKEND: XỬ LÝ ĐĂNG NHẬP

    function handleLogin() {
        const email = document.getElementById('login-username').value.trim();
        const pass = document.getElementById('login-password').value;

        if (!email || !pass) { alert('⚠️ Vui lòng nhập thông tin!'); return; }

        fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email, password: pass })
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                currentUser = data.user;
                if (currentUser.role === 'admin') loadAdminDashboard();
                else loadNhanVienDashboard();
            } else {
                alert('❌ ' + data.message);
            }
        })
        .catch(err => alert('❌ Không kết nối được với Server!'));
    }

    // CÁC HÀM XỬ LÝ CHẤM CÔNG (100% MYSQL)
    
    // Biến toàn cục để lưu tạm dữ liệu kéo từ MySQL về (thay thế cho LocalStorage)
    let myAttendanceData = []; 

    function loadNhanVienDashboard() {
        showScreen('screen-nhanvien');
        document.getElementById('nv-name').innerText = currentUser.name;
        
        // 1. Gọi bồi bàn lấy toàn bộ cuốn sổ chấm công từ kho MySQL
        fetch('http://localhost:3000/api/attendance')
        .then(res => res.json())
        .then(response => {
            if(response.success) {
                myAttendanceData = response.data; // Cất sổ vào biến tạm để dùng dần
                
                // 2. Tìm xem người dùng này có đang làm ca nào dở dang không
                let activeShift = myAttendanceData.find(e => e.user_id === currentUser.id && e.status === 'danglam');
                
                if (activeShift) {
                    // Đang làm việc -> Bật đồng hồ, tắt nút Check-in, bật nút Check-out
                    document.getElementById('nv-ca').innerText = activeShift.ca;
                    document.getElementById('ca-lam-viec').classList.add('hidden');
                    document.getElementById('btn-checkin').disabled = true;
                    document.getElementById('btn-checkout').disabled = false;
                    document.getElementById('work-status').innerText = '⏳ Đang trong ca làm việc...';
                    document.getElementById('work-status').style.color = 'var(--primary)';
                    if(activeShift.startTime) startWorkTimer(new Date(activeShift.startTime));
                } else {
                    // Chưa làm việc -> Hiện form chọn ca, bật nút Check-in
                    document.getElementById('nv-ca').innerText = 'Chưa chọn';
                    document.getElementById('ca-lam-viec').classList.remove('hidden');
                    document.getElementById('btn-checkin').disabled = false;
                    document.getElementById('btn-checkout').disabled = true;
                    document.getElementById('work-status').innerText = 'Sẵn sàng Check-in ca mới';
                    document.getElementById('work-status').style.color = '#666';
                    if(timerInterval) clearInterval(timerInterval);
                    document.getElementById('work-timer').innerText = '00:00:00';
                }
                
                // 3. Sau khi kéo dữ liệu xong mới vẽ bảng lịch sử
                populateMonthFilter();
                renderEmployeeHistory();
            }
        });
    }

    function nhanvienCheckIn() {
        const caLam = document.getElementById('shift-select').value;
        const now = new Date();
        const currentHour = now.getHours(); // Lấy giờ hiện tại của máy tính
        const todayStr = now.toLocaleDateString('vi-VN');
        
        // CHỐT CHẶN 1: Chỉ cho phép làm 1 ca mỗi ngày
        // Tìm xem hôm nay người này đã có ca nào trạng thái 'hoanthanh' chưa
        const hasWorkedToday = myAttendanceData.find(
            record => record.user_id === currentUser.id && record.date === todayStr && record.status === 'hoanthanh'
        );
        if (hasWorkedToday) {
            alert('⚠️ Bạn đã hoàn thành ca làm việc trong hôm nay rồi. Hẹn gặp lại ngày mai!');
            return; // Dừng ngay lập tức, không cho gửi API
        }

        // CHỐT CHẶN 2: Kiểm tra giờ giấc khớp với ca làm mới
        if (caLam.includes('Sáng') && (currentHour < 8 || currentHour >= 13)) {
            alert('⚠️ Ca Sáng chỉ được Check-in trong khoảng 8h - 13h!');
            return;
        }
        
        if (caLam.includes('Chiều') && (currentHour < 13 || currentHour >= 16)) {
            alert('⚠️ Ca Chiều chỉ được Check-in trong khoảng 13h - 16h!');
            return;
        }

        if (caLam.includes('Tối') && (currentHour < 16 || currentHour >= 21)) {
            alert('⚠️ Ca Tối chỉ được Check-in trong khoảng 16h - 21h!');
            return;
        }

       // TÍNH TOÁN SỐ PHÚT ĐI MUỘN (Dựa vào giờ bắt đầu ca)
        let soPhutMuon = 0;
        const currentMinute = now.getMinutes();

        // Công thức: (Giờ hiện tại - Giờ bắt đầu ca) * 60 + Phút hiện tại
        if (caLam.includes('Sáng') && currentHour >= 8) {
            soPhutMuon = ((currentHour - 8) * 60) + currentMinute;
        } else if (caLam.includes('Chiều') && currentHour >= 13) {
            soPhutMuon = ((currentHour - 13) * 60) + currentMinute;
        } else if (caLam.includes('Tối') && currentHour >= 16) {
            soPhutMuon = ((currentHour - 16) * 60) + currentMinute;
        }

        // GÓI DỮ LIỆU GỬI XUỐNG DATABASE
        const shiftData = {
            user_id: currentUser.id,
            name: currentUser.name,
            ca: caLam,
            checkIn: now.toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'}),
            date: todayStr,
            status: 'danglam',
            late: soPhutMuon, //  Truyền số phút muộn thực tế vào đây thay vì số 0
            startTime: now.toISOString()
        };

        // Gọi lệnh POST báo Check-in xuống Backend
        fetch('http://localhost:3000/api/checkin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(shiftData)
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert(`✅ Check-in thành công. Dữ liệu đã lưu vào MySQL!`);
                loadNhanVienDashboard(); // Bắt giao diện load lại để gọi API lấy dữ liệu mới
            } else alert('❌ Lỗi: ' + data.message);
        });
    }

    function nhanvienCheckOut() {
        const now = new Date();
        
        // TÌM LẠI CA ĐANG LÀM ĐỂ LẤY ĐÚNG NGÀY GỐC
        // Thay vì lấy ngày hôm nay, ta tìm trong kho tạm xem ca nào đang chạy
        let activeShift = myAttendanceData.find(e => e.user_id === currentUser.id && e.status === 'danglam');
        
        if (!activeShift) {
            alert('⚠️ Lỗi: Không tìm thấy ca làm việc nào đang diễn ra!');
            return;
        }

        const originalDate = activeShift.date; // Rút xuất đúng ngày đã Check-in (có thể là hôm qua)

        // Gói dữ liệu báo Check-out gửi xuống Bồi bàn
        const checkoutData = {
            user_id: currentUser.id,
            date: originalDate, //  Gửi đúng ngày gốc xuống Backend
            checkOut: now.toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'}),
            status: 'hoanthanh'
        };

        fetch('http://localhost:3000/api/checkout', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(checkoutData)
        })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert(`✅ Đã Check-out thành công! Tính lương sẽ được cập nhật.`);
                loadNhanVienDashboard(); // Load lại giao diện, đồng hồ sẽ tự tắt và tính lương
            } else alert('❌ ' + data.message);
        });
    }

    // Các hàm tính toán và hiển thị (Dùng biến myAttendanceData thay vì LocalStorage)
    function startWorkTimer(startTime) {
        if(timerInterval) clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            const diffSeconds = Math.floor((new Date() - startTime) / 1000); 
            const h = String(Math.floor(diffSeconds / 3600)).padStart(2, '0');
            const m = String(Math.floor((diffSeconds % 3600) / 60)).padStart(2, '0');
            const s = String(diffSeconds % 60).padStart(2, '0');
            document.getElementById('work-timer').innerText = `${h}:${m}:${s}`;
        }, 1000);
    }

    function populateMonthFilter() {
        const filter = document.getElementById('month-filter');
        let months = new Set();
        myAttendanceData.filter(a => a.user_id === currentUser.id).forEach(a => {
            let parts = a.date.split('/');
            if(parts.length === 3) months.add(`${parts[1]}/${parts[2]}`);
        });
        months.add(`${new Date().getMonth() + 1}/${new Date().getFullYear()}`);
        filter.innerHTML = '';
        Array.from(months).sort().reverse().forEach(m => { filter.innerHTML += `<option value="${m}">Tháng ${m}</option>`; });
    }

    function renderEmployeeHistory() {
        const selectedMonth = document.getElementById('month-filter').value;
        const tbody = document.getElementById('emp-history-tbody');
        tbody.innerHTML = '';
        let totalHoursMonth = 0; let totalWageMonth = 0;

        // Lọc dữ liệu từ biến myAttendanceData (đã lấy từ MySQL)
        myAttendanceData.filter(a => a.user_id === currentUser.id && a.status === 'hoanthanh' && a.date.includes(selectedMonth)).reverse().forEach(record => {
            let result = calculateShiftData(record.checkIn, record.checkOut);
            totalHoursMonth += result.hours; totalWageMonth += result.wage;
            let checkInText = record.checkIn + (record.late > 0 ? `<br><span style="color:var(--danger); font-size: 11px;">Muộn ${record.late}p</span>` : '');
            
            tbody.innerHTML += `<tr>
                <td><strong>${record.date}</strong></td><td>${record.ca}</td><td>${checkInText}</td><td>${record.checkOut}</td>
                <td style="color:#4f46e5; font-weight:bold;">${result.hours}h</td>
                <td style="color:#059669; font-weight:bold;">${result.wage.toLocaleString('vi-VN')} ₫</td>
            </tr>`;
        });
        document.getElementById('emp-total-hours').innerText = totalHoursMonth.toFixed(2) + 'h';
        document.getElementById('emp-total-wage').innerText = totalWageMonth.toLocaleString('vi-VN') + ' ₫';
    }

    // LIÊN KẾT BACKEND: MÀN HÌNH QUẢN LÝ TỔNG (ADMIN)
    
    // Thêm 2 biến tạm để lưu trữ dữ liệu của Admin
    let adminEmployeesData = [];
    let adminAttendanceData = [];

    function loadAdminDashboard() {
        showScreen('screen-admin');
        
        Promise.all([
            fetch('http://localhost:3000/api/nhanvien').then(res => res.json()),
            fetch('http://localhost:3000/api/attendance').then(res => res.json())
        ])
        .then(([userData, attendanceData]) => {
            adminEmployeesData = Array.isArray(userData) ? userData.filter(u => u.role !== 'admin') : [];
            adminAttendanceData = attendanceData.success ? attendanceData.data : [];
            
            // Lấy dữ liệu xong thì chạy 2 hàm bên dưới để vẽ giao diện
            populateAdminMonthFilter();
            renderAdminTable(); 
        })
        .catch(err => {
            console.error("Lỗi tải dữ liệu Admin:", err);
            document.getElementById('admin-tbody').innerHTML = `<tr><td colspan="7" style="text-align:center; color:red">❌ Không thể tải dữ liệu từ API Server!</td></tr>`;
        });
    }

    // Hàm tạo danh sách các tháng cho nút Dropdown
    function populateAdminMonthFilter() {
        const filter = document.getElementById('admin-month-filter');
        if (!filter) return; // Tránh lỗi nếu chưa chèn HTML

        let months = new Set();
        adminAttendanceData.forEach(a => {
            if(a.date) {
                let parts = a.date.split('/');
                if(parts.length === 3) months.add(`${parts[1]}/${parts[2]}`);
            }
        });
        
        // Thêm tháng hiện tại vào đề phòng trường hợp chưa có ai đi làm
        months.add(`${new Date().getMonth() + 1}/${new Date().getFullYear()}`);
        
        filter.innerHTML = '';
        Array.from(months).sort().reverse().forEach(m => { 
            filter.innerHTML += `<option value="${m}">Tháng ${m}</option>`; 
        });
    }

    // Hàm vẽ lại bảng lương khi Admin chọn tháng khác
    function renderAdminTable() {
        const selectedMonth = document.getElementById('admin-month-filter') ? document.getElementById('admin-month-filter').value : `${new Date().getMonth() + 1}/${new Date().getFullYear()}`;
        const tbody = document.getElementById('admin-tbody');
        tbody.innerHTML = '';
        
        let countDangLam = 0;
        let tongQuyLuong = 0;
        const todayStr = new Date().toLocaleDateString('vi-VN');
        
        adminEmployeesData.forEach((emp) => {
            let totalHoursMonth = 0;
            let totalWageMonth = 0;
            
            // 1. Lọc ca làm HOÀN THÀNH trong THÁNG ĐƯỢC CHỌN (Ví dụ: Tháng 5)
            let monthlyShifts = adminAttendanceData.filter(a => {
                if (a.user_id !== emp.id || a.status !== 'hoanthanh') return false;
                let parts = a.date.split('/'); 
                return `${parts[1]}/${parts[2]}` === selectedMonth;
            });

            monthlyShifts.forEach(record => {
                let result = calculateShiftData(record.checkIn, record.checkOut);
                totalHoursMonth += result.hours;
                totalWageMonth += result.wage;
            });
            
            tongQuyLuong += totalWageMonth;

            // 2. Tìm thông tin ca làm HÔM NAY (để hiện cột Trạng thái)
            let shiftsToday = adminAttendanceData.filter(a => a.user_id === emp.id && a.date === todayStr);
            
            if (shiftsToday.length === 0) {
                let tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${emp.name}</strong><br><small style="color:#666">${emp.id}</small></td>
                    <td><span class="badge badge-late">Chưa đi làm</span></td>
                    <td>-</td>
                    <td>-</td>
                    <td>-</td>
                    <td><strong style="color:#4f46e5">${totalHoursMonth.toFixed(2)}h</strong></td>
                    <td style="color:#059669; font-weight:bold;">${totalWageMonth.toLocaleString('vi-VN')} ₫</td>
                `;
                tbody.appendChild(tr);
            } else {
                shiftsToday.forEach(record => {
                    let badgeHTML = '';
                    let checkInText = record.checkIn || '-';
                    if (record.late && record.late > 0) checkInText += `<br><span style="color:var(--danger); font-size: 11px;">Muộn ${record.late}p</span>`;

                    if(record.status === 'danglam') {
                        badgeHTML = '<span class="badge badge-ontime">Đang làm</span>';
                        countDangLam++;
                    } else if(record.status === 'hoanthanh') {
                        badgeHTML = '<span class="badge badge-complete">Hoàn thành</span>';
                    }

                    let tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${emp.name}</strong><br><small style="color:#666">${emp.id}</small></td>
                        <td>${badgeHTML}</td>
                        <td>${record.ca}</td>
                        <td>${checkInText}</td>
                        <td>${record.checkOut || '-'}</td>
                        <td><strong style="color:#4f46e5">${totalHoursMonth.toFixed(2)}h</strong></td>
                        <td style="color:#059669; font-weight:bold;">${totalWageMonth.toLocaleString('vi-VN')} ₫</td>
                    `;
                    tbody.appendChild(tr);
                });
            }
        });
        
        // Cập nhật lại các ô thống kê tổng ở trên cùng
        document.getElementById('total-nv').innerText = adminEmployeesData.length;
        document.getElementById('dang-lam').innerText = countDangLam;
        document.getElementById('tong-luong').innerText = tongQuyLuong.toLocaleString('vi-VN') + ' ₫';
    }
            
            

    function logout() {
        currentUser = null;
        if(timerInterval) clearInterval(timerInterval);
        document.getElementById('login-username').value = '';
        document.getElementById('login-password').value = '';
        showScreen('screen-login');
    }
    // ĐỒNG HỒ
    setInterval(() => {
        const timeStr = new Date().toLocaleTimeString('vi-VN');
        document.getElementById('clock').innerText = timeStr;
        document.getElementById('clock-admin').innerText = timeStr;
    }, 1000);

   