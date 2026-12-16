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

Chạy lúc 14:11 bằng lệnh `npm run exam02:quickpizza`.

| Chỉ số | Kết quả | Ngưỡng | Đạt? |
|---|---|---|---|
| Checks | 100% (910/910) | > 99% | ✓ |
| Request lỗi | 0% (0/539) | < 1% | ✓ |
| Số lượt kịch bản 1 | 5 | = 5 | ✓ |
| Số lượt kịch bản 2 | 150 (5 lượt/giây), bỏ lỡ 0 | 0 lượt bị bỏ lỡ | ✓ |
| p95 register | 414.45 ms | < 1500 ms | ✓ |
| p95 login | 353.43 ms | < 1500 ms | ✓ |
| p95 create | 297.81 ms | < 1500 ms | ✓ |
| p95 logout | 280.16 ms | < 1500 ms | ✓ |

Báo cáo HTML: `reports/final-exam-02-quickpizza-dashboard.html`

Ảnh chụp báo cáo: `reports/screenshots/final-exam-02-quickpizza-dashboard.png`

## Vấn đề gặp phải và cách xử lý
QuickPizza công khai chạy **5 bản sao server, mỗi bản có dữ liệu riêng**. k6 dùng HTTP/2, mỗi kết nối luôn đi vào cùng một bản sao. Vì vậy, nếu tạo sẵn tài khoản trong `setup()`, chỉ khoảng 1/5 số lần đăng nhập thành công (lần chạy đầu chỉ đạt 17–19%).

Cách xử lý: mỗi user (VU) tự đăng ký tài khoản của mình ở lượt đầu tiên, trên chính kết nối của nó. Nếu đăng nhập bị 401 thì đăng ký lại rồi đăng nhập lại một lần.
