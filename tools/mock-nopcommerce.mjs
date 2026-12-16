// MOCK NopCommerce: CHỈ dùng để chạy thử / demo script k6 khi chưa cài NopCommerce thật.
// - Giao diện tối giản nhưng dùng cùng id/class/URL như NopCommerce 4.x (#FirstName, #register-button,
//   .login-button, .product-item, #add-to-cart-button-{id}, #bar-notification, a.ico-logout...)
//   để cả script protocol (tests/final-exam-01-nopcommerce/*.test.js) và script browser chạy được không cần sửa.
// - KHÔNG dùng kết quả đo trên mock làm kết quả performance (mock phản hồi gần như tức thì).
// Chạy: node tools/mock-nopcommerce.mjs   (cổng mặc định 5099, đổi bằng biến môi trường PORT)
import http from 'node:http';

const PORT = Number(process.env.PORT || 5099);
const TOKEN_VALUE = 'tok123';
const TOKEN = `<input name="__RequestVerificationToken" type="hidden" value="${TOKEN_VALUE}" />`;

const CATEGORIES = ['computers', 'desktops', 'notebooks', 'software', 'electronics', 'cell-phones', 'apparel', 'books', 'jewelry'];
const PRODUCTS = [
  'asus-n551jk-xo076h-laptop', 'hp-spectre-xt-pro-ultrabook', 'lenovo-thinkpad-x1-carbon-laptop',
  'samsung-series-9-np900x4c-premium-ultrabook', 'digital-storm-vanquish-3-custom-performance-pc',
  'lenovo-ideacentre-600-all-in-one-pc', 'htc-one-m8-android-l-50-lollipop', 'nokia-lumia-1020',
  'fahrenheit-451-by-ray-bradbury', 'pride-and-prejudice', 'first-prize-pies',
];
const productId = (slug) => PRODUCTS.indexOf(slug) + 1; // 0 nếu không tồn tại
const productName = (slug) => slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
const priceOf = (slug) => 10 + productId(slug) * 37;

const users = new Map(); // email -> { password, firstName }
const sessions = new Map(); // sid -> { email, cart: Map<slug, qty> }
let seq = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function layout(s, content, title = 'Your store') {
  const cartQty = [...s.cart.values()].reduce((a, b) => a + b, 0);
  const auth = s.email
    ? `<a href="/customer/info" class="ico-account">My account</a> <a href="/logout" class="ico-logout">Log out</a>`
    : `<a href="/register" class="ico-register">Register</a> <a href="/login" class="ico-login">Log in</a>`;
  const menu = CATEGORIES.map((c) => `<li><a href="/${c}">${productName(c)}</a></li>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
 body{font-family:Arial,sans-serif;margin:0;background:#f6f6f6;color:#444}
 .header{background:#fff;padding:12px 40px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ddd}
 .header-logo a{font-size:26px;font-weight:bold;color:#4ab2f1;text-decoration:none}
 .header-links a{margin-left:16px;color:#444}
 .header-menu{background:#4ab2f1}.header-menu ul{margin:0;padding:0 40px;list-style:none;display:flex}
 .header-menu a{display:block;padding:12px 14px;color:#fff;text-decoration:none}
 .master{max-width:1000px;margin:24px auto;background:#fff;padding:24px 32px;min-height:300px}
 .demo-banner{background:#fff3cd;color:#7a5c00;text-align:center;padding:6px;font-size:13px}
 .item-grid{display:flex;flex-wrap:wrap;gap:16px}
 .product-item{border:1px solid #ddd;padding:12px;width:200px}
 .product-title a{color:#444;font-weight:bold}
 .inputs{margin:10px 0}.inputs label{display:inline-block;width:150px}
 input[type=text],input[type=email],input[type=password]{padding:6px;width:240px}
 .button-1{background:#4ab2f1;color:#fff;border:0;padding:10px 24px;cursor:pointer;font-size:15px}
 .result{color:#4cb17c;font-size:18px;margin:20px 0}
 .message-error{color:#e4434b}
 #bar-notification{display:none;position:fixed;top:0;left:0;right:0;padding:14px;text-align:center;color:#fff;background:#4bb07a}
 #bar-notification.shown{display:block}
 table.cart{border-collapse:collapse;width:100%}table.cart td,table.cart th{border:1px solid #ddd;padding:8px}
</style></head><body>
<div class="demo-banner">MOCK NopCommerce — chỉ dùng demo script k6</div>
<div id="bar-notification" class="bar-notification success"><p class="content"></p></div>
<div class="header"><div class="header-logo"><a href="/">nopCommerce</a></div>
 <div class="header-links">${auth} <a href="/cart" class="ico-cart">Shopping cart <span class="cart-qty">(${cartQty})</span></a></div></div>
<div class="header-menu"><ul class="top-menu">${menu}</ul></div>
<div class="master">${content}</div>
<script>
async function addToCart(id){
  const f=document.getElementById('product-details-form');
  const r=await fetch('/addproducttocart/details/'+id+'/1',{method:'POST',headers:{'X-Requested-With':'XMLHttpRequest'},body:new URLSearchParams(new FormData(f))});
  const j=await r.json();
  const bar=document.getElementById('bar-notification');
  bar.querySelector('.content').innerHTML=j.message; bar.classList.add('shown');
  if(j.updatetopcartsectionhtml) document.querySelector('.cart-qty').textContent=j.updatetopcartsectionhtml;
}
</script></body></html>`;
}

function productGrid(slugs) {
  return `<div class="item-grid">${slugs
    .map(
      (p) => `<div class="product-item" data-productid="${productId(p)}">
  <h2 class="product-title"><a href="/${p}">${productName(p)}</a></h2>
  <div class="prices"><span class="price actual-price">$${priceOf(p)}.00</span></div></div>`,
    )
    .join('')}</div>`;
}

const registerForm = (err = '') => `<div class="page registration-page"><h1>Register</h1>
<div class="message-error">${err}</div>
<form method="post" action="/register">${TOKEN}
 <div class="inputs"><label>Gender:</label>
  <input type="radio" id="gender-male" name="Gender" value="M"><label for="gender-male" style="width:auto">Male</label>
  <input type="radio" id="gender-female" name="Gender" value="F"><label for="gender-female" style="width:auto">Female</label></div>
 <div class="inputs"><label for="FirstName">First name:</label><input type="text" id="FirstName" name="FirstName"></div>
 <div class="inputs"><label for="LastName">Last name:</label><input type="text" id="LastName" name="LastName"></div>
 <div class="inputs"><label for="Email">Email:</label><input type="email" id="Email" name="Email"></div>
 <div class="inputs"><label for="Company">Company name:</label><input type="text" id="Company" name="Company"></div>
 <div class="inputs"><label for="Password">Password:</label><input type="password" id="Password" name="Password"></div>
 <div class="inputs"><label for="ConfirmPassword">Confirm password:</label><input type="password" id="ConfirmPassword" name="ConfirmPassword"></div>
 <button type="submit" id="register-button" name="register-button" class="button-1 register-next-step-button">Register</button>
</form></div>`;

const loginForm = (err = '') => `<div class="page login-page"><h1>Welcome, Please Sign In!</h1>
<div class="message-error validation-summary-errors">${err}</div>
<form method="post" action="/login">${TOKEN}
 <div class="inputs"><label for="Email">Email:</label><input type="email" id="Email" name="Email"></div>
 <div class="inputs"><label for="Password">Password:</label><input type="password" id="Password" name="Password"></div>
 <button type="submit" class="button-1 login-button">Log in</button>
</form></div>`;

http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const f = Object.fromEntries(new URLSearchParams(body));
      let sid = (req.headers.cookie || '').match(/sid=(\w+)/)?.[1];
      if (!sid || !sessions.has(sid)) {
        sid = 's' + ++seq;
        sessions.set(sid, { cart: new Map() });
        res.setHeader('Set-Cookie', `sid=${sid}; Path=/; HttpOnly`);
      }
      const s = sessions.get(sid);
      const send = (html, code = 200) => {
        res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
      };
      const json = (obj) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      const redirect = (to) => {
        res.writeHead(302, { Location: to });
        res.end();
      };
      const p = req.url.split('?')[0];

      if (req.method === 'POST' && f.__RequestVerificationToken !== TOKEN_VALUE) return send('Bad Request: antiforgery token', 400);

      // ----- Register -----
      if (p === '/register' && req.method === 'GET') return send(layout(s, registerForm(), 'Register'));
      if (p === '/register') {
        if (users.has(f.Email)) return send(layout(s, registerForm('The specified email already exists'), 'Register'));
        users.set(f.Email, { password: f.Password, firstName: f.FirstName });
        s.email = f.Email;
        return redirect('/registerresult/1?returnUrl=/');
      }
      if (p.startsWith('/registerresult'))
        return send(layout(s, `<h1>Register</h1><div class="result">Your registration completed</div><a href="/" class="button-1 register-continue-button">Continue</a>`));

      // ----- Login / Logout -----
      if (p === '/login' && req.method === 'GET') return send(layout(s, loginForm(), 'Login'));
      if (p === '/login') {
        if (users.get(f.Email)?.password === f.Password) {
          s.email = f.Email;
          return redirect('/');
        }
        return send(layout(s, loginForm('Login was unsuccessful. Please correct the errors and try again.'), 'Login'));
      }
      if (p === '/logout') {
        s.email = undefined;
        s.cart = new Map();
        return redirect('/');
      }

      // ----- Cart -----
      const m = p.match(/^\/addproducttocart\/details\/(\d+)\/1$/);
      if (m && req.method === 'POST') {
        const slug = PRODUCTS[Number(m[1]) - 1];
        if (!slug) return json({ success: false, message: 'Product not found' });
        const qty = Number(f[`addtocart_${m[1]}.EnteredQuantity`] || 1);
        s.cart.set(slug, (s.cart.get(slug) || 0) + qty);
        const total = [...s.cart.values()].reduce((a, b) => a + b, 0);
        return json({
          success: true,
          message: 'The product has been added to your <a href="/cart">shopping cart</a>',
          updatetopcartsectionhtml: `(${total})`,
        });
      }
      if (p === '/cart') {
        const rows = [...s.cart.entries()]
          .map(([slug, q]) => `<tr class="cart-item-row"><td class="product"><a href="/${slug}" class="product-name">${productName(slug)}</a></td><td class="unit-price">$${priceOf(slug)}.00</td><td class="quantity">${q}</td></tr>`)
          .join('');
        const content = rows
          ? `<h1>Shopping cart</h1><table class="cart"><tr><th>Product</th><th>Price</th><th>Qty</th></tr>${rows}</table>`
          : `<h1>Shopping cart</h1><div class="no-data">Your Shopping Cart is empty!</div>`;
        return send(layout(s, content, 'Shopping cart'));
      }

      // ----- Catalog -----
      if (p === '/') return send(layout(s, `<h2>Featured products</h2>${productGrid(PRODUCTS.slice(0, 4))}`));
      const slug = p.slice(1);
      if (CATEGORIES.includes(slug)) {
        const start = CATEGORIES.indexOf(slug) % PRODUCTS.length;
        const items = [0, 1, 2].map((i) => PRODUCTS[(start + i) % PRODUCTS.length]);
        return send(layout(s, `<div class="page category-page"><h1>${productName(slug)}</h1>${productGrid(items)}</div>`, productName(slug)));
      }
      const id = productId(slug);
      if (id) {
        return send(
          layout(
            s,
            `<div class="page product-details-page"><form method="post" id="product-details-form">${TOKEN}
  <div data-productid="${id}"><div class="product-name"><h1>${productName(slug)}</h1></div>
  <div class="prices"><span class="price-value-${id}">$${priceOf(slug)}.00</span></div>
  <div class="add-to-cart"><input type="text" id="product_enteredQuantity_${id}" name="addtocart_${id}.EnteredQuantity" value="1" style="width:40px">
  <button type="button" id="add-to-cart-button-${id}" class="button-1 add-to-cart-button" onclick="addToCart(${id})">Add to cart</button></div></div>
</form></div>`,
            productName(slug),
          ),
        );
      }
      return send(layout(s, '<h1>Page not found</h1>'), 404);
    });
  })
  .listen(PORT, () => console.log(`Mock NopCommerce: http://localhost:${PORT}`));
