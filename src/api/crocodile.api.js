// API "crocodiles" của test-api.k6.io — đúng endpoint trong đề Final exam 02.
// LƯU Ý: test-api.k6.io đã bị Grafana đóng (chuyển hướng sang quickpizza.grafana.com).
// Chạy trên mock: node tools/mock-test-api.mjs  rồi  -e ENV=testapi-mock
//
// Đăng nhập bằng cookie (Django session):
//   POST /auth/cookie/login/  → server trả cookie "sessionid" + "csrftoken"
//   Các POST sau đó cần header X-CSRFToken = giá trị cookie csrftoken (cơ chế chống CSRF của Django)
//   POST /auth/cookie/logout/ → xóa phiên
import http from 'k6/http';
import { getEnv } from '../../config/environments.js';

const env = getEnv();
const url = (path) => `${env.baseUrl}${path}`;

function params(name, flow, headers = {}) {
  return {
    timeout: env.timeout,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    tags: { name, flow },
  };
}

/** Header chống CSRF lấy từ cookie csrftoken trong cookie jar của VU. */
function csrfHeaders() {
  const cookies = http.cookieJar().cookiesForURL(env.baseUrl);
  const token = cookies.csrftoken && cookies.csrftoken[0];
  return token ? { 'X-CSRFToken': token, Referer: `${env.baseUrl}/` } : {};
}

export function register(user) {
  return http.post(
    url('/user/register/'),
    JSON.stringify({
      username: user.username,
      first_name: user.firstName,
      last_name: user.lastName,
      email: user.email,
      password: user.password,
    }),
    params('POST /user/register/', 'register'),
  );
}

export function login(username, password) {
  return http.post(url('/auth/cookie/login/'), JSON.stringify({ username, password }), params('POST /auth/cookie/login/', 'login'));
}

export function createCrocodile(croc) {
  return http.post(url('/my/crocodiles/'), JSON.stringify(croc), params('POST /my/crocodiles/', 'create', csrfHeaders()));
}

export function logout() {
  return http.post(url('/auth/cookie/logout/'), null, params('POST /auth/cookie/logout/', 'logout', csrfHeaders()));
}

/** VU đang có phiên đăng nhập (cookie sessionid) hay không. */
export function hasSession() {
  const cookies = http.cookieJar().cookiesForURL(env.baseUrl);
  return Boolean(cookies.sessionid && cookies.sessionid[0]);
}

/** Xóa cookie của VU (dùng trong setup khi tạo nhiều tài khoản liên tiếp). */
export function clearSession() {
  http.cookieJar().clear(env.baseUrl);
}
