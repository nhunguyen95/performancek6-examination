# Final exam 01: kết quả

Chạy trên nopCommerce 4.90.3 cài local, lúc 14:10 ngày 16/12/2026, bằng lệnh `npm run nop:final:dashboard`.

- Kịch bản 1: 5 user đăng ký, tăng dần 10s, giữ 1 phút, giảm dần 10s
- Kịch bản 2: 10 user đăng nhập, xem sản phẩm, một phần thêm vào giỏ, mỗi user 5 lượt
- Hai kịch bản chạy song song

| Chỉ số | Kết quả | Ngưỡng | Đạt? |
|---|---|---|---|
| Checks | 100% (1472/1472) | > 99% | ✓ |
| Request lỗi | 0% (0/779) | < 1% | ✓ |
| Số lượt shopping | 50 | = 50 | ✓ |
| p95 register | 49.46 ms | < 2000 ms | ✓ |
| p95 login | 189.67 ms | < 2000 ms | ✓ |
| p95 xem sản phẩm | 225.88 ms | < 1500 ms | ✓ |
| p95 giỏ hàng | 568.28 ms | < 2000 ms | ✓ |

Số tài khoản đăng ký thành công: 80. Số lượt có thêm vào giỏ: 22/50, tổng cộng 43 lần thêm sản phẩm.

Báo cáo HTML: `reports/nop-final-dashboard.html`

Ảnh chụp báo cáo: `reports/screenshots/nop-final-dashboard.png`

Ảnh từng bước trên giao diện (chụp bằng `npm run nop:browser`, chạy riêng sau bài test tải): `reports/screenshots/vu1-it0-*.png`
