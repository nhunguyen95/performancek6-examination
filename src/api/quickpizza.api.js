// QuickPizza API (https://quickpizza.grafana.com) — trang thay thế chính thức của test-api.k6.io.
// Đối chiếu với đề Final exam 02:
//   register new account   → POST /api/users
//   login                  → POST /api/users/token/login   (trả về token, gửi kèm header "Authorization: Token <token>")
//   create new record      → POST /api/ratings              (đánh giá pizza, thay cho "create new crocodile")
//   logout                 → POST /api/users/token/logout
import { client } from '../lib/http.js';

const auth = (token) => ({ Authorization: `Token ${token}` });

/**
 * @param {object} [extra] params bổ sung, vd { responseCallback: http.expectedStatuses(201, 400) }
 */
export function register(username, password, extra = {}) {
  return client.post('/api/users', { username, password }, {
    ...extra,
    tags: { name: 'POST /api/users', flow: 'register', ...(extra.tags || {}) },
  });
}

export function login(username, password, extra = {}) {
  return client.post('/api/users/token/login', { username, password }, {
    ...extra,
    tags: { name: 'POST /api/users/token/login', flow: 'login', ...(extra.tags || {}) },
  });
}

export function createRating(token, stars, pizzaId) {
  return client.post('/api/ratings', { stars, pizza_id: pizzaId }, {
    headers: auth(token),
    tags: { name: 'POST /api/ratings', flow: 'create' },
  });
}

export function logout(token) {
  return client.post('/api/users/token/logout', undefined, {
    headers: auth(token),
    tags: { name: 'POST /api/users/token/logout', flow: 'logout' },
  });
}
