// Cấu hình theo môi trường. Chọn bằng: k6 run -e ENV=staging ...
// Secret (token, password) KHÔNG ghi ở đây — truyền qua -e hoặc biến môi trường K6_*/__ENV.

const environments = {
  dev: {
    baseUrl: 'https://quickpizza.grafana.com',
    timeout: '30s',
  },
  // NopCommerce cài local (đề Final exam 01). Đổi cổng bằng -e BASE_URL=http://localhost:<port>
  local: {
    baseUrl: 'http://localhost:5000',
    timeout: '60s',
  },
  // Mock NopCommerce (tools/mock-nopcommerce.mjs): chỉ để chạy thử script, không dùng để đo hiệu năng
  mock: {
    baseUrl: 'http://localhost:5099',
    timeout: '30s',
  },
  // Final exam 02
  quickpizza: {
    baseUrl: 'https://quickpizza.grafana.com',
    timeout: '30s',
  },
  // test-api.k6.io đã bị đóng (chuyển hướng sang QuickPizza), giữ lại để đối chiếu với đề
  testapi: {
    baseUrl: 'https://test-api.k6.io',
    timeout: '30s',
  },
  // Mock API crocodile (tools/mock-test-api.mjs)
  'testapi-mock': {
    baseUrl: 'http://localhost:5098',
    timeout: '30s',
  },
  staging: {
    baseUrl: 'https://staging.example.com',
    timeout: '30s',
  },
  prod: {
    baseUrl: 'https://api.example.com',
    timeout: '30s',
  },
};

export function getEnv() {
  const name = (__ENV.ENV || 'dev').toLowerCase();
  const env = environments[name];
  if (!env) {
    throw new Error(`ENV "${name}" không tồn tại. Có: ${Object.keys(environments).join(', ')}`);
  }
  return {
    name,
    ...env,
    // Cho phép ghi đè nhanh từ dòng lệnh: -e BASE_URL=https://...
    baseUrl: __ENV.BASE_URL || env.baseUrl,
    token: __ENV.API_TOKEN || '',
  };
}
