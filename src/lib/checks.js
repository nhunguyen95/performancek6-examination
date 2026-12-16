// Bộ check dùng lại cho response.
import { check } from 'k6';

export function expectStatus(res, status = 200, label = '') {
  const prefix = label ? `${label}: ` : '';
  return check(res, {
    [`${prefix}status is ${status}`]: (r) => r.status === status,
  });
}

export function expectJson(res, label = '') {
  const prefix = label ? `${label}: ` : '';
  return check(res, {
    [`${prefix}body is JSON`]: (r) => {
      try {
        r.json();
        return true;
      } catch (_) {
        return false;
      }
    },
  });
}

export function expectDuration(res, maxMs, label = '') {
  const prefix = label ? `${label}: ` : '';
  return check(res, {
    [`${prefix}duration < ${maxMs}ms`]: (r) => r.timings.duration < maxMs,
  });
}
