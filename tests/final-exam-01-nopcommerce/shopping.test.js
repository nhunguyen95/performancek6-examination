// Final exam 01, kịch bản 2: 10 user đăng nhập, xem hàng, một phần thêm vào giỏ
// Mỗi user 5 lượt, tổng cộng 50 lượt
// Chạy: npm run nop:shopping
import { ensureUsers, shoppingFlow } from '../../src/flows/nopcommerce.flows.js';

const PASSWORD = __ENV.NOP_PASSWORD || 'Test@12345';
const ADD_TO_CART_RATE = Number(__ENV.ADD_TO_CART_RATE || 0.5);

const users = JSON.parse(open('../../data/nop-users.json'));
const catalog = JSON.parse(open('../../data/nop-catalog.json'));

export const options = {
  scenarios: {
    shopping: {
      executor: 'per-vu-iterations',
      vus: 10,
      iterations: 5,
    },
  },
  setupTimeout: '2m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{flow:login}': ['p(95)<2000'],
    'http_req_duration{flow:browse}': ['p(95)<1500'],
    'http_req_duration{flow:cart}': ['p(95)<2000'],
    iterations: ['count==50'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export function setup() {
  ensureUsers(users, PASSWORD);
}

export default function () {
  // VU 1 dùng tài khoản 1, VU 2 dùng tài khoản 2...
  const user = users[(__VU - 1) % users.length];
  shoppingFlow(user.email, PASSWORD, catalog, ADD_TO_CART_RATE);
}

export { handleSummary } from '../../src/lib/summary.js';
