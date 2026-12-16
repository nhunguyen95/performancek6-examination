// Các bước người dùng làm trên nopCommerce.
// Mã REG, LOG, BRW, CART trong tên check là mã test case.
import { check, group, fail } from 'k6';
import { Counter } from 'k6/metrics';
import * as nop from '../api/nopcommerce.api.js';
import { think, randomInt, randomItem } from '../lib/utils.js';

const registerSuccess = new Counter('nop_register_success');
const addToCartCount = new Counter('nop_add_to_cart_count');
const iterationsWithCart = new Counter('nop_iterations_with_cart');

// Kịch bản 1: đăng ký tài khoản mới
export function registerFlow(password) {
  const user = {
    firstName: 'K6',
    lastName: `User${__VU}`,
    email: `reg_${__VU}_${Date.now()}@example.com`, // mỗi lần một email khác nhau
  };
  let token;

  group('01. Open register page', () => {
    const res = nop.getRegisterPage();
    token = nop.getToken(res);
    check(res, {
      'REG-01 register page status 200': (r) => r.status === 200,
      'REG-01 register token found': () => token !== '',
    });
  });
  if (!token) return;
  think(2, 4);

  group('02. Submit register', () => {
    const res = nop.postRegister(user, password, token);
    const ok = check(res, {
      'REG-02 register status 200': (r) => r.status === 200,
      'REG-02 redirected to /registerresult': (r) => r.url.includes('/registerresult'),
      'REG-02 registration completed': (r) => r.body.includes('Your registration completed'),
      'REG-03 email not duplicated': (r) => !r.body.includes('The specified email already exists'),
    });
    if (ok) registerSuccess.add(1);
  });
  think(1, 2);
}

// Kịch bản 2: đăng nhập, xem hàng, một phần user thêm vào giỏ, đăng xuất
export function shoppingFlow(email, password, catalog, addToCartRate) {
  if (!login(email, password)) return;
  think(1, 2);

  const products = browse(catalog);
  if (products.length > 0 && Math.random() < addToCartRate) {
    addToCart(products);
  }

  logout();
}

function login(email, password) {
  let token;
  let loggedIn = false;

  group('01. Open login page', () => {
    const res = nop.getLoginPage();
    token = nop.getToken(res);
    check(res, {
      'LOG-01 login page status 200': (r) => r.status === 200,
      'LOG-01 login token found': () => token !== '',
    });
  });
  if (!token) return false;
  think(1, 3);

  group('02. Submit login', () => {
    const res = nop.postLogin(email, password, token);
    loggedIn = check(res, {
      'LOG-02 login status 200': (r) => r.status === 200,
      'LOG-02 logged in (Log out link shown)': (r) => r.body.includes('ico-logout'),
      'LOG-02 no login error': (r) => !r.body.includes('Login was unsuccessful'),
    });
  });
  return loggedIn;
}

// Trả về danh sách sản phẩm đã xem để lát nữa thêm vào giỏ
function browse(catalog) {
  const viewed = [];

  group('03. Browse home page', () => {
    const res = nop.getHome();
    check(res, {
      'BRW-01 home status 200': (r) => r.status === 200,
      'BRW-01 home has products': (r) => r.body.includes('product-item'),
    });
  });
  think(1, 3);

  group('04. Browse category', () => {
    const res = nop.getCategory(randomItem(catalog.categories));
    check(res, {
      'BRW-02 category status 200': (r) => r.status === 200,
      'BRW-02 category has products': (r) => r.body.includes('product-item'),
    });
  });
  think(1, 3);

  group('05. View product details', () => {
    const count = randomInt(1, 3);
    for (let i = 0; i < count; i++) {
      const res = nop.getProduct(randomItem(catalog.products));
      const id = nop.getProductId(res);
      const token = nop.getToken(res);
      const ok = check(res, {
        'BRW-03 product status 200': (r) => r.status === 200,
        'BRW-03 productId found': () => id !== null,
        'BRW-03 add-to-cart token found': () => token !== '',
      });
      if (ok) viewed.push({ id, token });
      think(1, 2);
    }
  });
  return viewed;
}

function addToCart(products) {
  iterationsWithCart.add(1);

  group('06. Add to cart', () => {
    for (const product of products) {
      const res = nop.addToCart(product.id, product.token);
      const ok = check(res, {
        'CART-01 add-to-cart status 200': (r) => r.status === 200,
        'CART-01 add-to-cart success=true': (r) => r.body.includes('"success":true'),
      });
      if (ok) addToCartCount.add(1);
      think(1, 2);
    }
  });

  group('07. View cart', () => {
    const res = nop.getCart();
    check(res, {
      'CART-02 cart status 200': (r) => r.status === 200,
      'CART-02 cart is not empty': (r) => !r.body.includes('Your Shopping Cart is empty'),
    });
  });
  think(1, 2);
}

function logout() {
  group('08. Logout', () => {
    const res = nop.logout();
    check(res, {
      'LOG-04 logout status 200': (r) => r.status === 200,
      'LOG-04 logged out (Log in link shown)': (r) => r.body.includes('ico-login'),
    });
  });
}

// Chạy trước khi test: tạo sẵn tài khoản cho kịch bản 2, có rồi thì thôi
export function ensureUsers(users, password) {
  for (const user of users) {
    nop.clearCookies();
    const token = nop.getToken(nop.getRegisterPage());
    const body = nop.postRegister(user, password, token).body || '';

    const ready =
      body.includes('Your registration completed') || body.includes('The specified email already exists');
    if (!ready) fail(`Không tạo được tài khoản ${user.email}, kiểm tra lại nopCommerce`);
  }
}
