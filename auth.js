// ══ ระบบล็อกอิน IT Facilities — วางไฟล์นี้ไว้โฟลเดอร์เดียวกับหน้าเว็บ ══
// ถ้า Deploy Apps Script แล้วได้ URL ใหม่ ต้องแก้ที่นี่ด้วย
const Auth = (() => {
  const URL_ = 'https://script.google.com/macros/s/AKfycbwwQjOMhglAY5SAxmlTWxIh0f93Md_-EtA_TdK8OPjYoJHCLLxwtHHMxAsVtYv-sCNZMA/exec';
  const KEY = 'itf_token';
  const isPrivate = () => document.body.hasAttribute('data-private');
  const $ = id => document.getElementById(id);

  let memory = '';   // ใช้แทนเมื่อเบราว์เซอร์ไม่ให้ใช้ localStorage
  const token = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return memory; } };
  const setToken = v => { memory = v; try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} };

  const send = body => fetch(URL_, { method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify(body) }).then(r => r.json());

  // ใช้แทน fetch สำหรับคำสั่งบันทึก: แนบ token และเปิดหน้าล็อกอินเมื่อหมดอายุ
  async function authFetch(url, options) {
    const body = { ...JSON.parse(options.body), token: token() };
    const res = await fetch(url, { ...options, body: JSON.stringify(body) });
    const json = await res.clone().json().catch(() => null);
    if (json && json.code === 'AUTH') { setToken(''); render(); open(json.message); }
    return res;
  }

  function render() {
    const on = !!token();
    document.body.classList.toggle('guest', !on);
    $('authBtn').textContent = on ? '🔓 ออกจากระบบ' : '🔒 เข้าสู่ระบบ';
  }

  function open(message) {
    $('authError').textContent = message || '';
    $('authModal').classList.add('show');
    setTimeout(() => $('authForm').username.focus(), 50);
  }
  const close = () => $('authModal').classList.remove('show');

  // หน้าที่ต้องล็อกอิน (มี data-private) จะแสดงเมื่อเซิร์ฟเวอร์ยืนยัน token แล้วเท่านั้น
  async function guard() {
    if (!isPrivate()) return;
    const lock = msg => { document.body.classList.add('locked'); open(msg); };
    if (!token()) return lock();
    try {
      const out = await send({ action:'check', token: token() });
      if (out.status === 'ok') {
        close();
        document.body.classList.remove('locked');
        window.dispatchEvent(new Event('resize'));
      } else {
        if (out.code === 'AUTH') { setToken(''); render(); }
        lock(out.message);
      }
    } catch (e) {
      lock('ตรวจสอบการเข้าสู่ระบบไม่ได้ กรุณารีเฟรชหน้า');
    }
  }

  async function logout() {
    const old = token();
    setToken('');
    try { await send({ action:'logout', token: old }); } catch (e) {}
    location.reload();
  }

  function init() {
    document.head.insertAdjacentHTML('beforeend', `<style>
      body.guest .need-login { display:none !important; }
      #authBtn { margin-left:8px; padding:7px 14px; border:1px solid #d0d7e2; border-radius:20px; background:#fff;
        color:#1877f2; font:600 .85rem Sarabun,sans-serif; cursor:pointer; white-space:nowrap; }
      #authModal { display:none; position:fixed; inset:0; z-index:100000; background:rgba(0,0,0,.55);
        align-items:center; justify-content:center; padding:16px; }
      #authModal.show { display:flex; }
      body[data-private] #authModal { background:#f0f2f5; }
      #authForm { background:#fff; padding:26px; border-radius:12px; width:100%; max-width:360px;
        display:flex; flex-direction:column; gap:12px; box-shadow:0 8px 30px rgba(0,0,0,.25); font-family:Sarabun,sans-serif; }
      #authForm h2 { margin:0; text-align:center; color:#1877f2; font-size:1.4rem; }
      #authForm input, #authForm button { padding:12px; border-radius:8px; border:1px solid #dddfe2; font:16px Sarabun,sans-serif; }
      #authForm button { cursor:pointer; background:#f0f2f5; color:#222; }
      #authForm button[type=submit] { background:#1877f2; color:#fff; border:0; font-weight:700; }
      #authError { color:#d93025; text-align:center; font-size:.9rem; min-height:1.2em; }
    </style>`);
    document.body.insertAdjacentHTML('beforeend', `<div id="authModal"><form id="authForm">
      <h2>IT Facilities</h2>
      <input name="username" placeholder="ชื่อผู้ใช้" autocomplete="username" autocapitalize="none" required>
      <input name="password" type="password" placeholder="รหัสผ่าน" autocomplete="current-password" required>
      <div id="authError"></div>
      <button type="submit">เข้าสู่ระบบ</button>
      <button type="button" id="authCancel"></button>
    </form></div>`);

    const nav = document.querySelector('.nav-links, .nav');
    nav.insertAdjacentHTML('beforeend', '<button type="button" id="authBtn" style="visibility:visible"></button>');
    $('authBtn').onclick = () => token() ? logout() : open();

    const cancel = $('authCancel');
    cancel.textContent = isPrivate() ? 'กลับหน้าแรก' : 'ดูข้อมูลอย่างเดียว';
    cancel.onclick = () => isPrivate() ? (location.href = 'index.html') : close();

    const form = $('authForm');
    // ไม่ให้ปุ่มลัดของหน้าเว็บ (เช่น Esc) ทำงานระหว่างพิมพ์ในหน้าล็อกอิน
    form.addEventListener('keydown', e => e.stopPropagation());
    form.onsubmit = async ev => {
      ev.preventDefault();
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true; $('authError').textContent = 'กำลังตรวจสอบ...';
      try {
        const out = await send({ action:'login', username: form.username.value, password: form.password.value });
        if (out.status !== 'ok' || !out.token) { $('authError').textContent = out.message || 'เข้าสู่ระบบไม่สำเร็จ'; return; }
        setToken(out.token);
        form.reset(); close(); render(); await guard();
      } catch (e) {
        $('authError').textContent = 'เชื่อมต่อไม่ได้ กรุณาลองใหม่';
      } finally { btn.disabled = false; }
    };

    // ล็อกอิน/ออกจากอีกแท็บ → ปรับหน้านี้ตาม
    window.addEventListener('storage', e => { if (e.key === KEY) { render(); guard(); } });
    render(); guard();
    if (isPrivate()) setInterval(guard, 5 * 60 * 1000);
  }

  // สคริปต์นี้อยู่ท้าย <body> จึงมีหน้าเว็บให้ใช้แล้ว
  init();
  return { fetch: authFetch, open };
})();
