// Ví dụ lớp API: mỗi file gom các endpoint của 1 service/module.
// Test chỉ gọi hàm ở đây, không viết URL trực tiếp trong test.
// (Endpoint mẫu của trang demo quickpizza.grafana.com — thay bằng API thật của bạn.)
import { client } from '../lib/http.js';

export function getHomePage() {
  return client.get('/', {
    headers: { Accept: 'text/html' },
    tags: { name: 'GET /' },
  });
}

export function getRecommendation(token, restrictions = {}) {
  return client.post('/api/pizza', restrictions, {
    headers: { Authorization: `token ${token}` },
    tags: { name: 'POST /api/pizza' },
  });
}
