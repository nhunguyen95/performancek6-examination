# Performance K6

Bộ test hiệu năng (performance test) viết bằng [Grafana k6](https://grafana.com/docs/k6/latest/).

## Yêu cầu

- k6 (đã kiểm tra với k6 v2.4.0): `winget install k6` hoặc `choco install k6`
- Node.js: không bắt buộc, chỉ để dùng lệnh tắt `npm run ...`

## Cấu trúc thư mục

```
performance-k6/
├── config/
│   ├── environments.js   # baseUrl, timeout theo môi trường (dev/staging/prod)
│   └── profiles.js       # Kiểu tải: smoke, load, stress, spike, soak, breakpoint + thresholds mặc định
├── src/
│   ├── api/              # Lớp API: mỗi file = 1 service/module, gom các endpoint
│   └── lib/
│       ├── http.js       # HTTP client: ghép baseUrl, header, token, tag
│       ├── checks.js     # Check dùng lại (status, JSON, duration)
│       ├── utils.js      # think time, random data
│       └── summary.js    # handleSummary: in console + lưu JSON vào reports/
├── tests/                # Kịch bản test, mỗi tính năng 1 thư mục
│   └── sample/sample.test.js
├── data/                 # Dữ liệu test (users, sản phẩm...) dạng JSON/CSV
├── reports/              # Kết quả chạy
└── package.json          # Lệnh chạy tắt
```

## Chạy test

```bash
# Cú pháp chung
k6 run -e ENV=<dev|staging|prod> -e PROFILE=<smoke|load|stress|spike|soak|breakpoint> -e TEST_NAME=<tên> <file test>

# Ví dụ
k6 run -e ENV=dev -e PROFILE=smoke -e TEST_NAME=sample tests/sample/sample.test.js

# Hoặc dùng lệnh tắt
npm run test:smoke
npm run test:load
npm run test:dashboard   # kèm báo cáo HTML: reports/dashboard.html
```

| Biến (`-e`)  | Ý nghĩa                                     | Mặc định |
|--------------|---------------------------------------------|----------|
| `ENV`        | Môi trường trong `config/environments.js`   | `dev`    |
| `PROFILE`    | Kiểu tải trong `config/profiles.js`         | `smoke`  |
| `TEST_NAME`  | Tên dùng đặt file báo cáo                   | `test`   |
| `BASE_URL`   | Ghi đè baseUrl của môi trường               |          |
| `API_TOKEN`  | Token gắn vào header `Authorization: Bearer`|          |

Ghi đè nhanh số VU/thời gian khi thử: `k6 run --vus 2 --duration 10s ...`

## Kiểu tải (profiles)

| Profile      | Mục đích                                    | Tải mặc định                |
|--------------|---------------------------------------------|-----------------------------|
| `smoke`      | Xác nhận script chạy đúng                    | 1 VU, 30s                   |
| `load`       | Tải bình thường/kỳ vọng                      | 20 VU, ~8 phút              |
| `stress`     | Vượt mức bình thường                         | 50 → 100 VU, ~16 phút       |
| `spike`      | Tăng đột biến                                | 5 → 200 VU, ~3 phút         |
| `soak`       | Chạy dài, tìm rò rỉ tài nguyên               | 20 VU, ~2 giờ               |
| `breakpoint` | Tăng RPS đến khi hệ thống gãy (dừng khi vượt ngưỡng) | 10 → 500 req/s, 20 phút |

Thresholds mặc định: lỗi < 1%, p95 < 500ms, p99 < 1000ms, checks > 99%. Mỗi test có thể thêm ngưỡng riêng qua `buildOptions({ thresholds })`.

## Final exam 01: NopCommerce (cài local)

| File | Nội dung |
|------|----------|
| `tests/final-exam-01-nopcommerce/register.test.js` | Kịch bản 1: 5 VUs đăng ký tài khoản mới, ramp-up 10s → giữ 1 phút → ramp-down 10s |
| `tests/final-exam-01-nopcommerce/shopping.test.js` | Kịch bản 2: 10 VUs login → xem sản phẩm → một phần thêm vào giỏ, mỗi VU 5 iterations |
| `tests/final-exam-01-nopcommerce/final-exam-01.test.js` | Cả 2 kịch bản trong 1 script (mặc định chạy song song, `-e SEQUENTIAL=true` để chạy tuần tự) |
| `src/api/nopcommerce.api.js` | Các endpoint: register, login, category, product, add-to-cart, cart, logout |
| `src/flows/nopcommerce.flows.js` | Luồng nghiệp vụ và check, đặt tên theo mã test case (REG-xx, LOG-xx, BRW-xx, CART-xx) |
| `data/nop-users.json` | 10 tài khoản cho kịch bản 2 (tự đăng ký trong `setup()` nếu chưa có) |
| `data/nop-catalog.json` | Danh mục và sản phẩm đơn giản theo dữ liệu mẫu NopCommerce 4.x |

Chuẩn bị NopCommerce local (nhanh nhất: `docker compose -f docker/nopcommerce/docker-compose.yml up -d`, mở http://localhost:5000):
- Cài có **sample data**, tắt CAPTCHA (Admin → Configuration → Settings → General settings → CAPTCHA).
- Customer settings: không yêu cầu xác thực email khi đăng ký (Registration method = Standard).

```bash
npm run nop:register
npm run nop:shopping
npm run nop:final                     # cả 2 kịch bản
npm run nop:final:dashboard           # kèm báo cáo HTML

# Đổi cổng hoặc tham số
k6 run -e ENV=local -e BASE_URL=http://localhost:8080 -e SEQUENTIAL=true -e ADD_TO_CART_RATE=0.3 \
       -e PROFILE=final -e TEST_NAME=nop-final tests/final-exam-01-nopcommerce/final-exam-01.test.js
```

| Biến (`-e`)        | Ý nghĩa                                        | Mặc định     |
|--------------------|------------------------------------------------|--------------|
| `NOP_PASSWORD`     | Mật khẩu cho tài khoản đăng ký và đăng nhập    | `Test@12345` |
| `ADD_TO_CART_RATE` | Tỷ lệ iteration có thêm vào giỏ (0..1)         | `0.5`        |
| `SEQUENTIAL`       | `true`: chạy shopping sau khi register xong     | `false`      |

### Demo bằng giao diện

| Lệnh | Xem gì |
|------|--------|
| `npm run mock:nop` | Bật mock NopCommerce ở `http://localhost:5099` (chưa cài bản thật vẫn demo được; **không** dùng số liệu đo trên mock) |
| `npm run demo:mock` | Chạy `final-exam-01` trên mock, tự mở Web Dashboard `http://localhost:5665` (biểu đồ VUs, RPS, thời gian phản hồi), lưu `reports/nop-mock-dashboard.html` |
| `npm run demo:browser` | Mở Chrome thật và tự thao tác: Register → Login → Category → Product → Add to cart → Cart → Logout (trên mock) |
| `npm run nop:browser` | Giống trên, chạy trên NopCommerce local |

Script browser (`tests/final-exam-01-nopcommerce/browser-demo.test.js`) chụp màn hình từng bước vào `reports/screenshots/`. Tùy chỉnh: `-e DEMO_DELAY_MS=1500` (chậm hơn), `-e DEMO_VUS=2 -e DEMO_ITERATIONS=2`, `-e SCREENSHOTS=false`. Chỉ dùng để demo (mỗi VU là một trình duyệt), đo tải dùng `final-exam-01.test.js`.

> Không chạy tải lên `demo.nopcommerce.com` (site công khai, có Cloudflare chặn bot). Chỉ chạy trên bản cài local.

## Thêm test mới

1. Thêm endpoint vào `src/api/<service>.api.js` (gắn `tags: { name: 'METHOD /path' }` để gom metric).
2. Copy `tests/sample/sample.test.js` sang `tests/<tính năng>/<tên>.test.js`, sửa phần `default function`.
3. Dữ liệu test đặt ở `data/`, nạp bằng `SharedArray`.
4. Chạy `smoke` trước, đạt rồi mới chạy các profile nặng.

> Test mẫu gọi trang demo công khai `quickpizza.grafana.com` của Grafana. Thay bằng hệ thống thật trước khi chạy tải nặng.

## Final exam 02: đăng ký, đăng nhập, tạo bản ghi (test-api.k6.io → QuickPizza)

`test-api.k6.io` trong đề đã bị Grafana đóng (chuyển hướng sang QuickPizza), nên bài làm có 2 bản. Chi tiết test case và kết quả xem [docs/final-exam-02-test-cases.md](docs/final-exam-02-test-cases.md).

| Lệnh | Nội dung |
|------|----------|
| `npm run exam02:quickpizza` | Bản chạy **thật** trên quickpizza.grafana.com, lưu báo cáo `reports/final-exam-02-quickpizza-dashboard.html` |
| `npm run mock:testapi` | Bật website giả API crocodile ở `http://localhost:5098` (để nguyên terminal này) |
| `npm run exam02:crocodile` | Bản **đúng đề** (`/user/register/`, `/my/crocodiles/`…), chạy trên website giả |
