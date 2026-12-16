// Các kiểu tải (load profile) dùng chung. Chọn bằng: k6 run -e PROFILE=load ...
// Mỗi profile gồm executor/stages và ngưỡng (thresholds) mặc định.
// Test có thể ghi đè thresholds riêng khi gọi buildOptions().

const defaultThresholds = {
  http_req_failed: ['rate<0.01'],              // < 1% request lỗi
  http_req_duration: ['p(95)<500', 'p(99)<1000'], // ms
  checks: ['rate>0.99'],
};

export const profiles = {
  // Kiểm tra nhanh script chạy đúng, tải tối thiểu
  smoke: {
    executor: 'constant-vus',
    vus: 1,
    duration: '30s',
  },
  // Tải bình thường / kỳ vọng
  load: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m', target: 20 },
      { duration: '5m', target: 20 },
      { duration: '1m', target: 0 },
    ],
  },
  // Vượt mức bình thường để tìm điểm suy giảm
  stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m', target: 50 },
      { duration: '5m', target: 50 },
      { duration: '2m', target: 100 },
      { duration: '5m', target: 100 },
      { duration: '2m', target: 0 },
    ],
  },
  // Tăng đột biến trong thời gian ngắn
  spike: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 5 },
      { duration: '30s', target: 200 },
      { duration: '1m', target: 200 },
      { duration: '30s', target: 5 },
      { duration: '30s', target: 0 },
    ],
  },
  // Chạy lâu để phát hiện rò rỉ tài nguyên
  soak: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '5m', target: 20 },
      { duration: '2h', target: 20 },
      { duration: '5m', target: 0 },
    ],
  },
  // Tăng RPS liên tục đến khi hệ thống gãy
  breakpoint: {
    executor: 'ramping-arrival-rate',
    startRate: 10,
    timeUnit: '1s',
    preAllocatedVUs: 50,
    maxVUs: 500,
    stages: [{ duration: '20m', target: 500 }],
    thresholdsAbort: true,
  },
};

/**
 * Tạo k6 options từ profile.
 * @param {object} [overrides]
 * @param {string} [overrides.profile]   tên profile mặc định nếu không có -e PROFILE
 * @param {object} [overrides.thresholds] ngưỡng riêng của test (gộp với mặc định)
 * @param {object} [overrides.tags]       tag gắn cho mọi metric
 */
export function buildOptions(overrides = {}) {
  const name = (__ENV.PROFILE || overrides.profile || 'smoke').toLowerCase();
  const profile = profiles[name];
  if (!profile) {
    throw new Error(`PROFILE "${name}" không tồn tại. Có: ${Object.keys(profiles).join(', ')}`);
  }

  const { thresholdsAbort, ...scenario } = profile;
  let thresholds = { ...defaultThresholds, ...(overrides.thresholds || {}) };

  // breakpoint: dừng test ngay khi vượt ngưỡng
  if (thresholdsAbort) {
    thresholds = Object.fromEntries(
      Object.entries(thresholds).map(([metric, rules]) => [
        metric,
        rules.map((r) => (typeof r === 'string' ? { threshold: r, abortOnFail: true } : r)),
      ]),
    );
  }

  return {
    scenarios: { [name]: scenario },
    thresholds,
    tags: { profile: name, env: __ENV.ENV || 'dev', ...(overrides.tags || {}) },
    summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  };
}
