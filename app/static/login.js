(() => {
  const SESSION_TOKEN_KEY = 'ev_session_token';
  const USER_CACHE_KEY = 'ev_user_cache';

  function safeNextPath() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const raw = (params.get('next') || '').trim();
      if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login.html')) {
        return raw;
      }
    } catch (_) {}
    return '/assist.html';
  }

  function authHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      const token = sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
      if (/^[a-f0-9]{64}$/.test(token)) {
        headers['Authorization'] = 'Bearer ' + token;
      }
    } catch (_) {}
    return headers;
  }

  function bindPasswordToggle() {
    const input = document.getElementById('login-password');
    const toggle = document.getElementById('password-toggle');
    if (!input || !toggle) return;
    const eye = toggle.querySelector('.ev-icon-eye');
    const eyeOff = toggle.querySelector('.ev-icon-eye-off');
    toggle.addEventListener('click', () => {
      const reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', reveal ? 'true' : 'false');
      toggle.setAttribute('aria-label', reveal ? '隐藏密码' : '显示密码');
      if (eye) eye.hidden = reveal;
      if (eyeOff) eyeOff.hidden = !reveal;
      input.focus({ preventScroll: true });
    });
  }

  function showError(message) {
    const box = document.getElementById('login-error');
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.textContent = message;
    box.hidden = false;
  }

  function showNotice(message) {
    const box = document.getElementById('login-notice');
    if (!box) return;
    if (!message) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.textContent = message;
    box.hidden = false;
  }

  async function checkExistingSession() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('reason') === 'auth_required') {
        showNotice('请先登录后再继续。');
      } else if (params.get('reason') === 'logged_out') {
        showNotice('已退出登录。');
      }
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        headers: authHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.authenticated && data.user) {
        try {
          sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(data.user));
        } catch (_) {}
        if (!data.user.guest) {
          window.location.replace(safeNextPath());
          return;
        }
        const rem = Number(data.user.guest_remaining ?? 0);
        const cap = Number(data.user.guest_limit ?? 5);
        showNotice(`当前正处于游客体验模式（剩余 ${rem} / ${cap} 次），可登录受邀账号或点击下方继续体验。`);
        const guestText = document.getElementById('guest-login-text');
        if (guestText) guestText.textContent = `继续游客体验（剩余 ${rem} / ${cap} 次）`;
      }
    } catch (_) {}
  }

  function bindGuestLogin() {
    const btn = document.getElementById('guest-login');
    const text = document.getElementById('guest-login-text');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      showError('');
      btn.disabled = true;
      const prev = text ? text.textContent : '';
      if (text) text.textContent = '正在进入游客模式…';
      try {
        const res = await fetch('/api/auth/guest', {
          method: 'POST',
          credentials: 'same-origin',
          headers: authHeaders(),
          body: '{}',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.authenticated) {
          throw new Error(data.error || '暂时无法进入游客体验，请稍后重试。');
        }
        try {
          if (data.session_token) {
            sessionStorage.setItem(SESSION_TOKEN_KEY, data.session_token);
          }
          if (data.user) {
            sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(data.user));
          }
        } catch (_) {}
        window.addEventListener('pagehide', () => {
          btn.disabled = false;
          if (text) text.textContent = prev || '游客登录（免费体验 5 次）';
        }, { once: true });
        window.location.replace(safeNextPath());
      } catch (err) {
        showError(err.message || '游客登录失败，请稍后重试。');
        btn.disabled = false;
        if (text) text.textContent = prev || '游客登录（免费体验 5 次）';
      }
    });
  }

  function bindLoginForm() {
    const form = document.getElementById('login-form');
    const idInput = document.getElementById('login-identifier');
    const pwdInput = document.getElementById('login-password');
    const submitBtn = document.getElementById('login-submit');
    const submitText = document.getElementById('login-submit-text');
    if (!form || !idInput || !pwdInput || !submitBtn) return;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      showError('');
      const identifier = (idInput.value || '').trim();
      const password = pwdInput.value || '';
      if (!identifier || !password) {
        showError('请输入用户名或邮箱，以及密码。');
        (!identifier ? idInput : pwdInput).focus();
        return;
      }
      submitBtn.disabled = true;
      if (submitText) submitText.textContent = '正在登录…';
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.authenticated) {
          throw new Error(data.error || '登录失败：请检查用户名/邮箱与密码是否正确。');
        }
        try {
          if (data.session_token) {
            sessionStorage.setItem(SESSION_TOKEN_KEY, data.session_token);
          }
          if (data.user) {
            sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(data.user));
          }
        } catch (_) {}
        window.addEventListener('pagehide', () => {
          btn.disabled = false;
          if (text) text.textContent = prev || '游客登录（免费体验 5 次）';
        }, { once: true });
        window.location.replace(safeNextPath());
      } catch (err) {
        showError(err.message || '登录请求失败，请稍后重试。');
      } finally {
        submitBtn.disabled = false;
        if (submitText) submitText.textContent = '登录';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindPasswordToggle();
    bindLoginForm();
    bindGuestLogin();
    checkExistingSession();
  });
  window.addEventListener('pageshow', (ev) => {
    if (!ev.persisted) return;
    const guestBtn = document.getElementById('guest-login');
    const guestText = document.getElementById('guest-login-text');
    const submitBtn = document.getElementById('login-submit');
    const submitText = document.getElementById('login-submit-text');
    if (guestBtn) guestBtn.disabled = false;
    if (guestText) guestText.textContent = '游客登录（免费体验 5 次）';
    if (submitBtn) submitBtn.disabled = false;
    if (submitText) submitText.textContent = '登录';
    checkExistingSession();
  });
})();
