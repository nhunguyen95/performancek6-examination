// Các request gửi tới nopCommerce
import http from 'k6/http';
import { getEnv } from '../../config/environments.js';

const { baseUrl, timeout } = getEnv();

// name: tên request trong báo cáo, flow: nhóm để đặt threshold
function options(name, flow) {
  return { timeout, tags: { name, flow } };
}

export function getHome() {
  return http.get(`${baseUrl}/`, options('GET /', 'browse'));
}

export function getRegisterPage() {
  return http.get(`${baseUrl}/register`, options('GET /register', 'register'));
}

export function postRegister(user, password, token) {
  const form = {
    Gender: 'M',
    FirstName: user.firstName,
    LastName: user.lastName,
    Email: user.email,
    Password: password,
    ConfirmPassword: password,
    __RequestVerificationToken: token,
  };
  return http.post(`${baseUrl}/register`, form, options('POST /register', 'register'));
}

export function getLoginPage() {
  return http.get(`${baseUrl}/login`, options('GET /login', 'login'));
}

export function postLogin(email, password, token) {
  const form = {
    Email: email,
    Password: password,
    __RequestVerificationToken: token,
  };
  return http.post(`${baseUrl}/login`, form, options('POST /login', 'login'));
}

export function logout() {
  return http.get(`${baseUrl}/logout`, options('GET /logout', 'login'));
}

export function getCategory(slug) {
  return http.get(`${baseUrl}/${slug}`, options('GET /{category}', 'browse'));
}

export function getProduct(slug) {
  return http.get(`${baseUrl}/${slug}`, options('GET /{product}', 'browse'));
}

export function addToCart(productId, token) {
  const form = {
    [`addtocart_${productId}.EnteredQuantity`]: '1',
    __RequestVerificationToken: token,
  };
  // Số 1 cuối URL là giỏ hàng (2 là wishlist)
  return http.post(
    `${baseUrl}/addproducttocart/details/${productId}/1`,
    form,
    options('POST /addproducttocart/details/{id}/1', 'cart'),
  );
}

export function getCart() {
  return http.get(`${baseUrl}/cart`, options('GET /cart', 'cart'));
}

// Form nào của nopCommerce cũng cần token này, lấy từ trang vừa mở
export function getToken(res) {
  if (!res.body) return '';
  return res.html().find('input[name="__RequestVerificationToken"]').attr('value') || '';
}

// Lấy id sản phẩm từ nút Add to cart, ví dụ "add-to-cart-button-18" -> "18"
export function getProductId(res) {
  const match = (res.body || '').match(/add-to-cart-button-(\d+)/);
  return match ? match[1] : null;
}

export function clearCookies() {
  http.cookieJar().clear(baseUrl);
}
