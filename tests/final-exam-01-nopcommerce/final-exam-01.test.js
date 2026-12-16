// Final exam 01: chạy cả 2 kịch bản trên nopCommerce local
//   register: 5 user đăng ký, tăng dần 10s, giữ 1 phút, giảm dần 10s
//   shopping: 10 user đăng nhập, xem hàng, một phần thêm vào giỏ, mỗi user 5 lượt
// Chạy: npm run nop:final
// Hai kịch bản chạy song song. Muốn chạy lần lượt thì thêm -e SEQUENTIAL=true
import exec from 'k6/execution';
import { registerFlow, shoppingFlow, ensureUsers } from '../../src/flows/nopcommerce.flows.js';

const PASSWORD = __ENV.NOP_PASSWORD || 'Test@12345';
const ADD_TO_CART_RATE = Number(__ENV.ADD_TO_CART_RATE || 0.5);

const users = JSON.parse(open('../../data/nop-users.json'));
const catalog = JSON.parse(open('../../data/nop-catalog.json'));

export const options = {
  scenarios: {
    register: {
      executor: 'ramping-vus',
      exec: 'register',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 5 },
        { duration: '1m', target: 5 },
        { duration: '10s', target: 0 },
      ],
    },
    shopping: {
      executor: 'per-vu-iterations',
      exec: 'shopping',
      vus: 10,
      iterations: 5,
      // Register mất 80s, cộng tối đa 30s chờ các VU làm xong
      startTime: __ENV.SEQUENTIAL === 'true' ? '1m50s' : '0s',
    },
  },
  setupTimeout: '2m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],

    'http_req_duration{scenario:register}': ['p(95)<2000'],
    'checks{scenario:register}': ['rate>0.99'],

    'http_req_duration{scenario:shopping,flow:login}': ['p(95)<2000'],
    'http_req_duration{scenario:shopping,flow:browse}': ['p(95)<1500'],
    'http_req_duration{scenario:shopping,flow:cart}': ['p(95)<2000'],
    'checks{scenario:shopping}': ['rate>0.99'],
    'iterations{scenario:shopping}': ['count==50'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export function setup() {
  ensureUsers(users, PASSWORD);
}

export function register() {
  registerFlow(PASSWORD);
}

// Mỗi VU nhận một tài khoản ở lượt đầu và dùng nó cho cả 5 lượt.
// Không chọn theo __VU vì số này đánh chung cho cả 2 kịch bản, dễ bị trùng tài khoản.
let user;

export function shopping() {
  if (!user) user = users[exec.scenario.iterationInTest % users.length];
  shoppingFlow(user.email, PASSWORD, catalog, ADD_TO_CART_RATE);
}

export { handleSummary } from '../../src/lib/summary.js';
