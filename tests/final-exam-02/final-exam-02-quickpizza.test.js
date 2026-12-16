// Final exam 02: chạy trên QuickPizza vì test-api.k6.io trong đề đã đóng
//   register: 5 user đăng ký tài khoản mới, tổng cộng 5 lượt
//   login_create_logout: 10 user đăng nhập, tạo đánh giá pizza, đăng xuất, 5 lượt/giây trong 30s
// Chạy: npm run exam02:quickpizza
import { check } from 'k6';
import http from 'k6/http';
import * as api from '../../src/api/quickpizza.api.js';
import { randomInt } from '../../src/lib/utils.js';

const PASSWORD = __ENV.QP_PASSWORD || 'Test@12345';

export const options = {
  scenarios: {
    register: {
      executor: 'shared-iterations',
      exec: 'registerScenario',
      vus: 5,
      iterations: 5,
      maxDuration: '1m',
    },
    login_create_logout: {
      executor: 'constant-arrival-rate',
      exec: 'loginCreateLogoutScenario',
      rate: 5,
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 10,
      maxVUs: 10,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'checks{scenario:register}': ['rate==1'],
    'iterations{scenario:register}': ['count==5'],
    'http_req_duration{scenario:register}': ['p(95)<1500'],
    'http_req_duration{scenario:login_create_logout,flow:login}': ['p(95)<1500'],
    'http_req_duration{scenario:login_create_logout,flow:create}': ['p(95)<1500'],
    'http_req_duration{scenario:login_create_logout,flow:logout}': ['p(95)<1500'],
    dropped_iterations: ['count==0'], // 10 user phải theo kịp nhịp 5 lượt/giây
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// Kịch bản 1
export function registerScenario() {
  const username = `k6reg_${__VU}_${Date.now()}`;
  const res = api.register(username, PASSWORD);
  check(res, {
    'REG status 201': (r) => r.status === 201,
    'REG username returned': (r) => r.json('username') === username,
  });
}

// Kịch bản 2
// QuickPizza chạy nhiều server, mỗi server lưu tài khoản riêng. Tài khoản tạo trong setup()
// có thể nằm ở server khác nên login bị 401. Vì vậy mỗi VU tự đăng ký tài khoản của mình,
// gặp 401 thì đăng ký lại rồi login thêm một lần.
let username;

function createAccount() {
  // 400 là tài khoản đã có trên server này, vẫn dùng được
  api.register(username, PASSWORD, {
    responseCallback: http.expectedStatuses(201, 400),
    tags: { flow: 'prepare' },
  });
}

function login() {
  const res = api.login(username, PASSWORD, { responseCallback: http.expectedStatuses(200, 401) });
  if (res.status !== 401) return res;

  createAccount();
  return api.login(username, PASSWORD);
}

export function loginCreateLogoutScenario() {
  if (!username) {
    username = `k6user_${__VU}_${Date.now()}`;
    createAccount();
  }

  const loginRes = login();
  const loggedIn = check(loginRes, {
    'LOGIN status 200': (r) => r.status === 200,
    'LOGIN token received': (r) => r.status === 200 && Boolean(r.json('token')),
  });
  if (!loggedIn) return;
  const token = loginRes.json('token');

  const stars = randomInt(1, 5);
  const pizzaId = randomInt(1, 10);
  const createRes = api.createRating(token, stars, pizzaId);
  check(createRes, {
    'CREATE status 201': (r) => r.status === 201,
    'CREATE record has id': (r) => r.json('id') > 0,
    'CREATE stars saved': (r) => r.json('stars') === stars,
  });

  const logoutRes = api.logout(token);
  check(logoutRes, { 'LOGOUT status 200': (r) => r.status === 200 });
}

export { handleSummary } from '../../src/lib/summary.js';
