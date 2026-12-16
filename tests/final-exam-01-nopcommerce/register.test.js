// Final exam 01, kịch bản 1: 5 user cùng đăng ký tài khoản mới
// Chạy: npm run nop:register
import { registerFlow } from '../../src/flows/nopcommerce.flows.js';

const PASSWORD = __ENV.NOP_PASSWORD || 'Test@12345';

export const options = {
  scenarios: {
    register: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 5 },
        { duration: '1m', target: 5 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{flow:register}': ['p(95)<2000'],
    'http_req_duration{name:POST /register}': ['p(95)<3000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export default function () {
  registerFlow(PASSWORD);
}

export { handleSummary } from '../../src/lib/summary.js';
