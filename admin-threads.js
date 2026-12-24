// Threads keyword search test area (admin only). Flow: connect Threads (OAuth) → type a keyword →
// public posts come back as cards. The token lives in this browser tab's sessionStorage only.
(() => {
  const TOKEN_KEY = 'gk.threadsToken';
  const STATE_KEY = 'gk.threadsState';
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const store = {
    get(k) {
      try {
        return sessionStorage.getItem(k) || '';
      } catch (_) {
        return '';
      }
    },
    set(k, v) {
      try {
        if (v) sessionStorage.setItem(k, v);
        else sessionStorage.removeItem(k);
      } catch (_) {}
    }
  };

  let config = null;
  let notice = '';

  // Back from /api/threads-callback: take the token out of the URL fragment straight away.
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const cameBack = hash.has('threads_token') || hash.has('threads_error');
  if (cameBack) {
    const expected = store.get(STATE_KEY);
    const stateOk = !expected || hash.get('threads_state') === expected;
    if (hash.get('threads_token') && stateOk) {
      store.set(TOKEN_KEY, hash.get('threads_token'));
      notice = 'Connected to Threads. 已連接 Threads。';
    } else {
      notice = `Threads connection failed 連接失敗: ${hash.get('threads_error') || 'state mismatch'}`;
    }
    store.set(STATE_KEY, '');
    history.replaceState(null, '', location.pathname + location.search);
  }

  async function api(params) {
    const token = store.get(TOKEN_KEY);
    const r = await fetch(`/api/threads-search?${new URLSearchParams(params).toString()}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((body.error && (body.error.message || body.error)) || `HTTP ${r.status}`);
    return body;
  }

  async function loadConfig() {
    try {
      const r = await fetch('/api/threads-config', { cache: 'no-store' });
      config = await r.json();
    } catch (_) {
      config = { ready: false };
    }
  }

  function connectUrl() {
    const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
    store.set(STATE_KEY, state);
    const p = new URLSearchParams({
      client_id: config.appId,
      redirect_uri: config.redirectUri,
      scope: config.scopes.join(','),
      response_type: 'code',
      state
    });
    return `https://threads.net/oauth/authorize?${p.toString()}`;
  }

  async function renderStatus() {
    const box = $('threadsStatus');
    if (!box) return;
    const token = store.get(TOKEN_KEY);
    const form = $('threadsSearchForm');
    if (form) form.hidden = !token;
    if (!token) {
      const ready = config && config.ready;
      box.innerHTML = `
        <p class="threads-status-text">Not connected to Threads. 未連接 Threads。${ready ? '' : '（Vercel 未設定 THREADS_APP_ID／THREADS_APP_SECRET）'}</p>
        <div class="panel-actions">
          <button type="button" class="btn btn-primary" id="threadsConnectBtn"${ready ? '' : ' disabled'}>Connect with Threads 用 Threads 登入</button>
        </div>
        ${notice ? `<p class="threads-notice">${esc(notice)}</p>` : ''}`;
      return;
    }
    box.innerHTML = '<p class="threads-status-text">Checking Threads account… 檢查中…</p>';
    try {
      const me = await api({ me: '1' });
      box.innerHTML = `
        <p class="threads-status-text">Connected as 已連接 <strong>@${esc(me.username || me.id)}</strong></p>
        <div class="panel-actions">
          <button type="button" class="btn btn-secondary" id="threadsCopyTokenBtn">複製 CLI Token（自動搵活動用）</button>
          <button type="button" class="btn btn-secondary" id="threadsDisconnectBtn">Disconnect 中斷連接</button>
        </div>
        <div class="panel-actions" style="margin-top:8px;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm btn-quiet" data-threads-preset="香港親子活動">香港親子活動</button>
          <button type="button" class="btn btn-sm btn-quiet" data-threads-preset="香港親子工作坊">香港親子工作坊</button>
          <button type="button" class="btn btn-sm btn-quiet" data-threads-preset="免費親子活動 香港">免費親子活動</button>
          <button type="button" class="btn btn-sm btn-quiet" data-threads-preset="親子農莊 香港">親子農莊</button>
          <button type="button" class="btn btn-sm btn-quiet" data-threads-preset="香港元旦 親子">香港元旦親子</button>
        </div>
        ${notice ? `<p class="threads-notice">${esc(notice)}</p>` : ''}`;
    } catch (err) {
      store.set(TOKEN_KEY, '');
      notice = `Threads token invalid 權杖無效: ${err.message}`;
      renderStatus();
    }
  }

  function renderResults(items, keyword) {
    const wrap = $('threadsResults');
    if (!wrap) return;
    if (!items.length) {
      wrap.innerHTML = `<div class="empty-box">No public posts for “${esc(keyword)}”. 搵唔到公開帖文。</div>`;
      return;
    }
    wrap.innerHTML = `
      <p class="threads-count">${items.length} public posts for “${esc(keyword)}”</p>
      <div class="threads-grid">
        ${items
          .map((p) => {
            const when = p.timestamp ? new Date(p.timestamp).toLocaleString('zh-HK', { hour12: false }) : '';
            return `
              <article class="threads-card">
                <div class="threads-card-head">
                  <span class="threads-author">@${esc(p.username || '')}</span>
                  <span class="threads-time">${esc(when)}</span>
                </div>
                <p class="threads-text">${esc(p.text || '(no text)')}</p>
                ${p.permalink ? `<a class="btn btn-sm btn-quiet" href="${esc(p.permalink)}" target="_blank" rel="noopener noreferrer"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#icon-ext"></use></svg><span>Open post 開原帖</span></a>` : ''}
              </article>`;
          })
          .join('')}
      </div>`;
  }

  async function runSearch(e) {
    e.preventDefault();
    const keyword = ($('threadsKeyword')?.value || '').trim();
    const type = $('threadsType')?.value || 'TOP';
    if (!keyword) return;
    const wrap = $('threadsResults');
    if (wrap) wrap.innerHTML = '<div class="empty-box">Searching… 搜尋中…</div>';
    try {
      const body = await api({ q: keyword, type });
      renderResults(body.data || [], keyword);
    } catch (err) {
      if (wrap) wrap.innerHTML = `<div class="empty-box">Search failed 搜尋失敗: ${esc(err.message)}</div>`;
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#threadsConnectBtn') && config && config.ready) {
      location.href = connectUrl();
    } else if (e.target.closest('#threadsCopyTokenBtn')) {
      const token = store.get(TOKEN_KEY);
      if (token && navigator.clipboard) {
        navigator.clipboard.writeText(token).then(() => {
          notice = '已複製 60 日長效 Token，貼入安全卡片或本地 .env（THREADS_ACCESS_TOKEN=...）即可啟動自動搵活動。';
          renderStatus();
        }).catch(() => {});
      }
    } else if (e.target.closest('[data-threads-preset]')) {
      const btn = e.target.closest('[data-threads-preset]');
      const inp = $('threadsKeyword');
      if (inp) {
        inp.value = btn.dataset.threadsPreset;
        $('threadsSearchForm')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    } else if (e.target.closest('#threadsDisconnectBtn')) {
      store.set(TOKEN_KEY, '');
      notice = 'Disconnected. The token was removed from this browser. 已中斷連接。';
      const wrap = $('threadsResults');
      if (wrap) wrap.innerHTML = '';
      renderStatus();
    } else if (e.target.closest('.tab-btn[data-tab="threads"]')) {
      renderStatus();
    }
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'threadsSearchForm') runSearch(e);
  });

  loadConfig().then(() => {
    renderStatus();
    if (!cameBack) return;
    // Open the Threads tab once the admin dashboard is showing.
    let tries = 0;
    const timer = setInterval(() => {
      const dash = $('adminDashboard');
      if ((dash && !dash.hidden) || ++tries > 40) {
        clearInterval(timer);
        document.querySelector('.tab-btn[data-tab="threads"]')?.click();
      }
    }, 250);
  });
})();
