// Xuất kết quả cuối test: in ra console + lưu JSON vào reports/.
// Dùng trong test: export { handleSummary } from '../../src/lib/summary.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';

export function handleSummary(data) {
  const testName = __ENV.TEST_NAME || 'test';
  const profile = __ENV.PROFILE || 'smoke';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = `reports/${testName}_${profile}_${stamp}.json`;

  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    [file]: JSON.stringify(data, null, 2),
  };
}
