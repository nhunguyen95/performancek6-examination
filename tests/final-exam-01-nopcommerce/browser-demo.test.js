// DEMO bằng trình duyệt thật (k6 browser + Chrome): mở cửa sổ và tự thao tác để xem trực quan luồng test.
// Luồng: Register → Logout → Login → Category → Product → Add to cart → Cart → Logout
// Mỗi bước chụp màn hình vào reports/screenshots/ (làm minh chứng khi nộp bài).
//
// Chỉ để DEMO với 1–2 user (mỗi VU là 1 trình duyệt, rất nặng). Đo tải 5/10 user dùng final-exam-01.test.js.
//
// Hiện cửa sổ trình duyệt: phải đặt biến môi trường hệ điều hành K6_BROWSER_HEADLESS=false (không phải -e)
//   PowerShell: $env:K6_BROWSER_HEADLESS="false"; k6 run -e ENV=mock tests/final-exam-01-nopcommerce/browser-demo.test.js
//   npm:        npm run demo:browser        (mock)   |   npm run nop:browser   (NopCommerce local)
import { browser } from 'k6/browser';
import { check } from 'k6';
import exec from 'k6/execution';
import { getEnv } from '../../config/environments.js';

const env = getEnv();
const BASE = env.baseUrl;
const PASSWORD = __ENV.NOP_PASSWORD || 'Test@12345';
const DELAY = Number(__ENV.DEMO_DELAY_MS || 1000); // chậm lại giữa các bước để người xem kịp theo dõi
const SCREENSHOTS = (__ENV.SCREENSHOTS || 'true').toLowerCase() === 'true';
// Danh mục có sản phẩm trực tiếp (trên NopCommerce thật, /computers chỉ hiện danh mục con)
const CATEGORIES = ['notebooks', 'cell-phones', 'books'];
const catalog = JSON.parse(open('../../data/nop-catalog.json'));

export const options = {
  scenarios: {
    ui_demo: {
      executor: 'per-vu-iterations',
      vus: Number(__ENV.DEMO_VUS || 1),
      iterations: Number(__ENV.DEMO_ITERATIONS || 1),
      maxDuration: '5m',
      options: { browser: { type: 'chromium' } },
    },
  },
  thresholds: {
    checks: ['rate==1.0'],
    // Web Vitals do k6 browser tự đo
    browser_web_vital_lcp: ['p(75)<2500'],
  },
};

export default async function () {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const tag = `vu${exec.vu.idInTest}-it${exec.vu.iterationInScenario}`;
  let n = 0;

  // Đợi cho người xem + chụp màn hình bước vừa làm
  async function snap(name) {
    await page.waitForTimeout(DELAY);
    if (SCREENSHOTS) {
      n += 1;
      await page.screenshot({ path: `reports/screenshots/${tag}-${String(n).padStart(2, '0')}-${name}.png` });
    }
  }

  async function clickAndWait(selector) {
    await Promise.all([page.waitForNavigation(), page.locator(selector).click()]);
  }

  const email = `demo_${exec.vu.idInTest}_${exec.vu.iterationInScenario}_${Date.now()}@example.com`;

  try {
    // ---------- 1. Register ----------
    await page.goto(`${BASE}/register`);
    await snap('register-page');
    await page.locator('#gender-male').check();
    await page.locator('#FirstName').type('Demo', { delay: 60 });
    await page.locator('#LastName').type(`User${exec.vu.idInTest}`, { delay: 60 });
    await page.locator('#Email').type(email, { delay: 30 });
    await page.locator('#Password').type(PASSWORD, { delay: 60 });
    await page.locator('#ConfirmPassword').type(PASSWORD, { delay: 60 });
    await snap('register-filled');
    await clickAndWait('#register-button');
    const regText = (await page.locator('.result').textContent()) || '';
    check(regText, { 'UI-REG registration completed': (t) => t.includes('Your registration completed') });
    await snap('register-result');

    // Đăng ký xong NopCommerce tự đăng nhập → logout để demo luồng login
    await clickAndWait('a.ico-logout');

    // ---------- 2. Login ----------
    await clickAndWait('a.ico-login');
    await page.locator('#Email').type(email, { delay: 30 });
    await page.locator('#Password').type(PASSWORD, { delay: 60 });
    await snap('login-filled');
    await clickAndWait('.login-button');
    check(await page.locator('a.ico-logout').isVisible(), { 'UI-LOG logged in': (v) => v === true });
    await snap('logged-in-home');

    // ---------- 3. Browse category ----------
    const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
    await page.goto(`${BASE}/${category}`);
    const itemCount = await page.locator('.product-item').count();
    check(itemCount, { 'UI-BRW category has products': (c) => c > 0 });
    await snap(`category-${category}`);

    // ---------- 4. Product details ----------
    // Ưu tiên click sản phẩm trên trang danh mục có trong danh sách "sản phẩm đơn giản" (thêm vào giỏ không cần thuộc tính)
    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.product-item .product-title a')).map((a) => a.getAttribute('href')),
    );
    const simple = hrefs.find((h) => catalog.products.includes(String(h).replace(/^\//, '')));
    if (simple) {
      await clickAndWait(`.product-item .product-title a[href="${simple}"]`);
    } else {
      await page.goto(`${BASE}/${catalog.products[Math.floor(Math.random() * catalog.products.length)]}`);
    }
    const productName = ((await page.locator('.product-name h1').textContent()) || '').trim();
    check(productName, { 'UI-BRW product page opened': (t) => t.length > 0 });
    await snap('product-details');

    // ---------- 5. Add to cart ----------
    await page.locator('[id^="add-to-cart-button-"]').click();
    const bar = page.locator('#bar-notification .content');
    await bar.waitFor({ state: 'visible', timeout: 10000 });
    const barText = (await bar.textContent()) || '';
    check(barText, { 'UI-CART product added to cart': (t) => t.includes('added to your') });
    await snap('added-to-cart');

    // ---------- 6. Cart ----------
    await page.goto(`${BASE}/cart`);
    const cartText = (await page.locator('td.product .product-name').first().textContent()) || '';
    check(cartText, { 'UI-CART cart contains product': (t) => t.includes(productName) });
    await snap('cart');

    // ---------- 7. Logout ----------
    await clickAndWait('a.ico-logout');
    check(await page.locator('a.ico-login').isVisible(), { 'UI-LOG logged out': (v) => v === true });
    await snap('logged-out');
  } catch (e) {
    check(null, { [`UI step failed: ${e.message}`]: () => false });
    if (SCREENSHOTS) await page.screenshot({ path: `reports/screenshots/${tag}-ERROR.png` });
  } finally {
    await page.close();
    await context.close();
  }
}
