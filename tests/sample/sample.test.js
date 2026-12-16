// Test mẫu — copy file này làm template cho test mới.
// Chạy: k6 run -e ENV=dev -e PROFILE=smoke -e TEST_NAME=sample tests/sample/sample.test.js
import { group } from 'k6';
import { SharedArray } from 'k6/data';
import { buildOptions } from '../../config/profiles.js';
import { getHomePage, getRecommendation } from '../../src/api/pizza.api.js';
import { expectStatus, expectJson } from '../../src/lib/checks.js';
import { think, randomItem } from '../../src/lib/utils.js';

// Test data: nạp 1 lần, chia sẻ giữa các VU (tiết kiệm RAM).
// Đường dẫn open() tính từ file test này.
const users = new SharedArray('users', () => JSON.parse(open('../../data/users.json')));

export const options = buildOptions({
  profile: 'smoke',
  thresholds: {
    // Ngưỡng riêng theo endpoint (dựa vào tag name)
    'http_req_duration{name:POST /api/pizza}': ['p(95)<800'],
  },
});

// Chạy 1 lần trước test (vd: login lấy token dùng chung). Giá trị trả về truyền vào default().
export function setup() {
  return {};
}

// Mỗi VU lặp lại hàm này trong suốt thời gian test.
export default function () {
  const user = randomItem(users);

  group('01. Open home page', () => {
    const res = getHomePage();
    expectStatus(res, 200, 'home');
  });
  think(1, 2);

  group('02. Get pizza recommendation', () => {
    const res = getRecommendation(user.token, { maxCaloriesPerSlice: 1000 });
    expectStatus(res, 200, 'pizza');
    expectJson(res, 'pizza');
  });
  think(1, 3);
}

// Chạy 1 lần sau test (vd: dọn dữ liệu).
export function teardown() {}

export { handleSummary } from '../../src/lib/summary.js';
