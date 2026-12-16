// Final exam 02, bản đúng endpoint trong đề (test-api.k6.io)
// Trang này đã đóng nên chạy trên server giả, không lấy số liệu ở đây:
//   Terminal 1: npm run mock:testapi
//   Terminal 2: npm run exam02:crocodile
import { check, fail } from 'k6';
import exec from 'k6/execution';
import * as api from '../../src/api/crocodile.api.js';

const PASSWORD = __ENV.CROC_PASSWORD || 'Test@12345';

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
  setupTimeout: '1m',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'checks{scenario:register}': ['rate==1'],
    'iterations{scenario:register}': ['count==5'],
    'http_req_duration{scenario:register}': ['p(95)<1500'],
    'http_req_duration{scenario:login_create_logout,flow:login}': ['p(95)<1500'],
    'http_req_duration{scenario:login_create_logout,flow:create}': ['p(95)<1500'],
    'http_req_duration{scenario:login_create_logout,flow:logout}': ['p(95)<1500'],
    dropped_iterations: ['count==0'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

function newUser(name) {
  const username = `${name}_${Date.now()}`;
  return {
    username,
    firstName: 'K6',
    lastName: 'User',
    email: `${username}@example.com`,
    password: PASSWORD,
  };
}

// Tạo sẵn 10 tài khoản cho kịch bản 2
export function setup() {
  const users = [];
  for (let i = 1; i <= 10; i++) {
    api.clearSession();
    const user = newUser(`k6login${i}`);
    const res = api.register(user);
    if (res.status !== 201) fail(`Không tạo được tài khoản: ${res.status} ${res.body}`);
    users.push(user);
  }
  return users;
}

// Kịch bản 1
export function registerScenario() {
  const user = newUser(`k6reg${__VU}`);
  const res = api.register(user);
  check(res, {
    'REG status 201': (r) => r.status === 201,
    'REG username returned': (r) => r.json('username') === user.username,
  });
}

// Kịch bản 2
export function loginCreateLogoutScenario(users) {
  const user = users[exec.scenario.iterationInTest % users.length];

  const loginRes = api.login(user.username, user.password);
  const loggedIn = check(loginRes, {
    'LOGIN status 200': (r) => r.status === 200,
    'LOGIN session cookie set': () => api.hasSession(),
  });
  if (!loggedIn) return;

  const crocodile = { name: `Croc_${__VU}_${Date.now()}`, sex: 'M', date_of_birth: '2010-01-15' };
  const createRes = api.createCrocodile(crocodile);
  check(createRes, {
    'CREATE status 201': (r) => r.status === 201,
    'CREATE crocodile has id': (r) => r.json('id') > 0,
    'CREATE name saved': (r) => r.json('name') === crocodile.name,
  });

  const logoutRes = api.logout();
  check(logoutRes, {
    'LOGOUT status 200': (r) => r.status === 200,
    'LOGOUT session removed': () => !api.hasSession(),
  });
}

export { handleSummary } from '../../src/lib/summary.js';
