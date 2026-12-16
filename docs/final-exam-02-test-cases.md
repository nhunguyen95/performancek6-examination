# Final exam 02: test case và kết quả

## Đề bài
1. Mô phỏng 5 user đồng thời đăng ký tài khoản mới trên https://test-api.k6.io/, chạy tổng cộng 5 iterations.
2. Mô phỏng 10 user đồng thời đăng nhập, tạo bản ghi mới (tạo crocodile tại `/my/crocodiles/`) rồi đăng xuất. Giữ nhịp 5 iterations mỗi giây, chạy tải trong 30 giây.

## Lưu ý: trang trong đề đã bị đóng
Grafana đã đóng `test-api.k6.io`, mọi đường dẫn đều chuyển sang `https://quickpizza.grafana.com` (kiểm tra ngày 13/12/2026). Vì vậy bài làm có 2 bản:

| Bản | File | Chạy trên | Dùng để |
|---|---|---|---|
| QuickPizza | `tests/final-exam-02/final-exam-02-quickpizza.test.js` | Trang thật quickpizza.grafana.com (trang thay thế chính thức) | **Lấy số liệu thật** |
| Crocodile (đúng đề) | `tests/final-exam-02/final-exam-02-crocodile.test.js` | Website giả `tools/mock-test-api.mjs` | Chứng minh script đúng endpoint của đề, **không** dùng số liệu |

Đối chiếu endpoint giữa 2 bản:

| Bước | test-api.k6.io (đề) | QuickPizza |
|---|---|---|
| Đăng ký | `POST /user/register/` | `POST /api/users` |
| Đăng nhập | `POST /auth/cookie/login/` (cookie `sessionid` + `csrftoken`) | `POST /api/users/token/login` (token) |
| Tạo bản ghi | `POST /my/crocodiles/` (kèm `X-CSRFToken`) | `POST /api/ratings` (đánh giá pizza) |
| Đăng xuất | `POST /auth/cookie/logout/` | `POST /api/users/token/logout` |

## Mô hình tải

| Kịch bản | k6 executor | Cấu hình | Ý nghĩa |
|---|---|---|---|
| 1. Register | `shared-iterations` | `vus: 5, iterations: 5` | 5 user chạy cùng lúc, tổng cộng đúng 5 lần đăng ký rồi dừng |
| 2. Login → Create → Logout | `constant-arrival-rate` | `rate: 5, timeUnit: 1s, duration: 30s, preAllocatedVUs: 10, maxVUs: 10` | Mỗi giây bắt đầu đúng 5 lượt, trong 30 giây (= 150 lượt), dùng tối đa 10 user |

## Test case

| ID | Bước | Kết quả mong đợi |
|---|---|---|
| REG-01 | Đăng ký với username duy nhất | Status 201 |
| REG-02 | Kiểm tra dữ liệu trả về | `username` trả về đúng username vừa gửi |
| LOGIN-01 | Đăng nhập | Status 200 |
| LOGIN-02 | Kiểm tra phiên đăng nhập | Nhận được token (QuickPizza) hoặc cookie `sessionid` (crocodile) |
| CREATE-01 | Tạo bản ghi mới | Status 201 |
| CREATE-02 | Kiểm tra bản ghi | Có `id`, dữ liệu lưu đúng (số sao hoặc tên crocodile) |
| LOGOUT-01 | Đăng xuất | Status 200 (crocodile: cookie `sessionid` bị xóa) |
| SCN-01 | Đếm số lượt của kịch bản 1 | `iterations{scenario:register} == 5` |
| SCN-02 | Giữ nhịp kịch bản 2 | `dropped_iterations == 0` (không bỏ lỡ lượt nào) |
| SCN-03 | Tỷ lệ lỗi | `http_req_failed < 1%`, `checks > 99%` |
| SCN-04 | Thời gian phản hồi | p95 < 1500ms cho từng bước: register, login, create, logout |

## Kết quả chạy thật trên QuickPizza (16/12/2026)

Kết quả cuối cùng là lần 3, chạy lúc 14:11 bằng lệnh `npm run exam02:quickpizza`. Cả 3 lần dùng cùng script và cùng cấu hình tải.

| Chỉ số | Ngưỡng | Lần 1 (13:50) | Lần 2 (13:59) | Lần 3 (14:11) | Lần 3 đạt? |
|---|---|---|---|---|---|
| Checks | > 99% | 100% (862/862) | 100% (916/916) | 100% (910/910) | ✓ |
| Request lỗi | < 1% | 0% (0/517) | 0% (0/546) | 0% (0/539) | ✓ |
| Số lượt kịch bản 1 | = 5 | 5 | 5 | 5 | ✓ |
| Số lượt kịch bản 2 | 0 lượt bị bỏ lỡ | 142, bỏ lỡ 9 (✗) | 151, bỏ lỡ 0 | 150, bỏ lỡ 0 | ✓ |
| p95 register | < 1500 ms | 344.62 ms | 336.78 ms | 414.45 ms | ✓ |
| p95 login | < 1500 ms | 982.43 ms | 336.39 ms | 353.43 ms | ✓ |
| p95 create | < 1500 ms | 1066.20 ms | 286.74 ms | 297.81 ms | ✓ |
| p95 logout | < 1500 ms | 276.39 ms | 271.03 ms | 280.16 ms | ✓ |

Lần 1 không đạt ngưỡng `dropped_iterations == 0`. Trong khoảng 10 giây đầu, một số request phản hồi chậm (lâu nhất 1.68 giây), cả 10 user đều bận nên k6 không kịp bắt đầu 9 lượt. Lần 2 và lần 3 không gặp lại hiện tượng này. Chưa xác định được nguyên nhân chậm ở lần 1. Khác biệt đã biết: lần 1 có mở web dashboard trên cùng máy trong lúc chạy, hai lần sau thì không.

Kịch bản 2 ở lần 2 có 151 lượt thay vì 150 vì k6 bắt đầu thêm một lượt đúng lúc hết 30 giây.

Báo cáo lần 1: `reports/exam-02-run_2026-12-16_1350/`, lần 2: `reports/exam-02-run_2026-12-16_1359/`

Báo cáo HTML: `reports/final-exam-02-quickpizza-dashboard.html`

Ảnh chụp báo cáo: `reports/screenshots/final-exam-02-quickpizza-dashboard.png`

## Vấn đề gặp phải và cách xử lý
QuickPizza công khai chạy **5 bản sao server, mỗi bản có dữ liệu riêng**. k6 dùng HTTP/2, mỗi kết nối luôn đi vào cùng một bản sao. Vì vậy, nếu tạo sẵn tài khoản trong `setup()`, chỉ khoảng 1/5 số lần đăng nhập thành công (lần chạy đầu chỉ đạt 17–19%).

Cách xử lý: mỗi user (VU) tự đăng ký tài khoản của mình ở lượt đầu tiên, trên chính kết nối của nó. Nếu đăng nhập bị 401 thì đăng ký lại rồi đăng nhập lại một lần.
