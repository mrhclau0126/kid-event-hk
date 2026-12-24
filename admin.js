(function () {
  'use strict';

  const SUPABASE_URL = 'https://kzffxoaqjexgelhhhmyq.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6ZmZ4b2FxamV4Z2VsaGhobXlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NzkzODEsImV4cCI6MjExMTQ1NTM4MX0.uKN_hM-cUVExBhCes6SimKduhGev7jBIqbEzzko81BY';

  const ORIGIN_LABELS = {
    none: '全港（不限）',
    'tsing-yi': '青衣',
    'tsuen-wan': '荃灣',
    'kwai-chung': '葵涌／葵芳',
    'tuen-mun': '屯門',
    'yuen-long': '元朗',
    'tin-shui-wai': '天水圍',
    'sha-tin': '沙田',
    'tai-po': '大埔',
    north: '粉嶺／上水',
    'tseung-kwan-o': '將軍澳',
    'sai-kung': '西貢',
    tst: '尖沙咀／佐敦',
    'mong-kok': '旺角／奧運',
    'kowloon-tong': '九龍塘／長沙灣',
    'kwun-tong': '觀塘／九龍灣／啟德',
    central: '中環／金鐘',
    'wan-chai': '灣仔／銅鑼灣',
    'island-east': '太古／北角／港島東',
    'island-south': '香港仔／港島南',
    custom: '自訂出發點'
  };


  // Tab-only auth lock: the shared navigator.locks one can be held forever by a frozen background tab.
  const tabAuthLocks = {};
  function tabAuthLock(name, _timeout, fn) {
    const prev = tabAuthLocks[name] || Promise.resolve();
    const run = prev.catch(() => {}).then(() => fn());
    tabAuthLocks[name] = run.catch(() => {});
    return run;
  }

  const sb = window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, lock: tabAuthLock }
      })
    : null;

  const state = {
    user: null,
    snapshot: null,
    activeTab: 'crm',
    search: '',
    traffic: null
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtDt(iso) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      return d.toLocaleString('zh-HK', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch {
      return String(iso).slice(0, 16);
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  function setAuthError(msg) {
    const el = document.getElementById('authError');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function setAuthInfo(msg) {
    const el = document.getElementById('authInfo');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  // --- 瀏覽量 (browse volume) ---
  const PAGE_LABELS = {
    open: '打開網站',
    calendar: '月曆',
    weekends: '週末',
    directory: '活動',
    map: '地圖',
    plan: '收藏',
    event: '打開活動詳情',
    f_list_land: '漏斗｜由帖專屬連結入嚟',
    f_save_guest: '漏斗｜未登入收藏',
    f_save_member: '漏斗｜會員收藏',
    f_sync_nudge: '漏斗｜見到「免費同步」提示',
    f_auth_prompt: '漏斗｜打開登入／註冊窗',
    f_oauth_click: '漏斗｜撳一鍵登入（Google）',
    f_auth_done: '漏斗｜完成登入／註冊',
    f_share: '漏斗｜撳分享',
    f_share_list: '漏斗｜Share 收藏清單畀屋企人',
    f_decide: '首頁｜撳「今個週末」快速揀',
    f_filter_use: '學習｜用篩選條件',
    f_search_zero: '學習｜搜尋 0 結果',
    f_filter_zero: '學習｜篩選組合 0 結果',
    f_detail_bounce: '學習｜開詳情 4 秒內秒關',
    f_guest_cal_direct: '學習｜未登入直接加手機日曆',
    f_install_popup_show: '安裝｜互動後彈窗曝光',
    f_install_popup_dismiss: '安裝｜互動後彈窗關閉',
    f_mail_on: '會員｜開電郵提醒',
    f_review_out: '口碑｜撳去睇原帖',
    f_mail_off: '會員｜熄電郵提醒／取消訂閱'
  };

  async function loadTraffic() {
    if (isReviewer()) return;
    const wrap = document.getElementById('trafficWrap');
    if (!sb || !wrap) return;
    const days = Number(document.getElementById('trafficDays')?.value || 30);
    const { data, error } = await sb.rpc('get_admin_traffic', { p_days: days });
    if (error) {
      wrap.innerHTML = `<div class="empty-box">讀取瀏覽量失敗：${esc(error.message)}</div>`;
      return;
    }
    state.traffic = data;
    renderTraffic();
  }

  function renderTraffic() {
    const wrap = document.getElementById('trafficWrap');
    const t = state.traffic;
    if (!wrap || !t) return;
    const totals = t.totals || {};
    const evMap = getEventLookup();
    const num = (n) => Number(n || 0).toLocaleString('en-US');
    const daily = t.daily || [];
    const pages = t.pages || [];
    const events = t.events || [];
    const refs = t.referrers || [];
    const table = (head, rows, empty) =>
      rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
        : `<div class="empty-box">${empty}</div>`;

    wrap.innerHTML = `
      <div class="kpi-strip">
        <div class="kpi-cell"><span class="kpi-label">今日訪客</span><span class="kpi-value">${num(totals.today_visitors)}</span><span class="kpi-sub">今日瀏覽 ${num(totals.today_views)} 次</span></div>
        <div class="kpi-cell"><span class="kpi-label">最近 7 日訪客</span><span class="kpi-value">${num(totals.week_visitors)}</span><span class="kpi-sub">不重複瀏覽器</span></div>
        <div class="kpi-cell"><span class="kpi-label">${t.days} 日總瀏覽</span><span class="kpi-value">${num(totals.period_views)}</span><span class="kpi-sub">訪客 ${num(totals.period_visitors)} 位</span></div>
        <div class="kpi-cell"><span class="kpi-label">手機佔比</span><span class="kpi-value">${totals.mobile_share == null ? '—' : `${totals.mobile_share}%`}</span><span class="kpi-sub">以螢幕闊度判斷</span></div>
      </div>
      <div class="split-stack">
        <div class="sub-block">
          <h3 class="sub-title">每日瀏覽量</h3>
          ${table(
            ['日期', '訪客', '瀏覽次數'],
            daily.map((d) => `<tr><td class="mono">${esc(d.day)}</td><td class="mono">${num(d.visitors)}</td><td class="mono">${num(d.views)}</td></tr>`),
            '暫時未有瀏覽紀錄。'
          )}
        </div>
        <div class="sub-block">
          <h3 class="sub-title">各頁面瀏覽次數</h3>
          ${table(
            ['頁面', '次數'],
            pages.map((p) => `<tr><td>${esc(PAGE_LABELS[p.view] || p.view)}</td><td class="mono">${num(p.views)}</td></tr>`),
            '暫時未有紀錄。'
          )}
          <h3 class="sub-title">最多人打開嘅活動</h3>
          ${table(
            ['活動', '打開次數', '訪客'],
            events.map((e) => {
              const ev = evMap.get(e.event_id);
              return `<tr><td>${esc(ev ? ev.title : e.event_id)}</td><td class="mono">${num(e.opens)}</td><td class="mono">${num(e.visitors)}</td></tr>`;
            }),
            '暫時未有人打開活動詳情。'
          )}
          <h3 class="sub-title">訪客從邊度嚟</h3>
          ${table(
            ['來源', '次數'],
            refs.map((x) => `<tr><td>${esc(x.host)}</td><td class="mono">${num(x.views)}</td></tr>`),
            '暫時未有紀錄。'
          )}
        </div>
      </div>
    `;
  }

  function getEventLookup() {
    const map = new Map();
    const localEvents = (window.__KID_EVENTS_DATA__ && window.__KID_EVENTS_DATA__.events) || [];
    for (const ev of localEvents) map.set(ev.id, ev);
    return map;
  }

  function renderKpis() {
    const el = document.getElementById('kpiStrip');
    if (!el || !state.snapshot) return;
    const members = state.snapshot.members || [];
    const imports = state.snapshot.imports || [];
    const dataset = state.snapshot.dataset || {};
    const totalFavs = members.reduce((sum, m) => sum + Number(m.saved_count || 0), 0);
    const active7d = members.filter((m) => {
      if (!m.last_sign_in_at) return false;
      return Date.now() - new Date(m.last_sign_in_at).getTime() <= 7 * 86400000;
    }).length;
    const lastSync = dataset.synced_at ? fmtDt(dataset.synced_at) : '—';

    el.innerHTML = `
      <div class="kpi-cell">
        <span class="kpi-label">註冊會員總數</span>
        <span class="kpi-value">${members.length}</span>
        <span class="kpi-sub">過去 7 日活躍：${active7d} 人</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">累積收藏次數</span>
        <span class="kpi-value">${totalFavs}</span>
        <span class="kpi-sub">跨會員心心收藏合計</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">資料庫活動總數</span>
        <span class="kpi-value">${dataset.total_events || 0}</span>
        <span class="kpi-sub">匯入紀錄共 ${imports.length} 次</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-label">最近雲端同步</span>
        <span class="kpi-value mono">${esc(lastSync.split(' ')[0] || '—')}</span>
        <span class="kpi-sub mono">${esc(lastSync)}</span>
      </div>
    `;
  }

  function renderCrmTable() {
    const wrap = document.getElementById('crmTableWrap');
    if (!wrap || !state.snapshot) return;
    const q = state.search.trim().toLowerCase();
    const members = (state.snapshot.members || []).filter((m) => {
      if (!q) return true;
      const originName = ORIGIN_LABELS[m.origin_key] || m.origin_key || '';
      const hay = `${m.email || ''} ${originName} ${m.origin_custom || ''} ${m.crm_note || ''} ${(m.crm_tags || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });

    if (!members.length) {
      wrap.innerHTML = '<div class="empty-box">未搵到符合條件嘅會員紀錄。</div>';
      return;
    }

    const rows = members
      .map((m) => {
        const originText =
          m.origin_key === 'custom' && m.origin_custom
            ? `自訂：${m.origin_custom}`
            : ORIGIN_LABELS[m.origin_key] || m.origin_key || '全港';
        return `
          <tr>
            <td>
              <strong>${esc(m.email || '（無電郵）')}</strong>
              <div><span class="pill">${esc(m.provider || 'email')}</span></div>
            </td>
            <td class="mono">${esc(fmtDt(m.created_at))}</td>
            <td class="mono">${esc(fmtDt(m.last_sign_in_at))}</td>
            <td>${esc(originText)}</td>
            <td class="mono">${Number(m.saved_count || 0)} 收藏 ／ ${Number(m.custom_events_count || 0)} 自訂</td>
            <td>
              <form class="crm-note-form" data-save-note="${esc(m.user_id)}">
                <input type="text" class="crm-note-input" name="note" value="${esc(m.crm_note || '')}" placeholder="輸入內部備註（如 VIP / KOL / 回饋）">
                <button type="submit" class="btn btn-sm btn-secondary">儲存</button>
              </form>
            </td>
          </tr>
        `;
      })
      .join('');

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>會員電郵</th>
            <th>註冊時間</th>
            <th>最後登入</th>
            <th>常用出發點</th>
            <th>互動統計</th>
            <th>CRM 備註</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function renderImportHistory() {
    const filesWrap = document.getElementById('currentFilesWrap');
    const histWrap = document.getElementById('importHistoryWrap');
    if (!filesWrap || !histWrap || !state.snapshot) return;

    const meta = (state.snapshot.dataset && state.snapshot.dataset.meta) || {};
    const files = meta.files || [];
    if (!files.length) {
      filesWrap.innerHTML = '<div class="empty-box">未有來源檔紀錄。</div>';
    } else {
      filesWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Markdown 檔案名稱</th>
              <th>解析活動數</th>
              <th>檔案標記更新時間</th>
            </tr>
          </thead>
          <tbody>
            ${files
              .map(
                (f) => `
                <tr>
                  <td class="mono"><strong>${esc(f.name)}</strong></td>
                  <td class="mono">${Number(f.count || 0)} 項</td>
                  <td>${esc(f.updated || '—')}</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    const imports = state.snapshot.imports || [];
    if (!imports.length) {
      histWrap.innerHTML = '<div class="empty-box">未有歷史同步紀錄。</div>';
    } else {
      histWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>同步時間</th>
              <th>觸發來源</th>
              <th>總活動數</th>
              <th>視窗範圍</th>
              <th>來源檔案</th>
              <th>備註</th>
            </tr>
          </thead>
          <tbody>
            ${imports
              .map((h) => {
                const sf = Array.isArray(h.source_files) ? h.source_files : [];
                const badges = sf
                  .map((f) => `<span class="pill mono">${esc(f.name)} (${Number(f.count || 0)})</span>`)
                  .join('');
                return `
                  <tr>
                    <td class="mono">${esc(fmtDt(h.synced_at))}</td>
                    <td><span class="pill pill-green">${esc(h.updated_by || 'auto-push')}</span></td>
                    <td class="mono"><strong>${Number(h.total_events || 0)}</strong></td>
                    <td class="mono">${esc(h.window_start || '—')} 至 ${esc(h.window_end || '—')}</td>
                    <td><div class="file-list">${badges || '—'}</div></td>
                    <td>${esc(h.updated_note || '—')}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      `;
    }
  }

  function renderPopular() {
    const wrap = document.getElementById('popularTableWrap');
    if (!wrap || !state.snapshot) return;
    const popular = state.snapshot.popular || [];
    const evMap = getEventLookup();
    if (!popular.length) {
      wrap.innerHTML = '<div class="empty-box">暫時未有會員收藏數據。</div>';
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>排名</th>
            <th>活動名稱</th>
            <th>地區</th>
            <th>收費</th>
            <th>收藏人數</th>
          </tr>
        </thead>
        <tbody>
          ${popular
            .map((p, idx) => {
              const ev = evMap.get(p.event_id);
              return `
                <tr>
                  <td class="mono">#${idx + 1}</td>
                  <td><strong>${esc(ev ? ev.title : p.event_id)}</strong></td>
                  <td>${esc(ev ? ev.district || '—' : '—')}</td>
                  <td>${esc(ev ? ev.costSummary || '—' : '—')}</td>
                  <td class="mono"><span class="pill pill-accent">${Number(p.fav_count || 0)} 人收藏</span></td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    `;
  }

  function renderAudit() {
    const stack = document.getElementById('auditStack');
    if (!stack || !state.snapshot) return;
    const meta = (state.snapshot.dataset && state.snapshot.dataset.meta) || {};
    const blocks = [];

    if (meta.upcoming && meta.upcoming.length) {
      blocks.push(`
        <div class="audit-group">
          <h3 class="audit-heading">提早留意項目（${meta.upcoming.length} 項）</h3>
          <ul class="audit-list">
            ${meta.upcoming.map((u) => `<li>${esc(u.text)}</li>`).join('')}
          </ul>
        </div>
      `);
    }

    if (meta.unverified && meta.unverified.length) {
      blocks.push(`
        <div class="audit-group">
          <h3 class="audit-heading">未能證實、暫未收錄項目（${meta.unverified.length} 項）</h3>
          <ul class="audit-list">
            ${meta.unverified.map((line) => `<li>${esc(line)}</li>`).join('')}
          </ul>
        </div>
      `);
    }

    if (meta.notes && meta.notes.length) {
      blocks.push(`
        <div class="audit-group">
          <h3 class="audit-heading">資料來源及核實備註</h3>
          <ul class="audit-list">
            ${meta.notes.map((line) => `<li>${esc(line)}</li>`).join('')}
          </ul>
        </div>
      `);
    }

    stack.innerHTML = blocks.join('') || '<div class="empty-box">目前未有額外核實備註。</div>';
  }

  function renderAll() {
    renderKpis();
    renderCrmTable();
    renderImportHistory();
    renderPopular();
    renderAudit();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    ['crm', 'imports', 'traffic', 'popular', 'audit', 'threads'].forEach((id) => {
      const panel = document.getElementById(`panel-${id}`);
      if (panel) panel.hidden = id !== tab;
    });
    if (tab === 'traffic' && !isReviewer()) loadTraffic();
  }

  function exportMembersCsv() {
    if (!state.snapshot) return;
    const members = state.snapshot.members || [];
    const header = ['Email', 'Provider', 'CreatedAt', 'LastSignIn', 'Origin', 'SavedCount', 'CustomEvents', 'CRMNote'];
    const csvCell = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...members.map((m) =>
        [
          m.email,
          m.provider,
          m.created_at,
          m.last_sign_in_at,
          ORIGIN_LABELS[m.origin_key] || m.origin_key,
          m.saved_count,
          m.custom_events_count,
          m.crm_note
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gokids-hk-crm-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`已匯出 ${members.length} 位會員 CRM CSV`);
  }

  // One load at a time: sign-in, the auth event and the stored session can all ask at once.
  let snapshotLoading = null;
  function loadAdminSnapshot() {
    if (!snapshotLoading) {
      snapshotLoading = loadAdminSnapshotOnce().finally(() => {
        snapshotLoading = null;
      });
    }
    return snapshotLoading;
  }

  // Meta App Review account: sees only the Threads search tab. It is not on the admin whitelist,
  // so the database refuses it every CRM/traffic call anyway; this just never makes them.
  const REVIEWER_EMAIL = 'meta-review@gokids-hk.com';
  const isReviewer = () => Boolean(state.user && (state.user.email || '').toLowerCase() === REVIEWER_EMAIL);

  function enterReviewerMode() {
    state.snapshot = null;
    document.body.classList.add('is-reviewer');
    document.getElementById('authGate').hidden = true;
    document.getElementById('adminDashboard').hidden = false;
    document.getElementById('refreshBtn').hidden = true;
    document.getElementById('signOutBtn').hidden = false;
    const kpi = document.getElementById('kpiStrip');
    if (kpi) {
      kpi.innerHTML = '';
      kpi.hidden = true;
    }
    // Tabs stay as in the review video; every tab but Threads only shows a restricted note.
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      if (panel.id === 'panel-threads' || panel.querySelector('.reviewer-note')) return;
      panel.querySelectorAll(':scope > :not(.panel-head)').forEach((el) => {
        el.hidden = true;
      });
      panel.insertAdjacentHTML(
        'beforeend',
        '<div class="empty-box reviewer-note">Member emails and CRM records are restricted in Meta App Review mode. 審核模式不會顯示會員資料。</div>'
      );
    });
    const badge = document.getElementById('adminEmailBadge');
    if (badge) {
      badge.textContent = 'Meta App Review';
      badge.hidden = false;
    }
    switchTab('threads');
  }

  async function loadAdminSnapshotOnce() {
    if (!sb) return;
    if (isReviewer()) {
      setAuthError('');
      setAuthInfo('');
      enterReviewerMode();
      return;
    }
    setAuthError('');
    setAuthInfo('登入成功，載入後台資料中…');
    let result;
    try {
      result = await Promise.race([
        sb.rpc('get_admin_crm_snapshot'),
        new Promise((resolve) => setTimeout(() => resolve({ error: { code: 'timeout', message: 'timeout' } }), 20000))
      ]);
    } catch (err) {
      result = { error: { code: 'network', message: (err && err.message) || 'network' } };
    }
    setAuthInfo('');
    const { data, error } = result;
    if (error && (error.code === 'timeout' || error.code === 'network')) {
      document.getElementById('signOutBtn').hidden = !state.user;
      setAuthError('載入後台資料太耐，請檢查網絡後重新整理頁面再試。');
      return;
    }
    if (error) {
      document.getElementById('authGate').hidden = false;
      document.getElementById('adminDashboard').hidden = true;
      document.getElementById('refreshBtn').hidden = true;
      document.getElementById('signOutBtn').hidden = !state.user;
      setAuthError(
        error.code === '42501'
          ? `帳號 ${state.user ? state.user.email : ''} 並未列入管理員白名單，無法查閱後台資料。`
          : `讀取後台資料失敗：${error.message}`
      );
      return;
    }

    state.snapshot = data;
    document.getElementById('authGate').hidden = true;
    document.getElementById('adminDashboard').hidden = false;
    document.getElementById('refreshBtn').hidden = false;
    document.getElementById('signOutBtn').hidden = false;
    const badge = document.getElementById('adminEmailBadge');
    if (badge && state.user) {
      badge.textContent = state.user.email || 'Admin';
      badge.hidden = false;
    }
    renderAll();
  }

  async function initSession() {
    if (!sb) {
      setAuthError('Supabase 客戶端未能載入，請重新整理頁面。');
      return;
    }
    const { data } = await sb.auth.getSession();
    state.user = data && data.session ? data.session.user : null;
    if (state.user) {
      await loadAdminSnapshot();
    }
    // supabase-js deadlocks if the callback awaits another Supabase call, so the work runs after it returns.
    sb.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => handleAuthChange(session), 0);
    });
  }

  async function handleAuthChange(session) {
    state.user = session ? session.user : null;
    if (state.user) {
      await loadAdminSnapshot();
    } else {
      state.snapshot = null;
      document.getElementById('authGate').hidden = false;
      document.getElementById('adminDashboard').hidden = true;
      document.getElementById('refreshBtn').hidden = true;
      document.getElementById('signOutBtn').hidden = true;
      document.getElementById('adminEmailBadge').hidden = true;
    }
  }

  function bindEvents() {
    const savedTheme = localStorage.getItem('kidEventHk.theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      document.documentElement.dataset.theme = savedTheme;
    }

    document.getElementById('themeBtn')?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      localStorage.setItem('kidEventHk.theme', next);
    });

    document.getElementById('googleSignInBtn')?.addEventListener('click', async () => {
      if (!sb) return;
      setAuthError('');
      const redirectTo = `${window.location.origin}/admin`;
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
      if (error) setAuthError(error.message);
    });

    // Show the Google button only when Google sign-in is switched on in Supabase.
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        const on = Boolean(cfg && cfg.external && cfg.external.google);
        document.getElementById('googleSignInBtn').hidden = !on;
        document.getElementById('googleDivider').hidden = !on;
      })
      .catch(() => {});

    document.getElementById('magicLinkBtn')?.addEventListener('click', async () => {
      if (!sb) return;
      setAuthError('');
      setAuthInfo('');
      const email = document.getElementById('adminEmail').value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        setAuthError('請先輸入管理員電郵。');
        return;
      }
      const btn = document.getElementById('magicLinkBtn');
      btn.disabled = true;
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/admin` }
      });
      btn.disabled = false;
      if (error) setAuthError(`寄出失敗：${error.message}`);
      else setAuthInfo(`已寄登入連結到 ${email}，喺同一部機打開電郵入面嘅連結就會登入後台。`);
    });

    document.getElementById('trafficDays')?.addEventListener('change', () => loadTraffic());

    document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!sb) return;
      setAuthError('');
      const email = document.getElementById('adminEmail').value.trim();
      const password = document.getElementById('adminPassword').value;
      if (!password) {
        setAuthError('請輸入密碼，或者用上面「寄登入連結到電郵」。');
        return;
      }
      const btn = document.getElementById('loginSubmitBtn');
      btn.disabled = true;
      setAuthInfo('登入中…');
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      btn.disabled = false;
      if (error) {
        setAuthInfo('');
        setAuthError(
          /invalid login credentials/i.test(error.message)
            ? '電郵或密碼唔啱。可以改用上面「寄登入連結到電郵」。'
            : `登入失敗：${error.message}`
        );
        return;
      }
      // Load straight away instead of waiting for the auth event.
      state.user = data && data.user ? data.user : state.user;
      await loadAdminSnapshot();
    });

    document.getElementById('signOutBtn')?.addEventListener('click', async () => {
      if (!sb) return;
      const wasReviewer = isReviewer();
      await sb.auth.signOut({ scope: 'local' });
      showToast('已登出後台');
      // Start clean so no reviewer-mode hiding carries over to the next login.
      if (wasReviewer) location.reload();
    });

    document.getElementById('refreshBtn')?.addEventListener('click', async () => {
      await loadAdminSnapshot();
      if (state.activeTab === 'traffic') await loadTraffic();
      showToast('已重新載入最新 CRM 與匯入紀錄');
    });

    document.getElementById('exportCsvBtn')?.addEventListener('click', exportMembersCsv);

    document.getElementById('crmSearch')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderCrmTable();
    });

    document.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.tab-btn[data-tab]');
      if (tabBtn) switchTab(tabBtn.dataset.tab);
    });

    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('.crm-note-form[data-save-note]');
      if (!form || !sb || !state.user) return;
      e.preventDefault();
      const userId = form.dataset.saveNote;
      const note = form.querySelector('input[name="note"]').value.trim();
      const { error } = await sb.from('kid_crm_notes').upsert({
        user_id: userId,
        note,
        updated_at: new Date().toISOString(),
        updated_by: state.user.email || 'admin'
      });
      if (error) {
        showToast(`儲存失敗：${error.message}`);
      } else {
        const target = (state.snapshot.members || []).find((m) => m.user_id === userId);
        if (target) target.crm_note = note;
        showToast('已儲存會員 CRM 備註');
      }
    });
  }

  bindEvents();
  initSession();
})();
