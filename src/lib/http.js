// HTTP client bọc k6/http: tự ghép baseUrl, header chung, token, tag "name"
// để gom metric theo endpoint (tránh vỡ metric khi URL có id động).
import http from 'k6/http';
import { getEnv } from '../../config/environments.js';

const env = getEnv();

function buildParams(params = {}) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(env.token ? { Authorization: `Bearer ${env.token}` } : {}),
    ...(params.headers || {}),
  };
  return { timeout: env.timeout, ...params, headers };
}

function url(path) {
  return path.startsWith('http') ? path : `${env.baseUrl}${path}`;
}

function body(data) {
  return data === undefined || typeof data === 'string' ? data : JSON.stringify(data);
}

export const client = {
  get: (path, params) => http.get(url(path), buildParams(params)),
  post: (path, data, params) => http.post(url(path), body(data), buildParams(params)),
  put: (path, data, params) => http.put(url(path), body(data), buildParams(params)),
  patch: (path, data, params) => http.patch(url(path), body(data), buildParams(params)),
  del: (path, data, params) => http.del(url(path), body(data), buildParams(params)),
};

export { env };
