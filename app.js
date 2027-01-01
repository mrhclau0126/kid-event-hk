(function () {
  'use strict';

  const SUPABASE_URL = 'https://kzffxoaqjexgelhhhmyq.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt6ZmZ4b2FxamV4Z2VsaGhobXlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NzkzODEsImV4cCI6MjExMTQ1NTM4MX0.uKN_hM-cUVExBhCes6SimKduhGev7jBIqbEzzko81BY';

  // --- Browse volume: one anonymous row per app open, page switch and event opened ---
  let lastTracked = { key: '', at: 0 };
  function getVisitorId() {
    try {
      let id = localStorage.getItem('kidEventHk.visitor');
      if (!id) {
        id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
        localStorage.setItem('kidEventHk.visitor', id);
      }
      return id;
    } catch (_) {
      return `s-${Date.now().toString(36)}`;
    }
  }
  // Where this visit came from: a post's own short link (/go/th-… → ?list=th-…) or utm_* tags.
  // Kept for the browser session, so later steps (favourite, sign-up) can be counted per source.
  const LIST_SOURCES = { th: 'threads', ig: 'instagram', fb: 'facebook', wa: 'whatsapp' };
  function readLandingSource() {
    try {
      const kept = sessionStorage.getItem('kidEventHk.landing');
      if (kept) return JSON.parse(kept);
      const params = new URLSearchParams(location.search);
      const list = (params.get('list') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
      const prefix = list.split('-')[0];
      const source = (params.get('utm_source') || LIST_SOURCES[prefix] || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
      const campaign = (params.get('utm_campaign') || list || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 60);
      const fromFamily = !source && !campaign && params.get('pick');
      const landing = fromFamily ? { source: 'family', campaign: 'pick' } : source || campaign ? { source: source || 'link', campaign } : null;
      if (landing) sessionStorage.setItem('kidEventHk.landing', JSON.stringify(landing));
      return landing;
    } catch (_) {
      return null;
    }
  }
  const landingSource = readLandingSource();
  // Funnel steps share the page-view table: view = "f_<step>", event_id = the event or list it is about.
  function trackFunnel(step, id) {
    trackView(`f_${step}`, id);
  }
  // Anonymous self-learning UX telemetry (Vault 35): zero PII, session-deduped, non-blocking.
  const uxLearnSent = new Set();
  function trackUxOnce(step, label) {
    const clean = label ? String(label).slice(0, 120) : '';
    const key = `${step}|${clean}`;
    if (uxLearnSent.has(key)) return;
    uxLearnSent.add(key);
    trackFunnel(step, clean);
  }
  function sanitizeSearchForLearning(raw) {
    const t = String(raw || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (t.length < 2 || t.length > 20) return null;
    if (/@|https?:|www\.|\.com|\.hk|\.net|\.org/i.test(t)) return null;
    const digits = (t.match(/\d/g) || []).length;
    if (digits >= 6) return null; // Never log phone numbers / IDs
    const cleaned = t.replace(/[^\u4e00-\u9fff\u3400-\u4dbfa-z0-9\s\-/]/g, '').trim();
    return cleaned.length >= 2 ? cleaned.slice(0, 20) : null;
  }
  let searchZeroTimer = null;
  let filterZeroTimer = null;
  let detailSession = null;
  function flushDetailBounce() {
    if (!detailSession) return;
    const elapsed = Date.now() - detailSession.openedAt;
    if (!detailSession.engaged && elapsed >= 250 && elapsed < 4000) {
      trackUxOnce('detail_bounce', detailSession.id);
    }
    detailSession = null;
  }
  function scheduleZeroFilterCheck(filtered) {
    clearTimeout(filterZeroTimer);
    if (!filtered || filtered.length > 0) return;
    if (state.search && state.search.trim()) return;
    const parts = [];
    if (state.district && state.district !== 'all') parts.push(`dist:${state.district}`);
    if (state.ageStage && state.ageStage !== 'all') parts.push(`age:${state.ageStage}`);
    if (state.kindFilter && state.kindFilter !== 'all') parts.push(`kind:${state.kindFilter}`);
    if (state.filter && state.filter !== 'all' && state.filter !== 'hidden') parts.push(`f:${state.filter}`);
    if (state.dateFilter) parts.push(`day:${state.dateFilter.slice(5)}`);
    else if (state.decideDay) parts.push(`day:${state.decideDay.slice(5)}`);
    if (!parts.length) return;
    const combo = parts.join('|');
    filterZeroTimer = setTimeout(() => {
      if (getFilteredEvents().length === 0 && !(state.search && state.search.trim())) {
        trackUxOnce('filter_zero', combo);
      }
    }, 650);
  }
  // Guard telemetry against search crawlers, link-preview fetchers, and headless/automated browsers.
  // Never blocks SEO rendering — only prevents non-human clients from polluting Supabase analytics.
  const BOT_UA_RE = /(googlebot|google-inspectiontool|adsbot|storebot-google|bingbot|bingpreview|applebot|duckduckbot|yandexbot|baiduspider|sogou[\w\s-]*spider|petalbot|bytespider|gptbot|chatgpt-user|oai-searchbot|claudebot|anthropic-ai|perplexitybot|perplexity-user|exabot|exasearchbot|crawler\.exa\.ai|hatchfeed|facebookexternalhit|facebot|meta-external|meta-webindexer|twitterbot|linkedinbot|^whatsapp\/|telegrambot|slackbot|discordbot|semrushbot|ahrefsbot|dotbot|mj12bot|blexbot|dataforseobot|keenable|mp_aigc|headlesschrome|phantomjs|slimerjs|playwright|puppeteer|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|office-check|scrapy|httrack|python-requests|go-http-client|libwww-perl|curl\/|wget|\bbot\b|\bcrawler\b|\bspider\b|\bscraper\b)/i;
  const NO_TRACK_SESSION = (() => {
    try {
      return new URLSearchParams(location.search).get('notrack') === '1';
    } catch (_) {
      return false;
    }
  })();
  function isBotClient() {
    if (NO_TRACK_SESSION) return true;
    try {
      if (localStorage.getItem('gokids_notrack') === '1') return true;
    } catch (_) {}
    try {
      if (navigator.webdriver) return true;
      const ua = navigator.userAgent || '';
      if (!ua || BOT_UA_RE.test(ua)) return true;
      if (window._phantom || window.__nightmare || window.callPhantom || window.__playwright || window.__pw_manual) return true;
    } catch (_) {}
    return false;
  }
  function isTransientNonVisibleOrHeadless() {
    try {
      if (document.prerendering || document.visibilityState === 'prerender') return true;
      const ua = navigator.userAgent || '';
      const isTouch = (navigator.maxTouchPoints || 0) > 1 || /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
      if (document.visibilityState === 'visible' && window.outerWidth === 0 && window.outerHeight === 0 && !isTouch) return true;
    } catch (_) {}
    return false;
  }
  function isAutomatedClient() {
    return isBotClient() || isTransientNonVisibleOrHeadless();
  }

  let humanOpenSent = false;
  let humanOpenCleanup = null;
  function fireHumanOpenOnce() {
    if (humanOpenSent) return;
    if (isAutomatedClient()) return;
    humanOpenSent = true;
    if (humanOpenCleanup) {
      humanOpenCleanup();
      humanOpenCleanup = null;
    }
    trackView('open', 'human');
  }
  function scheduleHumanOpenTrack() {
    if (humanOpenSent || isBotClient()) return;
    let timer = null;
    const clearTimer = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
    const startTimerIfVisible = () => {
      clearTimer();
      if (!document.prerendering && document.visibilityState === 'visible' && !humanOpenSent) {
        timer = setTimeout(fireHumanOpenOnce, 2500);
      }
    };
    const onInteract = () => fireHumanOpenOnce();
    const onScroll = () => {
      if ((window.scrollY || 0) > 20) fireHumanOpenOnce();
    };
    const onVisChange = () => {
      if (!document.prerendering && document.visibilityState === 'visible') startTimerIfVisible();
      else clearTimer();
    };
    humanOpenCleanup = () => {
      clearTimer();
      window.removeEventListener('pointerdown', onInteract, true);
      window.removeEventListener('touchstart', onInteract, true);
      window.removeEventListener('keydown', onInteract, true);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('visibilitychange', onVisChange);
      document.removeEventListener('prerenderingchange', onVisChange);
    };
    window.addEventListener('pointerdown', onInteract, { capture: true, passive: true });
    window.addEventListener('touchstart', onInteract, { capture: true, passive: true });
    window.addEventListener('keydown', onInteract, { capture: true, passive: true });
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('visibilitychange', onVisChange);
    if (document.prerendering) document.addEventListener('prerenderingchange', onVisChange);
    startTimerIfVisible();
  }

  const PASSIVE_TRACK_VIEWS = new Set(['open', 'f_list_land', 'f_install_bar_show', 'f_install_popup_show', 'f_install_entry', 'f_inapp_hint_show', 'f_filter_zero', 'f_sync_nudge']);

  function trackView(view, eventId) {
    if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.)/.test(location.hostname)) return;
    if (isAutomatedClient()) return;
    if (view !== 'open' && PASSIVE_TRACK_VIEWS.has(view) && !humanOpenSent) return;
    if (!PASSIVE_TRACK_VIEWS.has(view) && !humanOpenSent) {
      humanOpenSent = true;
      if (humanOpenCleanup) {
        humanOpenCleanup();
        humanOpenCleanup = null;
      }
      trackView('open', 'human');
    }
    const key = `${view}|${eventId || ''}`;
    const now = Date.now();
    if (lastTracked.key === key && now - lastTracked.at < 3000) return;
    lastTracked = { key, at: now };
    let referrerHost = null;
    try {
      const ref = document.referrer ? new URL(document.referrer).hostname : '';
      referrerHost = ref && ref !== location.hostname ? ref.slice(0, 120) : null;
    } catch (_) {}
    if (landingSource) referrerHost = `${landingSource.source}｜${landingSource.campaign || '-'}`.slice(0, 120);
    try {
      fetch(`${SUPABASE_URL}/rest/v1/kid_page_views`, {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          visitor_id: getVisitorId(),
          view: String(view).slice(0, 32),
          event_id: eventId ? String(eventId).slice(0, 200) : null,
          is_mobile: window.matchMedia('(max-width: 768px)').matches,
          referrer_host: view === 'open' ? referrerHost : null
        })
      }).catch(() => {});
    } catch (_) {}
  }

  // Detect Meta / social in-app WebViews where Google OAuth fails with 403 disallowed_useragent.
  function isInAppBrowser() {
    try {
      const ua = navigator.userAgent || '';
      if (/FBAN|FBAV|FB_IAB|Instagram|Barcelona|Threads|MicroMessenger|WeChat|Line\//i.test(ua)) return true;
      if (/\b(iPhone|iPad|iPod)\b/i.test(ua) && /AppleWebKit/i.test(ua) && !/Safari\//i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)) {
        return true;
      }
      if (/\bAndroid\b/i.test(ua) && /; wv\)/i.test(ua)) return true;
    } catch (_) {}
    return false;
  }

  // Sign-in providers switched on in Supabase (Google etc. are hidden until enabled there).
  const GOOGLE_OAUTH_CLIENT_ID = '977082186871-ucttc3eou2oro562on4gnnmb8tp5mobr.apps.googleusercontent.com';
  let enabledOAuth = null;
  let oauthSettingsPromise = null;
  let googleGisLoadPromise = null;
  let gisDisabledForSession = false;
  let gisSignInInFlight = false;
  let activeGisRawNonce = '';
  const gisNoncesByHash = new Map();
  let gisRenderSeq = 0;

  function rememberGisNonce(hashedNonce, rawNonce) {
    if (!hashedNonce || !rawNonce) return;
    gisNoncesByHash.set(hashedNonce, rawNonce);
    while (gisNoncesByHash.size > 5) {
      gisNoncesByHash.delete(gisNoncesByHash.keys().next().value);
    }
  }

  function readJwtNonceClaim(jwt) {
    try {
      const part = String(jwt || '').split('.')[1];
      if (!part) return '';
      const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
      return JSON.parse(atob(b64 + pad)).nonce || '';
    } catch (_) {
      return '';
    }
  }

  function canUseGoogleGis() {
    return (
      !gisDisabledForSession &&
      !isInAppBrowser() &&
      !IN_APP_NAME &&
      location.origin === 'https://gokids-hk.com' &&
      Boolean(window.crypto && crypto.subtle && typeof crypto.subtle.digest === 'function')
    );
  }

  async function generateGoogleNonce() {
    const arr = new Uint8Array(32);
    crypto.getRandomValues(arr);
    const rawNonce = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce));
    const hashedNonce = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    return { rawNonce, hashedNonce };
  }

  function loadGoogleGisScript() {
    if (window.google && window.google.accounts && window.google.accounts.id) {
      return Promise.resolve(true);
    }
    if (googleGisLoadPromise) return googleGisLoadPromise;
    googleGisLoadPromise = new Promise((resolve) => {
      let settled = false;
      const finish = (ok, scriptEl) => {
        if (settled) return;
        settled = true;
        if (!ok) {
          googleGisLoadPromise = null;
          if (scriptEl && scriptEl.parentNode) scriptEl.remove();
        }
        resolve(ok);
      };
      const existing = document.querySelector('script[data-google-gis]');
      if (existing) {
        existing.addEventListener('load', () => finish(Boolean(window.google?.accounts?.id), existing), { once: true });
        existing.addEventListener('error', () => finish(false, existing), { once: true });
        setTimeout(() => finish(Boolean(window.google?.accounts?.id), existing), 4000);
        return;
      }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.dataset.googleGis = '1';
      s.onload = () => finish(Boolean(window.google?.accounts?.id), s);
      s.onerror = () => finish(false, s);
      document.head.appendChild(s);
      setTimeout(() => finish(Boolean(window.google?.accounts?.id), s), 5000);
    });
    return googleGisLoadPromise;
  }

  async function handleGoogleCredentialResponse(response) {
    if (!response || !response.credential || !sbClient || state.user || gisSignInInFlight) return;
    gisSignInInFlight = true;
    trackFunnel('oauth_click', 'google_gis');
    const tokenNonceHash = readJwtNonceClaim(response.credential);
    const rawNonce = (tokenNonceHash && gisNoncesByHash.get(tokenNonceHash)) || activeGisRawNonce;
    if (tokenNonceHash) gisNoncesByHash.delete(tokenNonceHash);
    activeGisRawNonce = '';
    state.authNotice = { kind: 'info', text: '正在安全登入 Google 帳號…' };
    const statusEl = document.getElementById('authStatusMsg');
    if (statusEl) {
      statusEl.className = 'auth-status-msg is-info';
      statusEl.textContent = state.authNotice.text;
      statusEl.hidden = false;
    }
    try {
      const { error } = await sbClient.auth.signInWithIdToken({
        provider: 'google',
        token: response.credential,
        nonce: rawNonce || undefined
      });
      if (error) {
        gisDisabledForSession = true;
        state.authNotice = {
          kind: 'error',
          text: `Google 快速登入未完成（${error.message}），請改按上方「使用 Google 繼續」或用下方電郵登入。`
        };
        renderAuthModalBody();
      }
    } catch (_) {
      gisDisabledForSession = true;
      state.authNotice = { kind: 'error', text: '未能連接 Google 登入，請稍後再試或用下方電郵。' };
      renderAuthModalBody();
    } finally {
      gisSignInInFlight = false;
    }
  }

  async function mountGoogleGisButton() {
    if (!canUseGoogleGis() || state.user) return;
    const seq = ++gisRenderSeq;
    if (!enabledOAuth) {
      await loadOAuthAvailability();
    }
    const enabled = enabledOAuth || (typeof state !== 'undefined' && state.authProviders) || {};
    if (!enabled.google || seq !== gisRenderSeq || state.user || !canUseGoogleGis()) return;
    const ok = await loadGoogleGisScript();
    if (!ok || seq !== gisRenderSeq || state.user || !canUseGoogleGis()) return;
    const mount = document.getElementById('googleGisMount');
    if (!mount || !document.body.contains(mount)) return;
    try {
      const { rawNonce, hashedNonce } = await generateGoogleNonce();
      if (seq !== gisRenderSeq || !document.body.contains(mount) || state.user) return;
      activeGisRawNonce = rawNonce;
      rememberGisNonce(hashedNonce, rawNonce);
      window.google.accounts.id.initialize({
        client_id: GOOGLE_OAUTH_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        nonce: hashedNonce,
        ux_mode: 'popup',
        context: 'signin',
        auto_select: false,
        use_fedcm_for_prompt: true
      });
      mount.innerHTML = '';
      const parentW = mount.parentElement ? mount.parentElement.clientWidth : 0;
      const width = Math.min(400, Math.max(220, Math.floor(parentW || 320)));
      const isEnLang = document.documentElement.lang && document.documentElement.lang.toLowerCase().startsWith('en');
      window.google.accounts.id.renderButton(mount, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        locale: isEnLang ? 'en' : 'zh_HK',
        width
      });
      mount.hidden = false;
      mount.dataset.gisMounted = '1';
      const fallbackBtn = document.querySelector('[data-oauth-provider="google"]');
      if (fallbackBtn) fallbackBtn.hidden = true;
      const noteEl = document.getElementById('authOAuthNote');
      if (noteEl) noteEl.textContent = '直接於 gokids-hk.com 安全登入，絕不讀取電郵內容。';
    } catch (_) {
      // Keep standard fallback button visible if GIS fails for any reason.
    }
  }

  function applyOAuthAvailability() {
    const enabled = enabledOAuth || (typeof state !== 'undefined' && state.authProviders) || {};
    const gisMount = document.getElementById('googleGisMount');
    const gisMounted = Boolean(gisMount && gisMount.dataset.gisMounted === '1' && enabled.google && canUseGoogleGis());
    if (gisMount && !gisMounted) {
      gisMount.hidden = true;
      delete gisMount.dataset.gisMounted;
    }
    let any = false;
    document.querySelectorAll('[data-oauth-provider]').forEach((btn) => {
      const provider = btn.dataset.oauthProvider;
      const on = Boolean(enabled[provider]);
      if (provider === 'google' && on && gisMounted) {
        btn.hidden = true;
        any = true;
        return;
      }
      btn.hidden = !on;
      if (on) any = true;
    });
    document.querySelectorAll('.auth-provider-stack, .auth-divider').forEach((el) => {
      el.hidden = !any;
    });
  }
  function loadOAuthAvailability() {
    if (!oauthSettingsPromise) {
      oauthSettingsPromise = fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
        .then((res) => (res.ok ? res.json() : null))
        .then((cfg) => {
          const ext = (cfg && cfg.external) || {};
          enabledOAuth = ext;
          if (typeof state !== 'undefined' && state.authProviders) {
            state.authProviders = {
              google: Boolean(ext.google),
              apple: Boolean(ext.apple),
              azure: Boolean(ext.azure),
              email: ext.email !== false
            };
          }
          applyOAuthAvailability();
          return ext;
        })
        .catch(() => {
          oauthSettingsPromise = null;
          return null;
        });
    }
    return oauthSettingsPromise;
  }

  const STORAGE_KEYS = {
    theme: 'kidEventHk.theme',
    plans: 'kidEventHk.plans.v1',
    saved: 'kidEventHk.saved.v1',
    hidden: 'kidEventHk.hidden.v1',
    customEvents: 'kidEventHk.customEvents.v1',
    importedDataset: 'kidEventHk.importedDataset.v1',
    originKey: 'kidEventHk.originKey.v2',
    originCustom: 'kidEventHk.originCustom.v1',
    travelMode: 'kidEventHk.travelMode.v1',
    rememberLogin: 'kidEventHk.rememberLogin.v1',
    rememberedEmail: 'kidEventHk.rememberedEmail.v1',
    sessionOnly: 'kidEventHk.sessionOnly.v1'
  };

  const ORIGINS = {
    'none': { label: '全港', query: '', lat: null, lng: null },
    'tsing-yi': { label: '青衣', query: '香港青衣', lat: 22.3526, lng: 114.1066 },
    'tsuen-wan': { label: '荃灣', query: '香港荃灣', lat: 22.3713, lng: 114.1135 },
    'kwai-chung': { label: '葵涌／葵芳', query: '香港葵芳', lat: 22.3575, lng: 114.1277 },
    'tuen-mun': { label: '屯門', query: '香港屯門', lat: 22.3916, lng: 113.9771 },
    'yuen-long': { label: '元朗', query: '香港元朗', lat: 22.4445, lng: 114.0347 },
    'tin-shui-wai': { label: '天水圍', query: '香港天水圍', lat: 22.4601, lng: 114.0038 },
    'sha-tin': { label: '沙田', query: '香港沙田', lat: 22.3818, lng: 114.1887 },
    'tai-po': { label: '大埔', query: '香港大埔', lat: 22.4508, lng: 114.1642 },
    'north': { label: '粉嶺／上水', query: '香港粉嶺', lat: 22.4947, lng: 114.1381 },
    'tseung-kwan-o': { label: '將軍澳', query: '香港將軍澳', lat: 22.3075, lng: 114.2597 },
    'sai-kung': { label: '西貢', query: '香港西貢', lat: 22.3814, lng: 114.2705 },
    'tst': { label: '尖沙咀／佐敦', query: '香港尖沙咀', lat: 22.2988, lng: 114.1722 },
    'mong-kok': { label: '旺角／奧運', query: '香港旺角', lat: 22.3186, lng: 114.1686 },
    'kowloon-tong': { label: '九龍塘／長沙灣', query: '香港九龍塘', lat: 22.3372, lng: 114.1746 },
    'kwun-tong': { label: '觀塘／九龍灣／啟德', query: '香港觀塘', lat: 22.3155, lng: 114.2175 },
    'central': { label: '中環／金鐘', query: '香港中環', lat: 22.2819, lng: 114.1588 },
    'wan-chai': { label: '灣仔／銅鑼灣', query: '香港銅鑼灣', lat: 22.2799, lng: 114.1849 },
    'island-east': { label: '太古／北角／港島東', query: '香港太古城', lat: 22.2864, lng: 114.2178 },
    'island-south': { label: '香港仔／港島南', query: '香港香港仔', lat: 22.2484, lng: 114.1552 },
    'custom': { label: '自訂出發點', query: '香港', lat: null, lng: null }
  };

  const WEEKDAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  const state = {
    dataset: null,
    datasetSource: 'local', // 'supabase' | 'local' | 'imported'
    customEvents: [],
    plans: [], // [{ id, eventId, date, time, endTime, note, done }]
    planCalAnchor: null, // 我的行程 calendar: a date inside the shown range
    savedIds: new Set(),
    listSlug: '',
    listDef: null,
    guidesMap: {},
    pickCodes: [],
    hiddenIds: new Set(), // 我不感興趣 (signed-in only)
    originKey: 'none',
    originCustom: '',
    travelMode: 'transit', // 'transit' | 'driving'
    view: 'calendar',
    exploreMode: 'calendar', // 'calendar' | 'list' (merged 活動 + 月曆)
    calMode: '7days', // '7days' | 'month'
    fortnightStart: '2026-11-28',
    dateFilter: '', // '' (any date) | 'YYYY-MM-DD' explicit date filter
    filter: 'all',
    district: 'all',
    ageStage: 'all', // 'all' | '學前' | '幼稚園' | '小學'; members keep theirs in user_metadata.age_stage
    decideDay: '', // '' (all shown days) | 'YYYY-MM-DD' clicked day filter tag in #decideDates
    ageAppliedFor: '',
    search: '',
    dirType: 'all',
    dirSort: 'default',
    currentMonth: { year: 2026, month: 11 },
    selectedDate: '2026-11-28',
    showOngoingInAgenda: null,
    mapScope: 'today',
    placesData: null,
    placeCat: 'all',
    placeDistrict: 'all',
    placeTraits: new Set(),
    placeSearch: '',
    placeVisits: (() => {
      try {
        const raw = localStorage.getItem('gokids_place_visits_v1');
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch (_) {
        return {};
      }
    })(),
    kindFilter: 'all', // 'all' | 'limited' | 'ongoing': the main way events are classified
    daySheet: null,
    mapLimitedOnly: false,
    activeEventId: null,
    activePlaceId: null,
    user: null,
    favCounts: {},
    hiddenCounts: {}, // how many parents marked each event 我不感興趣
    syncState: 'idle', // 'idle' | 'syncing' | 'synced' | 'error'
    authMode: 'signup', // 'signup' | 'signin' | 'magic'
    authReason: '', // '' | 'save' | 'savedFilter' | 'addEvent'
    authNotice: null, // { kind: 'error' | 'ok' | 'info', text: string } | null
    authProviders: { google: false, apple: false, azure: false, email: true },
    mailPrefs: null,
    mailPrefsFor: '',
    pendingAuthAction: null,
    rememberLogin: true,
    rememberedEmail: ''
  };

  function getEventPhoto(ev) {
    if (ev.imageKind !== 'official' || !isHttpsUrl(ev.imageSourceUrl)) return '';
    const url = ev.imageUrl;
    return isHttpsUrl(url) || /^\.\/official-photos\/[a-z0-9-]+\.jpg$/.test(url) ? url : '';
  }

  function isHttpsUrl(value) {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }

  function renderEventPhoto(ev, className, alt = '') {
    const url = getEventPhoto(ev);
    return url ? `<img class="${className}" src="${esc(url)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" data-event-photo>` : '';
  }

  function getEventGallery(ev) {
    const cover = getEventPhoto(ev);
    if (!cover || !Array.isArray(ev.imageGallery)) return [];
    const extra = ev.imageGallery.filter((url) => url !== cover && (isHttpsUrl(url) || /^\.\/official-photos\/[a-z0-9-]+\.jpg$/.test(url)));
    return extra.length ? [cover, ...extra] : [];
  }

  function renderZoomableHero(ev) {
    const photo = renderEventPhoto(ev, 'detail-hero-photo', ev.title);
    if (!photo) return '';
    return `<button type="button" class="detail-hero-btn" data-zoom-photo aria-label="放大睇 ${esc(ev.title)} 嘅相片">${photo}<span class="detail-hero-hint" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><use href="#glyph-search"></use></svg>放大</span></button>`;
  }

  // --- Full-size photo viewer (transform-based pan & pinch/wheel zoom) ---
  const lightbox = {
    photos: [],
    index: 0,
    title: '',
    returnFocus: null,
    scale: 1,
    tx: 0,
    ty: 0,
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    pinchDist: 0,
    pinchScale: 1,
    pinchMidX: 0,
    pinchMidY: 0,
    pinchTx: 0,
    pinchTy: 0,
    swipeX: null,
    swipeY: null,
    suppressClickUntil: 0
  };

  function canPanLightbox() {
    if (lightbox.scale > 1.01) return true;
    const stage = document.getElementById('lightboxStage');
    const img = document.getElementById('lightboxImg');
    if (!stage || !img) return false;
    return (img.offsetWidth || 0) > (stage.clientWidth || 0) + 2 || (img.offsetHeight || 0) > (stage.clientHeight || 0) + 2;
  }

  function clampLightboxTransform() {
    const stage = document.getElementById('lightboxStage');
    const img = document.getElementById('lightboxImg');
    if (!canPanLightbox()) {
      lightbox.scale = 1;
      lightbox.tx = 0;
      lightbox.ty = 0;
      return;
    }
    if (!stage || !img) return;
    const baseW = img.offsetWidth || img.clientWidth || 0;
    const baseH = img.offsetHeight || img.clientHeight || 0;
    const stageW = stage.clientWidth || 0;
    const stageH = stage.clientHeight || 0;
    const extraPad = lightbox.scale > 1.01 ? 24 : 0;
    const maxX = Math.max(0, (baseW * lightbox.scale - stageW) / 2 + extraPad);
    const maxY = Math.max(0, (baseH * lightbox.scale - stageH) / 2 + extraPad);
    lightbox.tx = Math.max(-maxX, Math.min(maxX, lightbox.tx));
    lightbox.ty = Math.max(-maxY, Math.min(maxY, lightbox.ty));
  }

  function applyLightboxTransform() {
    const box = document.getElementById('photoLightbox');
    const img = document.getElementById('lightboxImg');
    if (!box || !img) return;
    clampLightboxTransform();
    img.style.transform = `translate3d(${lightbox.tx.toFixed(1)}px, ${lightbox.ty.toFixed(1)}px, 0) scale(${lightbox.scale.toFixed(3)})`;
    box.classList.toggle('is-zoomed', canPanLightbox());
    box.classList.toggle('is-dragging', lightbox.dragging);
    const resetBtn = document.getElementById('lightboxZoomReset');
    if (resetBtn) {
      resetBtn.textContent = lightbox.scale <= 1.01 ? '1:1' : `${Math.round(lightbox.scale * 100)}%`;
    }
    const outBtn = document.getElementById('lightboxZoomOut');
    if (outBtn) outBtn.disabled = lightbox.scale <= 1.01;
    const inBtn = document.getElementById('lightboxZoomIn');
    if (inBtn) inBtn.disabled = lightbox.scale >= 3.99;
  }

  function resetLightboxTransform() {
    lightbox.scale = 1;
    lightbox.tx = 0;
    lightbox.ty = 0;
    lightbox.dragging = false;
    lightbox.moved = false;
    applyLightboxTransform();
  }

  function setLightboxZoom(nextScale, focalClientX, focalClientY) {
    const stage = document.getElementById('lightboxStage');
    const prevScale = lightbox.scale;
    const targetScale = Math.max(1, Math.min(4, nextScale));
    if (targetScale <= 1.02) {
      resetLightboxTransform();
      return;
    }
    if (stage && Number.isFinite(focalClientX) && Number.isFinite(focalClientY)) {
      const rect = stage.getBoundingClientRect();
      const cx = focalClientX - (rect.left + rect.width / 2);
      const cy = focalClientY - (rect.top + rect.height / 2);
      const ratio = targetScale / prevScale;
      lightbox.tx = cx - (cx - lightbox.tx) * ratio;
      lightbox.ty = cy - (cy - lightbox.ty) * ratio;
    }
    lightbox.scale = targetScale;
    applyLightboxTransform();
  }

  function showLightboxPhoto() {
    const img = document.getElementById('lightboxImg');
    const box = document.getElementById('photoLightbox');
    if (!img || !box) return;
    resetLightboxTransform();
    img.src = lightbox.photos[lightbox.index];
    img.alt = `${lightbox.title}（第 ${lightbox.index + 1} 張）`;
    const many = lightbox.photos.length > 1;
    document.getElementById('lightboxCount').textContent = many ? `${lightbox.index + 1} / ${lightbox.photos.length}` : '';
    document.getElementById('lightboxPrev').hidden = !many;
    document.getElementById('lightboxNext').hidden = !many;
  }

  function openLightbox(photos, index, title) {
    const box = document.getElementById('photoLightbox');
    if (!box || !photos.length) return;
    const wasHidden = box.hidden;
    lightbox.photos = photos;
    lightbox.index = Math.max(0, index);
    lightbox.title = title || '';
    lightbox.returnFocus = document.activeElement;
    document.getElementById('lightboxTitle').textContent = lightbox.title;
    showLightboxPhoto();
    box.hidden = false;
    document.body.classList.add('has-lightbox');
    if (wasHidden) pushAppHistory('lightbox');
    document.getElementById('lightboxClose')?.focus();
  }

  function closeLightbox(opts = {}) {
    const box = document.getElementById('photoLightbox');
    if (!box || box.hidden) return false;
    box.hidden = true;
    resetLightboxTransform();
    document.body.classList.remove('has-lightbox');
    if (!opts.fromPop) popAppHistoryLayer('lightbox');
    lightbox.returnFocus?.focus?.();
    return true;
  }

  function stepLightbox(delta) {
    if (lightbox.photos.length < 2) return;
    lightbox.index = (lightbox.index + delta + lightbox.photos.length) % lightbox.photos.length;
    showLightboxPhoto();
  }

  function bindLightbox() {
    const box = document.getElementById('photoLightbox');
    const stage = document.getElementById('lightboxStage');
    const img = document.getElementById('lightboxImg');
    if (!box || !stage || !img) return;
    document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
    document.getElementById('lightboxPrev')?.addEventListener('click', () => stepLightbox(-1));
    document.getElementById('lightboxNext')?.addEventListener('click', () => stepLightbox(1));
    document.getElementById('lightboxZoomIn')?.addEventListener('click', () => setLightboxZoom(lightbox.scale * 1.45));
    document.getElementById('lightboxZoomOut')?.addEventListener('click', () => setLightboxZoom(lightbox.scale / 1.45));
    document.getElementById('lightboxZoomReset')?.addEventListener('click', resetLightboxTransform);
    img.addEventListener('load', applyLightboxTransform);
    img.addEventListener('dragstart', (e) => e.preventDefault());

    // Mouse drag panning when zoomed or overflowing
    img.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !canPanLightbox()) return;
      e.preventDefault();
      lightbox.dragging = true;
      lightbox.moved = false;
      lightbox.startX = e.clientX;
      lightbox.startY = e.clientY;
      lightbox.startTx = lightbox.tx;
      lightbox.startTy = lightbox.ty;
      applyLightboxTransform();
    });
    window.addEventListener('mousemove', (e) => {
      if (!lightbox.dragging) return;
      const dx = e.clientX - lightbox.startX;
      const dy = e.clientY - lightbox.startY;
      if (Math.hypot(dx, dy) > 6) lightbox.moved = true;
      lightbox.tx = lightbox.startTx + dx;
      lightbox.ty = lightbox.startTy + dy;
      applyLightboxTransform();
    });
    window.addEventListener('mouseup', () => {
      if (!lightbox.dragging) return;
      lightbox.dragging = false;
      if (lightbox.moved) lightbox.suppressClickUntil = Date.now() + 260;
      applyLightboxTransform();
    });

    // Wheel zoom centered on cursor
    stage.addEventListener(
      'wheel',
      (e) => {
        if (box.hidden) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.25 : 1 / 1.25;
        setLightboxZoom(lightbox.scale * factor, e.clientX, e.clientY);
      },
      { passive: false }
    );

    // Touch pan, pinch-to-zoom, and 1x swipe between photos
    stage.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 2) {
          e.preventDefault();
          const [t1, t2] = e.touches;
          lightbox.dragging = false;
          lightbox.swipeX = null;
          lightbox.pinchDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
          lightbox.pinchScale = lightbox.scale;
          lightbox.pinchMidX = (t1.clientX + t2.clientX) / 2;
          lightbox.pinchMidY = (t1.clientY + t2.clientY) / 2;
          lightbox.pinchTx = lightbox.tx;
          lightbox.pinchTy = lightbox.ty;
          lightbox.moved = true;
        } else if (e.touches.length === 1) {
          const t = e.touches[0];
          lightbox.pinchDist = 0;
          if (canPanLightbox()) {
            lightbox.dragging = true;
            lightbox.moved = false;
            lightbox.startX = t.clientX;
            lightbox.startY = t.clientY;
            lightbox.startTx = lightbox.tx;
            lightbox.startTy = lightbox.ty;
            lightbox.swipeX = null;
          } else {
            lightbox.dragging = false;
            lightbox.moved = false;
            lightbox.swipeX = t.clientX;
            lightbox.swipeY = t.clientY;
          }
        }
      },
      { passive: false }
    );

    stage.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 2 && lightbox.pinchDist > 0) {
          e.preventDefault();
          const [t1, t2] = e.touches;
          const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) || 1;
          const midX = (t1.clientX + t2.clientX) / 2;
          const midY = (t1.clientY + t2.clientY) / 2;
          const rect = stage.getBoundingClientRect();
          const cx = lightbox.pinchMidX - (rect.left + rect.width / 2);
          const cy = lightbox.pinchMidY - (rect.top + rect.height / 2);
          const targetScale = Math.max(1, Math.min(4, lightbox.pinchScale * (dist / lightbox.pinchDist)));
          const ratio = targetScale / lightbox.pinchScale;
          lightbox.scale = targetScale;
          lightbox.tx = cx - (cx - lightbox.pinchTx) * ratio + (midX - lightbox.pinchMidX);
          lightbox.ty = cy - (cy - lightbox.pinchTy) * ratio + (midY - lightbox.pinchMidY);
          lightbox.moved = true;
          applyLightboxTransform();
        } else if (e.touches.length === 1 && lightbox.dragging && canPanLightbox()) {
          e.preventDefault();
          const t = e.touches[0];
          const dx = t.clientX - lightbox.startX;
          const dy = t.clientY - lightbox.startY;
          if (Math.hypot(dx, dy) > 6) lightbox.moved = true;
          lightbox.tx = lightbox.startTx + dx;
          lightbox.ty = lightbox.startTy + dy;
          applyLightboxTransform();
        }
      },
      { passive: false }
    );

    stage.addEventListener(
      'touchend',
      (e) => {
        if (lightbox.pinchDist > 0) {
          if (e.touches.length === 1 && lightbox.scale > 1.01) {
            const t = e.touches[0];
            lightbox.pinchDist = 0;
            lightbox.dragging = true;
            lightbox.startX = t.clientX;
            lightbox.startY = t.clientY;
            lightbox.startTx = lightbox.tx;
            lightbox.startTy = lightbox.ty;
            return;
          }
          lightbox.pinchDist = 0;
          lightbox.suppressClickUntil = Date.now() + 320;
          applyLightboxTransform();
          return;
        }
        if (lightbox.dragging) {
          lightbox.dragging = false;
          if (lightbox.moved) lightbox.suppressClickUntil = Date.now() + 320;
          applyLightboxTransform();
          return;
        }
        if (lightbox.swipeX != null && e.changedTouches.length) {
          const dx = e.changedTouches[0].clientX - lightbox.swipeX;
          const dy = e.changedTouches[0].clientY - (lightbox.swipeY ?? e.changedTouches[0].clientY);
          lightbox.swipeX = null;
          lightbox.swipeY = null;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            lightbox.suppressClickUntil = Date.now() + 320;
            stepLightbox(dx < 0 ? 1 : -1);
          }
        }
      },
      { passive: true }
    );

    // Tap/click the photo to toggle 1x <-> 2.2x zoom (ignored after drag/pinch); click backdrop to close.
    stage.addEventListener('click', (e) => {
      if (Date.now() < lightbox.suppressClickUntil) return;
      if (e.target !== img) {
        closeLightbox();
        return;
      }
      if (lightbox.scale > 1.05) {
        resetLightboxTransform();
      } else {
        setLightboxZoom(2.2, e.clientX, e.clientY);
      }
    });

    window.addEventListener('resize', () => {
      if (!box.hidden && lightbox.scale > 1.01) applyLightboxTransform();
    });

    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') stepLightbox(1);
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === '+' || e.key === '=') setLightboxZoom(lightbox.scale * 1.45);
      else if (e.key === '-') setLightboxZoom(lightbox.scale / 1.45);
      else if (e.key === '0') resetLightboxTransform();
      else if (e.key === 'Tab') {
        const items = [...box.querySelectorAll('button:not([hidden]):not(:disabled)')];
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        e.stopPropagation();
        items[(i + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
      }
    });
  }

  function renderEventGallery(ev) {
    const photos = getEventGallery(ev);
    if (!photos.length) return '';
    return `
      <div class="detail-gallery" role="group" aria-label="更多官方相片（${photos.length} 張）">
        ${photos
          .map(
            (url, i) => `<button type="button" class="detail-gallery-btn" data-gallery-src="${esc(url)}" aria-pressed="${i === 0}" aria-label="第 ${i + 1} 張相片"><img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-event-photo></button>`
          )
          .join('')}
      </div>
    `;
  }

  function renderThumbPlaceholder(ev, className = '') {
    const tags = ev.tags || [];
    const glyph = tags.includes('戶外') ? 'glyph-outdoors' : tags.includes('市集') || tags.includes('見面會') ? 'glyph-ticket' : 'glyph-calendar';
    const label = (ev.district || '').split(/[，,／/\s]/)[0].slice(0, 4);
    return `<span class="event-thumb-placeholder ${className}" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><use href="#${glyph}"></use></svg>${label ? `<span class="event-thumb-label">${esc(label)}</span>` : ''}</span>`;
  }

  function renderEventThumbnail(ev, className = '') {
    const photo = renderEventPhoto(ev, 'event-thumb-img') || renderThumbPlaceholder(ev);
    return `
      <button type="button" class="event-thumb-btn ${className}" data-open-event="${esc(ev.id)}" aria-label="查看 ${esc(ev.title)} 詳情">${photo}</button>
    `;
  }

  let sbClient = null;
  let cloudSaveTimer = null;

  const ICONS = {
    eyeOff: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-eye-off"></use></svg>',
    share: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-share"></use></svg>',
    mapPin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>',
    nav: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-nav"></use></svg>',
    car: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"></path><circle cx="6.5" cy="16.5" r="2.5"></circle><circle cx="16.5" cy="16.5" r="2.5"></circle></svg>',
    clock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>',
    ext: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>',
    heart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-heart"></use></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>',
    addToPlan: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-backpack-add"></use></svg>',
    chevronDown: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>',
    chevronUp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>',
    memberLock: '<svg class="member-lock" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-lock"></use></svg>',
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-plus"></use></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-search"></use></svg>',
    trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6M14 11v6"></path></svg>'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toIso(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  function parseIso(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(iso, delta) {
    const dt = parseIso(iso);
    dt.setDate(dt.getDate() + delta);
    return toIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  }

  function formatZhDate(iso) {
    const dt = parseIso(iso);
    return `${dt.getMonth() + 1} 月 ${dt.getDate()} 日 ${WEEKDAYS_ZH[dt.getDay()]}`;
  }

  function formatShortDate(iso) {
    const dt = parseIso(iso);
    return `${dt.getMonth() + 1}/${dt.getDate()}`;
  }

  function getTodayIso() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Hong_Kong',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (_) {
      const now = new Date();
      return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
    }
  }

  function getCurrentWeekend() {
    const today = getTodayIso();
    const dow = parseIso(today).getDay();
    const sat = addDays(today, dow === 0 ? -1 : 6 - dow);
    return { sat, sun: addDays(sat, 1) };
  }

  // --- Event tips (報料): parents and organisers send events we have not listed yet ---
  // Rows go to kid_event_submissions as 'pending'; nothing shows on the site until it is checked.
  const TIP_BUCKET = 'kid-event-submissions';
  const TIP_IMAGE_MAX = 5 * 1024 * 1024;

  function setTipStatus(msg, isError) {
    const el = document.getElementById('tipStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
    el.classList.toggle('is-error', Boolean(isError));
    if (msg) el.scrollIntoView({ block: 'nearest' });
  }

  // One sheet for the story, 報料 and contact; each entry point opens its own tab.
  function setAboutTab(tab) {
    document.querySelectorAll('[data-about-pane]').forEach((el) => {
      el.hidden = el.dataset.aboutPane !== tab;
    });
    document.querySelectorAll('.about-tabs [data-about-tab]').forEach((btn) => {
      const on = btn.dataset.aboutTab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    const panel = document.querySelector('#tipBackdrop .modal-panel');
    if (panel) panel.scrollTop = 0;
  }

  function openTipModal(tab = 'tip') {
    setTipStatus('');
    const b = document.getElementById('tipBackdrop');
    if (!b) return;
    setAboutTab(tab);
    b.hidden = false;
    trackView(tab === 'tip' ? 'tip' : 'about');
    if (tab === 'tip') setTimeout(() => document.getElementById('tipTitle')?.focus(), 50);
  }

  function closeTipModal() {
    const b = document.getElementById('tipBackdrop');
    if (!b || b.hidden) return false;
    b.hidden = true;
    return true;
  }

  async function uploadTipImage(file) {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
    const path = `tips/${getVisitorId()}/${Date.now()}.${ext}`;
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${TIP_BUCKET}/${path}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': file.type || 'image/jpeg'
      },
      body: file
    });
    if (!res.ok) throw new Error('upload');
    return path;
  }

  async function submitTip(e) {
    e.preventDefault();
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    if (val('tipWebsite')) return; // bots fill the hidden field
    const title = val('tipTitle');
    const dateText = val('tipDate');
    let url = val('tipUrl');
    const file = document.getElementById('tipImage')?.files?.[0] || null;

    if (title.length < 2) return setTipStatus('請填活動名稱', true);
    if (!dateText) return setTipStatus('請填日期同時間', true);
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    if (url) {
      try {
        new URL(url);
      } catch (_) {
        return setTipStatus('活動連結格式唔啱，請貼返完整網址', true);
      }
    }
    if (!url && !file) return setTipStatus('請貼活動連結，或者上載海報', true);
    if (file && file.size > TIP_IMAGE_MAX) return setTipStatus('海報太大，請揀 5 MB 以下嘅圖片', true);
    if (file && file.type && !/^image\//.test(file.type)) return setTipStatus('海報要係圖片檔', true);

    const btn = document.getElementById('tipSubmitBtn');
    if (btn) btn.disabled = true;
    setTipStatus('送出中…');
    try {
      const imagePath = file ? await uploadTipImage(file) : null;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/kid_event_submissions`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          title: title.slice(0, 150),
          date_text: dateText.slice(0, 200),
          url: url ? url.slice(0, 500) : null,
          details:
            [val('tipAge') && val('tipAge') !== '不限' ? `適合年齡：${val('tipAge')}` : '', val('tipDetails')]
              .filter(Boolean)
              .join('\n')
              .slice(0, 1000) || null,
          org_name: val('tipOrg').slice(0, 100) || null,
          contact: val('tipContact').slice(0, 150) || null,
          image_path: imagePath,
          lang: window.GK_I18N && window.GK_I18N.lang === 'en' ? 'en' : 'zh',
          visitor_id: getVisitorId()
        })
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(/too many/.test(body) ? 'rate' : 'save');
      }
      document.getElementById('tipForm')?.reset();
      closeTipModal();
      showToast('多謝報料！我哋核實後會盡快刊登');
    } catch (err) {
      setTipStatus(
        err && err.message === 'rate' ? '你啱啱報咗好多項，請遲啲再試' : '送唔到，請檢查網絡再試一次',
        true
      );
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function initEventTips() {
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-tip]')) openTipModal('tip');
      const about = e.target.closest('[data-open-about]');
      if (about) openTipModal(about.dataset.openAbout || 'story');
      const aboutTab = e.target.closest('[data-about-tab]');
      if (aboutTab) {
        setAboutTab(aboutTab.dataset.aboutTab);
        if (aboutTab.dataset.aboutTab === 'tip') setTimeout(() => document.getElementById('tipTitle')?.focus(), 50);
      }
    });
    document.getElementById('closeTipBtn')?.addEventListener('click', closeTipModal);
    document.getElementById('cancelTipBtn')?.addEventListener('click', closeTipModal);
    const backdrop = document.getElementById('tipBackdrop');
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) closeTipModal();
    });
    document.getElementById('tipForm')?.addEventListener('submit', submitTip);
  }

  // --- Install as app (home-screen PWA) ---
  let installPromptEvent = null;
  let installTrackedThisSession = false;
  const INSTALL_BANNER_DISMISS_KEY = 'kidEventHk.installBannerDismissed.v1';
  const PWA_LAUNCH_SESSION_KEY = 'kidEventHk.pwaLaunchTracked.v1';
  const UA = navigator.userAgent || '';
  const IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const IS_ANDROID = /Android/i.test(UA);
  // Threads (Barcelona), Instagram, Facebook, LINE, WeChat and WhatsApp open links in their own browser, which cannot install apps.
  const IN_APP_NAME = /Barcelona|Threads/i.test(UA) ? 'Threads'
    : /Instagram/i.test(UA) ? 'Instagram'
    : /FBAN|FBAV|FB_IAB|FBIOS/i.test(UA) ? 'Facebook'
    : /\bLine\//i.test(UA) ? 'LINE'
    : /MicroMessenger/i.test(UA) ? 'WeChat'
    : /WhatsApp/i.test(UA) ? 'WhatsApp'
    : '';

  function getInstallPlatformTag() {
    if (IN_APP_NAME) return `inapp_${IN_APP_NAME.toLowerCase()}`;
    if (installPromptEvent) return IS_ANDROID ? 'android_native' : 'desktop_native';
    if (IS_IOS) return 'ios_safari';
    if (IS_ANDROID) return 'android_web';
    return 'desktop_web';
  }

  function buildExternalBrowserHref(extraParams = {}) {
    let urlObj;
    try {
      urlObj = new URL(window.location.href);
      if (!/^https?:$/.test(urlObj.protocol) || /^(localhost|127\.)/.test(urlObj.hostname)) {
        urlObj = new URL('https://gokids-hk.com/');
      }
    } catch (_) {
      urlObj = new URL('https://gokids-hk.com/');
    }
    if (landingSource && landingSource.source && !urlObj.searchParams.has('utm_source')) {
      urlObj.searchParams.set('utm_source', landingSource.source);
      if (landingSource.campaign && !urlObj.searchParams.has('utm_campaign')) {
        urlObj.searchParams.set('utm_campaign', landingSource.campaign);
      }
    }
    for (const [k, v] of Object.entries(extraParams || {})) {
      if (v != null && v !== '') urlObj.searchParams.set(k, String(v));
    }
    const fullUrl = urlObj.toString();
    const hostPath = `${urlObj.host}${urlObj.pathname}${urlObj.search}${urlObj.hash}`;
    const intentUrl = `intent://${hostPath}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(fullUrl)};end`;
    return { fullUrl, intentUrl };
  }

  function renderInAppHintBox(source = 'auth') {
    const appLabel = IN_APP_NAME || 'App';
    const { intentUrl } = buildExternalBrowserHref(source === 'install' ? { install: '1' } : {});
    if (IS_ANDROID) {
      return `
        <div class="inapp-hint-box" role="note">
          <p class="inapp-hint-title">用 Safari／Chrome 開先可以裝落主畫面同登入</p>
          <p class="inapp-hint-desc">${esc(appLabel)} 內置瀏覽器唔支援裝 App 或 Google 登入。撳下面一鍵轉去 Chrome：</p>
          <div class="inapp-hint-actions">
            <a class="btn btn-sm btn-primary" href="${esc(intentUrl)}" data-inapp-open-browser="${esc(source)}">用 Chrome 打開</a>
            <button type="button" class="btn btn-sm btn-outline" data-inapp-copy="${esc(source)}">複製網址</button>
          </div>
        </div>`;
    }
    return `
      <div class="inapp-hint-box" role="note">
        <p class="inapp-hint-title">用 Safari／Chrome 開先可以裝落主畫面同登入</p>
        <p class="inapp-hint-desc">${esc(appLabel)} 內置瀏覽器唔支援裝 App 或 Google 登入：請撳右上角「⋯」→ 揀「在瀏覽器中開啟」／「喺 Safari 開啟」。</p>
        <div class="inapp-hint-actions">
          <button type="button" class="btn btn-sm btn-primary" data-inapp-open-browser="${esc(source)}" data-inapp-copy="${esc(source)}">複製連結去 Safari 開</button>
        </div>
      </div>`;
  }

  function isDesktopBrowser() {
    return !IS_IOS && !IS_ANDROID && !IN_APP_NAME && !isInAppBrowser();
  }

  function isRunningAsApp() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  function recordInstallConversion(via) {
    if (installTrackedThisSession) return;
    installTrackedThisSession = true;
    trackView('install', `${via || 'prompt'}:${getInstallPlatformTag()}`);
  }

  function isInstallBannerDismissed() {
    try {
      const ts = Number(localStorage.getItem(INSTALL_BANNER_DISMISS_KEY) || 0);
      return Boolean(ts && Date.now() - ts < 7 * 86400000);
    } catch (_) {
      return false;
    }
  }

  function hideInstallBanner() {
    const bar = document.getElementById('installBanner');
    if (bar) bar.hidden = true;
  }

  function dismissInstallBanner() {
    clearTimeout(initInstallApp._desktopBarTimer);
    clearTimeout(initInstallApp._afterAuthTimer);
    pendingAfterAuthBanner = false;
    hideInstallBanner();
    try {
      localStorage.setItem(INSTALL_BANNER_DISMISS_KEY, String(Date.now()));
    } catch (_) {}
    trackFunnel('install_bar_dismiss', getInstallPlatformTag());
  }

  function updateInstallBannerCopy(reason) {
    const bar = document.getElementById('installBanner');
    const titleEl = document.getElementById('installBannerTitle');
    const subEl = document.getElementById('installBannerSub');
    const btnEl = document.getElementById('installBannerBtn');
    if (!titleEl || !subEl || !btnEl) return;
    if (bar) {
      bar.setAttribute('aria-label', isDesktopBrowser() ? '下載 GO KIDS HK 電腦 App' : '安裝 GO KIDS HK 到手機主畫面');
    }
    if (IN_APP_NAME) {
      titleEl.textContent = '轉用 Safari／Chrome 開啟';
      subEl.textContent = reason === 'after_save'
        ? `已暫存喺 ${IN_APP_NAME}；轉去 ${IS_IOS ? 'Safari' : 'Chrome'} 先留得住收藏同裝 App`
        : `${IN_APP_NAME} 內置瀏覽器裝唔到 App 亦登入唔到`;
      btnEl.textContent = '用瀏覽器開';
      return;
    }
    if (isDesktopBrowser()) {
      if (reason === 'after_auth') {
        titleEl.textContent = '安裝電腦 App';
        subEl.textContent = '已登入會員・獨立桌面視窗同步手機行程';
        btnEl.textContent = installPromptEvent ? '立即下載' : '睇下載方法';
        return;
      }
      titleEl.textContent = '下載電腦 App';
      subEl.textContent = '免費獨立視窗・登入會員即可同手機同步行程';
      btnEl.textContent = installPromptEvent ? '立即下載' : '睇下載方法';
      return;
    }
    if (reason === 'after_auth') {
      titleEl.textContent = '加到主畫面';
      subEl.textContent = '已登入會員・隨時一撳睇你嘅同步行程';
      btnEl.textContent = installPromptEvent ? '立即安裝' : '教學安裝';
      return;
    }
    if (reason === 'after_save') {
      titleEl.textContent = '加到主畫面';
      subEl.textContent = installPromptEvent
        ? '一撳即裝・免 App Store 隨時打開行程'
        : '加到主畫面，下次一撳即睇收藏活動';
      btnEl.textContent = installPromptEvent ? '立即安裝' : '教學安裝';
      return;
    }
    if (installPromptEvent) {
      titleEl.textContent = '加到主畫面';
      subEl.textContent = '免費免 App Store・每日更新親子活動';
      btnEl.textContent = '立即安裝';
    } else if (IS_IOS) {
      titleEl.textContent = '加到主畫面';
      subEl.textContent = '免費 Web App・全螢幕隨時睇週末活動';
      btnEl.textContent = '教學安裝';
    } else {
      titleEl.textContent = '加到主畫面';
      subEl.textContent = '免費免 App Store・每日更新親子活動';
      btnEl.textContent = '立即安裝';
    }
  }

  let installBannerTrackedThisSession = false;
  let installPopupShownThisSession = false;
  let installPopupDeferred = false;
  let installModalAutoOpened = false;
  let lastInstallBannerReason = '';
  let pendingAfterAuthBanner = false;
  let inappHintTrackedReasons = new Set();

  function flushPendingAfterAuthBanner() {
    if (!pendingAfterAuthBanner || !state.user || isRunningAsApp() || installTrackedThisSession) {
      pendingAfterAuthBanner = false;
      return;
    }
    if (hasBlockingOverlayOpen()) return;
    pendingAfterAuthBanner = false;
    maybeShowInstallBanner('after_auth');
  }
  function trackInAppHintOnce(trigger) {
    if (!IN_APP_NAME && !isInAppBrowser()) return;
    const key = trigger || 'bar';
    if (inappHintTrackedReasons.has(key)) return;
    inappHintTrackedReasons.add(key);
    trackFunnel('inapp_hint_show', `${key}:${getInstallPlatformTag()}`);
  }
  function hasBlockingOverlayOpen() {
    const ids = ['authBackdrop', 'addEventBackdrop', 'scheduleBackdrop', 'installBackdrop', 'miniCalBackdrop', 'photoLightbox', 'tipBackdrop'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && !el.hidden) return true;
    }
    if (state.activeEventId || state.activePlaceId || state.daySheet) return true;
    return false;
  }
  // Option 1 (Gilbert 2026-12-24): SEO-safe post-interaction install popup (after detail / after save / after 8s).
  // Never shown if already running as PWA or dismissed within 7 days.
  function maybeShowInstallPopup(reason) {
    if (installPopupShownThisSession || isRunningAsApp() || isInstallBannerDismissed()) return false;
    const isMobileDevice = IS_IOS || IS_ANDROID || Boolean(IN_APP_NAME);
    if (!isMobileDevice && !installPromptEvent) return false;
    if (hasBlockingOverlayOpen()) {
      if (reason === 'after_8s') installPopupDeferred = true;
      return false;
    }
    installPopupShownThisSession = true;
    installPopupDeferred = false;
    installModalAutoOpened = true;
    openInstallModal(reason || 'popup', { isAutoPopup: true });
    trackFunnel('install_popup_show', `${reason || 'popup'}:${getInstallPlatformTag()}`);
    return true;
  }
  function maybeShowInstallBanner(reason) {
    const bar = document.getElementById('installBanner');
    if (!bar || isRunningAsApp() || installTrackedThisSession || isInstallBannerDismissed()) return;
    if (reason === 'desktop_ready' && !bar.hidden) return;
    // Do not overlap with syncNudge or open modals.
    const syncNudge = document.getElementById('syncNudge');
    if (syncNudge && !syncNudge.hidden) return;
    const installModal = document.getElementById('installBackdrop');
    if (installModal && !installModal.hidden) return;
    const isMobileDevice = IS_IOS || IS_ANDROID || Boolean(IN_APP_NAME);
    if (!isMobileDevice && !installPromptEvent && reason !== 'after_auth') return;
    clearTimeout(initInstallApp._desktopBarTimer);
    lastInstallBannerReason = reason || 'landing';
    updateInstallBannerCopy(reason);
    const wasHidden = bar.hidden;
    bar.hidden = false;
    if (wasHidden && !installBannerTrackedThisSession) {
      installBannerTrackedThisSession = true;
      trackFunnel('install_bar_show', `${reason || 'landing'}:${getInstallPlatformTag()}`);
    }
    if (IN_APP_NAME || isInAppBrowser()) {
      trackInAppHintOnce(reason || 'landing');
    }
  }

  function updateInstallButton() {
    const btn = document.getElementById('installAppBtn');
    const running = isRunningAsApp();
    if (btn) {
      btn.hidden = running;
      const labelEl = btn.querySelector('span');
      if (isDesktopBrowser()) {
        if (labelEl) labelEl.textContent = '下載電腦 App';
        btn.setAttribute('aria-label', '下載 GO KIDS HK 電腦 App');
        btn.setAttribute('title', '安裝電腦版桌面 App');
      } else {
        if (labelEl) labelEl.textContent = '加到主畫面';
        btn.setAttribute('aria-label', '加 GO KIDS HK 到手機主畫面');
        btn.setAttribute('title', '加到主畫面');
      }
    }
    if (running) hideInstallBanner();
  }

  function installSteps(steps) {
    return `<ol class="install-steps">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>`;
  }

  // Picture guide for iPhone Safari: small drawings of each screen with the button to tap ringed.
  const IOS_SHARE_PATH = '<path d="M12 3v12"></path><path d="m8 7 4-4 4 4"></path><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"></path>';
  const IOS_ADD_PATH = '<rect x="4" y="4" width="16" height="16" rx="3"></rect><path d="M12 8v8M8 12h8"></path>';

  function iosFigure(label, inner, height) {
    return `<svg class="ig" viewBox="0 0 280 ${height}" role="img" aria-label="${esc(label)}"><rect class="ig-screen" x="1" y="1" width="278" height="${height - 2}" rx="12"></rect>${inner}</svg>`;
  }

  function iosIcon(path, x, y, cls) {
    return `<g class="${cls}" transform="translate(${x} ${y}) scale(0.75)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</g>`;
  }

  function iosGuideSteps() {
    const bar = iosFigure(
      'Safari 底部工具列，最右邊係「⋯」掣',
      `<rect class="ig-bar" x="12" y="16" width="256" height="40" rx="20"></rect>
       <path class="ig-line" d="M36 28l-8 8 8 8"></path>
       <rect class="ig-pill" x="52" y="24" width="158" height="24" rx="12"></rect>
       <text class="ig-text" x="131" y="40" text-anchor="middle">gokids-hk.com</text>
       <circle class="ig-hl" cx="240" cy="36" r="16"></circle>
       <circle class="ig-dot" cx="233" cy="36" r="2"></circle><circle class="ig-dot" cx="240" cy="36" r="2"></circle><circle class="ig-dot" cx="247" cy="36" r="2"></circle>`,
      72
    );
    const menu = iosFigure(
      '撳「⋯」之後彈出嘅選單，揀「分享」',
      `<rect class="ig-row" x="16" y="12" width="248" height="30" rx="8"></rect>
       <text class="ig-text" x="52" y="32">加入書籤</text>
       <rect class="ig-hl" x="16" y="46" width="248" height="30" rx="8"></rect>
       ${iosIcon(IOS_SHARE_PATH, 25, 51, 'ig-hl-icon')}
       <text class="ig-hl-text" x="52" y="66">分享</text>
       <rect class="ig-row" x="16" y="80" width="248" height="30" rx="8"></rect>
       <text class="ig-text" x="52" y="100">新增分頁</text>`,
      122
    );
    const sheet = iosFigure(
      '分享選單向上碌，揀「加入主畫面」',
      `<rect class="ig-row" x="16" y="12" width="248" height="30" rx="8"></rect>
       <text class="ig-text" x="52" y="32">拷貝</text>
       <rect class="ig-row" x="16" y="46" width="248" height="30" rx="8"></rect>
       <text class="ig-text" x="52" y="66">加入閱讀列表</text>
       <rect class="ig-hl" x="16" y="80" width="248" height="30" rx="8"></rect>
       ${iosIcon(IOS_ADD_PATH, 25, 86, 'ig-hl-icon')}
       <text class="ig-hl-text" x="52" y="100">加入主畫面</text>`,
      122
    );
    const confirm = iosFigure(
      '「加入主畫面」畫面右上角嘅「新增」',
      `<text class="ig-text" x="20" y="34">取消</text>
       <text class="ig-title" x="140" y="34" text-anchor="middle">加入主畫面</text>
       <rect class="ig-hl" x="214" y="16" width="52" height="28" rx="14"></rect>
       <text class="ig-hl-text" x="240" y="35" text-anchor="middle">新增</text>
       <rect class="ig-app" x="20" y="56" width="36" height="36" rx="9"></rect>
       <text class="ig-text" x="68" y="79">GO KIDS HK</text>`,
      104
    );
    return `<ol class="install-steps install-steps-pics">
      <li><span>撳 Safari 底部最右邊嘅「⋯」</span>${bar}<span class="field-hint">舊版 iPhone 底部中間有「分享」掣，直接撳佢，跳去第 3 步。</span></li>
      <li><span>揀「分享」</span>${menu}</li>
      <li><span>向上碌，揀「加入主畫面」（見唔到就撳「查看更多」）</span>${sheet}</li>
      <li><span>撳右上角「新增」，主畫面就有 GO KIDS HK</span>${confirm}</li>
    </ol>`;
  }

  function renderInstallModalBody(opts = {}) {
    const body = document.getElementById('installModalBody');
    if (!body) return;
    const desktop = isDesktopBrowser();
    const copyBtn = '<button type="button" class="btn btn-outline" data-install-copy>複製網址</button>';
    const heroHtml = desktop
      ? `<div class="install-popup-hero">
           <img src="./icon-192.png?v=3" alt="GO KIDS HK" width="52" height="52" class="install-popup-icon">
           <div class="install-popup-copy">
             <strong>下載 GO KIDS HK 電腦 App</strong>
             <span>獨立桌面視窗打開・免費免註冊試用・登入會員即同步手機行程</span>
           </div>
         </div>`
      : opts.isAutoPopup
        ? `<div class="install-popup-hero">
             <img src="./icon-192.png?v=3" alt="GO KIDS HK" width="52" height="52" class="install-popup-icon">
             <div class="install-popup-copy">
               <strong>裝落手機主畫面，週末一撳即搵活動</strong>
               <span>免費免 App Store・每日更新全港親子好去處</span>
             </div>
           </div>`
        : '';
    const dismissBtn = opts.isAutoPopup
      ? '<button type="button" class="text-btn install-popup-later" data-install-dismiss>遲啲先（7 日內唔再提示）</button>'
      : '';
    const memberBridgeHtml = !state.user
      ? `<div class="install-member-bridge">
           <span>想電腦同手機同步收藏同「我的行程」？</span>
           <button type="button" class="text-btn" data-install-open-auth>免費登入會員</button>
         </div>`
      : '';
    let html = '';
    if (installPromptEvent) {
      html = `
        ${heroHtml || '<p class="modal-desc">裝落手機主畫面，一撳就開，全螢幕用，唔使再搵網址。</p>'}
        <button type="button" class="btn btn-primary install-popup-cta" data-install-now>${desktop ? '立即下載電腦 App（免費）' : '立即加到主畫面'}</button>
        ${memberBridgeHtml}
        ${dismissBtn}`;
    } else if (IN_APP_NAME && IS_ANDROID) {
      const { intentUrl } = buildExternalBrowserHref({ install: '1' });
      html = `
        ${heroHtml}
        <p class="modal-desc">${IN_APP_NAME} 內置瀏覽器加唔到主畫面亦唔支援 Google 登入。撳下面個掣用 Chrome 打開，再撳一次「加到主畫面」就得。</p>
        <a class="btn btn-primary install-popup-cta" href="${esc(intentUrl)}" data-inapp-open-browser="install_modal">用 Chrome 打開</a>
        <button type="button" class="btn btn-outline" data-inapp-copy="install_modal">複製網址</button>
        ${dismissBtn}`;
    } else if (IN_APP_NAME && IS_IOS) {
      html = `
        ${heroHtml}
        <p class="modal-desc">${IN_APP_NAME} 內置瀏覽器加唔到主畫面亦唔支援 Google 登入，要先轉去 Safari：</p>
        ${installSteps(['撳右上角「⋯」', '揀「在瀏覽器中開啟」或「喺 Safari 開啟」', '去到 Safari 再撳一次「加到主畫面」，跟住圖解做'])}
        <button type="button" class="btn btn-primary install-popup-cta" data-inapp-open-browser="install_modal" data-inapp-copy="install_modal">複製連結去 Safari 開</button>
        ${dismissBtn}`;
    } else if (IS_IOS) {
      // iOS 26 Safari tucks 分享 inside the ⋯ button; older Safari shows it in the bottom bar; Chrome, Edge
      // and Firefox on iPhone put it beside the address bar.
      const key = (inner, label) => `<span class="ios-key"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>${label ? `<span>${label}</span>` : ''}</span>`;
      const shareKey = key('<path d="M12 3v12"></path><path d="m8 7 4-4 4 4"></path><path d="M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"></path>', '分享');
      const moreKey = key('<circle cx="6" cy="12" r="1"></circle><circle cx="12" cy="12" r="1"></circle><circle cx="18" cy="12" r="1"></circle>', '');
      const addKey = key('<rect x="4" y="4" width="16" height="16" rx="3"></rect><path d="M12 8v8M8 12h8"></path>', '加入主畫面');
      const otherBrowser = /CriOS|EdgiOS|FxiOS/i.test(UA);
      html = otherBrowser
        ? `
        ${heroHtml}
        <p class="modal-desc">iPhone 三步裝好：</p>
        ${installSteps([`撳網址列右邊嘅 ${shareKey} 掣（喺頂部或者底部）`, `向上碌，揀 ${addKey}（見唔到就撳「查看更多」或「編輯動作」）`, '撳右上角「新增」，主畫面就有 GO KIDS HK'])}
        <p class="field-hint">搵唔到嘅話，用 Safari 開 gokids-hk.com 再撳「加到主畫面」。</p>
        ${copyBtn}
        ${memberBridgeHtml}
        ${dismissBtn}`
        : `
        ${heroHtml}
        <p class="modal-desc">iPhone Safari 四步裝好，跟住圖撳：</p>
        ${iosGuideSteps()}
        <p class="field-hint">底部條工具列唔見咗？輕輕向下碌一下或者撳一下網址，工具列就會出返嚟。</p>
        ${memberBridgeHtml}
        ${dismissBtn}`;
    } else if (IS_ANDROID) {
      html = `
        ${heroHtml}
        <p class="modal-desc">用 Chrome 裝：</p>
        ${installSteps(['撳右上角「⋮」選單', '揀「安裝應用程式」或「加到主畫面」', '撳「安裝」，主畫面就有 GO KIDS HK'])}
        ${copyBtn}
        ${memberBridgeHtml}
        ${dismissBtn}`;
    } else {
      html = `
        ${heroHtml}
        <p class="modal-desc">按瀏覽器裝成桌面獨立 App（建議用 Chrome／Edge／Mac Safari）：</p>
        ${installSteps([
          '<strong>Chrome／Edge：</strong>撳瀏覽器網址列最右邊嘅「安裝」圖示，或者右上角選單揀「安裝 GO KIDS HK」',
          '<strong>Mac Safari：</strong>頂部選單撳「檔案」→「加入 Dock」'
        ])}
        <p class="field-hint">裝好之後喺桌面／工作列一撳就開，登入會員即同步手機收藏同「我的行程」。</p>
        ${copyBtn}
        ${memberBridgeHtml}
        ${dismissBtn}`;
    }
    body.innerHTML = html;
  }

  let lastFocusedBeforeInstall = null;
  function openInstallModal(source, opts = {}) {
    clearTimeout(initInstallApp._desktopBarTimer);
    if (!lastFocusedBeforeInstall && document.activeElement instanceof HTMLElement) {
      lastFocusedBeforeInstall = document.activeElement;
    }
    const titleEl = document.getElementById('installModalTitle');
    if (titleEl) {
      titleEl.textContent = isDesktopBrowser() ? '下載 GO KIDS HK 電腦 App' : '加 GO KIDS HK 到手機主畫面';
    }
    renderInstallModalBody(opts);
    hideInstallBanner();
    const b = document.getElementById('installBackdrop');
    if (b) {
      b.hidden = false;
      setTimeout(() => {
        (b.querySelector('[data-install-now], #closeInstallBtn'))?.focus({ preventScroll: true });
      }, 0);
    }
    if (!(opts && opts.isAutoPopup) || humanOpenSent) {
      trackFunnel('install_modal', `${source || 'topbar'}:${getInstallPlatformTag()}`);
    }
    if (IN_APP_NAME || isInAppBrowser()) {
      trackInAppHintOnce(source || 'install_modal');
    }
  }

  function closeInstallModal(opts = {}) {
    const b = document.getElementById('installBackdrop');
    if (!b || b.hidden) return false;
    b.hidden = true;
    if (installModalAutoOpened && !opts.installed && !opts.skipDismissRecord) {
      installModalAutoOpened = false;
      try {
        localStorage.setItem(INSTALL_BANNER_DISMISS_KEY, String(Date.now()));
      } catch (_) {}
      trackFunnel('install_popup_dismiss', getInstallPlatformTag());
    } else if (opts.skipDismissRecord) {
      installModalAutoOpened = false;
    }
    if (!opts.skipFocusRestore && lastFocusedBeforeInstall && document.body.contains(lastFocusedBeforeInstall)) {
      lastFocusedBeforeInstall.focus({ preventScroll: true });
    }
    lastFocusedBeforeInstall = null;
    return true;
  }

  async function runInstallPrompt(source) {
    const ev = installPromptEvent;
    if (!ev) return;
    clearTimeout(initInstallApp._desktopBarTimer);
    installPromptEvent = null;
    ev.prompt();
    try {
      const choice = await ev.userChoice;
      if (choice && choice.outcome === 'accepted') {
        closeInstallModal({ installed: true });
        hideInstallBanner();
        showToast(isDesktopBrowser() ? '已安裝 GO KIDS HK 電腦 App，可喺桌面直接打開' : '裝好喇，喺主畫面搵 GO KIDS HK');
        recordInstallConversion(source || 'prompt');
      } else {
        renderInstallModalBody({ isAutoPopup: installModalAutoOpened });
      }
    } catch (_) {}
  }

  function initInstallApp() {
    updateInstallButton();
    if (isRunningAsApp()) {
      try {
        if (!sessionStorage.getItem(PWA_LAUNCH_SESSION_KEY)) {
          sessionStorage.setItem(PWA_LAUNCH_SESSION_KEY, '1');
          trackView('pwa_launch', IS_IOS ? 'ios' : IS_ANDROID ? 'android' : 'desktop');
        }
      } catch (_) {}
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      installPromptEvent = e;
      updateInstallButton();
      const b = document.getElementById('installBackdrop');
      if (b && !b.hidden) renderInstallModalBody({ isAutoPopup: installModalAutoOpened });
      const bar = document.getElementById('installBanner');
      if (bar && !bar.hidden) {
        updateInstallBannerCopy(lastInstallBannerReason || 'native_ready');
      } else if (isDesktopBrowser() && !isRunningAsApp() && !installTrackedThisSession && !isInstallBannerDismissed()) {
        clearTimeout(initInstallApp._desktopBarTimer);
        initInstallApp._desktopBarTimer = setTimeout(() => {
          if (document.visibilityState === 'visible' && !hasBlockingOverlayOpen()) {
            maybeShowInstallBanner('desktop_ready');
          }
        }, 6000);
      }
    });
    window.addEventListener('appinstalled', () => {
      clearTimeout(initInstallApp._desktopBarTimer);
      clearTimeout(initInstallApp._afterAuthTimer);
      pendingAfterAuthBanner = false;
      installPromptEvent = null;
      updateInstallButton();
      hideInstallBanner();
      recordInstallConversion('appinstalled');
    });
    document.getElementById('installAppBtn')?.addEventListener('click', () => {
      if (installPromptEvent) runInstallPrompt('topbar');
      else openInstallModal('topbar');
    });
    document.getElementById('installBannerBtn')?.addEventListener('click', () => {
      trackFunnel('install_bar_click', getInstallPlatformTag());
      if (IN_APP_NAME) {
        trackFunnel('inapp_open_browser', `bar:${getInstallPlatformTag()}`);
        if (IS_ANDROID) {
          window.location.href = buildExternalBrowserHref({ install: '1' }).intentUrl;
          return;
        }
        openInstallModal('bar');
        return;
      }
      if (installPromptEvent) runInstallPrompt('bar');
      else openInstallModal('bar');
    });
    document.addEventListener('click', async (e) => {
      const openEl = e.target.closest('[data-inapp-open-browser]');
      if (openEl) {
        const src = openEl.getAttribute('data-inapp-open-browser') || 'hint';
        trackFunnel('inapp_open_browser', `${src}:${getInstallPlatformTag()}`);
      }
      const copyEl = e.target.closest('[data-inapp-copy]');
      if (copyEl) {
        const targetUrl = buildExternalBrowserHref().fullUrl;
        try {
          await navigator.clipboard.writeText(targetUrl);
          showToast('已複製網址，去 Safari／Chrome 貼上打開');
        } catch (_) {
          showToast('網址：gokids-hk.com');
        }
      }
    });
    document.getElementById('installBannerClose')?.addEventListener('click', dismissInstallBanner);
    document.getElementById('closeInstallBtn')?.addEventListener('click', closeInstallModal);
    const backdrop = document.getElementById('installBackdrop');
    backdrop?.addEventListener('click', async (e) => {
      if (e.target === backdrop) {
        closeInstallModal();
        return;
      }
      if (e.target.closest('[data-install-dismiss]')) {
        closeInstallModal();
        return;
      }
      if (e.target.closest('[data-install-now]')) {
        trackFunnel('install_popup_click', getInstallPlatformTag());
        runInstallPrompt('modal');
        return;
      }
      if (e.target.closest('[data-install-open-auth]')) {
        closeInstallModal({ skipDismissRecord: true, skipFocusRestore: true });
        openAuthModal('menu');
        return;
      }
      if (e.target.closest('[data-install-copy]')) {
        try {
          await navigator.clipboard.writeText('https://gokids-hk.com/');
          showToast('已複製網址，去 Chrome／Safari 貼上打開');
        } catch (_) {
          showToast('網址：gokids-hk.com');
        }
      }
    });
    // Arrived from the "open in Chrome" link or SEO install strip: open guide / prompt directly.
    let explicitInstallParam = false;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('install') === '1' && !isRunningAsApp()) {
        explicitInstallParam = true;
        const fromSrc = url.searchParams.get('from') || 'link';
        url.searchParams.delete('install');
        url.searchParams.delete('from');
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
        trackFunnel('install_entry', `${fromSrc}:${getInstallPlatformTag()}`);
        setTimeout(() => {
          if (document.visibilityState === 'visible') openInstallModal(fromSrc, { isAutoPopup: true });
        }, 900);
      }
    } catch (_) {}
    // Option 1 (SEO-safe post-interaction popup): keep initial screen clean; pop once after 8s if no overlay is open,
    // or right after closing the first event detail / saving first event (7-day cooldown).
    if (!explicitInstallParam && !isRunningAsApp() && !isInstallBannerDismissed() && (IS_IOS || IS_ANDROID || IN_APP_NAME)) {
      initInstallApp._barTimer = setTimeout(() => {
        if (document.visibilityState === 'visible') maybeShowInstallPopup('after_8s');
      }, 8000);
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  // --- Origin & Distance Calculations ---
  function getActiveOrigin() {
    // The start-point picker was removed; navigation hands the destination to Google Maps,
    // where people choose driving or public transport themselves.
    return { key: 'none', label: '全港', query: '', lat: null, lng: null };
  }

  function inferOriginCoords(text) {
    if (!text) return null;
    for (const [k, v] of Object.entries(ORIGINS)) {
      if (k === 'custom' || k === 'none') continue;
      const parts = v.label.split('／');
      if (parts.some((p) => text.includes(p))) return v;
    }
    return null;
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function getEventDistanceKm(ev) {
    const origin = getActiveOrigin();
    if (origin.lat == null || origin.lng == null || ev.lat == null || ev.lng == null) {
      return null;
    }
    return haversineKm(origin.lat, origin.lng, ev.lat, ev.lng);
  }

  function formatDistanceLabel(ev) {
    const km = getEventDistanceKm(ev);
    if (km == null) return '';
    if (km <= 2.2) return '同區';
    return `約 ${km.toFixed(1)} km`;
  }

  function isNearActiveOrigin(ev) {
    if (state.originKey === 'none') return true;
    const km = getEventDistanceKm(ev);
    if (km != null) return km <= 7.0;
    const origin = getActiveOrigin();
    if (origin.label && (ev.location || '').includes(origin.label)) return true;
    return false;
  }

  function googleMapsUrl(ev) {
    // Destination only: Google Maps opens on the user's location and lets them pick drive or transit.
    const dest = `${ev.location || ev.title} 香港`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  }

  function getRouteLabel() {
    return '路線導航';
  }

  // --- Supabase Client & Sync ---
  let authReady = false;
  let historyGuardReady = false;
  let ignorePopCount = 0;
  let histIdx = 0;
  let lastExitPromptAt = 0;

  function hasPendingAuthCallbackInUrl() {
    const h = window.location.hash || '';
    const s = window.location.search || '';
    return (
      /(?:^|[#&])(access_token|refresh_token|error_description|type)=/i.test(h) ||
      /(?:^|[?&])(code|token_hash)=/i.test(s)
    );
  }

  function initAppHistoryGuard() {
    if (historyGuardReady || window.location.protocol === 'file:') return;
    if (!authReady && hasPendingAuthCallbackInUrl()) return;
    historyGuardReady = true;
    const kept = window.history.state;
    if (kept && kept.gokids && !kept.rootGuard) { histIdx = kept.idx || 1; return; }
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    try {
      window.history.replaceState({ gokids: true, rootGuard: true, view: 'calendar', idx: 0 }, '', currentUrl);
      histIdx = 1;
      window.history.pushState({ gokids: true, layer: 'view', view: state.view, idx: 1 }, '', currentUrl);
    } catch (_) {}
  }

  function pushAppHistory(layer, extra = {}) {
    if (window.location.protocol === 'file:') return;
    if (!authReady && hasPendingAuthCallbackInUrl()) return;
    if (!historyGuardReady) initAppHistoryGuard();
    try {
      const nextUrl = `${window.location.pathname}${window.location.search}`;
      histIdx += 1;
      window.history.pushState({ gokids: true, layer, view: state.view, idx: histIdx, ...extra }, '', nextUrl);
    } catch (_) {}
  }

  function popAppHistoryLayer(layer) {
    if (window.location.protocol === 'file:') return;
    const st = window.history.state;
    if (st && st.gokids && st.layer === layer) {
      ignorePopCount += 1;
      window.history.back();
    }
  }

  // Auth lock that only queues work inside this tab. The default navigator.locks one is shared with every
  // GO KIDS tab and the installed app; when Android freezes a background tab mid-refresh it never lets go,
  // and then this tab cannot read its session (looks signed out) or sign out.
  const tabAuthLocks = {};
  function tabAuthLock(name, _timeout, fn) {
    const prev = tabAuthLocks[name] || Promise.resolve();
    const run = prev.catch(() => {}).then(() => fn());
    tabAuthLocks[name] = run.catch(() => {});
    return run;
  }

  function initSupabaseClient() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.localStorage,
          lock: tabAuthLock
        }
      });
    }
  }

  async function pullDatasetFromSupabase() {
    if (!sbClient) return;
    try {
      const { data, error } = await sbClient
        .from('kid_events_dataset')
        .select('meta, events, synced_at')
        .eq('id', 'main')
        .maybeSingle();

      if (error || !data || !Array.isArray(data.events) || data.events.length === 0) return;

      const cloudTime = data.synced_at ? new Date(data.synced_at).getTime() : 0;
      const localTime =
        state.dataset && state.dataset.meta && state.dataset.meta.syncedAt
          ? new Date(state.dataset.meta.syncedAt).getTime()
          : 0;

      // Use cloud dataset whenever it is newer or equal (or local has no events)
      if (state.datasetSource !== 'imported' && (cloudTime >= localTime || !state.dataset || !state.dataset.events.length)) {
        state.dataset = {
          meta: { ...(data.meta || {}), syncedAt: data.synced_at },
          events: data.events
        };
        state.datasetSource = 'supabase';
        renderAll();
      }
    } catch (_) {
      // Keep local fallback silently
    }
  }

  async function pushDatasetToSupabase(dataset) {
    if (!sbClient || !state.user) return false;
    try {
      const { error } = await sbClient.from('kid_events_dataset').upsert({
        id: 'main',
        meta: dataset.meta || {},
        events: dataset.events || [],
        synced_at: new Date().toISOString(),
        updated_by: state.user.email || 'web'
      });
      if (error) throw error;
      state.datasetSource = 'supabase';
      return true;
    } catch (_) {
      return false;
    }
  }

  async function pullUserStateFromSupabase() {
    if (!sbClient || !state.user) return;
    state.syncState = 'syncing';
    renderSyncUi();
    try {
      const { data, error } = await sbClient
        .from('kid_user_state')
        .select('*')
        .eq('user_id', state.user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        if (data.origin_key && ORIGINS[data.origin_key]) {
          state.originKey = data.origin_key;
          state.originCustom = data.origin_custom || '';
          saveOriginLocal();
        }
        // Merge plans by eventId+date
        const planMap = new Map();
        for (const p of [...(data.plans || []), ...state.plans]) {
          planMap.set(`${p.eventId}::${p.date}`, p);
        }
        state.plans = Array.from(planMap.values()).sort((a, b) => a.date.localeCompare(b.date));
        savePlansLocal();

        // Union saved IDs, then re-apply taps the cloud has not received yet.
        const cloudSaved = new Set(Array.isArray(data.saved_ids) ? data.saved_ids : []);
        const mergedSaved = new Set([...cloudSaved, ...Array.from(state.savedIds)]);
        for (const [id, added] of pendingSaveEdits) {
          if (added) mergedSaved.add(id);
          else mergedSaved.delete(id);
        }
        state.savedIds = mergedSaved;
        saveBookmarksLocal();
        const mergedHidden = new Set(Array.isArray(data.hidden_ids) ? data.hidden_ids : []);
        for (const [id, hidden] of pendingHideEdits) {
          if (hidden) mergedHidden.add(id);
          else mergedHidden.delete(id);
        }
        state.hiddenIds = mergedHidden;
        saveHiddenLocal();
        const hasLocalOnlySaves = Array.from(mergedSaved).some((id) => !cloudSaved.has(id));
        if (hasLocalOnlySaves || pendingSaveEdits.size || pendingHideEdits.size) scheduleCloudSave();

        // Merge custom events by id
        const customMap = new Map();
        for (const ev of [...(data.custom_events || []), ...state.customEvents]) {
          customMap.set(ev.id, ev);
        }
        state.customEvents = Array.from(customMap.values());
        saveCustomEventsLocal();
      } else {
        // First time signing in -> push local state to cloud
        await pushUserStateNow();
      }
      state.syncState = 'synced';
      syncOriginInputs();
      renderAll();
    } catch (_) {
      state.syncState = 'error';
      renderSyncUi();
    }
  }

  async function pushUserStateNow() {
    if (!sbClient || !state.user) return;
    state.syncState = 'syncing';
    renderSyncUi();
    const sentEdits = new Map(pendingSaveEdits);
    const sentHideEdits = new Map(pendingHideEdits);
    try {
      const { error } = await sbClient.from('kid_user_state').upsert({
        user_id: state.user.id,
        origin_key: state.originKey,
        origin_custom: state.originCustom,
        plans: state.plans,
        saved_ids: Array.from(state.savedIds),
        hidden_ids: Array.from(state.hiddenIds),
        custom_events: state.customEvents,
        updated_at: new Date().toISOString()
      });
      if (error) throw error;
      for (const [id, added] of sentEdits) {
        if (pendingSaveEdits.get(id) === added) pendingSaveEdits.delete(id);
      }
      for (const [id, hidden] of sentHideEdits) {
        if (pendingHideEdits.get(id) === hidden) pendingHideEdits.delete(id);
      }
      persistPendingEdits();
      state.syncState = 'synced';
      pullFavoriteCountsFromSupabase();
    } catch (_) {
      state.syncState = 'error';
    }
    renderSyncUi();
  }

  async function pullFavoriteCountsFromSupabase() {
    if (!sbClient) return;
    try {
      const [fav, hid] = await Promise.all([
        sbClient.rpc('get_event_favorite_counts'),
        sbClient.rpc('get_event_hidden_counts')
      ]);
      if (!fav.error && Array.isArray(fav.data)) {
        const next = {};
        for (const row of fav.data) {
          if (row && row.event_id && !isPlacePlanId(row.event_id)) next[row.event_id] = Math.max(0, Number(row.fav_count) || 0);
        }
        state.favCounts = next;
      }
      if (!hid.error && Array.isArray(hid.data)) {
        const next = {};
        for (const row of hid.data) {
          if (row && row.event_id) next[row.event_id] = Math.max(0, Number(row.hidden_count) || 0);
        }
        state.hiddenCounts = next;
      }
      renderAll();
    } catch (_) {}
  }

  // Carousels push events many parents skipped towards the end: 2+ marks start counting,
  // more marks sit further back. Order is otherwise kept.
  const HIDDEN_DEMOTE_MIN = 2;
  function getHiddenPenalty(ev) {
    const n = Math.max(0, Number((state.hiddenCounts && state.hiddenCounts[ev.id]) || 0));
    return n >= HIDDEN_DEMOTE_MIN ? n : 0;
  }

  function demoteWidelyHidden(picks) {
    return picks
      .map((p, i) => ({ p, i, pen: getHiddenPenalty(p.ev) }))
      .sort((a, b) => a.pen - b.pen || a.i - b.i)
      .map((x) => x.p);
  }

  function getEventFavCount(eventId) {
    return Math.max(0, Number((state.favCounts && state.favCounts[eventId]) || 0));
  }

  function renderShareIconButton(ev) {
    return `<button type="button" class="icon-btn" data-share-event="${esc(ev.id)}" aria-label="分享 ${esc(ev.title)}" title="分享畀朋友">${ICONS.share}</button>`;
  }

  // 我不感興趣: signed-in parents can send an event away. It drops out of every rail and list,
  // and only comes back through the 我不感興趣 filter or a search.
  const pendingHideEdits = new Map();

  function isHiddenEvent(ev) {
    return Boolean(ev) && state.hiddenIds.has(ev.id);
  }

  function renderHideIconButton(ev) {
    const hidden = Boolean(state.user) && state.hiddenIds.has(ev.id);
    const label = !state.user ? '我不感興趣（會員功能，登入後可用）' : hidden ? '取消不感興趣' : '我不感興趣';
    return `<button type="button" class="icon-btn hide-btn" data-toggle-hide="${esc(ev.id)}" aria-label="${esc(label)}" aria-pressed="${hidden}" title="${esc(label)}">${ICONS.eyeOff}</button>`;
  }

  // Banner cards: a labelled button, so parents see the option (and the lock tells them it needs an account).
  function renderHideLabelButton(ev) {
    const hidden = Boolean(state.user) && state.hiddenIds.has(ev.id);
    const label = !state.user ? '我不感興趣（會員功能，登入後可用）' : hidden ? '取消不感興趣' : '我不感興趣';
    return `<button type="button" class="btn btn-sm btn-quiet hide-btn hide-label-btn" data-toggle-hide="${esc(ev.id)}" aria-label="${esc(label)}" aria-pressed="${hidden}" title="${esc(label)}">${ICONS.eyeOff}<span>${hidden ? '取消不感興趣' : '不感興趣'}</span>${ICONS.memberLock}</button>`;
  }

  function toggleHidden(eventId) {
    if (!state.user) {
      setPendingAuthAction({ type: 'hide', eventId });
      openAuthModal('hide');
      return;
    }
    if (state.hiddenIds.has(eventId)) {
      state.hiddenIds.delete(eventId);
      pendingHideEdits.set(eventId, false);
      showToast('已還原，會再喺活動同橫幅出現');
    } else {
      state.hiddenIds.add(eventId);
      pendingHideEdits.set(eventId, true);
      showToast('已移去「我不感興趣」，喺篩選或搜尋可以搵返');
    }
    saveHiddenLocal();
    scheduleCloudSave();
    renderAll();
  }

  function updateHiddenChip() {
    const chip = document.getElementById('chipHiddenBtn');
    if (!chip) return;
    const signedIn = Boolean(state.user);
    if (!signedIn && state.filter === 'hidden') state.filter = 'all';
    chip.hidden = false;
    const count = document.getElementById('chipHiddenCount');
    if (count) {
      count.textContent = String(state.hiddenIds.size);
      count.hidden = !signedIn;
    }
    chip.querySelector('.member-lock')?.remove();
    if (!signedIn) chip.insertAdjacentHTML('beforeend', ICONS.memberLock);
  }

  function renderSaveIconButton(ev) {
    const saved = state.savedIds.has(ev.id);
    const count = getEventFavCount(ev.id);
    const label = count > 0
      ? `${saved ? '取消收藏' : '收藏活動'}（已有 ${count} 人收藏）`
      : saved ? '取消收藏' : '收藏活動';
    return `<button type="button" class="icon-btn fav-btn${count > 0 ? ' has-count' : ''}" data-toggle-save="${esc(ev.id)}" aria-label="${esc(label)}" aria-pressed="${saved}" title="${esc(label)}">${ICONS.heart}${count > 0 ? `<span class="fav-count">${count}</span>` : ''}</button>`;
  }

  // Taps the cloud has not confirmed yet are kept on the phone, so a refresh or a failed save
  // cannot bring back an event the parent marked 不感興趣 (or drop a new heart).
  const PENDING_EDITS_KEY = 'kidEventHk.pendingEdits.v1';

  function persistPendingEdits() {
    try {
      if (!pendingSaveEdits.size && !pendingHideEdits.size) localStorage.removeItem(PENDING_EDITS_KEY);
      else localStorage.setItem(PENDING_EDITS_KEY, JSON.stringify({ save: [...pendingSaveEdits], hide: [...pendingHideEdits] }));
    } catch (_) {}
  }

  function loadPendingEdits() {
    try {
      const j = JSON.parse(localStorage.getItem(PENDING_EDITS_KEY) || '{}');
      (j.save || []).forEach(([id, v]) => pendingSaveEdits.set(id, Boolean(v)));
      (j.hide || []).forEach(([id, v]) => pendingHideEdits.set(id, Boolean(v)));
    } catch (_) {}
  }

  function scheduleCloudSave() {
    persistPendingEdits();
    if (!state.user) return;
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      pushUserStateNow();
    }, 500);
  }

  const PENDING_AUTH_KEY = 'kidEventHk.pendingAuthAction';

  function setPendingAuthAction(action) {
    state.pendingAuthAction = action || null;
    try {
      if (action) sessionStorage.setItem(PENDING_AUTH_KEY, JSON.stringify(action));
      else sessionStorage.removeItem(PENDING_AUTH_KEY);
    } catch (_) {}
  }

  function loadPendingAuthAction() {
    if (state.pendingAuthAction) return state.pendingAuthAction;
    try {
      const raw = sessionStorage.getItem(PENDING_AUTH_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  async function fetchAuthProviderSettings() {
    await loadOAuthAvailability();
  }

  let lastFocusedBeforeAuth = null;

  function openAuthModal(reason = '') {
    clearTimeout(maybeShowSyncNudge._t);
    hideSyncNudge();
    if (!lastFocusedBeforeAuth && document.activeElement instanceof HTMLElement) {
      lastFocusedBeforeAuth = document.activeElement;
    }
    state.authReason = reason;
    state.authNotice = null;
    if (!state.user) {
      trackFunnel('auth_prompt', reason || 'menu');
      if (IN_APP_NAME || isInAppBrowser()) {
        trackInAppHintOnce(`auth_${reason || 'menu'}`);
      }
      try {
        sessionStorage.setItem('kidEventHk.authStarted', reason || 'menu');
      } catch (_) {}
    }
    if (!state.user && reason) state.authMode = 'signup';
    if (state.user && state.mailPrefsFor !== state.user.id) loadMailPrefs();
    renderAuthModalBody();
    const b = document.getElementById('authBackdrop');
    if (b) {
      const wasHidden = b.hidden;
      b.hidden = false;
      if (wasHidden) pushAppHistory('auth');
      setTimeout(() => {
        (b.querySelector('#closeAuthBtn'))?.focus({ preventScroll: true });
      }, 0);
    }
  }

  function closeAuthModal(opts = {}) {
    const b = document.getElementById('authBackdrop');
    if (!b || b.hidden) return false;
    b.hidden = true;
    state.authNotice = null;
    if (opts.userDismiss && !state.user) {
      setPendingAuthAction(null);
    }
    if (!opts.fromPop) popAppHistoryLayer('auth');
    if (!opts.skipFocusRestore && lastFocusedBeforeAuth && document.body.contains(lastFocusedBeforeAuth)) {
      lastFocusedBeforeAuth.focus({ preventScroll: true });
    }
    lastFocusedBeforeAuth = null;
    return true;
  }

  async function ensureSignedInUser() {
    if (state.user) return state.user;
    if (!sbClient) return null;
    try {
      const { data } = await sbClient.auth.getSession();
      if (data && data.session && data.session.user) {
        state.user = data.session.user;
        try {
          sessionStorage.setItem('kidEventHk.sessionActive', '1');
        } catch (_) {}
        renderSyncUi();
        pullUserStateFromSupabase();
        return state.user;
      }
    } catch (_) {}
    return null;
  }

  async function openAddEventModal(prefill) {
    const pf = prefill && !(prefill instanceof Event) ? prefill : {};
    const user = await ensureSignedInUser();
    if (!user) {
      setPendingAuthAction({ type: 'addEvent' });
      openAuthModal('addEvent');
      return;
    }
    const dateInput = document.getElementById('customDate');
    if (dateInput) dateInput.value = pf.date || (state.view === 'plan' && state.planCalAnchor) || state.selectedDate;
    const startInput = document.getElementById('customTime');
    if (startInput) startInput.value = pf.time || '';
    const endInput = document.getElementById('customEndTime');
    if (endInput) endInput.value = pf.endTime || '';
    const addBackdrop = document.getElementById('addEventBackdrop');
    if (addBackdrop) {
      const wasHidden = addBackdrop.hidden;
      addBackdrop.hidden = false;
      if (wasHidden) pushAppHistory('addEvent');
    }
    document.getElementById('customTitle')?.focus();
  }

  function closeAddEventModal(opts = {}) {
    const addBackdrop = document.getElementById('addEventBackdrop');
    if (!addBackdrop || addBackdrop.hidden) return false;
    addBackdrop.hidden = true;
    if (!opts.fromPop) popAppHistoryLayer('addEvent');
    return true;
  }

  function replayPendingAuthAction() {
    const action = loadPendingAuthAction();
    if (!action || !state.user) return;
    setPendingAuthAction(null);
    if (action.type === 'save' && action.eventId) {
      if (!state.savedIds.has(action.eventId)) {
        state.savedIds.add(action.eventId);
        pendingSaveEdits.set(action.eventId, true);
        if (!isPlacePlanId(action.eventId)) {
          state.favCounts[action.eventId] = getEventFavCount(action.eventId) + 1;
        }
        saveBookmarks();
        renderAll();
        showToast('已登入並收藏活動');
      } else {
        showToast('已登入，此項目已在你嘅清單內');
      }
    } else if (action.type === 'placeWant' && action.placeId) {
      const key = placePlanId(action.placeId);
      if (!state.savedIds.has(key)) {
        state.savedIds.add(key);
        pendingSaveEdits.set(key, true);
        trackFunnel('place_want', action.placeId);
        saveBookmarks();
        refreshPlaceMarks();
        renderAll();
        showToast('已登入並加入「想去」清單');
      } else {
        showToast('已登入，此項目已在你嘅清單內');
      }
    } else if (action.type === 'filterSaved') {
      state.filter = 'saved';
      state.showOngoingInAgenda = null;
      renderAll();
    } else if (action.type === 'addEvent') {
      openAddEventModal();
    } else if (action.type === 'schedule' && action.eventId) {
      openScheduleModal({ eventId: action.eventId, date: action.date || undefined });
    } else if (action.type === 'hide' && action.eventId) {
      if (!state.hiddenIds.has(action.eventId)) toggleHidden(action.eventId);
    }
  }

  function persistRememberLoginPref(email) {
    try {
      localStorage.setItem(STORAGE_KEYS.rememberLogin, state.rememberLogin ? '1' : '0');
      if (state.rememberLogin) {
        localStorage.removeItem(STORAGE_KEYS.sessionOnly);
        if (email) {
          state.rememberedEmail = email;
          localStorage.setItem(STORAGE_KEYS.rememberedEmail, email);
        }
      } else {
        localStorage.setItem(STORAGE_KEYS.sessionOnly, '1');
        sessionStorage.setItem('kidEventHk.sessionActive', '1');
        state.rememberedEmail = '';
        localStorage.removeItem(STORAGE_KEYS.rememberedEmail);
      }
    } catch (_) {}
  }

  async function initAuthSession() {
    if (!sbClient) {
      authReady = true;
      initAppHistoryGuard();
      return;
    }
    // Load provider flags in background so session restore is never delayed by network latency.
    fetchAuthProviderSettings().then(() => {
      const authBackdrop = document.getElementById('authBackdrop');
      if (authBackdrop && !authBackdrop.hidden) renderAuthModalBody();
    });

    try {
      const hadAuthCallback = hasPendingAuthCallbackInUrl();

      // Logins always stay. (An old "don't remember me" option signed the account out everywhere
      // whenever the app reopened, which parents read as "refresh logs me out".)
      try {
        localStorage.removeItem(STORAGE_KEYS.sessionOnly);
        localStorage.setItem(STORAGE_KEYS.rememberLogin, '1');
      } catch (_) {}

      // Register listener before getSession so auth callback events are never missed.
      sbClient.auth.onAuthStateChange((event, session) => {
        const wasSignedIn = Boolean(state.user);
        state.user = session ? session.user : null;
        if (state.user) {
          try {
            sessionStorage.setItem('kidEventHk.sessionActive', '1');
            if (state.rememberLogin && state.user.email) {
              state.rememberedEmail = state.user.email;
              localStorage.setItem(STORAGE_KEYS.rememberedEmail, state.user.email);
            }
          } catch (_) {}
          renderSyncUi();
          if (event === 'PASSWORD_RECOVERY') {
            state.authMode = 'recover';
            state.authNotice = null;
            setTimeout(() => openAuthModal(), 0);
          } else if (state.authMode !== 'recover') {
            closeAuthModal();
          }
          // supabase-js deadlocks if this callback awaits another Supabase call; run the sync after it returns.
          setTimeout(async () => {
            try {
              const started = sessionStorage.getItem('kidEventHk.authStarted');
              if (started && !wasSignedIn) {
                sessionStorage.removeItem('kidEventHk.authStarted');
                trackFunnel('auth_done', started);
              }
            } catch (_) {}
            hideSyncNudge();
            await pullUserStateFromSupabase();
            if (!wasSignedIn || event === 'SIGNED_IN') {
              replayPendingAuthAction();
            }
            if (!wasSignedIn && event === 'SIGNED_IN' && !isRunningAsApp() && !installTrackedThisSession) {
              clearTimeout(initInstallApp._afterAuthTimer);
              initInstallApp._afterAuthTimer = setTimeout(() => {
                if (!state.user || isRunningAsApp() || installTrackedThisSession) return;
                if (document.visibilityState !== 'visible' || hasBlockingOverlayOpen()) {
                  pendingAfterAuthBanner = true;
                  return;
                }
                maybeShowInstallBanner('after_auth');
              }, 1800);
            }
          }, 0);
        } else if (event === 'SIGNED_OUT') {
          clearTimeout(initInstallApp._afterAuthTimer);
          pendingAfterAuthBanner = false;
          state.syncState = 'idle';
          state.savedIds = new Set();
          state.hiddenIds = new Set();
          pendingHideEdits.clear();
          pendingSaveEdits.clear();
          persistPendingEdits();
          state.customEvents = [];
          try {
            localStorage.removeItem(STORAGE_KEYS.saved);
            localStorage.removeItem(STORAGE_KEYS.hidden);
          } catch (_) {}
          if (state.filter === 'saved' || state.filter === 'hidden') state.filter = 'all';
          renderSyncUi();
          renderAll();
        }
      });

      const { data } = await sbClient.auth.getSession();
      if (data && data.session && data.session.user) {
        state.user = data.session.user;
        try {
          sessionStorage.setItem('kidEventHk.sessionActive', '1');
          if (state.rememberLogin && state.user.email) {
            state.rememberedEmail = state.user.email;
            localStorage.setItem(STORAGE_KEYS.rememberedEmail, state.user.email);
          }
        } catch (_) {}
        renderSyncUi();
        await pullUserStateFromSupabase();
        replayPendingAuthAction();
      }
      // No session: favourites saved on this device stay (guest favourites).

      authReady = true;
      if (hadAuthCallback) {
        // Now that Supabase has consumed the auth callback token, clean the URL hash/code cleanly.
        writeUrlState();
      }
      initAppHistoryGuard();

      // Re-sync session when returning to the PWA/tab (e.g. after verifying email in another app).
      document.addEventListener('visibilitychange', async () => {
        if (document.visibilityState !== 'visible' || !sbClient) return;
        try {
          const { data: fresh } = await sbClient.auth.getSession();
          if (fresh && fresh.session && fresh.session.user && !state.user) {
            state.user = fresh.session.user;
            renderSyncUi();
            await pullUserStateFromSupabase();
            replayPendingAuthAction();
          }
        } catch (_) {}
      });
    } catch (_) {
      authReady = true;
      initAppHistoryGuard();
    }
  }

  // --- Local Persistence ---
  function loadLocalState() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (document.getElementById('themeToggleBtn') && (savedTheme === 'dark' || savedTheme === 'light')) {
        document.documentElement.dataset.theme = savedTheme;
      } else {
        delete document.documentElement.dataset.theme;
      }
      const oKey = localStorage.getItem(STORAGE_KEYS.originKey);
      if (oKey && ORIGINS[oKey]) state.originKey = oKey;
      const oCustom = localStorage.getItem(STORAGE_KEYS.originCustom);
      if (oCustom) state.originCustom = oCustom;
      const tMode = localStorage.getItem(STORAGE_KEYS.travelMode);
      if (tMode === 'transit' || tMode === 'driving') state.travelMode = tMode;

      state.rememberLogin = true;
      const emailRaw = localStorage.getItem(STORAGE_KEYS.rememberedEmail);
      if (emailRaw) state.rememberedEmail = emailRaw;

      const plansRaw = localStorage.getItem(STORAGE_KEYS.plans);
      if (plansRaw) state.plans = JSON.parse(plansRaw);

      // Favourites work without an account: they live on this device and join the account at sign-in.
      const savedRaw = localStorage.getItem(STORAGE_KEYS.saved);
      if (savedRaw) {
        const arr = JSON.parse(savedRaw);
        if (Array.isArray(arr)) state.savedIds = new Set(arr);
      }
      loadPendingEdits();
      // 不感興趣 stays a member feature: only restore it when a session is stored.
      const hasPersistedAuth = Object.keys(localStorage).some((k) => /^sb-.*-auth-token$/.test(k));
      if (hasPersistedAuth) {
        const hiddenRaw = localStorage.getItem(STORAGE_KEYS.hidden);
        if (hiddenRaw) {
          const arr = JSON.parse(hiddenRaw);
          if (Array.isArray(arr)) state.hiddenIds = new Set(arr);
        }
      }
    } catch (_) {}

    if (!state.dataset) {
      if (window.__KID_EVENTS_DATA__ && Array.isArray(window.__KID_EVENTS_DATA__.events)) {
        state.dataset = window.__KID_EVENTS_DATA__;
        state.datasetSource = 'local';
      } else {
        state.dataset = {
          meta: { title: '香港親子活動資料庫', windowStart: getTodayIso(), windowEnd: addDays(getTodayIso(), 14), files: [] },
          events: []
        };
      }
    }
  }

  function saveOriginLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.originKey, state.originKey);
      localStorage.setItem(STORAGE_KEYS.originCustom, state.originCustom);
      localStorage.setItem(STORAGE_KEYS.travelMode, state.travelMode);
    } catch (_) {}
  }

  function savePlansLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.plans, JSON.stringify(state.plans));
    } catch (_) {}
  }

  function saveHiddenLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.hidden, JSON.stringify(Array.from(state.hiddenIds)));
    } catch (_) {}
  }

  function saveBookmarksLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(Array.from(state.savedIds)));
    } catch (_) {}
  }

  function saveCustomEventsLocal() {
    try {
      localStorage.setItem(STORAGE_KEYS.customEvents, JSON.stringify(state.customEvents));
    } catch (_) {}
  }

  function savePlans() {
    savePlansLocal();
    scheduleCloudSave();
  }

  function saveBookmarks() {
    saveBookmarksLocal();
    scheduleCloudSave();
  }

  function saveCustomEvents() {
    saveCustomEventsLocal();
    scheduleCloudSave();
  }

  function syncOriginInputs() {
    const sel = document.getElementById('originSelect');
    const customInput = document.getElementById('originCustomInput');
    if (sel) sel.value = state.originKey;
    if (customInput) {
      customInput.value = state.originCustom;
      customInput.hidden = state.originKey !== 'custom';
    }
  }

  // --- URL State ---
  function readUrlState() {
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    if (view === 'weekends' || view === 'directory') {
      state.view = 'calendar';
    } else if (['calendar', 'plan', 'map', 'places'].includes(view)) {
      state.view = view;
    }
    const origin = params.get('from');
    if (origin && ORIGINS[origin]) {
      state.originKey = origin;
    }
    const travel = params.get('travel');
    if (travel === 'transit' || travel === 'driving') {
      state.travelMode = travel;
    }
    const onDate = params.get('on');
    if (onDate && /^\d{4}-\d{2}-\d{2}$/.test(onDate)) {
      state.dateFilter = onDate;
      state.decideDay = onDate;
    }
    const date = params.get('date') || state.dateFilter;
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      state.selectedDate = date;
      state.fortnightStart = date;
      const [y, m] = date.split('-').map(Number);
      state.currentMonth = { year: y, month: m };
    } else {
      const today = getTodayIso();
      const winStart = (state.dataset && state.dataset.meta && state.dataset.meta.windowStart) || today;
      const winEnd = (state.dataset && state.dataset.meta && state.dataset.meta.windowEnd) || addDays(winStart, 14);
      state.selectedDate = today >= winStart && today <= winEnd ? today : winStart;
      state.fortnightStart = state.selectedDate;
      const [y, m] = state.selectedDate.split('-').map(Number);
      state.currentMonth = { year: y, month: m };
    }
    const mode = params.get('mode');
    if (mode === 'month') state.calMode = 'month';
    const filter = params.get('filter');
    if (filter) state.filter = filter;
    const kind = params.get('kind');
    if (kind === 'limited' || kind === 'ongoing') state.kindFilter = kind;
    const district = params.get('district');
    if (district) state.district = district;
    const sharedEvent = params.get('event');
    if (sharedEvent) state.activeEventId = sharedEvent;
    const sharedPlace = params.get('place');
    if (sharedPlace) {
      state.activePlaceId = sharedPlace.trim();
      if (!view) state.view = 'places';
    }
    const placeCatParam = (params.get('cat') || '').trim().toLowerCase();
    if (['park', 'mallpark', 'indoor', 'museum', 'nature', 'farm'].includes(placeCatParam)) {
      state.placeCat = placeCatParam;
    }
    const placeTraitParam = (params.get('trait') || '').trim().toLowerCase();
    const allowedPlaceTraits = new Set(['star5', 'new', 'large', 'quiet', 'wanted', 'visited', 'unvisited', 'free', 'parking', 'mtr', 'lawn', 'kite', 'cycling', 'watersand', 'slides', 'trail', 'indoor']);
    if (placeTraitParam) {
      for (const tr of placeTraitParam.split(/[+,\s]+/)) {
        const clean = tr.trim();
        if (allowedPlaceTraits.has(clean)) state.placeTraits.add(clean);
      }
    }
    // A post's own list (?list=th-1219-weekend4): the home page opens with exactly those events on top.
    const list = (params.get('list') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
    if (list) {
      state.listSlug = list;
      if (!view) state.view = 'calendar';
    }
    // A parent's own picks shared with the family (?pick=<code>.<code>): shown the same way as a post's list.
    const pick = (params.get('pick') || '').toLowerCase();
    if (/^[a-z0-9]{4,8}(\.[a-z0-9]{4,8}){0,11}$/.test(pick)) {
      state.pickCodes = pick.split('.');
      if (!view) state.view = 'calendar';
    }
    const q = params.get('q');
    if (q) {
      state.search = q;
      const input = document.getElementById('searchInput');
      if (input) input.value = q;
    }
  }

  function writeUrlState() {
    if (window.location.protocol === 'file:') return;
    if (!authReady && hasPendingAuthCallbackInUrl()) return;
    const params = new URLSearchParams();
    if (state.view !== 'calendar') params.set('view', state.view);
    if (state.calMode !== '7days') params.set('mode', state.calMode);
    if (state.originKey && state.originKey !== 'none') params.set('from', state.originKey);
    if (state.kindFilter !== 'all') params.set('kind', state.kindFilter);
    if (state.dateFilter) params.set('on', state.dateFilter);
    if (state.selectedDate) params.set('date', state.selectedDate);
    if (state.filter !== 'all') params.set('filter', state.filter);
    if (state.district && state.district !== 'all') params.set('district', state.district);
    if (state.search.trim()) params.set('q', state.search.trim());
    if (state.activeEventId) params.set('event', state.activeEventId);
    if (state.activePlaceId) params.set('place', state.activePlaceId);
    if (state.view === 'places') {
      if (state.placeCat && state.placeCat !== 'all') params.set('cat', state.placeCat);
      if (state.placeTraits && state.placeTraits.size) params.set('trait', [...state.placeTraits].sort().join(','));
    }
    if (state.listSlug) params.set('list', state.listSlug);
    if (state.pickCodes.length) params.set('pick', state.pickCodes.join('.'));
    const qs = params.toString();
    const next = qs ? `?${qs}` : window.location.pathname;
    window.history.replaceState(window.history.state, '', next);
  }

  // --- Add to Google Calendar ---
  // Builds Google Calendar's "new event" link, pre-filled; on phones it opens the Calendar app.
  function googleCalendarUrl(ev, dateIso, note = '') {
    const day = dateIso || getNextOpenDate(ev, getTodayIso()) || getTodayIso();
    const compact = day.replace(/-/g, '');
    const special = (ev.specialDates || []).find((s) => s.date === day);
    const timeSource = [special && special.note, ev.primaryTime, ev.dateText].filter(Boolean).join(' ');
    const m = timeSource.match(/(\d{1,2}):(\d{2})\s*[–—~-]\s*(\d{1,2}):(\d{2})/);
    const pad = (n) => String(n).padStart(2, '0');
    const dates = m
      ? `${compact}T${pad(m[1])}${m[2]}00/${compact}T${pad(m[3])}${m[4]}00`
      : `${compact}/${addDays(day, 1).replace(/-/g, '')}`;
    const details = [note && `備忘：${note}`, ev.dateText, ev.summary, `GO KIDS HK：${getEventShareUrl(ev)}`]
      .filter(Boolean)
      .join('\n\n');
    const params = new URLSearchParams({ action: 'TEMPLATE', text: ev.title, dates, details, location: ev.location || ev.district || '' });
    if (m) params.set('ctz', 'Asia/Hong_Kong');
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  // iPhone / iPad: an .ics from our server opens iOS's own "Add to Calendar" sheet.
  // Everyone else: Google Calendar's new-event screen.
  function isAppleMobile() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }

  function icsUrl(ev, dateIso, note = '') {
    const params = new URLSearchParams({ event: ev.id });
    if (dateIso) params.set('date', dateIso);
    if (note) params.set('note', note);
    return `/api/event-ics?${params.toString()}`;
  }

  // Custom events only live on this device, so the server cannot build their .ics.
  function calendarUrl(ev, dateIso, note = '') {
    const onServer = !(state.customEvents || []).some((c) => c.id === ev.id);
    return isAppleMobile() && onServer && window.location.protocol.startsWith('http')
      ? icsUrl(ev, dateIso, note)
      : googleCalendarUrl(ev, dateIso, note);
  }

  function renderCalendarLink(ev, dateIso, extraClass = '') {
    // Opens the members' 我的行程 sheet (or instant-adds with auto-filled time when 1 unambiguous session exists).
    return `<button type="button" class="btn btn-sm btn-secondary btn-add-to-plan ${extraClass}" data-plan-schedule="${esc(ev.id)}" data-date="${esc(dateIso)}" data-instant-add="1" aria-label="將 ${esc(ev.title)}（${formatShortDate(dateIso)}）加入我的行程">${ICONS.addToPlan}<span>加入日曆 ${formatShortDate(dateIso)}</span>${ICONS.memberLock}</button>`;
  }

  // --- Share one event with friends ---
  function getShareBaseUrl() {
    return window.location.protocol.startsWith('http')
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://gokids-hk.com/';
  }

  function getEventShareUrl(ev) {
    const isCustom = (state.customEvents || []).some((c) => c.id === ev.id);
    if (!isCustom && window.location.protocol.startsWith('http')) {
      return `${window.location.origin}/event/${encodeURIComponent(ev.id)}`;
    }
    return `${getShareBaseUrl()}?event=${encodeURIComponent(ev.id)}`;
  }

  // The event's cover photo as a File for the share sheet, or null if it cannot be fetched quickly.
  // Remote organiser images go through our own relay because most block cross-origin downloads.
  async function getShareImageFile(ev) {
    const photo = getEventPhoto(ev);
    if (!photo) return null;
    const src = /^https:/.test(photo) && window.location.protocol.startsWith('http') && !photo.startsWith(window.location.origin)
      ? `/api/share-image?u=${encodeURIComponent(photo)}`
      : photo;
    try {
      const res = await fetch(src, { signal: AbortSignal.timeout(3500) });
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.type.startsWith('image/')) return null;
      const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
      return new File([blob], `gokids-hk.${ext}`, { type: blob.type });
    } catch (_) {
      return null;
    }
  }

  async function shareEvent(eventId) {
    const ev = getAllEventsIncludingArchived().find((item) => item.id === eventId);
    if (!ev) return;
    const url = getEventShareUrl(ev);
    trackFunnel('share', ev.id);
    const lines = [ev.title, ev.dateText, ev.location].filter(Boolean).map((t) => String(t).trim());
    const text = `${lines.join('\n')}\n（GO KIDS HK 親子活動）`;
    if (navigator.share) {
      const file = navigator.canShare ? await getShareImageFile(ev) : null;
      try {
        if (file && navigator.canShare({ files: [file] })) {
          // With a photo attached most apps only keep the text, so the link goes inside it.
          await navigator.share({ title: ev.title, text: `${text}\n${url}`, files: [file] });
        } else {
          await navigator.share({ title: ev.title, text, url });
        }
        return;
      } catch (err) {
        // Closing the share sheet is not an error worth reporting.
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast('已複製活動資料同連結，可以貼畀朋友');
    } catch (_) {
      showToast(url);
    }
  }

  // --- Data Queries & Auto-Archiving ---
  function getAllEventsIncludingArchived() {
    const base = (state.dataset && state.dataset.events) || [];
    return [...state.customEvents, ...base];
  }

  function getNowHkMinutes() {
    return Math.floor(Date.now() / 60000 + 480) % 1440;
  }

  function extractTimeRangesFromText(text) {
    const out = [];
    if (!text) return out;
    const re = /(\d{1,2})[:：](\d{2})\s*(?:–|-|—|－|至|to|~|～)\s*(\d{1,2})[:：](\d{2})/gi;
    let m;
    while ((m = re.exec(text)) !== null) {
      const sh = Number(m[1]);
      const sm = Number(m[2]);
      const eh = Number(m[3]);
      const em = Number(m[4]);
      if (sh > 24 || sm > 59 || eh > 25 || em > 59) continue;
      const start = sh * 60 + sm;
      let end = eh * 60 + em;
      if (end <= start) end = eh <= 5 ? 1440 + end : start;
      if (end > start) out.push({ start, end });
    }
    return out;
  }

  function getDateSpecificTextSegments(dateText, dateIso) {
    if (!dateText || !dateIso) return [];
    const parts = dateIso.split('-');
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (!month || !day) return [];
    const segs = [];
    const chunks = String(dateText).split(/[。；;\n]+/);
    const exactRe = new RegExp(`(?:^|[^0-9])(?:0?${month}\\s*月\\s*0?${day}\\s*日|0?${month}\\/0?${day})(?![0-9])`);
    const dateTokenRe = /(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日|\b\d{1,2}\/\d{1,2}\b/g;
    for (const chunk of chunks) {
      if (!exactRe.test(chunk)) continue;
      const matches = [...chunk.matchAll(dateTokenRe)];
      if (matches.length <= 1) {
        segs.push(chunk);
      } else {
        for (let i = 0; i < matches.length; i++) {
          const tok = matches[i][0];
          if (!exactRe.test(tok)) continue;
          const startIdx = matches[i].index;
          const endIdx = i + 1 < matches.length ? matches[i + 1].index : chunk.length;
          const slice = chunk.slice(startIdx, endIdx);
          if (extractTimeRangesFromText(slice).length) {
            segs.push(slice);
          } else {
            segs.push(chunk);
            break;
          }
        }
      }
    }
    return segs;
  }

  function getEventTimeBoundsForDate(ev, dateIso, opts = {}) {
    if (!ev || !dateIso) return { earliestStart: null, latestEnd: null, ranges: [] };
    const ranges = [];
    const sp = (ev.specialDates || []).find((x) => x.date === dateIso);
    const dateSegs = getDateSpecificTextSegments(ev.dateText, dateIso);

    if (opts.specialOnly) {
      for (const s of dateSegs) ranges.push(...extractTimeRangesFromText(s));
      if (sp && sp.note) ranges.push(...extractTimeRangesFromText(sp.note));
    } else {
      for (const s of dateSegs) ranges.push(...extractTimeRangesFromText(s));
      if (!ranges.length && sp && sp.note) ranges.push(...extractTimeRangesFromText(sp.note));
      if (!ranges.length && ev.dateText) ranges.push(...extractTimeRangesFromText(ev.dateText));
      if (!ranges.length && ev.primaryTime) ranges.push(...extractTimeRangesFromText(ev.primaryTime));
    }
    if (!ranges.length) return { earliestStart: null, latestEnd: null, ranges: [] };
    let earliestStart = Infinity;
    let latestEnd = -Infinity;
    for (const r of ranges) {
      if (r.start < earliestStart) earliestStart = r.start;
      if (r.end > latestEnd) latestEnd = r.end;
    }
    return { earliestStart, latestEnd, ranges };
  }

  function isSessionExpiredOnDate(ev, dateIso, opts = {}) {
    const today = opts.today || getTodayIso();
    if (!dateIso) return false;
    if (dateIso < today) return true;
    if (dateIso > today) return false;
    const bounds = getEventTimeBoundsForDate(ev, dateIso, opts);
    if (bounds.latestEnd == null) return false;
    const nowMin = opts.nowMin != null ? opts.nowMin : getNowHkMinutes();
    return nowMin >= bounds.latestEnd;
  }

  function getTimeSortMinutesForDate(ev, dateIso, opts = {}) {
    const bounds = getEventTimeBoundsForDate(ev, dateIso, opts);
    if (!bounds.ranges.length) return 24 * 60 + 1;
    const today = opts.today || getTodayIso();
    if (dateIso === today) {
      const nowMin = opts.nowMin != null ? opts.nowMin : getNowHkMinutes();
      const active = bounds.ranges.filter((r) => r.end > nowMin);
      if (active.length) return Math.min(...active.map((r) => r.start));
    }
    return bounds.earliestStart;
  }

  function isEventExpired(ev, todayIso = getTodayIso()) {
    if (!ev) return false;
    if (ev.scheduleType === 'dated') {
      if (Array.isArray(ev.dates) && ev.dates.length > 0) {
        return !ev.dates.some((d) => d > todayIso || (d === todayIso && !isSessionExpiredOnDate(ev, todayIso, { today: todayIso })));
      }
      if (ev.ongoingRange && ev.ongoingRange.end) {
        if (ev.ongoingRange.end < todayIso) return true;
        if (ev.ongoingRange.end === todayIso) return isSessionExpiredOnDate(ev, todayIso, { today: todayIso });
      }
      return false;
    }
    const hasActiveSpecial = Array.isArray(ev.specialDates) && ev.specialDates.some(
      (s) => s.date && (s.date > todayIso || (s.date === todayIso && !isSessionExpiredOnDate(ev, todayIso, { today: todayIso, specialOnly: true })))
    );
    if (ev.ongoingRange && ev.ongoingRange.end) {
      if (ev.ongoingRange.end < todayIso) return !hasActiveSpecial;
      if (ev.ongoingRange.end === todayIso) return isSessionExpiredOnDate(ev, todayIso, { today: todayIso }) && !hasActiveSpecial;
    }
    return false;
  }

  function getEventLastDate(ev) {
    if (ev.dates && ev.dates.length) return ev.dates[ev.dates.length - 1];
    if (ev.ongoingRange && ev.ongoingRange.end) return ev.ongoingRange.end;
    if (ev.specialDates && ev.specialDates.length) return ev.specialDates[ev.specialDates.length - 1].date || '';
    return '';
  }

  function getAllEvents() {
    const today = getTodayIso();
    return getAllEventsIncludingArchived().filter((ev) => !isEventExpired(ev, today));
  }

  function getArchivedEvents() {
    const today = getTodayIso();
    return getAllEventsIncludingArchived()
      .filter((ev) => isEventExpired(ev, today))
      .sort((a, b) => getEventLastDate(b).localeCompare(getEventLastDate(a)));
  }

  // A duplicate merged by the parser keeps its old id as an alias; point old references at the kept event.
  function resolveEventAliases() {
    const alias = new Map();
    for (const ev of getAllEventsIncludingArchived()) for (const a of ev.aliases || []) alias.set(a, ev.id);
    if (!alias.size) return;
    let changed = false;
    for (const p of state.plans) {
      if (alias.has(p.eventId)) {
        p.eventId = alias.get(p.eventId);
        changed = true;
      }
    }
    for (const id of [...state.savedIds]) {
      if (alias.has(id)) {
        state.savedIds.delete(id);
        state.savedIds.add(alias.get(id));
        changed = true;
      }
    }
    if (state.activeEventId && alias.has(state.activeEventId)) state.activeEventId = alias.get(state.activeEventId);
    if (changed) {
      savePlans();
      saveBookmarks();
    }
  }

  function isKlookEvent(ev) {
    return (
      (ev.tags || []).includes('Klook') ||
      /klook/i.test(`${ev.title || ''} ${ev.sourceLabel || ''}`) ||
      (ev.links || []).some((l) => /klook\.com/i.test(l.url || ''))
    );
  }

  const MACRO_REGIONS = [
    { key: 'region:hk', label: '香港島（全部）', match: (r) => r === '香港島' || r === '港島' },
    { key: 'region:kln', label: '九龍（全部）', match: (r) => r === '九龍' },
    { key: 'region:nt', label: '新界及離島（全部）', match: (r) => r === '新界' || r === '新界東' || r === '新界西' || r === '離島' }
  ];

  function getRegionRank(region) {
    if (region === '香港島' || region === '港島') return 1;
    if (region === '九龍') return 2;
    if (region === '新界' || region === '新界東' || region === '新界西') return 3;
    if (region === '離島') return 4;
    return 5;
  }

  function matchesDistrict(ev) {
    if (!state.district || state.district === 'all') return true;
    const macro = MACRO_REGIONS.find((m) => m.key === state.district);
    if (macro) return macro.match(ev.region || '');
    return (ev.district || '').trim() === state.district;
  }

  // Age stage: every listing carries exactly one of 學前／幼稚園／小學／不限 in its tags.
  const AGE_STAGES = ['學前', '幼稚園', '小學'];
  const AGE_STAGE_LABEL = { 學前: '學前', 幼稚園: '幼稚園', 小學: '小學' };

  function getAgeStage(ev) {
    const tags = ev.tags || [];
    return AGE_STAGES.find((t) => tags.includes(t)) || '不限';
  }

  // The child age range written in 費用／年齡, in years, when it can be read: "3–10 歲", "17–35 個月",
  // "K1–K3", "4 歲或以下", "6 歲或以上". Adult limits (18+) are skipped.
  const ageRangeCache = new Map();
  function getAgeRange(ev) {
    const text = String(ev.costAge || '');
    if (ageRangeCache.has(text)) return ageRangeCache.get(text);
    let range = null;
    const months = /(\d+)\s*(?:–|-|—|至)\s*(\d+)\s*個月/.exec(text);
    const years = /(\d+(?:\.\d+)?)\s*(?:–|-|—|至)\s*(\d+)\s*歲/.exec(text);
    const kinder = /K1\s*(?:–|-|至)\s*K3/i.exec(text);
    const upTo = /(\d+)\s*歲或以下/.exec(text);
    const from = /(\d+(?:\.\d+)?)\s*歲或以上/.exec(text);
    if (years && Number(years[2]) <= 18) range = [Number(years[1]), Number(years[2])];
    else if (months) range = [Number(months[1]) / 12, Number(months[2]) / 12];
    else if (kinder) range = [3, 5];
    else if (upTo) range = [0, Number(upTo[1])];
    else if (from && Number(from[1]) <= 12) range = [Number(from[1]), 99];
    ageRangeCache.set(text, range);
    return range;
  }

  // 學前 sees 學前 + 不限; 幼稚園 sees 幼稚園 + 不限 (+ others whose age range reaches 3–5);
  // 小學 sees 小學 + 不限 + 幼稚園 listings open to 6+ (+ 學前 ones whose range reaches 6).
  function matchesAge(ev) {
    const want = state.ageStage;
    if (!want || want === 'all') return true;
    if ((ev.tags || []).includes('自訂活動')) return true;
    const stage = getAgeStage(ev);
    if (stage === '不限' || stage === want) return true;
    const r = getAgeRange(ev);
    if (want === '學前') return Boolean(r) && r[0] < 3;
    if (want === '幼稚園') return Boolean(r) && r[0] <= 5 && r[1] >= 3;
    if (want === '小學') return r ? r[1] >= 6 : stage === '幼稚園';
    return true;
  }

  function renderAgeSelect() {
    const sel = document.getElementById('ageSelect');
    if (sel && sel.value !== state.ageStage) sel.value = state.ageStage;
    document.getElementById('ageChip')?.classList.toggle('is-active', state.ageStage !== 'all');
  }

  // A member's saved age stage is applied once per sign-in.
  function applyMemberAgeStage() {
    if (!state.user) {
      if (state.ageAppliedFor) {
        state.ageAppliedFor = '';
        state.ageStage = 'all';
        setTimeout(renderAll, 0);
      }
      return;
    }
    if (state.ageAppliedFor === state.user.id) return;
    state.ageAppliedFor = state.user.id;
    const pref = (state.user.user_metadata || {}).age_stage;
    if (!AGE_STAGES.includes(pref) || state.ageStage === pref) return;
    state.ageStage = pref;
    setTimeout(() => {
      renderAll();
      showToast(`已按你嘅設定，只顯示啱${AGE_STAGE_LABEL[pref]}小朋友嘅活動`);
    }, 0);
  }

  async function saveMemberAgeStage(stage) {
    if (!state.user || !sbClient) return;
    try {
      const { data, error } = await sbClient.auth.updateUser({ data: { age_stage: stage === 'all' ? null : stage } });
      if (error) throw error;
      if (data && data.user) state.user = data.user;
      showToast(stage === 'all' ? '已取消年齡篩選' : `已記住：下次登入會自動只顯示啱${AGE_STAGE_LABEL[stage]}嘅活動`);
    } catch (_) {
      showToast('未能儲存年齡設定，請稍後再試');
    }
  }

  function getDistrictOptionLabel(value) {
    if (!value || value === 'all') return '全部地區';
    const macro = MACRO_REGIONS.find((m) => m.key === value);
    return macro ? macro.label : value;
  }

  function populateDistrictSelect() {
    const sel = document.getElementById('districtSelect');
    if (!sel) return;
    const activeEvents = getAllEvents();
    const districtStats = new Map();
    for (const ev of activeEvents) {
      const d = (ev.district || '').trim();
      if (!d) continue;
      const cur = districtStats.get(d) || { count: 0, region: ev.region || '' };
      cur.count += 1;
      if (!cur.region && ev.region) cur.region = ev.region;
      districtStats.set(d, cur);
    }

    const regionOptions = MACRO_REGIONS
      .map((m) => {
        const cnt = activeEvents.filter((ev) => m.match(ev.region || '')).length;
        return cnt > 0 ? `<option value="${esc(m.key)}">${esc(m.label)} (${cnt})</option>` : '';
      })
      .filter(Boolean)
      .join('');

    const sortedDistricts = Array.from(districtStats.entries()).sort((a, b) => {
      const rDiff = getRegionRank(a[1].region) - getRegionRank(b[1].region);
      if (rDiff !== 0) return rDiff;
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return a[0].localeCompare(b[0], 'zh-HK');
    });

    const districtOptions = sortedDistricts
      .map(([name, info]) => `<option value="${esc(name)}">${esc(name)} (${info.count})</option>`)
      .join('');

    const signature = `${activeEvents.length}|${sortedDistricts.map(([n, i]) => `${n}:${i.count}`).join(',')}`;
    if (sel.dataset.sig !== signature) {
      sel.dataset.sig = signature;
      sel.innerHTML = [
        `<option value="all">全部地區 (${activeEvents.length})</option>`,
        regionOptions ? `<optgroup label="分區總覽">${regionOptions}</optgroup>` : '',
        districtOptions ? `<optgroup label="按細分地區">${districtOptions}</optgroup>` : ''
      ].join('');
    }

    if (state.district !== 'all' && !Array.from(sel.options).some((opt) => opt.value === state.district)) {
      const opt = document.createElement('option');
      opt.value = state.district;
      opt.textContent = getDistrictOptionLabel(state.district);
      sel.appendChild(opt);
    }
    sel.value = state.district || 'all';
  }

  function getEventAddedDate(ev) {
    const m = /新增-(\d{4}-\d{2}-\d{2})/.exec(ev.sourceFile || '');
    return m ? m[1] : '';
  }

  function isNewEvent(ev) {
    const added = getEventAddedDate(ev);
    return Boolean(added) && added >= addDays(getTodayIso(), -14);
  }

  const NEW_TAG = '<span class="tag tag-new">新加入</span>';

  function matchesKind(ev, kind = state.kindFilter) {
    if (kind === 'limited') return ev.scheduleType === 'dated';
    if (kind === 'ongoing') return ev.scheduleType === 'ongoing';
    return true;
  }

  const FILTER_GROUPS = {
    free: 'price',
    收費活動: 'price',
    morning: 'time',
    afternoon: 'time',
    night: 'time',
    戶外: 'type',
    見面會: 'type',
    市集: 'type',
    工作坊: 'type',
    文藝: 'type',
    人文: 'type',
    教會: 'type'
  };
  const CATEGORY_FILTERS = ['戶外', '見面會', '市集', '工作坊', '文藝', '人文', '教會'];
  // Older listings were tagged before 文藝／人文 existed; these tags count towards them too.
  const FILTER_ALIASES = { 文藝: ['展覽', '博物館', '音樂會', '劇場'], 人文: ['NGO／社區', '教會', '歷史'] };

  const MORNING_KW_RE = /上午|早上|清晨|朝早/;
  const AFTERNOON_KW_RE = /下午|午後/;
  const NIGHT_KW_RE = /晚上|夜間|夜晚|亮燈|燈飾|夜市|觀星|星光|煙花|無人機|除夕|倒數|平安夜|晚會|夜場|夜遊|夜行|宿營|跨年/;
  const SINGLE_CLOCK_RE = /(?:^|[^0-9:：])(\d{1,2})[:：](\d{2})(?![0-9:：])/g;

  function getEventTimeSlots(ev) {
    if (!ev) return { morning: false, afternoon: false, night: false, isNightFeatured: false };
    if (ev._timeSlots) return ev._timeSlots;
    const spNotes = Array.isArray(ev.specialDates) ? ev.specialDates.map((s) => s && s.note).filter(Boolean) : [];
    const timeText = [ev.dateText || '', ev.primaryTime || '', ...spNotes].join(' ');
    const fullText = `${ev.title || ''} ${ev.summary || ''} ${timeText}`;
    const ranges = extractTimeRangesFromText(timeText);
    if (!ranges.length && timeText) {
      let m;
      SINGLE_CLOCK_RE.lastIndex = 0;
      while ((m = SINGLE_CLOCK_RE.exec(timeText)) !== null) {
        const hh = Number(m[1]);
        const mm = Number(m[2]);
        if (hh > 24 || mm > 59) continue;
        const start = hh * 60 + mm;
        ranges.push({ start, end: start + 90 });
      }
    }
    const morning = ranges.some((r) => r.start < 720) || (!ranges.length && MORNING_KW_RE.test(timeText));
    const afternoon = ranges.some((r) => r.start < 1080 && r.end > 720) || (!ranges.length && AFTERNOON_KW_RE.test(timeText));
    const night = ranges.some((r) => r.start >= 1080 || r.end >= 1140) || NIGHT_KW_RE.test(fullText);
    const isNightFeatured = ranges.some((r) => r.start >= 1020) || NIGHT_KW_RE.test(`${ev.title || ''} ${timeText}`);
    ev._timeSlots = { morning, afternoon, night, isNightFeatured };
    return ev._timeSlots;
  }

  // 落雨都去得: same rule as the /indoor page (api/_seo-shared.js). Tagged indoor, or held in a mall,
  // museum, theatre or similar; hiking, farms, beaches and open-air outings are left out.
  const INDOOR_VENUE_RE = /商場|博物館|科學館|太空館|藝術館|M\+|故宮|圖書館|Playhouse|室內|戲院|電影|劇院|劇場|文化中心|大會堂|展覽館|會展|博覽館/;
  const OUTDOOR_ONLY_RE = /行山|農莊|農場|沙灘|露營|單車|郊野|遠足|露天/;
  function isIndoorEvent(ev) {
    const tags = Array.isArray(ev.tags) ? ev.tags : [];
    const taggedIndoor = tags.includes('室內');
    if ((ev.isOutdoor || tags.includes('戶外')) && !taggedIndoor) return false;
    const where = `${ev.title || ''} ${ev.location || ''}`;
    if (OUTDOOR_ONLY_RE.test(where)) return false;
    return taggedIndoor || tags.includes('商場活動') || INDOOR_VENUE_RE.test(where);
  }

  function getFilterList() {
    return state.filter && state.filter !== 'all' ? state.filter.split('+').filter(Boolean) : [];
  }

  function hasFilterValue(value) {
    return getFilterList().includes(value);
  }

  const PRICE_FILTERS = ['free', '收費活動'];

  function getTopicFilterList() {
    return getFilterList().filter((f) => !PRICE_FILTERS.includes(f));
  }

  function getCategoryFilterList() {
    return getFilterList().filter((f) => CATEGORY_FILTERS.includes(f));
  }

  // Price segmented control: mutually exclusive (全部費用 / 免費 / 收費), keeps active topic tags.
  function setPriceFilter(value) {
    const rest = getFilterList().filter((f) => f !== 'hidden' && !PRICE_FILTERS.includes(f));
    if (!value || value === 'all' || hasFilterValue(value)) {
      state.filter = rest.length ? rest.join('+') : 'all';
      return;
    }
    state.filter = [...rest, value].join('+');
  }

  // Category row "全部類別": clears the 6 category filters while preserving price, time & special tags.
  function clearTopicFilters() {
    const rest = getFilterList().filter((f) => f !== 'hidden' && !CATEGORY_FILTERS.includes(f));
    state.filter = rest.length ? rest.join('+') : 'all';
  }

  // Tap a chip: turn it on or off and keep the others. 全部 clears; 不感興趣 is a view of its own.
  function toggleFilterValue(value) {
    if (!value || value === 'all') {
      state.filter = 'all';
      return;
    }
    if (value === 'hidden') {
      state.filter = state.filter === 'hidden' ? 'all' : 'hidden';
      return;
    }
    if (PRICE_FILTERS.includes(value)) {
      setPriceFilter(value);
      return;
    }
    const list = getFilterList().filter((f) => f !== 'hidden');
    const next = list.includes(value) ? list.filter((f) => f !== value) : [...list, value];
    state.filter = next.length ? next.join('+') : 'all';
  }

  function matchesOneFilter(ev, f) {
    if (f === 'near') return isNearActiveOrigin(ev);
    if (f === 'parking') return ev.parkingLevel === 'confirmed';
    if (f === 'free') return Boolean(ev.isFree);
    if (f === 'saved') return state.savedIds.has(ev.id);
    if (f === 'indoor') return isIndoorEvent(ev);
    if (f === 'morning') return getEventTimeSlots(ev).morning;
    if (f === 'afternoon') return getEventTimeSlots(ev).afternoon;
    if (f === 'night') return getEventTimeSlots(ev).night;
    if (f === 'praise') return Boolean(ev.review && ev.review.verdict === 'good');
    if ((ev.tags || []).includes(f)) return true;
    if (FILTER_ALIASES[f] && FILTER_ALIASES[f].some((t) => (ev.tags || []).includes(t))) return true;
    if (f === '要報名／預約' && ev.needsBooking) return true;
    if (f === '收費活動' && ev.isPaid) return true;
    if (f === 'Klook' && isKlookEvent(ev)) return true;
    return false;
  }

  function matchesDateFilter(ev, dateIso) {
    if (!dateIso) return true;
    const today = getTodayIso();
    const isToday = dateIso === today;
    if (ev.scheduleType === 'dated') {
      if (!ev.dates || !ev.dates.includes(dateIso)) return false;
      if (isToday && isSessionExpiredOnDate(ev, dateIso, { today })) return false;
      return true;
    }
    if (ev.scheduleType === 'ongoing') {
      const sp = (ev.specialDates || []).find((s) => s.date === dateIso);
      if (sp) {
        if (!isToday || !isSessionExpiredOnDate(ev, dateIso, { today, specialOnly: true })) return true;
      }
      if (isOngoingOpenOnDate(ev, dateIso)) {
        if (isToday && isSessionExpiredOnDate(ev, dateIso, { today })) return false;
        return true;
      }
    }
    return false;
  }

  function matchesFilter(ev) {
    if (!matchesKind(ev)) return false;
    if (state.dateFilter && !matchesDateFilter(ev, state.dateFilter)) return false;
    if (!matchesDistrict(ev)) return false;
    if (!matchesAge(ev)) return false;

    // 我不感興趣: only in its own filter, or when the parent searches for it.
    if (state.filter === 'hidden') {
      if (!state.hiddenIds.has(ev.id)) return false;
    } else if (state.hiddenIds.has(ev.id) && !state.search.trim()) {
      return false;
    }

    // 去咗 (visited): hide from main calendars, rails & map unless explicitly searching.
    if (state.filter !== 'hidden' && isVisited(ev.id) && !state.search.trim()) {
      return false;
    }

    // Several chips can be on at once: chips in the same group widen the list (市集 or 工作坊),
    // chips in different groups narrow it (收費 and 戶外).
    if (state.filter !== 'all' && state.filter !== 'hidden') {
      const groups = new Map();
      for (const f of getFilterList()) {
        const g = FILTER_GROUPS[f] || f;
        if (!groups.has(g)) groups.set(g, []);
        groups.get(g).push(f);
      }
      for (const values of groups.values()) {
        if (!values.some((f) => matchesOneFilter(ev, f))) return false;
      }
    }

    const q = state.search.trim().toLowerCase();
    if (q) {
      const hay = [
        ev.title,
        ev.location,
        ev.district,
        ev.region,
        ev.parking,
        ev.summary,
        ev.costAge,
        ev.dateText,
        ev.sourceLabel,
        (ev.tags || []).join(' ')
      ]
        .join(' ')
        .toLowerCase();

      // Add friendly Hong Kong parent search aliases (e.g., 車仔展 -> TINY 微影)
      const aliasParts = [];
      if (/tiny|微影|車仔/.test(hay)) aliasParts.push('tiny 微影 車仔 車仔展 玩具車 巴士');
      if (/pok[eé]mon|pikachu|皮卡丘|比卡超/.test(hay)) aliasParts.push('pokemon pikachu 比卡超 寶可夢');
      if (/姆明|moomin/.test(hay)) aliasParts.push('姆明 moomin');
      if (/芝麻街|sesame/.test(hay)) aliasParts.push('芝麻街 sesame street');
      if (/飄雪|下雪|落雪|snow/.test(hay)) aliasParts.push('飄雪 落雪 下雪 snow');
      if (/聖誕老人|santa/.test(hay)) aliasParts.push('聖誕老人 santa 見面會');
      if (/波波池|彈床|playhouse|遊樂場|放電|軟積木|滑梯/.test(hay)) aliasParts.push('波波池 彈床 playhouse 室內遊樂場 兒童遊樂場 放電');
      if (/農莊|農場|士多啤梨|草莓|摘果|採摘/.test(hay)) aliasParts.push('農莊 農場 士多啤梨 草莓 摘士多啤梨 摘果');
      if (/紅葉|楓香|落羽杉|行山|郊遊|自然/.test(hay)) aliasParts.push('紅葉 楓香 落羽杉 行山 郊遊 大自然');
      if (/市集|market/.test(hay)) aliasParts.push('市集 手作市集 週末市集 market');
      if (/工作坊|diy|手作|手工/.test(hay)) aliasParts.push('工作坊 diy 手作 手工 體驗');
      if (/音樂會|劇場|舞台劇|木偶|偶劇|故事|合唱/.test(hay)) aliasParts.push('音樂會 劇場 舞台劇 表演 故事');
      if (/恐龍|dinosaur|科學館|太空館|博物館/.test(hay)) aliasParts.push('恐龍 dinosaur 博物館 展覽');
      if (/動物|馬仔|羊|羊駝|龜|雀鳥|觀鳥|海洋|水族/.test(hay)) aliasParts.push('動物 親親動物 觀鳥 生態');
      if (/無人機|drone/.test(hay)) aliasParts.push('無人機 無人 drone 光影 匯演 表演');
      if (/煙花|煙火|firework/.test(hay)) aliasParts.push('煙花 煙火 firework 倒數 跨年');
      if (ev.isFree) aliasParts.push('免費 free 唔使錢');
      if (matchesOneFilter(ev, 'indoor') || /室內|商場|博物館|圖書館|展覽廳/.test(hay)) aliasParts.push('室內 落雨 落雨好去處 indoor');
      const fullHay = aliasParts.length ? `${hay} ${aliasParts.join(' ')}` : hay;

      const tokens = q.split(/[\s　]+/).filter(Boolean);
      for (const token of tokens) {
        if (!fullHay.includes(token)) return false;
      }
    }
    return true;
  }

  function getFilteredEvents() {
    return getAllEvents().filter(matchesFilter);
  }

  function getFilteredEventsIgnoringDate() {
    const savedDate = state.dateFilter;
    state.dateFilter = '';
    try {
      return getAllEvents().filter(matchesFilter);
    } finally {
      state.dateFilter = savedDate;
    }
  }

  // Older data read 「逢星期三休園」 as "only open Wednesdays"; flip it to a closing day.
  const WEEKDAY_CHARS = { '日': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
  function repairWeekdayRules(ev) {
    if (ev._weekdayRulesChecked) return;
    ev._weekdayRulesChecked = true;
    const m = /逢星期([日一二三四五六、及和]+)\s*(?:休館|休園|休息|暫停開放)/.exec(ev.dateText || '');
    if (!m) return;
    const days = [...m[1]].map((ch) => WEEKDAY_CHARS[ch]).filter((d) => d !== undefined);
    if (ev.onlyWeekdays && days.length && ev.onlyWeekdays.every((d) => days.includes(d))) ev.onlyWeekdays = null;
    ev.closedWeekdays = [...new Set([...(ev.closedWeekdays || []), ...days])];
  }

  function isOngoingOpenOnDate(ev, dateIso) {
    if (ev.scheduleType !== 'ongoing' || !ev.ongoingRange) return false;
    if (dateIso < ev.ongoingRange.start || dateIso > ev.ongoingRange.end) return false;
    repairWeekdayRules(ev);
    const dow = parseIso(dateIso).getDay();
    if (ev.closedWeekdays && ev.closedWeekdays.includes(dow)) return false;
    if (ev.onlyWeekdays && ev.onlyWeekdays.length > 0 && dateIso <= '2026-12-15') {
      if (!ev.onlyWeekdays.includes(dow)) return false;
    }
    return true;
  }

  function isClosedNoticeOnDate(ev, dateIso) {
    if (ev.scheduleType !== 'ongoing' || !ev.ongoingRange) return false;
    if (dateIso < ev.ongoingRange.start || dateIso > ev.ongoingRange.end) return false;
    repairWeekdayRules(ev);
    const dow = parseIso(dateIso).getDay();
    return Boolean(ev.closedWeekdays && ev.closedWeekdays.includes(dow));
  }

  function getDayBucket(dateIso, filteredEvents) {
    const dated = [];
    const ongoing = [];
    const closed = [];
    const ending = [];
    const today = getTodayIso();
    const isToday = dateIso === today;

    for (const ev of filteredEvents) {
      if (ev.scheduleType === 'dated') {
        if (ev.dates && ev.dates.includes(dateIso)) {
          if (isToday && isSessionExpiredOnDate(ev, dateIso, { today })) continue;
          const sp = (ev.specialDates || []).find((s) => s.date === dateIso);
          dated.push({ event: ev, highlight: sp ? sp.note : '' });
        }
      } else if (ev.scheduleType === 'ongoing') {
        const sp = (ev.specialDates || []).find((s) => s.date === dateIso);
        if (sp) {
          if (!isToday || !isSessionExpiredOnDate(ev, dateIso, { today, specialOnly: true })) {
            dated.push({ event: ev, highlight: sp.note, isSpecialOnOngoing: true });
          } else if (isOngoingOpenOnDate(ev, dateIso) && !isSessionExpiredOnDate(ev, dateIso, { today })) {
            ongoing.push(ev);
            if (ev.ongoingRange.end === dateIso) ending.push(ev);
          }
        } else if (isOngoingOpenOnDate(ev, dateIso)) {
          if (isToday && isSessionExpiredOnDate(ev, dateIso, { today })) continue;
          ongoing.push(ev);
          if (ev.ongoingRange.end === dateIso) ending.push(ev);
        } else if (isClosedNoticeOnDate(ev, dateIso)) {
          closed.push(ev);
        }
      }
    }

    // Nearest time first within the day; limited events before special sessions on ties.
    dated.sort((a, b) => {
      const ta = getTimeSortMinutesForDate(a.event, dateIso, { today, specialOnly: Boolean(a.isSpecialOnOngoing) });
      const tb = getTimeSortMinutesForDate(b.event, dateIso, { today, specialOnly: Boolean(b.isSpecialOnOngoing) });
      return ta - tb || KIND_ORDER[entryKind(a)] - KIND_ORDER[entryKind(b)];
    });

    const plansForDay = state.plans.filter((p) => p.date === dateIso);
    const upcomingNotes = ((state.dataset && state.dataset.meta && state.dataset.meta.upcoming) || []).filter(
      (u) => u.dates && u.dates.includes(dateIso)
    );

    return { dated, ongoing, closed, ending, plansForDay, upcomingNotes };
  }

  // 限定 = only runs on its listed dates, then it is gone. 特別場次 = a one-day slot inside an ongoing show.
  const KIND_ORDER = { limited: 0, session: 1 };
  const KIND_LABEL = { limited: '限定', session: '特別場次' };

  function entryKind(entry) {
    return entry.isSpecialOnOngoing ? 'session' : 'limited';
  }

  function scarcityText(entry, dateIso) {
    if (entryKind(entry) !== 'limited') return entry.highlight || '';
    const dates = [...(entry.event.dates || [])].sort();
    if (dates.length <= 1) return '只此一日';
    const left = dates.filter((d) => d >= dateIso).length;
    return left <= 1 ? '最後一日' : `尚餘 ${left} 日`;
  }

  function dayCountLabel(dateIso, bucket) {
    const limited = bucket.dated.filter((e) => entryKind(e) === 'limited').length;
    const sessions = bucket.dated.length - limited;
    const parts = [formatZhDate(dateIso), `${limited} 項限定活動`, `${sessions} 項特別場次`, `${bucket.ongoing.length} 項長駐展覽`];
    if (bucket.ending.length) parts.push(`${bucket.ending.length} 項長駐展覽最後一日`);
    if (bucket.plansForDay.length) parts.push(`${bucket.plansForDay.length} 項已排行程`);
    return parts.join('，');
  }

  function renderKindLabel(entry, dateIso) {
    const kind = entryKind(entry);
    const scarcity = kind === 'limited' ? scarcityText(entry, dateIso) : '';
    return `<span class="ev-kind-row"><span class="ev-kind">${KIND_LABEL[kind]}</span>${scarcity ? `<span class="ev-scarcity">${esc(scarcity)}</span>` : ''}</span>`;
  }

  function scheduleBtnAttrs(eventId, dateIso) {
    const plan = state.plans.find((p) => p.eventId === eventId && !p.done);
    return plan ? `data-plan-open="${esc(plan.id)}"` : `data-plan-schedule="${esc(eventId)}" data-date="${esc(dateIso)}"`;
  }

  function isPlanned(eventId, dateIso) {
    return state.plans.some((p) => p.eventId === eventId && !p.done && (!dateIso || p.date === dateIso));
  }

  function togglePlan(eventId, dateIso, note) {
    const existingIdx = state.plans.findIndex((p) => p.eventId === eventId && p.date === dateIso);
    if (existingIdx >= 0) {
      state.plans.splice(existingIdx, 1);
      savePlans();
      renderAll();
      showToast('已從當日行程移除');
      return false;
    }
    state.plans.push({
      id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventId,
      date: dateIso,
      note: (note || '').trim(),
      done: false
    });
    state.plans.sort((a, b) => a.date.localeCompare(b.date));
    const autoSaved = ensureEventSaved(eventId);
    savePlans();
    renderAll();
    showToast(`已加入 ${formatShortDate(dateIso)} 家庭行程${autoSaved ? '，並自動收藏' : ''}`);
    return true;
  }

  // Favourite taps not yet confirmed by the cloud: eventId -> true (added) / false (removed).
  // A cloud pull must never undo these, otherwise un-favouriting snaps back.
  const pendingSaveEdits = new Map();
  const savesInFlight = new Set();

  // Guests: after the 2nd favourite, one quiet bar offers the free sync. Closing it rests it for 14 days.
  const SYNC_NUDGE_KEY = 'kidEventHk.syncNudge.v1';
  function hideSyncNudge() {
    const bar = document.getElementById('syncNudge');
    if (bar) bar.hidden = true;
  }
  function maybeShowSyncNudge() {
    const bar = document.getElementById('syncNudge');
    if (!bar || state.user || state.savedIds.size < 2) return;
    try {
      const rested = Number(localStorage.getItem(SYNC_NUDGE_KEY) || 0);
      if (rested && Date.now() - rested < 14 * 86400000) return;
    } catch (_) {}
    const text = document.getElementById('syncNudgeText');
    if (text) text.textContent = `已收藏 ${state.savedIds.size} 項活動／好去處喺呢部手機`;
    if (!bar.hidden) return;
    // Wait for the "saved" toast to clear; both sit in the same spot.
    clearTimeout(maybeShowSyncNudge._t);
    maybeShowSyncNudge._t = setTimeout(() => {
      if (state.user || getActiveGuestSavedCount() < 2 || hasBlockingOverlayOpen()) return;
      hideInstallBanner();
      trackFunnel('sync_nudge', String(getActiveGuestSavedCount()));
      bar.hidden = false;
    }, 3000);
  }
  function restSyncNudge() {
    hideSyncNudge();
    try {
      localStorage.setItem(SYNC_NUDGE_KEY, String(Date.now()));
    } catch (_) {}
  }
  function guestSyncStripHtml() {
    if (state.user || !state.savedIds.size) return '';
    return `
      <div class="sync-strip">
        <p class="sync-strip-text"><strong>已收藏 ${state.savedIds.size} 項活動／好去處喺呢部手機</strong><span>免費登入就換機都睇到，仲可以排時間入「我的行程」。</span></p>
        <button type="button" class="btn btn-primary" data-open-auth-save>免費同步</button>
      </div>
    `;
  }

  function ensureEventSaved(eventId) {
    if (!eventId || state.savedIds.has(eventId)) return false;
    state.savedIds.add(eventId);
    pendingSaveEdits.set(eventId, true);
    saveBookmarks();
    if (isPlacePlanId(eventId)) return true;
    if (state.user) state.favCounts[eventId] = getEventFavCount(eventId) + 1;
    trackFunnel(state.user ? 'save_member' : 'save_guest', eventId);
    return true;
  }

  // Micro-interaction motion helper (adapted from Lucide / 60fps.design / Emil Kowalski cues).
  // Strictly action-triggered (never idle loops) and fully gated by prefers-reduced-motion.
  function cssEsc(s) {
    return (window.CSS && typeof CSS.escape === 'function') ? CSS.escape(String(s)) : String(s).replace(/["\\]/g, '\\$&');
  }
  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function playUiMotion(el, kind) {
    if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return;
    const specs = {
      heart: {
        frames: [
          { transform: 'scale(1)' },
          { transform: 'scale(0.84)' },
          { transform: 'scale(1.26)' },
          { transform: 'scale(0.96)' },
          { transform: 'scale(1)' }
        ],
        opts: { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      },
      stamp: {
        frames: [
          { transform: 'scale(1.28) rotate(-11deg)' },
          { transform: 'scale(0.92) rotate(-3deg)' },
          { transform: 'scale(1.04) rotate(1deg)' },
          { transform: 'scale(1) rotate(0deg)' }
        ],
        opts: { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      },
      star: {
        frames: [
          { transform: 'scale(1.12) rotate(0deg)' },
          { transform: 'scale(0.88) rotate(-12deg)' },
          { transform: 'scale(1.30) rotate(22deg)' },
          { transform: 'scale(1.12) rotate(0deg)' }
        ],
        opts: { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      },
      bump: {
        frames: [
          { transform: 'scale(1)' },
          { transform: 'scale(1.24)' },
          { transform: 'scale(1)' }
        ],
        opts: { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      },
      tab: {
        frames: [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(-4px) scale(1.1)' },
          { transform: 'translateY(0) scale(1)' }
        ],
        opts: { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      },
      mascot: {
        frames: [
          { transform: 'none' },
          { transform: 'translateY(-6px) rotate(-7deg) scale(1.06)' },
          { transform: 'translateY(-2px) rotate(6deg) scale(1.02)' },
          { transform: 'none' }
        ],
        opts: { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      }
    };
    const spec = specs[kind];
    if (!spec) return;
    try {
      el.animate(spec.frames, spec.opts);
    } catch (_) {}
  }
  function triggerNavBadgeBump(viewName) {
    if (prefersReducedMotion()) return;
    document.querySelectorAll(`[data-view="${viewName}"] .nav-count, [data-view="${viewName}"] .bottom-nav-badge`).forEach((b) => playUiMotion(b, 'bump'));
  }

  function getActiveGuestSavedCount() {
    const validEvents = new Set(getAllEventsIncludingArchived().map((e) => e.id));
    let n = 0;
    for (const id of state.savedIds) {
      if (isPlacePlanId(id) || validEvents.has(id)) n += 1;
    }
    return n;
  }

  async function toggleSaved(eventId) {
    // A second tap while the first is still checking the login would cancel it out.
    if (savesInFlight.has(eventId)) return;
    savesInFlight.add(eventId);
    try {
      // No account needed: a guest's favourites stay on this device and join the account at sign-in
      // (kept as pending edits, so the first sync sends them up).
      const user = state.user || (await ensureSignedInUser());
      if (state.savedIds.has(eventId)) {
        state.savedIds.delete(eventId);
        pendingSaveEdits.set(eventId, false);
        if (user) state.favCounts[eventId] = Math.max(0, getEventFavCount(eventId) - 1);
        showToast('已取消收藏');
      } else {
        if (!user && getActiveGuestSavedCount() >= 2) {
          setPendingAuthAction({ type: 'save', eventId });
          openAuthModal('saveLimit');
          return;
        }
        state.savedIds.add(eventId);
        pendingSaveEdits.set(eventId, true);
        if (user) state.favCounts[eventId] = getEventFavCount(eventId) + 1;
        showToast(user ? '已加入收藏（喺底部「收藏」睇返）' : '已暫存於呢部裝置（免登入可先存 2 項）');
        trackFunnel(user ? 'save_member' : 'save_guest', eventId);
      }
      saveBookmarks();
      renderAll();
      if (state.savedIds.has(eventId)) {
        triggerNavBadgeBump('plan');
        document.querySelectorAll(`[data-toggle-save="${cssEsc(eventId)}"] svg`).forEach((icon) => playUiMotion(icon, 'heart'));
      }
      if (state.savedIds.has(eventId) && (IN_APP_NAME || isInAppBrowser())) {
        setTimeout(() => maybeShowInstallPopup('after_save'), 700);
      } else if (state.savedIds.has(eventId) && state.savedIds.size === 1) {
        setTimeout(() => maybeShowInstallPopup('after_save'), 900);
      }
      if (!user) maybeShowSyncNudge();
    } finally {
      savesInFlight.delete(eventId);
    }
  }

  function exportSingleOrAllIcs(items) {
    if (!items.length) {
      showToast('尚未有可匯出嘅行程');
      return;
    }
    const allMap = new Map(getAllEventsIncludingArchived().map((e) => [e.id, e]));
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Kid Event HK//Family Planner//ZH',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH'
    ];

    for (const item of items) {
      const ev = resolvePlanTarget(item.eventId, allMap);
      if (!ev) continue;
      const dtCompact = item.date.replace(/-/g, '');
      const nextCompact = addDays(item.date, 1).replace(/-/g, '');
      const descParts = [
        ev.dateText ? `時間：${ev.dateText}` : '',
        ev.parking ? `泊車：${ev.parking}` : '',
        ev.costAge ? `費用／年齡：${ev.costAge}` : '',
        item.note ? `家庭備忘：${item.note}` : '',
        ev.links && ev.links[0] ? `連結：${ev.links[0].url}` : ''
      ].filter(Boolean);

      const safeDesc = descParts.join('\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
      const safeTitle = ev.title.replace(/,/g, '\\,').replace(/;/g, '\\;');
      const safeLoc = (ev.location || '').replace(/,/g, '\\,').replace(/;/g, '\\;');

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${item.id}@kideventhk.local`);
      if (item.time) {
        const endT = item.endTime || minutesToTime(timeToMinutes(item.time) + 60);
        lines.push(`DTSTART:${dtCompact}T${item.time.replace(':', '')}00`);
        lines.push(`DTEND:${dtCompact}T${endT.replace(':', '')}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${dtCompact}`);
        lines.push(`DTEND;VALUE=DATE:${nextCompact}`);
      }
      lines.push(`SUMMARY:${safeTitle}`);
      if (safeLoc) lines.push(`LOCATION:${safeLoc}`);
      if (safeDesc) lines.push(`DESCRIPTION:${safeDesc}`);
      if (ev.links && ev.links[0]) lines.push(`URL:${ev.links[0].url}`);
      lines.push('END:VEVENT');
    }

    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kid-event-hk-${state.selectedDate}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`已準備行事曆（共 ${items.length} 項），開啟即可加入手機行事曆`);
  }

  // --- Rendering ---
  function renderSyncUi() {
    document.body.classList.toggle('is-signed-in', Boolean(state.user));
    applyMemberAgeStage();
    const authBtn = document.getElementById('openAuthBtn');
    const authLabel = document.getElementById('authBtnLabel');
    if (authLabel) {
      if (state.user) {
        const meta = state.user.user_metadata || {};
        const displayName = meta.full_name || meta.name || (state.user.email || '').split('@')[0] || '會員';
        authLabel.textContent = displayName.length > 14 ? `${displayName.slice(0, 13)}…` : displayName;
      } else {
        authLabel.textContent = '登入／註冊';
      }
    }
    if (authBtn) {
      authBtn.classList.toggle('is-signed-in', Boolean(state.user));
      authBtn.setAttribute('aria-label', state.user ? `會員帳號：${state.user.email || '已登入'}` : '登入或註冊帳號');
    }

    const cloudStatusText = document.getElementById('cloudStatusText');
    if (cloudStatusText) {
      cloudStatusText.textContent = state.user
        ? `已登入 ${state.user.email || ''}｜收藏與自家活動會自動保存`
        : '每日自動更新全港最新親子活動｜撳心心即收藏，唔使登入';
    }

    const modalBody = document.getElementById('authModalBody');
    const authBackdrop = document.getElementById('authBackdrop');
    if (modalBody && authBackdrop && !authBackdrop.hidden) {
      renderAuthModalBody();
    }
  }

  const PASSWORD_TOGGLE = `<button type="button" class="icon-btn password-toggle" data-toggle-password aria-label="顯示密碼" aria-pressed="false"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-eye"></use></svg></button>`;

  // ---- Email reminders (members only, off until the member turns them on) ----
  const MAIL_AREAS = [['all', '全港'], ['hk', '香港島'], ['kln', '九龍'], ['nt', '新界及離島']];
  const MAIL_AGES = [['all', '所有年齡'], ['學前', '0 至 2 歲'], ['幼稚園', '3 至 5 歲'], ['小學', '6 歲以上']];

  function defaultMailPrefs() {
    const age = state.user && (state.user.user_metadata || {}).age_stage;
    return { digest: false, deadline: false, area: 'all', age: MAIL_AGES.some((a) => a[0] === age) ? age : 'all' };
  }

  async function loadMailPrefs() {
    if (!sbClient || !state.user) return;
    const uid = state.user.id;
    state.mailPrefsFor = uid;
    state.mailPrefs = null;
    try {
      const { data, error } = await sbClient
        .from('kid_mail_prefs')
        .select('digest,deadline,area,age')
        .eq('user_id', uid)
        .maybeSingle();
      if (error) throw error;
      if (!state.user || state.user.id !== uid) return;
      state.mailPrefs = data || defaultMailPrefs();
    } catch (_) {
      state.mailPrefsFor = '';
      return;
    }
    if (document.getElementById('signOutBtn')) renderAuthModalBody();
  }

  async function saveMailPrefs(patch) {
    if (!sbClient || !state.user) return;
    const before = state.mailPrefs || defaultMailPrefs();
    const next = { ...before, ...patch };
    state.mailPrefs = next;
    renderAuthModalBody();
    try {
      const { error } = await sbClient.from('kid_mail_prefs').upsert({
        user_id: state.user.id,
        digest: next.digest,
        deadline: next.deadline,
        area: next.area,
        age: next.age,
        updated_at: new Date().toISOString()
      });
      if (error) throw error;
      if ('digest' in patch) trackFunnel(patch.digest ? 'mail_on' : 'mail_off', 'digest');
      if ('deadline' in patch) trackFunnel(patch.deadline ? 'mail_on' : 'mail_off', 'deadline');
      showToast(next.digest || next.deadline ? '已儲存電郵提醒設定' : '已停止所有電郵提醒');
    } catch (_) {
      state.mailPrefs = before;
      renderAuthModalBody();
      showToast('未能儲存電郵提醒設定，請稍後再試');
    }
  }

  function mailPrefsHtml() {
    const p = state.mailPrefs;
    if (!p) return '';
    const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label)}</option>`).join('');
    return `
        <div class="mail-prefs" id="mailPrefs">
          <h3 class="mail-prefs-title">電郵提醒</h3>
          <label class="checkbox-row mail-prefs-row">
            <input type="checkbox" data-mail-pref="deadline"${p.deadline ? ' checked' : ''}>
            <span>收藏嘅活動報名就快截止，提我</span>
          </label>
          <label class="checkbox-row mail-prefs-row">
            <input type="checkbox" data-mail-pref="digest"${p.digest ? ' checked' : ''}>
            <span>逢星期四，寄今個週末精選畀我</span>
          </label>
          <div class="mail-prefs-pick"${p.digest ? '' : ' hidden'}>
            <select class="select-input" data-mail-pref="area" aria-label="週末精選地區">${opts(MAIL_AREAS, p.area)}</select>
            <select class="select-input" data-mail-pref="age" aria-label="週末精選年齡">${opts(MAIL_AGES, p.age)}</select>
          </div>
          <p class="mail-prefs-note">隨時可以喺呢度熄，或者撳電郵入面嘅「取消訂閱」。</p>
        </div>`;
  }

  // Links inside our emails: ?unsub=<token> stops everything at once, ?mail=1 opens these settings.
  async function handleMailLinks() {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('unsub');
    const wantsSettings = params.get('mail') === '1';
    if (!token && !wantsSettings) return;
    params.delete('unsub');
    params.delete('mail');
    const qs = params.toString();
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
    } catch (_) {}
    if (token && sbClient && /^[0-9a-f-]{36}$/i.test(token)) {
      try {
        const { data, error } = await sbClient.rpc('kid_mail_unsubscribe', { p_token: token });
        if (error) throw error;
        showToast(data ? '已取消訂閱，唔會再收到 GO KIDS 電郵' : '呢條取消訂閱連結已失效');
        if (data) {
          trackFunnel('mail_off', 'link');
          state.mailPrefsFor = '';
        }
      } catch (_) {
        showToast('未能取消訂閱，請登入後喺會員帳號熄電郵提醒');
      }
      return;
    }
    if (wantsSettings) setTimeout(() => openAuthModal(state.user ? '' : 'mail'), 600);
  }

  function renderAuthModalBody() {
    const body = document.getElementById('authModalBody');
    const titleEl = document.getElementById('authModalTitle');
    if (!body) return;
    // Re-rendering must not wipe what the parent typed (a wrong password is often one letter off).
    const typedEmail = document.getElementById('authEmail')?.value;
    const typedPassword = document.getElementById('authPassword')?.value;
    const restoreTyped = () => {
      const em = document.getElementById('authEmail');
      if (em && typedEmail) em.value = typedEmail;
      const pw = document.getElementById('authPassword');
      if (pw && typedPassword) pw.value = typedPassword;
    };

    if (state.authMode === 'recover' && state.user) {
      if (titleEl) titleEl.textContent = '設定新密碼';
      body.innerHTML = `
        <p class="modal-desc">你已經用重設連結登入 ${esc(state.user.email || '')}。請設定新密碼，下次就用新密碼登入。</p>
        <form class="form-stack" id="authNewPasswordForm">
          <div class="form-row">
            <label class="field-label" for="authNewPassword">新密碼（最少 6 位字元）</label>
            <div class="password-wrap">
              <input type="password" id="authNewPassword" class="text-input" required minlength="6" autocomplete="new-password">
              ${PASSWORD_TOGGLE}
            </div>
          </div>
          ${state.authNotice ? `<div class="auth-status-msg is-${esc(state.authNotice.kind)}">${esc(state.authNotice.text)}</div>` : ''}
          <div class="modal-footer">
            <span class="info-text">設定後會保持登入</span>
            <button type="submit" class="btn btn-primary" id="authNewPasswordBtn">儲存新密碼</button>
          </div>
        </form>
      `;
      return;
    }

    if (state.authMode === 'reset' && !state.user) {
      if (titleEl) titleEl.textContent = '重設密碼';
      body.innerHTML = `
        <p class="modal-desc">輸入註冊時用嘅電郵，我哋會寄一條重設密碼連結畀你。撳連結返嚟就可以設定新密碼。</p>
        <form class="form-stack" id="authEmailForm">
          <div class="form-row">
            <label class="field-label" for="authEmail">電郵地址</label>
            <input type="email" id="authEmail" class="text-input" required autocomplete="email" value="${esc(state.rememberedEmail || '')}" placeholder="name@gmail.com">
          </div>
          ${state.authNotice ? `<div class="auth-status-msg is-${esc(state.authNotice.kind)}" id="authStatusMsg">${esc(state.authNotice.text)}</div>` : ''}
          <div class="modal-footer">
            <button type="button" class="text-btn" data-auth-mode="signin">返回密碼登入</button>
            <button type="submit" class="btn btn-primary" id="authSubmitBtn">寄重設密碼連結</button>
          </div>
        </form>
      `;
      restoreTyped();
      return;
    }

    if (state.user) {
      if (titleEl) titleEl.textContent = '會員帳號';
      const providerRaw = (state.user.app_metadata && state.user.app_metadata.provider) || 'email';
      const providerLabel =
        providerRaw === 'google'
          ? 'Google 帳號'
          : providerRaw === 'apple'
            ? 'Apple 帳號'
            : providerRaw === 'azure'
              ? 'Outlook / Microsoft 帳號'
              : '電郵帳號';

      const appInstallCardHtml = !isRunningAsApp()
        ? `<div class="auth-app-card">
             <div class="auth-app-card-copy">
               <strong>${isDesktopBrowser() ? '下載 GO KIDS HK 電腦 App' : '裝落手機主畫面當 App 用'}</strong>
               <span>${isDesktopBrowser() ? '獨立桌面視窗一撳即開，隨時同手機同步行程' : '免 App Store，一撳即睇你嘅同步收藏同行程'}</span>
             </div>
             <button type="button" class="btn btn-sm btn-outline" data-auth-open-install>${isDesktopBrowser() ? '下載電腦 App' : '立即安裝'}</button>
           </div>`
        : '';

      body.innerHTML = `
        <p class="modal-desc">已以 <strong>${esc(state.user.email || '')}</strong>（${esc(providerLabel)}）登入。你嘅收藏活動、自家新增活動同家庭行程已自動綁定至帳號。</p>
        <div class="auth-stats-row">
          <div class="auth-stat-cell">
            <span class="auth-stat-num">${state.savedIds.size}</span>
            <span class="auth-stat-label">已收藏／想去</span>
          </div>
          <div class="auth-stat-cell">
            <span class="auth-stat-num">${state.customEvents.length}</span>
            <span class="auth-stat-label">自家新增活動</span>
          </div>
          <div class="auth-stat-cell">
            <span class="auth-stat-num">${state.plans.length}</span>
            <span class="auth-stat-label">已排家庭行程</span>
          </div>
        </div>${appInstallCardHtml}${mailPrefsHtml()}
        <div class="modal-footer">
          <button type="button" class="text-btn" id="signOutBtn">登出帳號</button>
          <div class="modal-btn-group">
            <button type="button" class="btn btn-secondary" id="authGoAddEventBtn">新增自家活動</button>
            <button type="button" class="btn btn-primary" id="closeAuthDoneBtn">完成</button>
          </div>
        </div>
      `;
      return;
    }

    const guestSaved = getActiveGuestSavedCount();
    if (titleEl) {
      titleEl.textContent = state.authMode === 'magic'
        ? '用電郵連結登入'
        : state.authReason === 'saveLimit'
          ? `同步並繼續收藏（已暫存 ${guestSaved} 項）`
          : state.authReason === 'save' && guestSaved > 0
            ? `同步 ${guestSaved} 個收藏活動`
            : state.authReason === 'plan'
              ? '免費登入・排入「我的行程」'
              : '登入／免費註冊';
    }

    const reasonText =
      state.authReason === 'saveLimit'
        ? `已免費暫存 ${guestSaved} 項。登入後會自動加入第 3 項，並同步去手機及電腦 App。`
        : state.authReason === 'save'
          ? guestSaved > 0
            ? '免費登入之後，你收藏咗嘅活動手機同電腦 App 都同步睇到，仲可以排時間入「我的行程」。'
            : '免費登入即可無限收藏活動同「想去」好去處，手機同電腦 App 自動同步。'
          : state.authReason === 'savedFilter'
            ? '請先登入帳號，即可查看及篩選你收藏嘅親子活動。'
            : state.authReason === 'addEvent'
              ? '請先註冊或登入帳號，即可新增並管理自家親子活動。'
              : state.authReason === 'hide'
                ? '「我不感興趣」係會員功能。登入後，唔啱嘅活動會由橫幅同清單收起。'
                : state.authReason === 'plan'
                  ? '免費登入即可將活動／好去處排入「我的行程」並一鍵匯出手機日曆，電腦同手機 App 自動同步。'
                  : state.authReason === 'mail'
                    ? '登入之後，喺會員帳號可以開或者熄電郵提醒。'
                    : '';

    // One form for both: an existing email signs in, a new email gets an account on the spot (no confirmation email).
    const isMagic = state.authMode === 'magic';
    const submitLabel = isMagic ? '寄出登入連結' : '繼續';

    const perksHtml = `
      <ul class="auth-perks-list">
        <li>排入「我的行程」＋一鍵匯出 Google／Apple 手機日曆</li>
        <li>手機 App・電腦 App 雲端同步無限收藏同「想去」好去處</li>
        <li>可選每週四晚「今個週末精選」電郵提醒（隨時取消）</li>
      </ul>
    `;

    body.innerHTML = `
      ${reasonText ? `<div class="auth-gate-note">${esc(reasonText)}</div>` : '<p class="modal-desc">免費建立 GO KIDS HK 會員，瀏覽活動同公園全部免費，登入後即解鎖以下功能：</p>'}
      <div class="auth-provider-stack">
        <div id="googleGisMount" class="google-gis-mount" hidden></div>
        <button type="button" class="auth-provider-btn" data-oauth-provider="google">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-google"></use></svg>
          <span>使用 Google 繼續</span>
        </button>
        <button type="button" class="auth-provider-btn" data-oauth-provider="apple">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-apple"></use></svg>
          <span>使用 Apple 繼續</span>
        </button>
        <button type="button" class="auth-provider-btn" data-oauth-provider="azure">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-outlook"></use></svg>
          <span>使用 Outlook / Microsoft 繼續</span>
        </button>
        ${
          IN_APP_NAME || isInAppBrowser()
            ? renderInAppHintBox('auth')
            : ''
        }
        <p class="auth-oauth-note" id="authOAuthNote">Google 登入頁顯示 supabase.co 屬本站官方安全驗證，絕不讀取電郵內容。</p>
      </div>
      ${perksHtml}

      <div class="auth-divider"><span>或用 Google / Apple / Outlook 電郵</span></div>

      <form class="form-stack" id="authEmailForm">
        <div class="form-row">
          <label class="field-label" for="authEmail">電郵地址（支援 Gmail、iCloud、Outlook）</label>
          <input type="email" id="authEmail" class="text-input" required autocomplete="email" value="${esc(state.rememberedEmail || '')}" placeholder="name@gmail.com / @icloud.com / @outlook.com">
        </div>
        ${
          isMagic
            ? ''
            : `<div class="form-row">
                <label class="field-label" for="authPassword">密碼（新用戶就即場設定，最少 6 位）</label>
                <div class="password-wrap">
                  <input type="password" id="authPassword" class="text-input" required minlength="6" autocomplete="current-password" placeholder="輸入密碼">
                  ${PASSWORD_TOGGLE}
                </div>
                <button type="button" class="text-btn auth-forgot-btn" data-auth-mode="reset">忘記密碼？</button>
              </div>`
        }
        ${state.authNotice ? `<div class="auth-status-msg is-${esc(state.authNotice.kind)}" id="authStatusMsg" role="status" aria-live="polite">${esc(state.authNotice.text)}</div>` : '<div class="auth-status-msg" id="authStatusMsg" role="status" aria-live="polite" hidden></div>'}
        <div class="modal-footer">
          <span class="info-text">${isMagic ? '點擊收件箱連結即完成登入' : '新電郵會即刻開好帳號，唔使收驗證信'}</span>
          <button type="submit" class="btn btn-primary" id="authSubmitBtn">${submitLabel}</button>
        </div>
        <button type="button" class="text-btn auth-alt-btn" data-auth-mode="${isMagic ? 'signin' : 'magic'}">${isMagic ? '改用密碼登入' : '唔想用密碼？寄登入連結到電郵'}</button>
        <p class="auth-legal">登入即表示同意<a href="/privacy" target="_blank" rel="noopener">私隱政策</a>・<a href="/data-deletion" target="_blank" rel="noopener">刪除資料</a></p>
      </form>
    `;
    restoreTyped();
    applyOAuthAvailability();
    mountGoogleGisButton();
  }

  function renderKindFilter() {
    // Counts respect every other filter, so the numbers match what each tab will show.
    const others = getAllEvents().filter((ev) => matchesFilterIgnoringKind(ev));
    const counts = {
      all: others.length,
      limited: others.filter((ev) => matchesKind(ev, 'limited')).length,
      ongoing: others.filter((ev) => matchesKind(ev, 'ongoing')).length
    };
    document.querySelectorAll('[data-kind-filter]').forEach((btn) => {
      const active = btn.dataset.kindFilter === state.kindFilter;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('[data-kind-count]').forEach((el) => {
      el.textContent = counts[el.dataset.kindCount] ?? '';
    });
  }

  function matchesFilterIgnoringKind(ev) {
    const saved = state.kindFilter;
    state.kindFilter = 'all';
    try {
      return matchesFilter(ev);
    } finally {
      state.kindFilter = saved;
    }
  }

  // --- Live HK Observatory weather greeting (早晨／午安／晚安 + real weather + 落雨好去處 tag) ---
  const WEATHER_CACHE_KEY = 'kidEventHk.hkoWeather.v1';
  const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
  let hkWeatherState = null;

  const WEATHER_SVGS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><g class="wx-sun-rays"><path d="M12 2.2v2.2M12 19.6v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.2 12h2.2M19.6 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></g><circle class="wx-sun-core" cx="12" cy="12" r="4.6" fill="#fde68a"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path class="wx-moon" d="M19.2 14.6A8 8 0 0 1 9.4 4.8a8 8 0 1 0 9.8 9.8Z" fill="#e0e7ff"/><circle class="wx-star" cx="17.5" cy="6.2" r="1.1" fill="#f59e0b" stroke="none"/><circle class="wx-star wx-star-2" cx="20.2" cy="9.5" r="0.85" fill="#f59e0b" stroke="none"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path class="wx-cloud" d="M7.2 18h9.6a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7 8.4 3.8 3.8 0 0 0 7.2 18Z" fill="#e2e8f0"/></svg>',
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="#0f766e" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path class="wx-cloud" d="M6.8 14.2h10a3.6 3.6 0 0 0 .7-7.1A5 5 0 0 0 7.6 5.8 3.5 3.5 0 0 0 6.8 14.2Z" fill="#ccfbf1"/><path class="wx-drop" d="M9 16.5l-0.8 2.6"/><path class="wx-drop wx-drop-2" d="M13 16.5l-0.8 2.6"/><path class="wx-drop wx-drop-3" d="M17 16.5l-0.8 2.6"/></svg>',
    sunRain: '<svg viewBox="0 0 24 24" fill="none" stroke="#0f766e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><g class="wx-sun-rays" style="transform-origin:8.5px 8.5px"><path d="M8.5 2.8v1.4M2.8 8.5h1.4M4.5 4.5l1 1" stroke="#d97706"/></g><circle class="wx-sun-core" style="transform-origin:8.5px 8.5px" cx="8.5" cy="8.5" r="3" stroke="#d97706" fill="#fde68a"/><path class="wx-cloud" d="M8.5 14.8h8.3a3.2 3.2 0 0 0 .6-6.3 4.3 4.3 0 0 0-8.3-1 3.1 3.1 0 0 0-.6 7.3Z" fill="#ccfbf1"/><path class="wx-drop" d="M10.8 17l-0.7 2.4"/><path class="wx-drop wx-drop-2" d="M14.8 17l-0.7 2.4"/></svg>'
  };

  function getHkHour() {
    try {
      const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', hour12: false }).format(new Date()));
      return h === 24 ? 0 : h;
    } catch (_) {
      return new Date().getHours();
    }
  }

  function classifyHkoWeather(data) {
    const icon = Array.isArray(data && data.icon) ? Number(data.icon[0]) : 0;
    const temps = (data && data.temperature && data.temperature.data) || [];
    const hkoTemp = temps.find((t) => t.place === '香港天文台') || temps[0];
    const temp = hkoTemp && typeof hkoTemp.value === 'number' ? hkoTemp.value : null;
    const rainData = (data && data.rainfall && data.rainfall.data) || [];
    const maxRain = rainData.reduce((mx, r) => Math.max(mx, Number(r.max || 0)), 0);
    const warnings = Array.isArray(data && data.warningMessage) ? data.warningMessage.join(' ') : '';
    const isRainy = [53, 54, 62, 63, 64, 65].includes(icon) || maxRain >= 1 || /暴雨|雷暴/.test(warnings);

    let kind = getHkHour() >= 18 || getHkHour() < 6 ? 'moon' : 'sun';
    let label = '';
    if ([53, 54].includes(icon)) { kind = 'sunRain'; label = '間有驟雨'; }
    else if ([62, 63, 64, 65].includes(icon) || isRainy) { kind = 'rain'; label = icon === 62 ? '微雨' : icon === 65 ? '雷暴' : '有雨'; }
    else if ([50, 51, 52, 90].includes(icon)) { kind = 'sun'; label = icon === 50 ? '陽光充沛' : '間有陽光'; }
    else if ([70, 71, 72, 73, 74, 75, 76, 77].includes(icon)) { kind = 'moon'; label = '天色良好'; }
    else if ([60, 61, 80, 81, 82, 83, 84, 85, 91, 92, 93].includes(icon)) {
      kind = 'cloud';
      label = icon === 93 ? '天氣寒冷' : icon === 92 ? '清涼' : '多雲';
    }
    return { icon, kind, label, temp, isRainy };
  }

  function renderHomeGreeting() {
    const wrap = document.getElementById('homeGreetingWrap');
    if (!wrap) return;
    wrap.hidden = state.view !== 'calendar';
    if (wrap.hidden) return;

    const hour = getHkHour();
    const isEn = Boolean(window.GK_I18N && window.GK_I18N.lang === 'en');
    const titleEl = document.getElementById('greetingTitle');
    const iconEl = document.getElementById('greetingWeatherIcon');
    const metaEl = document.getElementById('greetingWeatherMeta');
    const rainBtn = document.getElementById('greetingRainTag');

    const greetingText = hour >= 5 && hour < 12
      ? (isEn ? 'Good morning!' : '早晨！')
      : hour >= 12 && hour < 18
        ? (isEn ? 'Good afternoon!' : '午安！')
        : (isEn ? 'Good evening!' : '晚安！');
    if (titleEl) titleEl.textContent = greetingText;

    const fallbackKind = hour >= 6 && hour < 18 ? 'sun' : 'moon';
    const w = hkWeatherState;
    const activeKind = (w && w.kind) || fallbackKind;
    if (iconEl) iconEl.innerHTML = WEATHER_SVGS[activeKind] || WEATHER_SVGS.sun;

    if (metaEl) {
      if (w && (w.label || w.temp != null)) {
        const enMap = { '間有驟雨': 'Showers', '微雨': 'Light rain', '雷暴': 'Thunderstorm', '有雨': 'Rainy', '陽光充沛': 'Sunny', '間有陽光': 'Bright', '天色良好': 'Clear', '天氣寒冷': 'Cold', '清涼': 'Cool', '多雲': 'Cloudy' };
        const txt = isEn ? (enMap[w.label] || w.label) : w.label;
        const parts = [txt, w.temp != null ? `${w.temp}°C` : ''].filter(Boolean);
        metaEl.textContent = parts.join(' ');
        metaEl.hidden = false;
      } else {
        metaEl.hidden = true;
      }
    }

    if (rainBtn) {
      const showRain = Boolean(w && w.isRainy);
      rainBtn.hidden = !showRain;
      if (showRain) {
        const active = hasFilterValue('indoor');
        rainBtn.classList.toggle('is-active', active);
        rainBtn.setAttribute('aria-pressed', String(active));
        const span = rainBtn.querySelector('span');
        if (span) {
          span.textContent = active
            ? (isEn ? 'Rainy-day picks on' : '已篩選落雨好去處')
            : (isEn ? 'Rainy-day picks' : '落雨好去處');
        }
      }
    }
  }

  function loadHkWeather() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(WEATHER_CACHE_KEY) || 'null');
      if (cached && cached.ts && Date.now() - cached.ts < WEATHER_CACHE_TTL_MS && cached.state) {
        hkWeatherState = cached.state;
        renderHomeGreeting();
        return;
      }
    } catch (_) {}
    fetch('https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=tc')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        hkWeatherState = classifyHkoWeather(data);
        try {
          sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ ts: Date.now(), state: hkWeatherState }));
        } catch (_) {}
        renderHomeGreeting();
      })
      .catch(() => {});
  }

  function renderHeaderAndStats(filteredEvents) {
    renderHomeGreeting();
    const meta = (state.dataset && state.dataset.meta) || {};
    const origin = getActiveOrigin();
    const brandMeta = document.getElementById('brandMeta');
    if (brandMeta) {
      brandMeta.textContent = '輕鬆計劃，把時間留給孩子。';
    }
    renderKindFilter();

    const nearChip = document.getElementById('nearFilterChip');
    if (nearChip) {
      nearChip.hidden = origin.key === 'none';
      nearChip.textContent = `近${origin.label}`;
      if (origin.key === 'none' && hasFilterValue('near')) {
        toggleFilterValue('near');
      }
    }

    document.querySelectorAll('[data-travel-mode]').forEach((btn) => {
      const active = btn.dataset.travelMode === state.travelMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const navPlanCount = document.getElementById('navPlanCount');
    if (navPlanCount) {
      const activePlans = state.plans.filter((p) => !p.done);
      const plannedEventIds = new Set(activePlans.map((p) => p.eventId));
      let extraSaved = 0;
      for (const id of state.savedIds) {
        if (!plannedEventIds.has(id) && !isVisited(id)) extraSaved += 1;
      }
      navPlanCount.textContent = String(activePlans.length + extraSaved);
    }

    populateDistrictSelect();
    renderAgeSelect();

    const activeTotal = getAllEvents().length;
    const archivedCount = getArchivedEvents().length;
    const resultCount = document.getElementById('resultCount');
    if (resultCount) {
      resultCount.textContent = archivedCount > 0
        ? `顯示 ${filteredEvents.length} / ${activeTotal} 項活動（已歸檔 ${archivedCount} 項）`
        : `顯示 ${filteredEvents.length} / ${activeTotal} 項活動`;
    }

    const dateInput = document.getElementById('dateFilterInput');
    const dateControl = document.getElementById('dateFilterControl');
    const dateDisplay = document.getElementById('dateFilterDisplay');
    const dateClear = document.getElementById('dateFilterClear');
    if (dateInput && dateInput.value !== (state.dateFilter || '')) {
      dateInput.value = state.dateFilter || '';
    }
    if (dateControl) dateControl.classList.toggle('is-active', Boolean(state.dateFilter));
    if (dateClear) dateClear.hidden = !state.dateFilter;
    if (dateDisplay) {
      if (state.dateFilter && /^\d{4}-\d{2}-\d{2}$/.test(state.dateFilter)) {
        const [, mm, dd] = state.dateFilter.split('-').map(Number);
        const wd = WEEKDAYS_ZH[parseIso(state.dateFilter).getDay()].replace('星期', '週');
        dateDisplay.textContent = `${mm}月${dd}日（${wd}）`;
      } else {
        dateDisplay.textContent = '不限日期';
      }
    }

    const exploreListCount = document.getElementById('exploreListCount');
    if (exploreListCount) exploreListCount.textContent = String(filteredEvents.length);
    document.querySelectorAll('[data-explore-mode]').forEach((btn) => {
      const active = btn.dataset.exploreMode === state.exploreMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const exploreSortWrap = document.getElementById('exploreSortWrap');
    if (exploreSortWrap) exploreSortWrap.hidden = state.exploreMode !== 'list';
    const calWorkbench = document.getElementById('calendarWorkbench');
    const exploreListPane = document.getElementById('exploreListPane');
    if (calWorkbench) calWorkbench.hidden = state.exploreMode === 'list';
    if (exploreListPane) exploreListPane.hidden = state.exploreMode !== 'list';

    const hasFilterActive =
      state.filter !== 'all' ||
      state.kindFilter !== 'all' ||
      Boolean(state.dateFilter) ||
      state.district !== 'all' ||
      state.ageStage !== 'all' ||
      Boolean(state.search.trim()) ||
      (state.view === 'map' && state.mapLimitedOnly);

    const clearBtn = document.getElementById('clearFilterBtn');
    if (clearBtn) {
      clearBtn.hidden = !hasFilterActive;
    }

    const activeBar = document.getElementById('activeFilterBar');
    const activeSummary = document.getElementById('activeFilterSummary');
    const jumpDirBtn = document.getElementById('jumpDirFromFilterBtn');
    // The big summary bar was too loud; a small 重設 button sits at the end of the filter row instead.
    const chipReset = document.getElementById('chipResetBtn');
    if (chipReset) chipReset.hidden = !hasFilterActive;
    if (activeBar && activeSummary) {
      activeBar.hidden = true;
      if (jumpDirBtn) {
        jumpDirBtn.hidden = !hasFilterActive || (state.view === 'directory' && state.exploreMode === 'list');
      }
      if (hasFilterActive) {
        const filterNames = {
          free: '免費',
          near: `近${origin.label}`,
          parking: '明確泊車',
          saved: '已收藏',
          indoor: '室內／落雨',
          morning: '早',
          afternoon: '午',
          night: '晚',
          praise: '好評中',
          hidden: '我不感興趣'
        };
        const parts = [];
        if (state.dateFilter) parts.push(`日期「${formatShortDate(state.dateFilter)}」`);
        if (state.kindFilter === 'limited') parts.push('限時活動');
        else if (state.kindFilter === 'ongoing') parts.push('長期展覽');
        if (state.district !== 'all') parts.push(`地區「${getDistrictOptionLabel(state.district)}」`);
        if (state.ageStage !== 'all') parts.push(`年齡「${AGE_STAGE_LABEL[state.ageStage]}」`);
        if (state.filter !== 'all') parts.push(`標籤「${getFilterList().map((f) => filterNames[f] || f).join('＋')}」`);
        if (state.search.trim()) parts.push(`搜尋「${state.search.trim()}」`);
        if (state.view === 'map' && state.mapLimitedOnly) parts.push('地圖只睇限定');
        activeSummary.textContent = `目前正套用篩選：${parts.join('、')}（顯示 ${filteredEvents.length} / ${activeTotal} 項活動）`;
        if (chipReset) chipReset.title = `${activeSummary.textContent}，㩒一下重設`;
      }
    }

    const sourceStamp = document.getElementById('sourceStamp');
    if (sourceStamp) {
      const syncedRaw = meta.syncedAt || '';
      const syncedDate = syncedRaw ? syncedRaw.slice(0, 10) : getTodayIso();
      sourceStamp.textContent = `育兒活動集匯｜最後更新：${syncedDate}`;
    }

    renderSyncUi();

    document.querySelectorAll('[data-view]').forEach((btn) => {
      const active = btn.dataset.view === state.view;
      btn.classList.toggle('is-active', active);
      if (btn.getAttribute('role') === 'tab') {
        btn.setAttribute('aria-selected', String(active));
      } else {
        btn.setAttribute('aria-current', active ? 'page' : 'false');
      }
    });

    const viewMap = {
      calendar: 'viewCalendar',
      weekends: 'viewWeekends',
      directory: 'viewDirectory',
      plan: 'viewPlan',
      map: 'viewMap',
      places: 'viewPlaces'
    };
    Object.entries(viewMap).forEach(([k, id]) => {
      const el = document.getElementById(id);
      if (el) el.hidden = state.view !== k;
    });

    const activePrice = hasFilterValue('free') ? 'free' : hasFilterValue('收費活動') ? '收費活動' : 'all';
    document.querySelectorAll('#priceFilter [data-price-filter]').forEach((btn) => {
      const active = btn.dataset.priceFilter === activePrice;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const hasCategoryActive = getCategoryFilterList().length > 0;
    document.querySelectorAll('#filterStrip .chip[data-filter]').forEach((chip) => {
      const active = chip.dataset.filter === 'all' ? !hasCategoryActive : hasFilterValue(chip.dataset.filter);
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    updateChipCounts();
  }

  // Each control shows how many events it matches inside the current area, age, date, kind, search & other active groups.
  function updateChipCounts() {
    const all = getAllEvents();
    const saved = state.filter;
    const activeList = getFilterList().filter((f) => f !== 'hidden');
    const withoutGroup = (groupName) => activeList.filter((f) => (FILTER_GROUPS[f] || f) !== groupName);
    try {
      const nonPrice = withoutGroup('price');
      document.querySelectorAll('#priceFilter [data-price-count]').forEach((el) => {
        const pf = el.dataset.priceCount;
        state.filter = [...nonPrice, pf].join('+');
        el.textContent = String(all.filter(matchesFilter).length);
      });
      document.querySelectorAll('#filterStrip .chip[data-filter]:not(.chip-hidden)').forEach((chip) => {
        const f = chip.dataset.filter;
        if (f === 'all') {
          const rest = activeList.filter((x) => !CATEGORY_FILTERS.includes(x));
          state.filter = rest.length ? rest.join('+') : 'all';
        } else {
          const g = FILTER_GROUPS[f] || f;
          const rest = withoutGroup(g);
          state.filter = [...rest, f].join('+');
        }
        const n = all.filter(matchesFilter).length;
        let badge = chip.querySelector('.chip-count');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'chip-count';
          badge.setAttribute('aria-hidden', 'true');
          chip.appendChild(badge);
        }
        badge.textContent = String(n);
      });
    } finally {
      state.filter = saved;
    }
  }

  function pickFeaturedBannerEvents(filteredEvents) {
    const today = getTodayIso();
    const { sat, sun } = getCurrentWeekend();
    const nextSat = addDays(sat, 7);
    const nextSun = addDays(sun, 7);
    const priorityDates = [sat, sun, nextSat, nextSun].filter((d) => d >= today);
    const fallbackDate = priorityDates[0] || today;

    const scored = filteredEvents
      .filter((ev) => !ev.isAlert)
      .map((ev) => {
        let score = 0;
        let featureDate = '';
        let featureNote = '';
        if (getEventPhoto(ev)) score += 40;
        score += Math.min(18, getEventFavCount(ev.id) * 4);
        for (let i = 0; i < priorityDates.length; i++) {
          const d = priorityDates[i];
          const sp = (ev.specialDates || []).find((s) => s.date === d);
          if (sp && !isSessionExpiredOnDate(ev, d, { today, specialOnly: true })) {
            score += i < 2 ? 35 : 22;
            if (!featureDate) {
              featureDate = d;
              featureNote = sp.note;
            }
          } else if (ev.dates && ev.dates.includes(d) && !isSessionExpiredOnDate(ev, d, { today })) {
            score += i < 2 ? 28 : 18;
            if (!featureDate) featureDate = d;
          }
        }
        if (ev.isFree) score += 8;
        if (isNearActiveOrigin(ev)) score += 10;
        if (ev.parkingLevel === 'confirmed') score += 6;
        if (!featureDate) {
          const nextEvDate = (ev.dates || []).find((d) => d > today || (d === today && !isSessionExpiredOnDate(ev, today, { today })));
          const nextSpecial = (ev.specialDates || []).find((s) => s.date && (s.date > today || (s.date === today && !isSessionExpiredOnDate(ev, today, { today, specialOnly: true }))));
          featureDate = nextEvDate || (nextSpecial && nextSpecial.date) || fallbackDate;
        }
        return { ev, score, featureDate, featureNote };
      })
      .sort((a, b) => (a.featureDate || '9999-12-31').localeCompare(b.featureDate || '9999-12-31') || b.score - a.score);

    // A wider pool than the 8 shown, so fair rotation can bring different weekend picks forward.
    return scored.filter((x) => x.score > 0).slice(0, 24);
  }

  // Last day an event can still be visited (from today on), or null if it is already over.
  function getLastOpenDate(ev, today) {
    if (ev.scheduleType === 'dated') {
      const future = (ev.dates || []).filter((d) => d > today || (d === today && !isSessionExpiredOnDate(ev, today, { today }))).sort();
      return future.length ? future[future.length - 1] : null;
    }
    if (ev.scheduleType === 'ongoing' && ev.ongoingRange && ev.ongoingRange.end >= today) return ev.ongoingRange.end;
    return null;
  }

  function getNextOpenDate(ev, today) {
    if (ev.scheduleType === 'dated') {
      return (ev.dates || []).filter((d) => d > today || (d === today && !isSessionExpiredOnDate(ev, today, { today }))).sort()[0] || null;
    }
    if (ev.scheduleType === 'ongoing' && ev.ongoingRange) {
      if (ev.ongoingRange.start > today) return ev.ongoingRange.start;
      if (isSessionExpiredOnDate(ev, today, { today })) {
        const tomorrow = addDays(today, 1);
        return ev.ongoingRange.end >= tomorrow ? tomorrow : null;
      }
      return today;
    }
    return null;
  }

  function sortPicksNearestFirst(picks) {
    const today = getTodayIso();
    return demoteWidelyHidden(fairOrder(picks)).sort((a, b) => {
      const da = a.key || a.featureDate || '9999-12-31';
      const db = b.key || b.featureDate || '9999-12-31';
      if (da !== db) return da.localeCompare(db);
      const ta = getTimeSortMinutesForDate(a.ev, da, { today, specialOnly: Boolean(a.isSpecialOnOngoing) });
      const tb = getTimeSortMinutesForDate(b.ev, db, { today, specialOnly: Boolean(b.isSpecialOnOngoing) });
      return ta - tb;
    });
  }

  // Top rail: only what is on today (excluding sessions already ended). Nearest time first.
  function pickTodayEvents(filteredEvents) {
    const today = getTodayIso();
    const bucket = getDayBucket(today, filteredEvents);
    const picks = [];
    for (const entry of bucket.dated) {
      const ev = entry.event;
      if (entry.isSpecialOnOngoing) {
        picks.push({ ev, featureDate: today, featureNote: entry.highlight || '', stamp: '長駐｜今日特別場次', tone: 'is-soon', endsToday: false, isSpecialOnOngoing: true });
        continue;
      }
      const last = getLastOpenDate(ev, today);
      const endsToday = last === today;
      const stamp = endsToday ? '限定｜今日截止' : `限定｜今日・至 ${formatShortDate(last)}`;
      picks.push({ ev, featureDate: today, featureNote: entry.highlight || '', stamp, tone: endsToday ? 'is-urgent' : 'is-soon', endsToday });
    }
    for (const ev of bucket.ending) {
      if (picks.some((p) => p.ev.id === ev.id)) continue;
      picks.push({ ev, featureDate: today, featureNote: '', stamp: '長駐｜今日截止', tone: 'is-urgent', endsToday: true });
    }
    return sortPicksNearestFirst(picks);
  }

  // Second rail: the rest of the week (tomorrow to 6 days on) — strictly nearest date & time first.
  function pickWeekEvents(filteredEvents, todayIds) {
    const today = getTodayIso();
    const from = addDays(today, 1);
    const to = addDays(today, 6);
    const picks = [];
    for (const ev of filteredEvents) {
      if (ev.isAlert || todayIds.has(ev.id)) continue;
      if (ev.scheduleType === 'dated') {
        const next = getNextOpenDate(ev, from);
        if (!next || next > to) continue;
        const wd = WEEKDAYS_ZH[parseIso(next).getDay()].replace('星期', '週');
        picks.push({ ev, key: next, kind: 'start', featureDate: next, featureNote: '', stamp: `限定｜${formatShortDate(next)} ${wd}`, tone: 'is-soon' });
      } else if (ev.scheduleType === 'ongoing' && ev.ongoingRange) {
        const { start, end } = ev.ongoingRange;
        if (start >= from && start <= to) {
          picks.push({ ev, key: start, kind: 'start', featureDate: start, featureNote: '', stamp: `長駐｜${formatShortDate(start)} 開始`, tone: 'is-soon' });
        } else if (start <= today && end >= from && end <= to) {
          const daysLeft = Math.round((parseIso(end) - parseIso(today)) / 86400000);
          const stamp = daysLeft === 1 ? '長駐｜聽日截止' : `長駐｜${formatShortDate(end)} 截止`;
          picks.push({ ev, key: end, kind: 'end', featureDate: getNextOpenDate(ev, today) || end, featureNote: '', stamp, tone: 'is-soon' });
        }
      }
    }
    return sortPicksNearestFirst(picks);
  }

  function pickOngoingEvents(filteredEvents) {
    const today = getTodayIso();
    return filteredEvents
      .filter((ev) => ev.scheduleType === 'ongoing' && ev.ongoingRange && ev.ongoingRange.end >= today)
      .sort((a, b) => a.ongoingRange.end.localeCompare(b.ongoingRange.end))
      .map((ev) => ({
        ev,
        featureDate: getNextOpenDate(ev, today),
        featureNote: '',
        stamp: ev.ongoingRange.start > today ? `長駐｜${formatShortDate(ev.ongoingRange.start)} 開始` : `長駐｜至 ${formatShortDate(ev.ongoingRange.end)}`,
        tone: 'is-ongoing'
      }));
  }

  // Fair rotation for the home rails. Each device keeps a light count of which banners it has
  // actually seen (once per day per event). Unseen events come first, then the least seen; ties
  // are shuffled with a per-device, per-day seed, so every event gets its turn at the front.
  const RAIL_SEEN_KEY = 'kidEventHk.railSeen.v1';
  const RAIL_SALT_KEY = 'kidEventHk.railSalt.v1';
  let railSeenCache = null;
  function loadRailSeen() {
    if (railSeenCache) return railSeenCache;
    try { railSeenCache = JSON.parse(localStorage.getItem(RAIL_SEEN_KEY) || '{}') || {}; } catch { railSeenCache = {}; }
    return railSeenCache;
  }
  function getRailSalt() {
    try {
      let salt = localStorage.getItem(RAIL_SALT_KEY);
      if (!salt) { salt = Math.random().toString(36).slice(2, 10); localStorage.setItem(RAIL_SALT_KEY, salt); }
      return salt;
    } catch { return 'x'; }
  }
  function seededRank(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // Order uses the counts as they were when the page opened, so cards don't jump around while
  // someone is scrolling or saving; the new counts take effect on the next visit.
  let railSeenSnapshot = null;
  function fairOrder(picks) {
    if (!railSeenSnapshot) railSeenSnapshot = JSON.parse(JSON.stringify(loadRailSeen()));
    const seen = railSeenSnapshot;
    const seed = `${getTodayIso()}|${getRailSalt()}|`;
    return picks
      .map((p) => ({ p, n: (seen[p.ev.id] && seen[p.ev.id].n) || 0, r: seededRank(seed + p.ev.id) }))
      .sort((a, b) => a.n - b.n || a.r - b.r)
      .map((x) => x.p);
  }
  function markRailSeen(eventId) {
    const seen = loadRailSeen();
    const today = getTodayIso();
    const row = seen[eventId] || { n: 0, d: '' };
    if (row.d === today) return;
    seen[eventId] = { n: row.n + 1, d: today };
    // Keep the store small: drop rows not seen for 60 days.
    const cutoff = addDays(today, -60);
    for (const [id, r] of Object.entries(seen)) if (!r || r.d < cutoff) delete seen[id];
    try { localStorage.setItem(RAIL_SEEN_KEY, JSON.stringify(seen)); } catch { /* private mode: rotation still works per day */ }
  }
  let railSeenObserver = null;
  function observeRailSeen() {
    if (!('IntersectionObserver' in window)) return;
    if (!railSeenObserver) {
      railSeenObserver = new IntersectionObserver((entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const id = e.target.querySelector('[data-open-event]')?.dataset.openEvent;
          if (id) markRailSeen(id);
          railSeenObserver.unobserve(e.target);
        }
      }, { threshold: 0.6 });
    }
    railSeenObserver.disconnect();
    document.querySelectorAll('#decideRail .featured-banner, #weekRail .featured-banner, #ongoingRail .featured-banner')
      .forEach((el) => {
        if (railSeenObserver) railSeenObserver.observe(el);
        const img = el.querySelector('.banner-media-img');
        if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > img.naturalWidth * 1.12) {
          img.classList.add('is-poster');
        }
      });
  }

  function formatMinutesHHMM(mins) {
    const m = ((mins % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
  }

  // Concise time label for a card on `dateIso` (e.g. "10:00–18:00" or remaining sessions today).
  function getEventTimeDisplayForDate(ev, dateIso, opts = {}) {
    const bounds = getEventTimeBoundsForDate(ev, dateIso, opts);
    if (!bounds.ranges.length) return '';
    const today = opts.today || getTodayIso();
    let list = bounds.ranges;
    if (dateIso === today) {
      const nowMin = opts.nowMin != null ? opts.nowMin : getNowHkMinutes();
      const active = list.filter((r) => r.end > nowMin);
      if (active.length) list = active;
    }
    const seen = new Set();
    const labels = [];
    for (const r of list.slice().sort((a, b) => a.start - b.start || a.end - b.end)) {
      const label = `${formatMinutesHHMM(r.start)}–${formatMinutesHHMM(r.end)}`;
      if (seen.has(label)) continue;
      seen.add(label);
      labels.push(label);
      if (labels.length >= 2) break;
    }
    return labels.join('・');
  }

  function buildFeaturedBannersHtml(filteredEvents, picksOverride) {
    const picks = picksOverride || demoteWidelyHidden(fairOrder(pickFeaturedBannerEvents(filteredEvents))).slice(0, 8);
    if (!picks.length) return '';

    return picks
      .map(({ ev, featureDate, featureNote, stamp, tone, isSpecialOnOngoing }) => {
        const planned = isPlanned(ev.id, featureDate);
        const distLabel = formatDistanceLabel(ev);
        const nearNow = isNearActiveOrigin(ev);
        const photo = renderEventPhoto(ev, 'banner-media-img');
        const stampText = stamp || (ev.scheduleType === 'dated' || featureNote
          ? `${formatShortDate(featureDate)} ${WEEKDAYS_ZH[parseIso(featureDate).getDay()].replace('星期', '週')}`
          : '聖誕檔期熱選');
        const timeDisplay = getEventTimeDisplayForDate(ev, featureDate, { specialOnly: Boolean(isSpecialOnOngoing) });
        const copy = featureNote || ev.summary || ev.dateText || '';

        return `
          <article class="featured-banner">
            ${photo ? `<button type="button" class="banner-media-btn" data-open-event="${esc(ev.id)}" aria-label="查看 ${esc(ev.title)} 詳情">${photo}</button>` : ''}
            <div class="banner-body">
              <div class="banner-stamp-row">
                <span class="banner-date-stamp${tone ? ` ${tone}` : ''}">${esc(stampText)}</span>
                ${timeDisplay ? `<span class="banner-time-chip">${esc(timeDisplay)}</span>` : ''}
              </div>
              <button type="button" class="banner-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
              <div class="item-meta-strip banner-meta-row">
                <span class="meta-cell">${ICONS.mapPin}<span>${esc(ev.district || ev.location)}</span></span>
                ${ev.isFree ? '<span class="tag tag-free">免費</span>' : ''}
                ${ev.isPaid || (ev.tags || []).includes('收費活動') ? '<span class="tag tag-paid">收費活動</span>' : ''}
                ${ev.parkingShort ? `<span class="meta-cell">${ICONS.car}<span>${esc(ev.parkingShort)}</span></span>` : ''}
              </div>
              <div class="item-badges">
                ${eventCategoryTags(ev).slice(0, 2).join('')}
                ${distLabel ? `<span class="tag ${nearNow ? 'tag-near' : ''}">${esc(distLabel)}</span>` : ''}
                ${isKlookEvent(ev) ? '<span class="tag tag-klook">from Klook</span>' : ''}
              </div>
              <p class="banner-highlight">${esc(copy)}</p>
              <div class="banner-actions">
                ${renderCalendarLink(ev, featureDate)}
                <button type="button" class="btn btn-sm banner-detail-btn" data-open-event="${esc(ev.id)}">查看詳情</button>
                <span class="banner-icon-actions">${renderHideLabelButton(ev)}<span class="banner-icon-group">${renderSaveIconButton(ev)}${renderShareIconButton(ev)}</span></span>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // --- A post's own list ---
  // Each social post links to /go/<source>-<key> (th- Threads, ig- Instagram, fb- Facebook), which lands on
  // ?list=<source>-<key>. lists.json holds key → { title, sub, ids }; the events show first, in the post's order.
  async function loadPostList() {
    if (!state.listSlug || !/^https?:$/.test(location.protocol)) return;
    try {
      const res = await fetch('./lists.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const lists = await res.json();
      const key = state.listSlug.replace(/^(th|ig|fb|wa)-/, '');
      const def = lists[state.listSlug] || lists[key];
      if (!def || !Array.isArray(def.ids) || !def.ids.length) return;
      state.listDef = { title: String(def.title || ''), sub: String(def.sub || ''), ids: def.ids.map(String) };
      trackFunnel('list_land', state.listSlug);
      renderAll();
    } catch (_) {}
  }

  async function loadEventGuides() {
    if (!/^https?:$/.test(location.protocol)) return;
    try {
      const res = await fetch('./events-guides.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data === 'object') {
        state.guidesMap = data;
        if (state.activeEventId) renderDetailDrawer();
      }
    } catch (_) {}
  }

  function getGuideEntryForEvent(ev) {
    const raw = state.guidesMap && state.guidesMap[ev.id];
    if (!raw) return { overview: '', highlights: [], links: [] };
    if (Array.isArray(raw)) return { overview: '', highlights: [], links: raw };
    return {
      overview: typeof raw.overview === 'string' ? raw.overview : '',
      highlights: Array.isArray(raw.highlights) ? raw.highlights : [],
      links: Array.isArray(raw.links) ? raw.links : []
    };
  }

  function renderGuideLinksHtml(ev) {
    const merged = [];
    const seen = new Set();
    const pushLink = (item) => {
      if (!item || !item.url || !isHttpsUrl(item.url) || seen.has(item.url)) return;
      seen.add(item.url);
      merged.push({ label: String(item.label || '活動介紹'), url: String(item.url) });
    };
    if (Array.isArray(ev.guideLinks)) ev.guideLinks.forEach(pushLink);
    getGuideEntryForEvent(ev).links.forEach(pushLink);

    const searchQuery = `${ev.title || ''} 香港 介紹 攻略`.trim();
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
    const curatedHtml = merged
      .map(
        (g) =>
          `<a class="ext-link-btn is-guide-link" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>${esc(g.label)}</span></a>`
      )
      .join('');
    const searchHtml = `<a class="ext-link-btn is-guide-search" href="${esc(searchUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.search}<span>搜尋現場直擊／攻略</span></a>`;
    return `<div class="detail-guide-box"><div class="link-list">${curatedHtml}${searchHtml}</div></div>`;
  }

  function buildEventOverviewHtml(ev) {
    if (!ev) return '';
    const isEn = Boolean(window.GK_I18N && window.GK_I18N.lang === 'en');
    const guide = getGuideEntryForEvent(ev);

    // Only highlight WHAT to experience/see (never duplicate 費用與年齡, 日期時間, or 停車場 shown right below).
    const bullets = [];
    let leadText = '';

    if (!isEn && (guide.overview || guide.highlights.length)) {
      leadText = guide.overview || '';
      for (const h of guide.highlights.slice(0, 4)) {
        if (h && h.title && h.text) bullets.push({ title: String(h.title), text: String(h.text) });
      }
    } else {
      const summary = String(ev.summary || '').trim();
      if (summary) {
        const sentences = summary
          .split(isEn ? /(?<=[.!?])\s+/ : /[。；;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (sentences.length >= 2) {
          leadText = sentences[0] + (isEn ? '' : '。');
          for (const s of sentences.slice(1, 4)) {
            bullets.push({ title: '', text: s + (isEn || /[。！？!?.]$/.test(s) ? '' : '。') });
          }
        } else {
          leadText = summary;
        }
      }
    }

    // Compact source & guide chips (media reports + 1-tap search)
    const pills = [];
    const seenPill = new Set();
    const addPill = (label, url, cls = '') => {
      if (!url || !isHttpsUrl(url) || seenPill.has(url)) return;
      seenPill.add(url);
      pills.push(`<a class="ov-source-pill${cls ? ` ${cls}` : ''}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`);
    };
    if (Array.isArray(ev.guideLinks)) {
      for (const g of ev.guideLinks.slice(0, 2)) addPill(String(g.label || '現場直擊'), g.url, 'is-media');
    }
    for (const g of guide.links.slice(0, 2)) {
      addPill(String(g.label || '現場直擊'), g.url, 'is-media');
    }
    const searchQuery = `${ev.title || ''} 香港 介紹 攻略`.trim();
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`;
    pills.push(`<a class="ov-source-pill" href="${esc(searchUrl)}" target="_blank" rel="noopener noreferrer">${isEn ? 'Search guides' : '搜尋現場直擊／攻略'} ↗</a>`);

    // Optional merged 家長口碑 inside the same overview card (eliminates two back-to-back summary boxes)
    const r = ev.review;
    const hasReview = Boolean(r && r.summary && Array.isArray(r.sources) && r.sources.length);
    const reviewHtml = hasReview
      ? (() => {
          const list = (title, items) =>
            Array.isArray(items) && items.length
              ? `<div class="review-group"><span class="review-group-title">${title}</span><ul class="review-points">${items
                  .map((p) => `<li>${esc(p)}</li>`)
                  .join('')}</ul></div>`
              : '';
          return `
            <div class="detail-ov-review">
              <div class="detail-ov-review-head">
                <span>${r.by === 'visitor' ? (isEn ? 'Visitor Notes' : '到訪者口碑') : (isEn ? 'Parent Reviews' : '家長口碑')}</span>
                ${praiseTag(ev)}
              </div>
              <p class="detail-ov-review-summary">${esc(r.summary)}</p>
              ${list(r.by === 'visitor' ? '到訪者讚' : '家長讚', r.pros)}
              ${list('留意', r.cons)}
              ${r.ages ? `<span class="dir-subtext">啱：${esc(r.ages)}</span>` : ''}
              <div class="review-source-inline">
                <span>${r.by === 'visitor' ? '綜合自到訪者公開帖文' : '綜合自家長公開帖文'}${r.checked ? `（${esc(r.checked)}）` : ''}：</span>
                ${r.sources
                  .map(
                    (s, i) =>
                      `<a class="review-inline-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" data-review-out="${esc(ev.id)}">原帖${r.sources.length > 1 ? ` ${i + 1}` : ''} ↗</a>`
                  )
                  .join('')}
              </div>
            </div>`;
        })()
      : '';

    if (!leadText && !bullets.length && !hasReview && !pills.length) return '';

    return `
      <section class="detail-overview-card" aria-label="${isEn ? 'Highlights' : '活動亮點'}">
        <div class="detail-ov-head">
          <span class="detail-ov-spark" aria-hidden="true">✦</span>
          <span>${isEn ? 'Highlights' : '活動亮點'}</span>
        </div>
        ${leadText ? `<p class="detail-ov-lead">${esc(leadText)}</p>` : ''}
        ${
          bullets.length
            ? `<ul class="detail-hl-list">
                 ${bullets
                   .map((b) => (b.title ? `<li><strong>${esc(b.title)}：</strong>${esc(b.text)}</li>` : `<li>${esc(b.text)}</li>`))
                   .join('')}
               </ul>`
            : ''
        }
        ${reviewHtml}
        ${pills.length ? `<div class="detail-ov-sources">${pills.join('')}</div>` : ''}
      </section>
    `;
  }

  // Short code for an event id, so a shared list of picks keeps its link short.
  function shortCode(id) {
    let h = 2166136261;
    for (const ch of String(id)) {
      h ^= ch.codePointAt(0);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36).padStart(6, '0');
  }

  let pickLandTracked = false;
  function getActiveListDef() {
    if (state.listDef) return state.listDef;
    if (!state.pickCodes.length) return null;
    const byCode = new Map(getAllEventsIncludingArchived().map((ev) => [shortCode(ev.id), ev.id]));
    const ids = state.pickCodes.map((c) => byCode.get(c)).filter(Boolean);
    if (!ids.length) return null;
    if (!pickLandTracked) {
      pickLandTracked = true;
      trackFunnel('list_land', 'pick');
    }
    return { title: '屋企人揀咗呢幾個活動', sub: '睇下邊個啱；撳心心收藏你想去嗰個。', ids };
  }

  // 收藏 tab: send the live favourites to a partner or the family as one link.
  async function shareSavedList() {
    const today = getTodayIso();
    const byId = new Map(getAllEventsIncludingArchived().map((ev) => [ev.id, ev]));
    const events = Array.from(state.savedIds)
      .map((id) => byId.get(id))
      .filter((ev) => ev && !isEventExpired(ev, today) && !isVisited(ev.id) && !isOwnEvent(ev))
      .slice(0, 12);
    if (!events.length) {
      showToast('未有可以 Share 嘅收藏活動');
      return;
    }
    const url = `${getShareBaseUrl()}?pick=${events.map((ev) => shortCode(ev.id)).join('.')}`;
    const lines = events.map((ev, i) => `${i + 1}. ${ev.title}${ev.district ? `（${ev.district}）` : ''}`);
    const text = `我揀咗 ${events.length} 個親子活動，你睇下邊個啱：\n${lines.join('\n')}`;
    trackFunnel('share_list', String(events.length));
    if (navigator.share) {
      try {
        await navigator.share({ title: 'GO KIDS HK 親子活動', text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      showToast('已複製活動清單同連結，可以貼畀屋企人');
    } catch (_) {
      showToast(url);
    }
  }

  function getPostListPicks() {
    const def = getActiveListDef();
    state.activeListDef = def;
    if (!def) return [];
    const today = getTodayIso();
    const targetDate = def.date && /^\d{4}-\d{2}-\d{2}$/.test(def.date) && def.date >= today ? def.date : '';
    const byId = new Map(getAllEventsIncludingArchived().map((ev) => [ev.id, ev]));
    return def.ids
      .map((id) => byId.get(id))
      .filter((ev) => ev && !isEventExpired(ev, today))
      .map((ev) => {
        const sp = targetDate ? (ev.specialDates || []).find((s) => s.date === targetDate) : null;
        if (targetDate && sp) {
          const wd = WEEKDAYS_ZH[parseIso(targetDate).getDay()].replace('星期', '週');
          return {
            ev,
            featureDate: targetDate,
            featureNote: sp.note || '',
            stamp: `${formatShortDate(targetDate)} ${wd}｜限定場次`,
            tone: 'is-soon',
            isSpecialOnOngoing: ev.scheduleType === 'ongoing'
          };
        }
        if (targetDate && ev.scheduleType === 'dated' && (ev.dates || []).includes(targetDate)) {
          const wd = WEEKDAYS_ZH[parseIso(targetDate).getDay()].replace('星期', '週');
          const daySegs = getDateSpecificTextSegments(ev.dateText, targetDate)
            .map((s) => s.replace(/^(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日\s*/, '').trim())
            .filter(Boolean);
          return {
            ev,
            featureDate: targetDate,
            featureNote: daySegs.join(' ／ '),
            stamp: `${formatShortDate(targetDate)} ${wd}`,
            tone: 'is-soon'
          };
        }
        return {
          ev,
          featureDate: targetDate || getNextOpenDate(ev, today) || today,
          featureNote: '',
          stamp: ev.scheduleType === 'ongoing' && ev.ongoingRange && ev.ongoingRange.end ? `長駐｜至 ${formatShortDate(ev.ongoingRange.end)}` : '',
          tone: ev.scheduleType === 'ongoing' ? 'is-ongoing' : ''
        };
      });
  }

  // --- 今個週末，帶小朋友去邊？ ---
  // The first thing on the home page: the coming Saturday and Sunday, with one-tap choices
  // (district, free, rain-proof, age). The choices are the same filters as the bar below.
  // From Sunday 17:00 (Hong Kong time) the weekend is nearly over: parents are planning the next one.
  function isDecideNextWeekend() {
    const today = getTodayIso();
    const { sun } = getCurrentWeekend();
    if (today > sun) return true;
    if (today !== sun) return false;
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Hong_Kong', hour: '2-digit', hour12: false }).format(new Date()));
    return hour >= 17;
  }
  function getDecideDays() {
    const today = getTodayIso();
    const { sat, sun } = getCurrentWeekend();
    const weekendDays = isDecideNextWeekend() ? [addDays(sat, 7), addDays(sun, 7)] : [sat, sun].filter((d) => d >= today);
    if (!weekendDays.includes(today)) return [today, ...weekendDays];
    return weekendDays;
  }

  function pickDecideEvents(filteredEvents, skipIds) {
    const today = getTodayIso();
    const days = getDecideDays();
    const activeDay = state.dateFilter || ((state.decideDay && days.includes(state.decideDay)) ? state.decideDay : (days[0] || today));
    const seen = new Set(skipIds);
    const endingToday = [];
    const limited = [];
    const ongoing = [];
    const d = activeDay;
    const bucket = getDayBucket(d, filteredEvents);
    for (const entry of bucket.dated) {
      const ev = entry.event;
      if (ev.isAlert || seen.has(ev.id)) continue;
      seen.add(ev.id);
      const endsToday = d === today && getEventLastDate(ev) === today;
      const pick = {
        ev,
        featureDate: d,
        featureNote: entry.highlight || '',
        stamp: endsToday ? '今日截止' : '',
        tone: endsToday ? 'is-urgent' : '',
        isSpecialOnOngoing: Boolean(entry.isSpecialOnOngoing)
      };
      if (endsToday) endingToday.push(pick);
      else limited.push(pick);
    }
    for (const ev of bucket.ongoing) {
      if (ev.isAlert || seen.has(ev.id)) continue;
      seen.add(ev.id);
      const endsToday = d === today && getEventLastDate(ev) === today;
      const pick = {
        ev,
        key: (ev.ongoingRange && ev.ongoingRange.end) || '9999-12-31',
        featureDate: d,
        featureNote: '',
        stamp: endsToday ? '今日截止' : `長駐｜至 ${formatShortDate(ev.ongoingRange.end)}`,
        tone: endsToday ? 'is-urgent' : 'is-ongoing'
      };
      if (endsToday) endingToday.push(pick);
      else ongoing.push(pick);
    }
    // Nearest date & time first (with 今日截止 prioritised on today). Show ALL matching events for the selected day (1:1 with pill count).
    const allLimited = [...sortPicksNearestFirst(endingToday), ...sortPicksNearestFirst(limited)];
    return allLimited.length >= 4 ? allLimited : [...allLimited, ...sortPicksNearestFirst(ongoing).slice(0, Math.max(0, 8 - allLimited.length))];
  }

  function pickDecideSearchEvents(filteredEvents, skipIds) {
    const today = getTodayIso();
    const seen = new Set(skipIds);
    const limited = [];
    const ongoing = [];
    for (const ev of filteredEvents) {
      if (ev.isAlert || seen.has(ev.id)) continue;
      if (ev.scheduleType === 'dated') {
        const upcoming = getUpcomingEventDates(ev, today).filter((d) => d !== today || !isSessionExpiredOnDate(ev, d, { today }));
        const nextDate = upcoming[0];
        if (!nextDate) continue;
        seen.add(ev.id);
        const endsToday = nextDate === today && getEventLastDate(ev) === today;
        const wd = WEEKDAYS_ZH[parseIso(nextDate).getDay()].replace('星期', '週');
        limited.push({
          ev,
          featureDate: nextDate,
          featureNote: '',
          stamp: endsToday ? '今日截止' : (nextDate === today ? `今日 ${formatShortDate(nextDate)}` : `${formatShortDate(nextDate)} ${wd}`),
          tone: endsToday || nextDate === today ? 'is-urgent' : '',
          isSpecialOnOngoing: false
        });
      } else if (ev.scheduleType === 'ongoing') {
        if (state.kindFilter === 'limited') {
          const sp = (ev.specialDates || [])
            .filter((s) => s && s.date && s.date >= today && (s.date !== today || !isSessionExpiredOnDate(ev, s.date, { today, specialOnly: true })))
            .sort((a, b) => a.date.localeCompare(b.date))[0];
          if (!sp) continue;
          seen.add(ev.id);
          const wd = WEEKDAYS_ZH[parseIso(sp.date).getDay()].replace('星期', '週');
          limited.push({
            ev,
            featureDate: sp.date,
            featureNote: sp.note || '',
            stamp: sp.date === today ? `今日 ${formatShortDate(sp.date)}` : `${formatShortDate(sp.date)} ${wd}`,
            tone: sp.date === today ? 'is-urgent' : '',
            isSpecialOnOngoing: true
          });
        } else if (ev.ongoingRange && ev.ongoingRange.end >= today) {
          seen.add(ev.id);
          const startDate = ev.ongoingRange.start && ev.ongoingRange.start > today ? ev.ongoingRange.start : today;
          const endsToday = ev.ongoingRange.end === today;
          ongoing.push({
            ev,
            key: ev.ongoingRange.end || '9999-12-31',
            featureDate: startDate,
            featureNote: '',
            stamp: endsToday ? '今日截止' : `長駐｜至 ${formatShortDate(ev.ongoingRange.end)}`,
            tone: endsToday ? 'is-urgent' : 'is-ongoing',
            isSpecialOnOngoing: false
          });
        }
      }
    }
    return [...sortPicksNearestFirst(limited), ...sortPicksNearestFirst(ongoing)];
  }

  function renderDecideBlock(filteredEvents, skipIds) {
    const block = document.getElementById('decideShowcase');
    const rail = document.getElementById('decideRail');
    if (!block || !rail) return [];
    // A post's own list takes this spot: the visitor came for those events.
    if (skipIds.size) {
      block.hidden = true;
      return [];
    }
    const today = getTodayIso();
    const days = getDecideDays();
    const customDate = state.dateFilter && /^\d{4}-\d{2}-\d{2}$/.test(state.dateFilter) ? state.dateFilter : '';
    const searchQuery = (state.search || '').trim();
    const isSearchAllDates = Boolean(searchQuery && !customDate);
    if (!customDate && (!state.decideDay || !days.includes(state.decideDay))) state.decideDay = days[0] || today;
    const activeDay = customDate || state.decideDay || days[0] || today;
    const baseFiltered = customDate ? getFilteredEventsIgnoringDate().filter((ev) => !state.hiddenIds.has(ev.id)) : filteredEvents;
    const picks = isSearchAllDates
      ? pickDecideSearchEvents(filteredEvents, skipIds)
      : pickDecideEvents(filteredEvents, skipIds);
    block.hidden = false;
    const wdLabels = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    const decideTitle = document.getElementById('decideTitle');
    if (decideTitle) {
      if (isSearchAllDates) {
        decideTitle.textContent = `搜尋「${searchQuery}」結果（${picks.length} 項）`;
      } else if (customDate && searchQuery) {
        const wd = wdLabels[parseIso(customDate).getDay()] || '';
        decideTitle.textContent = `搜尋「${searchQuery}」・${formatShortDate(customDate)}（${wd}）`;
      } else if (customDate) {
        const wd = wdLabels[parseIso(customDate).getDay()] || '';
        decideTitle.textContent = `${formatShortDate(customDate)}（${wd}）親子活動`;
      } else {
        decideTitle.textContent = isDecideNextWeekend() ? '下個週末，帶小朋友去邊？' : '今個週末，帶小朋友去邊？';
      }
    }
    const decideEmptyText = document.getElementById('decideEmptyText');
    if (decideEmptyText) {
      if (isSearchAllDates) {
        decideEmptyText.textContent = `搵唔到「${searchQuery}」相關活動，試下換個關鍵字或清除篩選。`;
      } else {
        decideEmptyText.textContent = `呢個組合 ${formatShortDate(activeDay)} 未有活動，試下切換日子或放寬一個條件。`;
      }
    }
    rail.innerHTML = picks.length ? buildFeaturedBannersHtml(filteredEvents, picks) : '';
    rail.hidden = !picks.length;
    const empty = document.getElementById('decideEmpty');
    if (empty) empty.hidden = Boolean(picks.length);
    const dates = document.getElementById('decideDates');
    if (dates) {
      if (isSearchAllDates) {
        const calChipHtml = `<button type="button" class="featured-wk-chip is-day-tag is-cal-trigger" data-open-mini-cal aria-label="打開日曆揀日子"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-calendar"></use></svg><span>揀日子</span></button>`;
        dates.innerHTML = `<span class="featured-wk-chip is-day-tag is-active"><span>全部日子 ${picks.length} 場</span></span>${calChipHtml}`;
      } else if (searchQuery && customDate) {
        const customWd = wdLabels[parseIso(customDate).getDay()] || '';
        const customCount = picks.length;
        const allDatesBtn = `<button type="button" class="featured-wk-chip is-day-tag" data-clear-date-filter><span>全部日子</span></button>`;
        const calChipHtml = `<button type="button" class="featured-wk-chip is-day-tag is-cal-trigger is-active" data-open-mini-cal aria-label="打開日曆揀其他日子"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-calendar"></use></svg><time datetime="${customDate}">${formatShortDate(customDate)}</time><span>${customWd} ${customCount} 場</span></button><button type="button" class="wk-cal-clear" data-clear-date-filter aria-label="清除指定日子">×</button>`;
        dates.innerHTML = `${allDatesBtn}${calChipHtml}`;
      } else {
        const quickHtml = days.map((iso) => {
          const count = getDayBucket(iso, baseFiltered).dated.filter((e) => !e.event.isAlert && !skipIds.has(e.event.id)).length;
          const active = activeDay === iso;
          const isToday = iso === today;
          const wd = wdLabels[parseIso(iso).getDay()] || '';
          return `<button type="button" class="featured-wk-chip is-day-tag${active ? ' is-active' : ''}" data-decide-day="${iso}" aria-pressed="${active}">${isToday ? '<span class="wk-today-badge">今日</span>' : ''}<time datetime="${iso}">${formatShortDate(iso)}</time><span>${wd} ${count} 場</span></button>`;
        }).join('');
        const isCustomOutsideQuick = Boolean(customDate && !days.includes(customDate));
        const customCount = isCustomOutsideQuick
          ? getDayBucket(customDate, baseFiltered).dated.filter((e) => !e.event.isAlert && !skipIds.has(e.event.id)).length
          : 0;
        const customWd = isCustomOutsideQuick ? (wdLabels[parseIso(customDate).getDay()] || '') : '';
        const calChipHtml = isCustomOutsideQuick
          ? `<button type="button" class="featured-wk-chip is-day-tag is-cal-trigger is-active" data-open-mini-cal aria-label="打開日曆揀其他日子"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-calendar"></use></svg><time datetime="${customDate}">${formatShortDate(customDate)}</time><span>${customWd} ${customCount} 場</span></button><button type="button" class="wk-cal-clear" data-clear-date-filter aria-label="清除指定日子">×</button>`
          : `<button type="button" class="featured-wk-chip is-day-tag is-cal-trigger" data-open-mini-cal aria-label="打開日曆揀日子"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-calendar"></use></svg><span>揀日子</span></button>`;
        dates.innerHTML = `${quickHtml}${calChipHtml}`;
      }
    }
    const from = document.getElementById('districtSelect');
    const sel = document.getElementById('decideDistrict');
    if (from && sel) {
      if (sel.dataset.sig !== from.dataset.sig || sel.options.length !== from.options.length) {
        sel.innerHTML = from.innerHTML;
        sel.dataset.sig = from.dataset.sig || '';
        if (sel.options[0]) sel.options[0].textContent = '我嗰區：全港';
      }
      sel.value = state.district || 'all';
      sel.closest('.decide-district')?.classList.toggle('is-active', state.district !== 'all');
    }
    document.querySelectorAll('[data-decide-filter]').forEach((btn) => {
      const on = hasFilterValue(btn.dataset.decideFilter);
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-decide-age]').forEach((btn) => {
      const on = state.ageStage === btn.dataset.decideAge;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    return picks;
  }

  function renderWeekendTicket(allFiltered) {
    const filteredEvents = allFiltered.filter((ev) => !state.hiddenIds.has(ev.id));

    // A post's own list sits above everything, whatever filters are on; the rails below skip its events.
    const listPicks = getPostListPicks();
    const listIds = new Set(listPicks.map((p) => p.ev.id));
    const listShowcase = document.getElementById('listShowcase');
    const listRail = document.getElementById('listRail');
    if (listShowcase && listRail) {
      listRail.innerHTML = listPicks.length ? buildFeaturedBannersHtml(filteredEvents, listPicks) : '';
      listShowcase.hidden = !listPicks.length;
      if (listPicks.length) {
        const listTitle = document.getElementById('listRailTitle');
        if (listTitle) listTitle.textContent = state.activeListDef.title || '呢篇帖講嘅活動';
        const listSub = document.getElementById('listRailSub');
        if (listSub) {
          listSub.textContent = state.activeListDef.sub || '';
          listSub.hidden = !state.activeListDef.sub;
        }
        const listDates = document.getElementById('listRailDates');
        if (listDates) listDates.innerHTML = `<span class="featured-wk-chip"><span>${state.listDef ? '帖內' : '共'} ${listPicks.length} 個活動</span></span><span class="featured-wk-chip"><span>撳心心收藏，唔使登入</span></span>`;
      }
    }

    // Top home rail: clickable day-tag showcase directly under the single unified toolbar (replaces the old 今日進行中 duplicate rail).
    const decideLanding = document.getElementById('decideLanding');
    const decidePicks = renderDecideBlock(filteredEvents, listIds);
    decidePicks.forEach((p) => listIds.add(p.ev.id));
    const listLanding = document.getElementById('listLanding');
    if (listLanding) listLanding.hidden = !listPicks.length;
    if (decideLanding) decideLanding.hidden = Boolean(listPicks.length);

    // One event shows in one rail only: decide → ongoing, each skips what an earlier rail already shows.
    const shownIds = new Set(listIds);

    // Ongoing rail: ongoing shows, soonest-ending first (fair rotation breaks same-end-date ties).
    const ongoingShowcase = document.getElementById('ongoingShowcase');
    const ongoingRail = document.getElementById('ongoingRail');
    if (ongoingShowcase && ongoingRail) {
      const ongoing = state.kindFilter === 'limited'
        ? []
        : demoteWidelyHidden(fairOrder(pickOngoingEvents(filteredEvents.filter((ev) => !shownIds.has(ev.id)))))
            .sort((a, b) => ((a.ev.ongoingRange && a.ev.ongoingRange.end) || '9999-12-31').localeCompare((b.ev.ongoingRange && b.ev.ongoingRange.end) || '9999-12-31'));
      ongoingRail.innerHTML = ongoing.length ? buildFeaturedBannersHtml(filteredEvents, ongoing) : '';
      ongoingShowcase.hidden = !ongoing.length;
      const sub = document.getElementById('ongoingRailSub');
      if (sub) sub.textContent = `${ongoing.length} 個長駐展覽，最快完結排先`;
    }
    observeRailSeen();
  }

  // The day a phone shows in 7-day mode: the picked day if it is in the range, else today, else the first day.
  function getShownCalDay() {
    const start = state.fortnightStart || state.selectedDate || getTodayIso();
    const end = addDays(start, 6);
    const inRange = (d) => d && d >= start && d <= end;
    if (inRange(state.selectedDate)) return state.selectedDate;
    if (inRange(getTodayIso())) return getTodayIso();
    return start;
  }

  const isPhoneCal = () => window.matchMedia('(max-width: 640px)').matches;

  // Phone arrows step one day; the 7-day strip slides a week when the day leaves it.
  function stepCalDay(dir) {
    const start = state.fortnightStart || state.selectedDate || getTodayIso();
    const next = addDays(getShownCalDay(), dir);
    if (next < start) state.fortnightStart = addDays(start, -7);
    else if (next > addDays(start, 6)) state.fortnightStart = addDays(start, 7);
    state.selectedDate = next;
    const [y, m] = next.split('-').map(Number);
    state.currentMonth = { year: y, month: m };
    renderAll();
  }

  function renderCalendarGrid(filteredEvents) {
    const workbench = document.getElementById('calendarWorkbench');
    const weekdayRow = document.getElementById('weekdayRow');
    const monthLabel = document.getElementById('monthLabel');
    const grid = document.getElementById('calendarGrid');
    if (!grid) return;

    const isFortnight = state.calMode === '7days';
    const strip = document.getElementById('dayStrip');
    if (strip && !isFortnight) strip.innerHTML = '';
    if (workbench) workbench.classList.toggle('is-fortnight', isFortnight);
    grid.classList.toggle('is-fortnight', isFortnight);
    if (weekdayRow) weekdayRow.hidden = isFortnight;

    document.querySelectorAll('[data-cal-mode]').forEach((btn) => {
      const active = btn.dataset.calMode === state.calMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const todayIso = getTodayIso();

    if (isFortnight) {
      const startIso = state.fortnightStart || state.selectedDate || todayIso;
      const endIso = addDays(startIso, 6);
      if (monthLabel) {
        const sDt = parseIso(startIso);
        const eDt = parseIso(endIso);
        monthLabel.textContent = `${sDt.getMonth() + 1} 月 ${sDt.getDate()} 日至 ${eDt.getMonth() + 1} 月 ${eDt.getDate()} 日`;
      }

      // Phones show one day at a time: the strip picks the day, today has a ring.
      const shownIso = getShownCalDay();
      if (strip) {
        strip.innerHTML = Array.from({ length: 7 }, (_, i) => {
          const iso = addDays(startIso, i);
          const dt = parseIso(iso);
          const dow = dt.getDay();
          const cls = ['strip-day'];
          if (iso === shownIso) cls.push('is-shown');
          if (iso === todayIso) cls.push('is-today');
          if (dow === 0 || dow === 6) cls.push('is-weekend');
          const n = getDayBucket(iso, filteredEvents).dated.length;
          return `<button type="button" class="${cls.join(' ')}" role="tab" aria-selected="${iso === shownIso}" data-strip-date="${iso}"${iso === todayIso ? ' aria-current="date"' : ''}><span class="strip-dow">${WEEKDAYS_ZH[dow].replace('星期', '')}</span><span class="strip-num">${dt.getDate()}</span><span class="strip-dot${n ? '' : ' is-empty'}" aria-hidden="true"></span></button>`;
        }).join('');
      }

      const cellsHtml = [];
      for (let i = 0; i < 7; i++) {
        const iso = addDays(startIso, i);
        const dt = parseIso(iso);
        const dow = dt.getDay();
        const isWeekend = dow === 0 || dow === 6;
        const isSelected = iso === state.selectedDate;
        const isToday = iso === todayIso;
        const bucket = getDayBucket(iso, filteredEvents);

        const classes = ['day-cell'];
        if (iso === shownIso) classes.push('is-shown');
        if (isWeekend) classes.push('is-weekend');
        if (dow === 0) classes.push('is-sunday');
        if (isSelected) classes.push('is-selected');
        if (isToday) classes.push('is-today');

        const eventsHtml = bucket.dated
          .map((entry) => {
            const { event, highlight } = entry;
            const kind = entryKind(entry);
            const planned = isPlanned(event.id, iso);
            const cls = ['fortnight-ev-btn', `is-${kind}`];
            if (planned) cls.push('is-planned');
            const timeDisp = getEventTimeDisplayForDate(event, iso, { specialOnly: kind === 'session' });
            const subText =
              kind === 'session'
                ? timeDisp || highlight || event.primaryTime || event.district || ''
                : [timeDisp || event.primaryTime, event.needsConfirm ? '待確認' : ''].filter(Boolean).join('｜') || event.district || '';
            const ariaKind = kind === 'limited' ? `限定，${scarcityText(entry, iso)}` : `長駐展覽特別場次，${highlight || ''}`;
            return `
              <button type="button" class="${cls.join(' ')}" data-open-event="${esc(event.id)}" title="${esc(event.title)}" aria-label="${esc(`${ariaKind}：${event.title}`)}">
                ${renderEventPhoto(event, 'fortnight-ev-thumb') || renderThumbPlaceholder(event, 'fortnight-ev-thumb')}
                <span class="fortnight-ev-copy">
                  ${renderKindLabel(entry, iso)}
                  <span class="fortnight-ev-title">${esc(event.title)}</span>
                  ${subText ? `<span class="fortnight-ev-sub">${esc(subText.slice(0, 22))}</span>` : ''}
                </span>
              </button>
            `;
          })
          .join('');

        const endingSet = new Set(bucket.ending.map((e) => e.id));
        const orderedOngoing = [
          ...bucket.ending,
          ...bucket.ongoing.filter((e) => !endingSet.has(e.id))
        ];
        const ongoingHtml = orderedOngoing
          .map((ev) => {
            const isEnding = endingSet.has(ev.id);
            const planned = isPlanned(ev.id, iso);
            const cls = ['fortnight-ev-btn', 'is-ongoing'];
            if (isEnding) cls.push('is-ending');
            if (planned) cls.push('is-planned');
            const endNote = ev.ongoingRange && ev.ongoingRange.end ? `至 ${formatShortDate(ev.ongoingRange.end)}` : '';
            const subText = [ev.district, endNote].filter(Boolean).join(' · ');
            return `
              <button type="button" class="${cls.join(' ')}" data-open-event="${esc(ev.id)}" title="${esc(ev.title)}" aria-label="${esc(`${isEnding ? '長駐最後一日' : '長駐展覽'}：${ev.title}`)}">
                ${renderEventPhoto(ev, 'fortnight-ev-thumb') || renderThumbPlaceholder(ev, 'fortnight-ev-thumb')}
                <span class="fortnight-ev-copy">
                  <span class="kind-line"><span class="kind-pill ${isEnding ? 'is-ending' : 'is-ongoing'}">${isEnding ? '今日最後' : '長期'}</span></span>
                  <span class="fortnight-ev-title">${esc(ev.title)}</span>
                  ${subText ? `<span class="fortnight-ev-sub">${esc(subText.slice(0, 36))}</span>` : ''}
                </span>
              </button>
            `;
          })
          .join('');

        const upcomingHtml =
          bucket.upcomingNotes.length > 0
            ? `<div class="day-event-pill is-upcoming">提早留意 ${bucket.upcomingNotes.length} 項</div>`
            : '';

        const planBadge =
          bucket.plansForDay.length > 0
            ? `<span class="day-plan-badge">已排 ${bucket.plansForDay.length}</span>`
            : '';

        const wkShort = WEEKDAYS_ZH[dow].replace('星期', '週');
        const totalDayCount = bucket.dated.length + orderedOngoing.length;
        const combinedListHtml = `${eventsHtml}${ongoingHtml}${upcomingHtml}`;

        cellsHtml.push(`
          <div class="${classes.join(' ')}" role="gridcell" data-select-date="${iso}" tabindex="0" aria-selected="${isSelected}" aria-label="${esc(dayCountLabel(iso, bucket))}">
            <div class="day-top">
              <div class="day-date-head">
                <span class="day-num">${dt.getMonth() + 1}/${dt.getDate()}</span>
                <span class="day-wk-tag">${wkShort}</span>
                <span class="day-total-count">${totalDayCount} 項</span>
              </div>
              <div class="day-top-right">
                ${planBadge}
                <button type="button" class="day-foot-btn" data-day-sheet="${iso}" data-day-tab="${bucket.dated.length ? 'limited' : 'ongoing'}">全頁篩選</button>
              </div>
            </div>
            <div class="day-single-list">
              ${combinedListHtml || '<span class="day-col-empty">呢日暫時冇符合篩選嘅活動</span>'}
            </div>
          </div>
        `);
      }

      grid.innerHTML = cellsHtml.join('');
      return;
    }

    // Month mode (42 days)
    const { year, month } = state.currentMonth;
    if (monthLabel) monthLabel.textContent = `${year} 年 ${month} 月`;

    const firstDay = new Date(year, month - 1, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month - 1, 1 - startOffset);

    const cellsHtml = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const iso = toIso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
      const isCurrentMonth = dt.getMonth() + 1 === month;
      const dow = dt.getDay();
      const isWeekend = dow === 0 || dow === 6;
      const isSelected = iso === state.selectedDate;
      const isToday = iso === todayIso;

      const bucket = getDayBucket(iso, filteredEvents);
      const classes = ['day-cell'];
      if (!isCurrentMonth) classes.push('is-outside');
      if (isWeekend) classes.push('is-weekend');
      if (isSelected) classes.push('is-selected');
      if (isToday) classes.push('is-today');

      const visibleDated = bucket.dated.slice(0, 3);
      const overflowCount = bucket.dated.length - visibleDated.length;

      const pillsHtml = visibleDated
        .map((entry) => {
          const { event, highlight } = entry;
          const kind = entryKind(entry);
          const planned = isPlanned(event.id, iso);
          const pillCls = ['day-event-pill', `is-${kind}`];
          if (planned) pillCls.push('is-planned');
          const note = kind === 'limited' ? scarcityText(entry, iso) : highlight;
          const label = `${KIND_LABEL[kind]}：${event.title}${note ? `（${note}）` : ''}`;
          return `<div class="${pillCls.join(' ')}" title="${esc(label)}">${esc(event.title)}</div>`;
        })
        .join('');

      const upcomingPill =
        visibleDated.length < 3 && bucket.upcomingNotes.length > 0
          ? `<div class="day-event-pill is-upcoming">提早留意 ${bucket.upcomingNotes.length} 項</div>`
          : '';

      const planBadge =
        bucket.plansForDay.length > 0
          ? `<span class="day-plan-badge">已排 ${bucket.plansForDay.length}</span>`
          : '';

      const footLeft =
        overflowCount > 0 ? `<span class="day-more">+${overflowCount} 場</span>` : '<span></span>';
      const footRight =
        bucket.ongoing.length > 0 ? `<span>長駐 ${bucket.ongoing.length}</span>` : '';

      cellsHtml.push(`
        <button type="button" class="${classes.join(' ')}" data-select-date="${iso}" aria-pressed="${isSelected}"${isToday ? ' aria-current="date"' : ''} aria-label="${esc(dayCountLabel(iso, bucket))}">
          <div class="day-top">
            <span class="day-num">${dt.getDate()}</span>
            ${planBadge}
          </div>
          ${bucket.dated.length > 0 ? `<span class="day-count" aria-hidden="true">${bucket.dated.length}</span>` : ''}
          <div class="day-events">
            ${pillsHtml}
            ${upcomingPill}
          </div>
          <div class="day-foot">
            ${footLeft}
            ${footRight}
          </div>
        </button>
      `);
    }

    grid.innerHTML = cellsHtml.join('');
  }

  // 家長口碑: events-reviews.json, merged by sync-events.mjs. Only present when real public posts back it.
  function praiseTag(ev) {
    return ev.review && ev.review.verdict === 'good' ? '<span class="tag tag-praise">好評中</span>' : '';
  }

  function reviewSourceLabel(url) {
    if (/instagram\.com/.test(url)) return '去 Instagram 睇原帖';
    if (/threads\.(com|net)/.test(url)) return '去 Threads 睇原帖';
    return '睇原帖';
  }

  function renderReviewRow(ev) {
    const r = ev.review;
    if (!r || !r.summary || !Array.isArray(r.sources) || !r.sources.length) return '';
    const list = (title, items) =>
      Array.isArray(items) && items.length
        ? `<div class="review-group"><span class="review-group-title">${title}</span><ul class="review-points">${items
            .map((p) => `<li>${esc(p)}</li>`)
            .join('')}</ul></div>`
        : '';
    return `
        <div class="detail-kv">
          <div class="detail-k">家長口碑</div>
          <div class="detail-v review-body">
            ${praiseTag(ev) ? `<div class="item-badges">${praiseTag(ev)}</div>` : ''}
            <span>${esc(r.summary)}</span>
            ${list(r.by === 'visitor' ? '到訪者讚' : '家長讚', r.pros)}
            ${list('留意', r.cons)}
            ${r.ages ? `<span class="dir-subtext">啱：${esc(r.ages)}</span>` : ''}
            <div class="review-source-inline">
              <span>${r.by === 'visitor' ? '綜合自到訪者公開帖文' : '綜合自家長公開帖文'}${r.checked ? `（${esc(r.checked)}）` : ''}：</span>
              ${r.sources
                .map(
                  (s, i) =>
                    `<a class="review-inline-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" data-review-out="${esc(ev.id)}">原帖${r.sources.length > 1 ? ` ${i + 1}` : ''} ↗</a>`
                )
                .join('')}
            </div>
          </div>
        </div>`;
  }

  function eventCategoryTags(ev) {
    const tags = ['見面會', '市集', '戶外', '工作坊', '文藝', '人文', '教會']
      .filter((category) => (ev.tags || []).includes(category))
      .map((category) => `<span class="tag" data-category="${category}">${category}</span>`);
    if (getEventTimeSlots(ev).isNightFeatured) tags.unshift('<span class="tag tag-night">夜間活動</span>');
    if (praiseTag(ev)) tags.unshift(praiseTag(ev));
    return tags;
  }

  function renderEventAgendaRow(ev, dateIso, highlightText, entry) {
    const planned = isPlanned(ev.id, dateIso);
    const saved = state.savedIds.has(ev.id);
    const firstLink = ev.links && ev.links[0];
    const distLabel = formatDistanceLabel(ev);
    const nearNow = isNearActiveOrigin(ev);

    const badges = eventCategoryTags(ev);
    if (nearNow && distLabel) badges.push(`<span class="tag tag-near">${esc(distLabel)}</span>`);
    else if (distLabel) badges.push(`<span class="tag">${esc(distLabel)}</span>`);
    if (ev.isFree) badges.push('<span class="tag tag-free">免費</span>');
    if (ev.isPaid || (ev.tags || []).includes('收費活動')) badges.push('<span class="tag tag-paid">收費活動</span>');
    if (isKlookEvent(ev)) badges.push('<span class="tag tag-klook">from Klook</span>');
    if (ev.needsBooking) badges.push('<span class="tag tag-warn">要報名／預約</span>');
    if (ev.needsConfirm) badges.push('<span class="tag tag-warn">日期待確認</span>');
    if (isHiddenEvent(ev)) badges.unshift(`<span class="tag tag-hidden">${ICONS.eyeOff}<span>不感興趣</span></span>`);

    return `
      <article class="agenda-item${entry ? ` is-${entryKind(entry)}` : ''}">
        <div class="agenda-item-row">
          ${renderEventThumbnail(ev)}
          <div class="agenda-item-main">
            ${entry ? renderKindLabel(entry, dateIso) : ''}
            <div class="agenda-item-top">
              <button type="button" class="item-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
              ${renderHideIconButton(ev)}
              ${renderSaveIconButton(ev)}
            </div>
            ${highlightText ? `<div class="item-highlight${ev.isAlert ? ' is-alert' : ''}">${esc(highlightText)}</div>` : ''}
            <div class="item-meta-strip">
              ${ev.primaryTime ? `<span class="meta-cell meta-mono">${ICONS.clock}<span>${esc(ev.primaryTime)}</span></span>` : ''}
              ${ev.district ? `<span class="meta-cell">${ICONS.mapPin}<span>${esc(ev.district)}</span></span>` : ''}
              ${ev.parkingShort ? `<span class="meta-cell">${ICONS.car}<span>${esc(ev.parkingShort)}</span></span>` : ''}
            </div>
            ${badges.length ? `<div class="item-badges">${badges.join('')}</div>` : ''}
            <div class="item-actions">
              ${renderCalendarLink(ev, dateIso)}
              <button type="button" class="btn btn-sm btn-quiet" data-open-event="${esc(ev.id)}">查看詳情</button>
              <button type="button" class="btn btn-sm btn-quiet" data-share-event="${esc(ev.id)}" aria-label="分享 ${esc(ev.title)}">${ICONS.share}<span>分享</span></button>
              ${firstLink ? `<a class="btn btn-sm btn-quiet" href="${esc(firstLink.url)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>連結</span></a>` : ''}
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderAgendaPane(filteredEvents) {
    const dateIso = state.selectedDate;
    const codeEl = document.getElementById('agendaDateCode');
    const titleEl = document.getElementById('agendaDateTitle');
    const summaryEl = document.getElementById('agendaSummary');
    const bodyEl = document.getElementById('agendaBody');
    if (!codeEl || !titleEl || !summaryEl || !bodyEl) return;

    codeEl.textContent = dateIso;
    titleEl.textContent = formatZhDate(dateIso);

    const bucket = getDayBucket(dateIso, filteredEvents);
    summaryEl.innerHTML = `
      <span>限定活動 ${bucket.dated.filter((e) => entryKind(e) === 'limited').length}</span>
      <span>特別場次 ${bucket.dated.filter((e) => entryKind(e) === 'session').length}</span>
      <span>長駐開放 ${bucket.ongoing.length}</span>
      <span>已排行程 ${bucket.plansForDay.length}</span>
    `;

    const allMap = new Map(getAllEvents().map((e) => [e.id, e]));
    const sections = [];

    if (bucket.plansForDay.length > 0) {
      const planRows = bucket.plansForDay
        .map((p) => {
          const ev = allMap.get(p.eventId);
          if (!ev) return '';
          return `
            <div class="agenda-item">
              <div class="agenda-item-row">
              ${renderEventThumbnail(ev)}
              <div class="agenda-item-main">
              <div class="agenda-item-top">
                <button type="button" class="item-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
                <span class="tag tag-free">已排行程</span>
              </div>
              ${p.note ? `<p class="dir-subtext">備忘：${esc(p.note)}</p>` : ''}
              <div class="item-meta-strip">
                <span class="meta-cell">${ICONS.mapPin}<span>${esc(ev.location || ev.district)}</span></span>
                <span class="meta-cell">${ICONS.car}<span>${esc(ev.parkingShort)}</span></span>
              </div>
              <div class="item-actions">
                <a class="btn btn-sm btn-quiet" href="${esc(googleMapsUrl(ev))}" target="_blank" rel="noopener noreferrer">${ICONS.nav}<span>路線導航</span></a>
                <button type="button" class="btn btn-sm btn-quiet" data-quick-plan="${esc(ev.id)}" data-plan-date="${esc(dateIso)}">移除</button>
              </div>
              </div>
              </div>
            </div>
          `;
        })
        .join('');

      sections.push(`
        <div class="agenda-group">
          <div class="agenda-group-head">
            <span class="agenda-group-title">當日家庭行程</span>
            <span class="agenda-group-count">${bucket.plansForDay.length} 項</span>
          </div>
          ${planRows}
        </div>
      `);
    }

    const limitedEntries = bucket.dated.filter((e) => entryKind(e) === 'limited');
    const sessionEntries = bucket.dated.filter((e) => entryKind(e) === 'session');
    const hasActiveFilter = state.filter !== 'all' || Boolean(state.search.trim());
    sections.push(`
      <div class="agenda-group is-limited-group">
        <div class="mascot-banner is-limited">
          <img class="mascot-banner-img" src="./mascot-limited.png?v=2" alt="" width="64" height="64" aria-hidden="true">
          <div class="mascot-banner-copy">
            <span class="mascot-banner-title">當日限定與特別活動（過咗就冇）</span>
            <span class="mascot-banner-sub">指定日子限定場次，睇準時間同小朋友去玩</span>
          </div>
          <span class="mascot-banner-count">${limitedEntries.length} 項</span>
        </div>
        ${
          limitedEntries.length
            ? limitedEntries.map((entry) => renderEventAgendaRow(entry.event, dateIso, entry.highlight, entry)).join('')
            : `<div class="empty-state">
                <img class="empty-mascot" src="./mascot-limited.png?v=2" alt="" width="72" height="72" aria-hidden="true">
                <p class="empty-title">這天沒有符合篩選的限定活動</p>
                <p>${hasActiveFilter ? '目前正套用篩選或搜尋條件，重設後可睇齊當日全部限定活動。' : '可睇下方長駐商場裝置或常設親子景點。'}</p>
                ${hasActiveFilter ? '<button type="button" class="btn btn-secondary btn-sm" data-reset-filters>重設篩選睇全部</button>' : ''}
              </div>`
        }
      </div>
    `);
    if (sessionEntries.length) {
      sections.push(`
        <div class="agenda-group">
          <div class="mascot-banner is-session">
            <img class="mascot-banner-img is-sm" src="./mascot-limited.png?v=2" alt="" width="48" height="48" aria-hidden="true">
            <div class="mascot-banner-copy">
              <span class="mascot-banner-title">長駐展覽特別場次</span>
              <span class="mascot-banner-sub">見面會、飄雪、巡遊或限定表演時段</span>
            </div>
            <span class="mascot-banner-count">${sessionEntries.length} 項</span>
          </div>
          ${sessionEntries.map((entry) => renderEventAgendaRow(entry.event, dateIso, entry.highlight, entry)).join('')}
        </div>
      `);
    }
    if (bucket.ending.length) {
      sections.push(`
        <div class="agenda-group">
          <div class="agenda-group-head">
            <span class="agenda-group-title">長駐展覽最後一日</span>
            <span class="agenda-group-count">${bucket.ending.length} 項</span>
          </div>
          ${bucket.ending.map((ev) => renderEventAgendaRow(ev, dateIso, '今日係最後一日')).join('')}
        </div>
      `);
    }

    if (bucket.upcomingNotes.length > 0) {
      sections.push(`
        <div class="agenda-group">
          <div class="agenda-group-head">
            <span class="agenda-group-title">提早留意提示</span>
            <span class="agenda-group-count">${bucket.upcomingNotes.length} 項</span>
          </div>
          ${bucket.upcomingNotes
            .map((u) => `<div class="agenda-item"><p class="dir-subtext">${esc(u.text)}</p></div>`)
            .join('')}
        </div>
      `);
    }

    const autoExpandOngoing =
      Boolean(state.search.trim()) ||
      hasFilterValue('收費活動') ||
      hasFilterValue('Klook');
    const showOngoing =
      state.showOngoingInAgenda !== null
        ? state.showOngoingInAgenda
        : bucket.dated.length === 0 || (autoExpandOngoing && bucket.ongoing.length > 0);
    sections.push(`
      <div class="agenda-group">
        <button type="button" class="agenda-toggle-btn mascot-banner is-mall" id="toggleOngoingBtn" aria-expanded="${String(showOngoing)}">
          <img class="mascot-banner-img" src="./mascot-mall.png?v=2" alt="" width="60" height="60" aria-hidden="true">
          <span class="mascot-banner-copy">
            <span class="mascot-banner-title">當日開放長駐／商場裝置（${bucket.ongoing.length} 項）</span>
            <span class="mascot-banner-sub">${showOngoing ? '點擊收合商場主題裝置與常設展覽' : '點擊展開睇齊商場主題裝置與常設展覽'}</span>
          </span>
          <span class="mascot-banner-chevron">${showOngoing ? ICONS.chevronUp : ICONS.chevronDown}</span>
        </button>
        ${
          showOngoing
            ? bucket.ongoing.length > 0
              ? bucket.ongoing.map((ev) => renderEventAgendaRow(ev, dateIso, '')).join('')
              : `<div class="empty-state"><img class="empty-mascot" src="./mascot-mall.png?v=2" alt="" width="72" height="72" aria-hidden="true"><p>沒有符合篩選的長駐活動</p>${hasActiveFilter ? '<button type="button" class="btn btn-sm btn-reset-filter" data-reset-filters>重設篩選睇全部</button>' : ''}</div>`
            : ''
        }
      </div>
    `);

    if (bucket.closed.length > 0) {
      sections.push(`
        <div class="agenda-group">
          <div class="agenda-group-head">
            <span class="agenda-group-title">當日休館提醒</span>
            <span class="agenda-group-count">${bucket.closed.length} 項</span>
          </div>
          ${bucket.closed
            .map(
              (ev) => `
              <div class="agenda-item">
                <div class="agenda-item-top">
                  <button type="button" class="item-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
                  <span class="tag tag-warn">休館</span>
                </div>
                <p class="dir-subtext">${esc(ev.dateText)}</p>
              </div>
            `
            )
            .join('')}
        </div>
      `);
    }

    bodyEl.innerHTML = sections.join('');
  }

  function renderWeekendView(filteredEvents) {
    const container = document.getElementById('weekendList');
    if (!container) return;

    const today = getTodayIso();
    let cursor = today;
    const weekends = [];
    const seenSat = new Set();

    for (let i = 0; i < 32; i++) {
      const dt = parseIso(cursor);
      if (dt.getDay() === 6 && !seenSat.has(cursor)) {
        seenSat.add(cursor);
        weekends.push({ sat: cursor, sun: addDays(cursor, 1) });
      } else if (dt.getDay() === 0) {
        const sat = addDays(cursor, -1);
        if (!seenSat.has(sat)) {
          seenSat.add(sat);
          weekends.push({ sat, sun: cursor });
        }
      }
      cursor = addDays(cursor, 1);
    }

    const currentWeekend = getCurrentWeekend();
    const visibleWeekends = weekends.filter((wk) => wk.sun >= today).slice(0, 4);

    const hasActiveFilter = state.filter !== 'all' || state.district !== 'all' || Boolean(state.search.trim());
    const weekendEmptyHtml = hasActiveFilter
      ? '<div class="empty-state"><p>這天沒有符合篩選的限定活動</p><button type="button" class="btn btn-sm btn-reset-filter" data-reset-filters>重設篩選睇全部</button></div>'
      : '<div class="empty-state"><p>這天沒有限定活動</p></div>';
    const html = visibleWeekends
      .map((wk) => {
        const showSat = wk.sat >= today;
        const satBucket = showSat ? getDayBucket(wk.sat, filteredEvents) : { dated: [] };
        const sunBucket = getDayBucket(wk.sun, filteredEvents);
        const total = satBucket.dated.length + sunBucket.dated.length;
        const titleText = showSat
          ? `${formatShortDate(wk.sat)}（六）至 ${formatShortDate(wk.sun)}（日）`
          : `${formatShortDate(wk.sun)}（日・本週末餘下場次）`;

        return `
          <section class="weekend-block${wk.sat === currentWeekend.sat ? ' is-current' : ''}">
            <div class="weekend-block-head">
              <h3 class="weekend-block-title" id="weekend-${wk.sat}" tabindex="-1">${titleText}</h3>
              <span class="mono-stat">共 ${total} 場限定活動</span>
            </div>
            <div class="weekend-cols${showSat ? '' : ' is-single-day'}">
              ${
                showSat
                  ? `
                <div class="weekend-day">
                  <div class="weekend-day-head">
                    <span class="weekend-day-name">${formatZhDate(wk.sat)}</span>
                    <span class="mono-stat">${satBucket.dated.length} 場限定</span>
                  </div>
                  ${
                    satBucket.dated.length > 0
                      ? satBucket.dated.map((entry) => renderEventAgendaRow(entry.event, wk.sat, entry.highlight, entry)).join('')
                      : weekendEmptyHtml
                  }
                </div>
              `
                  : ''
              }
              <div class="weekend-day">
                <div class="weekend-day-head">
                  <span class="weekend-day-name">${formatZhDate(wk.sun)}</span>
                  <span class="mono-stat">${sunBucket.dated.length} 場限定</span>
                </div>
                ${
                  sunBucket.dated.length > 0
                    ? sunBucket.dated.map((entry) => renderEventAgendaRow(entry.event, wk.sun, entry.highlight, entry)).join('')
                    : weekendEmptyHtml
                }
              </div>
            </div>
          </section>
        `;
      })
      .join('');

    container.innerHTML = html;
  }

  // Default order only: lift one or two church / Bible events near the top (2nd-3rd and 5th-7th),
  // picked at random once per visit so the list does not jump while scrolling. No badge, the rest stay put.
  const FAITH_RE = /大衛|聖約翰座堂|St\.? John'?s Cathedral|Island ECC|Union Church|佑寧堂|Saddleback|恩福堂|The Vine|挪亞方舟|崇拜|聖嬰劇|報佳音|頌歌|感恩頌|基督|教會|聖經|church/i;

  function getFaithSeed() {
    try {
      let seed = sessionStorage.getItem('kidEventHk.faithSeed');
      if (!seed) {
        seed = String(Math.floor(Math.random() * 1e9));
        sessionStorage.setItem('kidEventHk.faithSeed', seed);
      }
      return seed;
    } catch (_) {
      return 'gk';
    }
  }

  function seededRank(seed, id) {
    let h = 2166136261;
    for (const ch of `${seed}|${id}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  }

  // When an event next happens. One-off dates and special sessions count on their day; a long run that
  // is already open counts as a week out, so it does not crowd out this week's one-off events.
  function getSoonKey(ev, today) {
    const padMin = (m) => String(Math.max(0, Math.min(9999, m))).padStart(4, '0');
    if (ev.scheduleType === 'dated') {
      const next = getNextOpenDate(ev, today);
      if (!next) return '9999-12-31 9999';
      return `${next} ${padMin(getTimeSortMinutesForDate(ev, next, { today }))}`;
    }
    if (ev.scheduleType === 'ongoing' && ev.ongoingRange) {
      if (ev.ongoingRange.end && ev.ongoingRange.end < today) return '9999-12-31 9999';
      if (ev.ongoingRange.start > today) {
        return `${ev.ongoingRange.start} ${padMin(getTimeSortMinutesForDate(ev, ev.ongoingRange.start, { today }))}`;
      }
      const special = (ev.specialDates || [])
        .map((x) => x.date)
        .filter((d) => d && (d > today || (d === today && !isSessionExpiredOnDate(ev, today, { today, specialOnly: true }))))
        .sort()[0];
      const weekOut = addDays(today, 7);
      if (special && special < weekOut) {
        return `${special} ${padMin(getTimeSortMinutesForDate(ev, special, { today, specialOnly: true }))}`;
      }
      return `${weekOut} 9999`;
    }
    return '9999-12-31 9999';
  }

  function sortBySoonest(rows) {
    const today = getTodayIso();
    const keys = new Map(rows.map((ev) => [ev.id, getSoonKey(ev, today)]));
    return rows.slice().sort((a, b) =>
      keys.get(a.id).localeCompare(keys.get(b.id)) || getEventAddedDate(b).localeCompare(getEventAddedDate(a))
    );
  }

  // Rough kind of an event, only used to keep neighbours different.
  function getMixBucket(ev) {
    const tags = ev.tags || [];
    const text = `${ev.title} ${tags.join(' ')}`;
    if (/【親子電影】|電影|戲院|cinema/i.test(text)) return 'film';
    if (tags.includes('市集') || tags.includes('工作坊')) return 'market';
    if (tags.includes('戶外')) return 'outdoor';
    if (tags.includes('人文')) return 'culture';
    if (/展覽|博覽|Expo/i.test(text)) return 'expo';
    if (tags.includes('文藝')) return 'arts';
    if (tags.includes('見面會')) return 'meet';
    if (/商場|廣場|Mall|中心/i.test(`${ev.location} ${tags.join(' ')}`)) return 'mall';
    return 'other';
  }

  // Keep the soonest-first order but never put two of a kind side by side when something
  // close behind (within the next 6) can go between them. Films keep two places apart.
  function mixCategories(rows) {
    const left = rows.slice();
    const out = [];
    const bucketOf = new Map(rows.map((ev) => [ev.id, getMixBucket(ev)]));
    while (left.length) {
      const prev = out.length ? bucketOf.get(out[out.length - 1].id) : '';
      const prev2 = out.length > 1 ? bucketOf.get(out[out.length - 2].id) : '';
      const fits = (ev) => {
        const b = bucketOf.get(ev.id);
        return b !== prev && !(b === 'film' && prev2 === 'film');
      };
      let i = left.slice(0, 6).findIndex(fits);
      if (i < 0) i = 0;
      out.push(left.splice(i, 1)[0]);
    }
    return out;
  }

  function weaveFaithPicks(rows) {
    if (rows.length < 8) return rows;
    const today = getTodayIso();
    const seed = getFaithSeed();
    const isFaith = (ev) => FAITH_RE.test([ev.title, ev.location, ev.summary, (ev.tags || []).join(' ')].join(' '));
    const picks = rows
      .filter((ev) => isFaith(ev) && !isEventExpired(ev, today) && getEventPhoto(ev))
      .sort((a, b) => seededRank(seed, a.id) - seededRank(seed, b.id))
      .slice(0, 1 + (seededRank(seed, 'count') % 2));
    if (!picks.length) return rows;
    const rest = rows.filter((ev) => !picks.includes(ev));
    // Two bands (2nd-3rd, 5th-7th); inside a band, skip a spot that would sit next to another church event.
    const bands = [[1, 2], [4, 5, 6]];
    picks.forEach((ev, i) => {
      const band = bands[i];
      const first = seededRank(seed, `slot${i}`) % band.length;
      const order = band.map((_, k) => band[(first + k) % band.length]);
      const clear = (pos) => ![rest[pos - 1], rest[pos]].some((x) => x && isFaith(x));
      const pos = order.find(clear) ?? order[0];
      rest.splice(Math.min(pos, rest.length), 0, ev);
    });
    return rest;
  }

  function renderDirectoryView(filteredEvents) {
    const listEl = document.getElementById('directoryList');
    const extraEl = document.getElementById('extraNotes');
    if (!listEl) return;

    let rows = filteredEvents.slice();
    if (state.dirType !== 'all') {
      rows = rows.filter((e) => e.scheduleType === state.dirType);
    }

    if (state.dirSort === 'default') {
      // Soonest first, kinds mixed so no run of films, then the quiet church picks.
      rows = mixCategories(sortBySoonest(rows));
      rows = weaveFaithPicks(rows);
    } else if (state.dirSort === 'popular') {
      rows.sort((a, b) => getEventFavCount(b.id) - getEventFavCount(a.id));
    } else if (state.dirSort === 'near') {
      rows.sort((a, b) => {
        const da = getEventDistanceKm(a);
        const db = getEventDistanceKm(b);
        return (da == null ? 999 : da) - (db == null ? 999 : db);
      });
    } else if (state.dirSort === 'parking') {
      const score = { confirmed: 2, partial: 1, unknown: 0 };
      rows.sort((a, b) => (score[b.parkingLevel] || 0) - (score[a.parkingLevel] || 0));
    } else if (state.dirSort === 'free') {
      rows.sort((a, b) => Number(b.isFree) - Number(a.isFree));
    }

    if (rows.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <img class="empty-mascot" src="./mascot-mall.png?v=2" alt="" width="80" height="80" aria-hidden="true">
          <p class="empty-title">找不到符合條件的活動</p>
          <p>請嘗試清除搜尋關鍵字或切換篩選分類。</p>
          <button type="button" class="btn btn-secondary btn-sm" data-reset-filters>重設篩選睇全部</button>
        </div>
      `;
    } else {
      const head = `
        <div class="dir-row dir-head">
          <div>活動名稱與標籤</div>
          <div>日期與場次</div>
          <div>地點、距離與泊車</div>
          <div>操作</div>
        </div>
      `;

      const body = rows
        .map((ev) => {
          const planned = isPlanned(ev.id);
          const defaultDate = (ev.dates && ev.dates[0]) || (ev.specialDates && ev.specialDates[0] && ev.specialDates[0].date) || state.selectedDate;
          const firstLink = ev.links && ev.links[0];
          const distLabel = formatDistanceLabel(ev);
          const nearNow = isNearActiveOrigin(ev);
          const typeBadge =
            ev.scheduleType === 'dated'
              ? '<span class="tag tag-accent">限定日期</span>'
              : '<span class="tag">長駐檔期</span>';

          const shortDates =
            ev.dates && ev.dates.length > 0
              ? ev.dates.map(formatShortDate).join('、')
              : ev.ongoingRange
                ? `${formatShortDate(ev.ongoingRange.start)} 至 ${formatShortDate(ev.ongoingRange.end)}`
                : '詳見詳情';

          return `
            <div class="dir-row">
              <div class="dir-title-wrap">
                ${renderEventThumbnail(ev, 'dir-thumb-btn')}
                <div class="dir-col-stack">
                  <button type="button" class="item-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
                  <div class="item-badges">
                    ${isHiddenEvent(ev) ? `<span class="tag tag-hidden">${ICONS.eyeOff}<span>不感興趣</span></span>` : ''}
                    ${isNewEvent(ev) ? NEW_TAG : ''}
                    ${typeBadge}
                    ${eventCategoryTags(ev).join('')}
                    ${distLabel ? `<span class="tag ${nearNow ? 'tag-near' : ''}">${esc(distLabel)}</span>` : ''}
                    ${ev.isFree ? '<span class="tag tag-free">免費</span>' : ev.isPaid || (ev.tags || []).includes('收費活動') ? `<span class="tag tag-paid">收費活動</span>${ev.costSummary && ev.costSummary !== '詳見活動頁' ? `<span class="tag">${esc(ev.costSummary)}</span>` : ''}` : `<span class="tag">${esc(ev.costSummary)}</span>`}
                    ${isKlookEvent(ev) ? '<span class="tag tag-klook">from Klook</span>' : ''}
                    ${ev.needsBooking ? '<span class="tag tag-warn">要預約</span>' : ''}
                  </div>
                </div>
              </div>
              <div class="dir-col-stack">
                <span class="meta-mono">${esc(shortDates)}</span>
                <span class="dir-subtext">${esc(ev.dateText.slice(0, 66))}${ev.dateText.length > 66 ? '…' : ''}</span>
              </div>
              <div class="dir-col-stack">
                <span>${esc(ev.location || ev.district)}</span>
                <span class="dir-subtext">${esc(ev.parkingShort)}</span>
              </div>
              <div class="dir-actions one-row-actions">
                ${renderCalendarLink(ev, defaultDate)}
                ${renderSaveIconButton(ev)}
                ${renderHideIconButton(ev)}
                <button type="button" class="icon-btn" data-share-event="${esc(ev.id)}" aria-label="分享 ${esc(ev.title)}" title="分享畀朋友">${ICONS.share}</button>
                ${firstLink ? `<a class="icon-btn" href="${esc(firstLink.url)}" target="_blank" rel="noopener noreferrer" aria-label="開啟官方連結">${ICONS.ext}</a>` : ''}
              </div>
            </div>
          `;
        })
        .join('');

      listEl.innerHTML = head + body;
    }

    if (extraEl) {
      const blocks = [];
      const archived = getArchivedEvents();
      if (archived.length > 0) {
        blocks.push(`
          <details class="note-disclosure archived-disclosure">
            <summary>已結束活動歸檔（${archived.length} 項・已自動隱藏）</summary>
            <div class="archived-list">
              ${archived
                .map((ev) => {
                  const lastDate = getEventLastDate(ev);
                  return `
                    <div class="archived-row">
                      <div class="archived-main">
                        <button type="button" class="item-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
                        <div class="archived-meta">
                          <span class="tag tag-archived">已結束</span>
                          ${lastDate ? `<span class="meta-mono">${esc(formatShortDate(lastDate))} 結束</span>` : ''}
                          ${ev.district ? `<span>${esc(ev.district)}</span>` : ''}
                        </div>
                      </div>
                      <button type="button" class="btn btn-sm btn-quiet" data-open-event="${esc(ev.id)}">查看紀錄</button>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </details>
        `);
      }
      extraEl.innerHTML = blocks.join('');
    }
  }

  // --- 我的行程 calendar: a Google-Calendar-style time grid of the parent's own events and saved events
  // they gave a time to. Members only; signed-out parents see the empty grid with a sign-in card on top.
  const PLAN_CAL_WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  function getPlanCalStart() {
    const anchor = state.planCalAnchor || getTodayIso();
    const dow = (parseIso(anchor).getDay() + 6) % 7; // Monday first
    return addDays(anchor, -dow);
  }

  function timeToMinutes(t) {
    const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  function minutesToTime(min) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, min));
    return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
  }

  function formatPlanTime(p) {
    if (!p.time) return '';
    return p.endTime ? `${p.time}–${p.endTime}` : p.time;
  }

  function isOwnEvent(ev) {
    return String(ev && ev.id).startsWith('custom-');
  }

  // One row per day of the week. Most days are empty, so an empty day is a single short row with a +.
  function renderPlanCalendar(allMap) {
    const host = document.getElementById('planCalendar');
    if (!host) return;
    const signedIn = Boolean(state.user);
    // Guests see their saved list first; a locked calendar on top only pushed it off the screen.
    host.hidden = !signedIn;
    if (!signedIn) {
      host.innerHTML = '';
      return;
    }
    const today = getTodayIso();
    const start = getPlanCalStart();
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const end = days[6];
    const plans = signedIn
      ? state.plans.filter((p) => Boolean(resolvePlanTarget(p.eventId, allMap)))
      : [];
    // Visited (去咗) events and places are hidden from the calendar rows and live in 已去／已結束 below.
    const isDonePlan = (p) => Boolean(p.done);

    const rows = days
      .map((d) => {
        const dt = parseIso(d);
        const isToday = d === today;
        const isWeekend = dt.getDay() === 0 || dt.getDay() === 6;
        const items = plans
          .filter((p) => p.date === d && !isDonePlan(p))
          .sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
          .map((p) => {
            const ev = resolvePlanTarget(p.eventId, allMap);
            const itemCls = ev.isPlace ? 'is-place' : (isOwnEvent(ev) ? 'is-own' : 'is-plan');
            return `<button type="button" class="pc-item ${itemCls}" data-plan-open="${esc(p.id)}"><span class="pc-item-time">${esc(formatPlanTime(p) || '全日')}</span><span class="pc-item-title">${esc(ev.title)}</span></button>`;
          });
        return `
          <div class="pc-day${isToday ? ' is-today' : ''}${items.length ? '' : ' is-empty'}" data-pc-date="${d}">
            <div class="pc-day-label${isWeekend ? ' is-weekend' : ''}">
              <span class="pc-date">${dt.getDate()}</span>
              <span class="pc-dow">${PLAN_CAL_WEEKDAYS[dt.getDay()]}</span>
            </div>
            <div class="pc-day-items">${items.join('')}</div>
            <button type="button" class="icon-btn pc-add" data-plan-slot="${d}|" aria-label="${esc(`新增 ${formatShortDate(d)} 我的活動`)}">${ICONS.plus}</button>
          </div>`;
      })
      .join('');

    // Unscheduled wanted events & parks stay out of the day rows in one clean tray below for easy scheduling.
    const plannedEventIds = new Set(plans.filter((p) => !isDonePlan(p)).map((p) => p.eventId));
    const unscheduledItems = Array.from(state.savedIds)
      .filter((id) => !plannedEventIds.has(id) && !isVisited(id))
      .map((id) => resolvePlanTarget(id, allMap))
      .filter((ev) => ev && (ev.isPlace || !isEventExpired(ev, today)));

    const hasUnschedPlaces = unscheduledItems.some((ev) => ev.isPlace);
    const unschedHtml = unscheduledItems.length
      ? `
        <div class="pc-unscheduled">
          <div class="pc-unsched-head">
            <span class="pc-unsched-title">未定日期（${unscheduledItems.length} 項想去／收藏）</span>
            <span class="pc-unsched-hint">${hasUnschedPlaces ? '揀日子排入日曆' : '揀日子即自動入時間'}</span>
          </div>
          <div class="pc-unsched-list">
            ${unscheduledItems
              .map((ev) => {
                if (ev.isPlace) {
                  const meta = PLACE_CAT_META[ev.place.category] || { short: '好去處', cls: 'place-park' };
                  const hrsShort = ev.place.hours ? ev.place.hours.slice(0, 22) : '隨時開放';
                  return `
                    <div class="pc-unsched-row">
                      <div class="pc-unsched-name-wrap">
                        <span class="pc-unsched-kind map-place-badge is-${meta.cls}">${esc(meta.short)}</span>
                        <button type="button" class="pc-unsched-name" data-place-focus="${esc(ev.placeId)}">${esc(ev.title)}</button>
                      </div>
                      <div class="pc-unsched-actions">
                        <button type="button" class="pc-unsched-chip" data-plan-schedule="${esc(ev.id)}" data-date="${esc(today)}">揀日子（${esc(hrsShort)}）</button>
                      </div>
                    </div>
                  `;
                }
                const upcoming = getUpcomingEventDates(ev, today);
                let actionsHtml = '';
                if (upcoming.length >= 1 && upcoming.length <= 3) {
                  actionsHtml = upcoming
                    .map((dIso) => {
                      const sessions = getEventSessionsForDate(ev, dIso);
                      const first = sessions[0];
                      const timeHint = first && first.start ? ` ${first.start}` : '';
                      const multi = sessions.length > 1;
                      if (!multi && first && first.start) {
                        return `<button type="button" class="pc-unsched-chip is-instant" data-quick-schedule="${esc(ev.id)}" data-date="${esc(dIso)}" data-start="${esc(first.start)}" data-end="${esc(first.end || '')}">+ ${esc(formatShortDate(dIso))}${esc(timeHint)}</button>`;
                      }
                      return `<button type="button" class="pc-unsched-chip" data-plan-schedule="${esc(ev.id)}" data-date="${esc(dIso)}">+ ${esc(formatShortDate(dIso))}${esc(multi ? `（${sessions.length} 場）` : timeHint)}</button>`;
                    })
                    .join('');
                } else {
                  const defaultDate = upcoming[0] || today;
                  const hrs = getEventTimeRange(ev, defaultDate);
                  const hrsStr = hrs.start ? (hrs.end ? `${hrs.start}–${hrs.end}` : hrs.start) : '';
                  const spanLabel = upcoming.length > 3
                    ? `至 ${formatShortDate(upcoming[upcoming.length - 1])}`
                    : (ev.scheduleType === 'ongoing' ? '長駐開放' : '');
                  const meta = [spanLabel, hrsStr].filter(Boolean).join(' · ');
                  actionsHtml = `<button type="button" class="pc-unsched-chip" data-plan-schedule="${esc(ev.id)}" data-date="${esc(defaultDate)}">揀日子${meta ? `（${esc(meta)}）` : ''}</button>`;
                }
                return `
                  <div class="pc-unsched-row">
                    <button type="button" class="pc-unsched-name" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
                    <div class="pc-unsched-actions">${actionsHtml}</div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      `
      : '';

    const scheduledCount = plans.filter((p) => !isDonePlan(p) && p.date >= start && p.date <= end).length;
    host.innerHTML = `
      <div class="pc-card${signedIn ? '' : ' is-locked'}">
        <div class="pc-toolbar">
          <div class="pc-nav">
            <button type="button" class="icon-btn" data-plan-cal-nav="-1" aria-label="上一個星期"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-chevron-left"></use></svg></button>
            <button type="button" class="btn btn-quiet btn-sm" data-plan-cal-nav="0">今日</button>
            <button type="button" class="icon-btn" data-plan-cal-nav="1" aria-label="下一個星期"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-chevron-right"></use></svg></button>
            <span class="pc-range">${esc(`${formatShortDate(start)} – ${formatShortDate(end)}`)}</span>
          </div>
          ${signedIn ? `<span class="mono-stat pc-count">${scheduledCount} 項行程</span>` : ''}
        </div>
        <div class="pc-frame"${signedIn ? '' : ' inert aria-hidden="true"'}>${rows}</div>
        ${signedIn ? unschedHtml : ''}
        ${
          signedIn
            ? ''
            : `<div class="pc-lock">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-lock"></use></svg>
                <p class="pc-lock-title">我的行程日曆係會員功能</p>
                <p class="pc-lock-desc">登入後可以加入自己嘅活動、幫收藏活動排時間，手機同電腦都會同步。</p>
                <button type="button" class="btn btn-primary" data-open-auth-plan>登入／免費註冊</button>
              </div>`
        }
      </div>
    `;
  }

  function getUpcomingEventDates(ev, todayIso) {
    const today = todayIso || getTodayIso();
    const set = new Set();
    for (const d of ev.dates || []) {
      if (d && d >= today) set.add(d);
    }
    for (const s of ev.specialDates || []) {
      if (s && s.date && s.date >= today) set.add(s.date);
    }
    return Array.from(set).sort();
  }

  function normalizeClock(h, m, mer) {
    let hh = Number(h);
    const mm = Number(m || 0);
    if (Number.isNaN(hh) || Number.isNaN(mm) || mm < 0 || mm > 59) return '';
    if (mer) {
      const low = String(mer).toLowerCase();
      if ((low === 'pm' || low === '下午' || low === '晚上' || low === '傍晚') && hh >= 1 && hh <= 11) hh += 12;
      else if ((low === 'am' || low === '上午' || low === '早上') && hh === 12) hh = 0;
    }
    if (hh < 0 || hh > 23) return '';
    return `${pad2(hh)}:${pad2(mm)}`;
  }

  function extractSessionsFromText(text) {
    const raw = String(text || '');
    if (!raw) return [];
    const found = [];
    const seen = new Set();
    const pushSession = (start, end, tail) => {
      if (!start) return;
      const cleanEnd = end && end > start ? end : '';
      const key = `${start}|${cleanEnd}`;
      if (seen.has(key)) return;
      seen.add(key);
      let label = '';
      if (tail) {
        const paren = /^\s*[（(]([^）)]{2,36})/.exec(tail);
        if (paren) {
          let rawLbl = paren[1].split(/[，,；;。]/)[0].trim();
          if (/^[\u4e00-\u9fff]/.test(rawLbl)) rawLbl = rawLbl.replace(/\s+[A-Za-z].*$/, '').trim();
          label = rawLbl.slice(0, 12);
        }
      }
      found.push({ start, end: cleanEnd, label });
    };

    // 1. Standard HH:MM (optional –HH:MM, optional am/pm)
    const rx24 = /(\d{1,2})[:：](\d{2})\s*(am|pm)?(?:\s*(?:–|-|—|－|至|to|~)\s*(\d{1,2})[:：](\d{2})\s*(am|pm)?)?/gi;
    let m;
    while ((m = rx24.exec(raw)) !== null) {
      const before = raw.slice(0, m.index);
      const openP = (before.match(/[（(]/g) || []).length;
      const closeP = (before.match(/[）)]/g) || []).length;
      if (openP > closeP && found.length > 0) continue; // Ignore footnote times inside parentheses like （13:30 設茶點）
      const sMer = m[3] || (m[6] && Number(m[1]) <= Number(m[4]) ? m[6] : '');
      const start = normalizeClock(m[1], m[2], sMer);
      const end = m[4] ? normalizeClock(m[4], m[5], m[6] || m[3]) : '';
      const tail = raw.slice(m.index + m[0].length, m.index + m[0].length + 45);
      pushSession(start, end, tail);
    }

    // 2. Compact 3pm / 7:30pm–9pm if nothing matched yet
    if (!found.length) {
      const rxAmPm = /(\d{1,2})(?:[:：](\d{2}))?\s*(am|pm)(?:\s*(?:–|-|—|－|至|to|~)\s*(\d{1,2})(?:[:：](\d{2}))?\s*(am|pm)?)?/gi;
      while ((m = rxAmPm.exec(raw)) !== null) {
        const start = normalizeClock(m[1], m[2] || 0, m[3]);
        const end = m[4] ? normalizeClock(m[4], m[5] || 0, m[6] || m[3]) : '';
        pushSession(start, end, '');
      }
    }

    // 3. Chinese clock phrases (e.g. 下午3時 / 晚上8時30分)
    if (!found.length) {
      const rxZh = /(上午|早上|下午|傍晚|晚上)\s*(\d{1,2})\s*[時點](?:(\d{1,2})\s*分?)?(?:\s*(?:至|–|-)\s*(上午|早上|下午|傍晚|晚上)?\s*(\d{1,2})\s*[時點](?:(\d{1,2})\s*分?)?)?/g;
      while ((m = rxZh.exec(raw)) !== null) {
        const start = normalizeClock(m[2], m[3] || 0, m[1]);
        const end = m[5] ? normalizeClock(m[5], m[6] || 0, m[4] || m[1]) : '';
        pushSession(start, end, '');
      }
    }
    return found;
  }

  function segmentMatchesIsoDate(seg, dateIso) {
    if (!seg || !dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
    const [, mmStr, ddStr] = dateIso.split('-');
    const mon = Number(mmStr);
    const day = Number(ddStr);
    // Exact M月D日 or M/D
    const exactZh = new RegExp(`(^|[^0-9])${mon}\\s*月\\s*0?${day}\\s*日`);
    if (exactZh.test(seg)) return true;
    const exactSlash = new RegExp(`(^|[^0-9])0?${mon}/0?${day}([^0-9]|$)`);
    if (exactSlash.test(seg)) return true;
    // Same-month range: e.g. 12月24日至26日 or 12月24–26日 or 12月24、25日
    const listRx = new RegExp(`${mon}\\s*月\\s*([0-9、,，及與至–\\-\\s]+)日`, 'g');
    let lm;
    while ((lm = listRx.exec(seg)) !== null) {
      const body = lm[1];
      const rangeM = /(\d{1,2})\s*(?:至|–|-)\s*(\d{1,2})/.exec(body);
      if (rangeM && day >= Number(rangeM[1]) && day <= Number(rangeM[2])) return true;
      const nums = (body.match(/\d{1,2}/g) || []).map(Number);
      if (nums.includes(day)) return true;
    }
    return false;
  }

  // Date-aware session extractor: finds exact time slots for the chosen date first (e.g. 12/24 vs 12/25),
  // then specialDates, then primaryTime / general hours.
  function getEventSessionsForDate(ev, dateIso) {
    if (!ev) return [];
    const results = [];
    const seen = new Set();
    const addAll = (list) => {
      for (const s of list) {
        const key = `${s.start}|${s.end || ''}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push(s);
        }
      }
    };

    const dateText = ev.dateText || '';
    const segments = dateText.split(/[;；。\n]+/).map((s) => s.trim()).filter(Boolean);

    // 1. Date-specific segment(s) in dateText
    if (dateIso) {
      for (const seg of segments) {
        if (segmentMatchesIsoDate(seg, dateIso)) {
          addAll(extractSessionsFromText(seg));
        }
      }
      // 2. specialDates note for this exact date
      const special = (ev.specialDates || []).find((x) => x.date === dateIso);
      if (special && special.note) {
        addAll(extractSessionsFromText(special.note));
      }
    }

    // 3. Fallback to primaryTime / general non-other-date segments / full dateText
    if (!results.length && ev.primaryTime) {
      addAll(extractSessionsFromText(ev.primaryTime));
    }
    if (!results.length) {
      const genericSegs = segments.filter((seg) => !/\d{1,2}\s*月\s*\d{1,2}\s*日/.test(seg));
      for (const seg of genericSegs) addAll(extractSessionsFromText(seg));
    }
    if (!results.length && dateText) {
      addAll(extractSessionsFromText(dateText));
    }
    if (!results.length && ev.summary) {
      addAll(extractSessionsFromText(ev.summary));
    }
    return results;
  }

  // The event's own hours (exact date match first, then specialDates, then primaryTime / dateText), as HH:MM.
  function getEventTimeRange(ev, date) {
    const sessions = getEventSessionsForDate(ev, date);
    return sessions[0] ? { start: sessions[0].start, end: sessions[0].end } : { start: '', end: '' };
  }

  function quickScheduleEvent({ eventId, date, start, end, note = '' }) {
    if (!state.user) {
      setPendingAuthAction({ type: 'schedule', eventId, date: date || '' });
      openAuthModal('plan');
      return false;
    }
    const ev = getAllEventsIncludingArchived().find((x) => x.id === eventId);
    if (!ev || !date) return false;
    let time = start || '';
    let endTime = end || '';
    if (!time) {
      const hrs = getEventTimeRange(ev, date);
      time = hrs.start;
      endTime = hrs.end;
    }
    const existing = state.plans.find((p) => p.eventId === eventId && p.date === date);
    if (existing) {
      Object.assign(existing, { time, endTime, note: note || existing.note || '', done: false, auto: false });
    } else {
      state.plans.push({
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId,
        date,
        time,
        endTime,
        note,
        done: false
      });
    }
    state.plans.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    const autoSaved = ensureEventSaved(eventId);
    savePlans();
    state.planCalAnchor = date;
    renderAll();
    const timeLabel = time ? (endTime ? ` ${time}–${endTime}` : ` ${time}`) : '';
    showToast(`已排入 ${formatShortDate(date)}${timeLabel} 我的行程${autoSaved ? '，並自動收藏' : ''}`);
    return true;
  }

  // Schedule sheet: give a saved event (or one of your own) a date and time in 我的行程.
  let scheduleCtx = null;

  function isVisited(eventId) {
    if (isPlacePlanId(eventId)) {
      return Boolean(getPlaceVisit(extractPlaceId(eventId))) || state.plans.some((p) => p.eventId === eventId && p.done);
    }
    return state.plans.some((p) => p.eventId === eventId && p.done);
  }

  // Mark or unmark 去咗. With no plan yet, an auto plan record carries the mark (removed again on undo).
  function toggleVisited(eventId) {
    if (isPlacePlanId(eventId)) {
      const pid = extractPlaceId(eventId);
      const res = togglePlaceVisit(pid, !isVisited(eventId));
      syncPlaceVisitInDrawer(pid, Boolean(res));
      refreshPlaceMarks();
      return;
    }
    const visited = isVisited(eventId);
    const mine = state.plans.filter((p) => p.eventId === eventId);
    if (visited) {
      state.plans = state.plans.filter((p) => !(p.eventId === eventId && p.auto));
      state.plans.forEach((p) => {
        if (p.eventId === eventId) p.done = false;
      });
    } else if (mine.length) {
      mine.forEach((p) => {
        p.done = true;
      });
    } else {
      state.plans.push({
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId,
        date: getTodayIso(),
        time: '',
        endTime: '',
        note: '',
        done: true,
        auto: true
      });
    }
    savePlans();
    renderAll();
    if (state.activeEventId === eventId) renderDetailDrawer();
    showToast(visited ? '已改返未去' : '已標記「去咗」，唔再喺日曆顯示');
  }
  let openEventHook = null; // set where the detail drawer opener lives

  function setScheduleStatus(msg) {
    const el = document.getElementById('scheduleStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function refreshScheduleChips(ev, activeDate, autoFillTime) {
    const dateRow = document.getElementById('scheduleDateChips');
    const sessRow = document.getElementById('scheduleSessionChips');
    if (dateRow) {
      const upcoming = getUpcomingEventDates(ev, getTodayIso());
      if (upcoming.length >= 2 && upcoming.length <= 6) {
        dateRow.innerHTML = upcoming
          .map((d) => `<button type="button" class="schedule-chip${d === activeDate ? ' is-active' : ''}" data-sched-pick-date="${esc(d)}">${esc(formatShortDate(d))}</button>`)
          .join('');
        dateRow.hidden = false;
      } else {
        dateRow.innerHTML = '';
        dateRow.hidden = true;
      }
    }
    const sessions = getEventSessionsForDate(ev, activeDate);
    if (autoFillTime) {
      const first = sessions[0] || { start: '', end: '' };
      const tEl = document.getElementById('scheduleTime');
      const eEl = document.getElementById('scheduleEndTime');
      if (tEl) tEl.value = first.start || '';
      if (eEl) eEl.value = first.end || '';
    }
    if (sessRow) {
      const curStart = (document.getElementById('scheduleTime')?.value || '').trim();
      const curEnd = (document.getElementById('scheduleEndTime')?.value || '').trim();
      if (sessions.length >= 2) {
        sessRow.innerHTML = `<span class="schedule-chip-label">揀場次：</span>` + sessions
          .map((s) => {
            const active = s.start === curStart && (s.end || '') === curEnd;
            const timeText = s.end ? `${s.start}–${s.end}` : s.start;
            return `<button type="button" class="schedule-chip${active ? ' is-active' : ''}" data-sched-pick-time="${esc(s.start)}" data-sched-pick-end="${esc(s.end || '')}">${esc(timeText)}${s.label ? ` ${esc(s.label)}` : ''}</button>`;
          })
          .join('');
        sessRow.hidden = false;
      } else {
        sessRow.innerHTML = '';
        sessRow.hidden = true;
      }
    }
  }

  function openScheduleModal({ eventId, planId, date, note } = {}) {
    if (!state.user) {
      if (eventId) setPendingAuthAction({ type: 'schedule', eventId, date: date || '' });
      openAuthModal('plan');
      return;
    }
    const plan = planId ? state.plans.find((p) => p.id === planId) : null;
    const evId = plan ? plan.eventId : eventId;
    const ev = resolvePlanTarget(evId);
    if (!ev) {
      if (isPlacePlanId(evId) && !state.placesData) {
        loadFixedPlaces().then((d) => {
          if (d) openScheduleModal({ eventId, planId, date, note });
          else showToast('好去處資料暫時載入唔到，請再試一次');
        });
      }
      return;
    }
    const today = getTodayIso();
    const defaultDate =
      date ||
      (ev.dates && ev.dates.find((d) => d >= today)) ||
      (ev.specialDates && ev.specialDates.find((s) => s.date && s.date >= today)?.date) ||
      today;
    const activeDate = plan ? plan.date : defaultDate;
    scheduleCtx = { eventId: evId, planId: plan ? plan.id : null };
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v || '';
    };
    const name = document.getElementById('scheduleEventName');
    if (name) name.textContent = ev.title;
    const detailBtnSpan = document.querySelector('#scheduleDetailBtn span');
    if (detailBtnSpan) detailBtnSpan.textContent = ev.isPlace ? '好去處詳情' : '活動詳情';
    const route = document.getElementById('scheduleRouteLink');
    if (route) route.href = ev.isPlace ? fixedPlaceMapsUrl(ev.place, 'transit') : googleMapsUrl(ev);
    const visitedLabel = document.querySelector('#scheduleVisitedBtn span');
    if (visitedLabel) visitedLabel.textContent = isVisited(evId) ? '改返未去' : '已去';
    set('scheduleDate', activeDate);
    const hours = ev.isPlace ? { start: '', end: '' } : getEventTimeRange(ev, activeDate);
    set('scheduleTime', (plan && plan.time) ? plan.time : hours.start);
    set('scheduleEndTime', (plan && plan.time) ? (plan.endTime || '') : hours.end);
    set('scheduleNote', plan ? plan.note : note || '');
    refreshScheduleChips(ev, activeDate, false);
    const removeBtn = document.getElementById('scheduleRemoveBtn');
    if (removeBtn) removeBtn.hidden = !plan;
    setScheduleStatus('');
    const b = document.getElementById('scheduleBackdrop');
    if (!b) return;
    const wasHidden = b.hidden;
    b.hidden = false;
    if (wasHidden) pushAppHistory('schedule');
  }

  function closeScheduleModal(opts = {}) {
    const b = document.getElementById('scheduleBackdrop');
    if (!b || b.hidden) return false;
    b.hidden = true;
    scheduleCtx = null;
    if (!opts.fromPop) popAppHistoryLayer('schedule');
    setTimeout(flushPendingAfterAuthBanner, 300);
    return true;
  }

  function submitSchedule(e) {
    e.preventDefault();
    if (!scheduleCtx) return;
    const val = (id) => (document.getElementById(id)?.value || '').trim();
    const date = val('scheduleDate');
    const time = val('scheduleTime');
    let endTime = val('scheduleEndTime');
    if (!date) return setScheduleStatus('請揀日期');
    if (endTime && !time) return setScheduleStatus('請先填開始時間');
    if (time && endTime && timeToMinutes(endTime) <= timeToMinutes(time)) return setScheduleStatus('完結時間要遲過開始時間');
    if (!time) endTime = '';
    const note = val('scheduleNote').slice(0, 120);

    let plan = scheduleCtx.planId ? state.plans.find((p) => p.id === scheduleCtx.planId) : null;
    const clash = state.plans.find((p) => p.eventId === scheduleCtx.eventId && p.date === date && p !== plan);
    if (!plan && clash) plan = clash;
    else if (plan && clash) state.plans = state.plans.filter((p) => p !== clash);
    if (plan) {
      Object.assign(plan, { date, time, endTime, note, done: false, auto: false });
    } else {
      state.plans.push({
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId: scheduleCtx.eventId,
        date,
        time,
        endTime,
        note,
        done: false
      });
    }
    state.plans.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
    const autoSaved = ensureEventSaved(scheduleCtx.eventId);
    savePlans();
    state.planCalAnchor = date;
    closeScheduleModal();
    renderAll();
    showToast(`已排入 ${formatShortDate(date)}${time ? ` ${time}` : ''} 我的行程${autoSaved ? '，並自動收藏' : ''}`);
  }

  // Drag a 我的行程 item onto another day. Mouse: press and move. Touch: hold for a moment, then move
  // (a quick swipe still scrolls the page). A planned item moves to that day; a saved one opens the
  // schedule sheet for that day.
  function initPlanDrag() {
    const HOLD_MS = 300;
    let drag = null;
    let suppressClick = false;

    const dayAt = (x, y) => {
      const el = document.elementFromPoint(x, y);
      return el && el.closest('#planCalendar .pc-day[data-pc-date]');
    };
    const setOver = (day) => {
      if (drag.over === day) return;
      drag.over?.classList.remove('is-drop-target');
      drag.over = day;
      day?.classList.add('is-drop-target');
    };
    const begin = () => {
      drag.active = true;
      const r = drag.item.getBoundingClientRect();
      const ghost = drag.item.cloneNode(true);
      ghost.classList.add('pc-drag-ghost');
      ghost.style.width = `${r.width}px`;
      ghost.style.left = `${r.left}px`;
      ghost.style.top = `${r.top}px`;
      document.body.appendChild(ghost);
      drag.ghost = ghost;
      drag.dx = drag.x - r.left;
      drag.dy = drag.y - r.top;
      drag.item.classList.add('is-dragging');
      document.body.classList.add('is-plan-dragging');
      if (navigator.vibrate && drag.touch) navigator.vibrate(10);
    };
    const end = (drop) => {
      if (!drag) return;
      clearTimeout(drag.timer);
      const d = drag;
      drag = null;
      document.body.classList.remove('is-plan-dragging');
      if (!d.active) return;
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
      d.ghost?.remove();
      d.item.classList.remove('is-dragging');
      d.over?.classList.remove('is-drop-target');
      const date = drop && d.over ? d.over.dataset.pcDate : '';
      if (!date) return;
      if (d.planId) {
        const plan = state.plans.find((p) => p.id === d.planId);
        if (!plan || plan.date === date) return;
        const clash = state.plans.find((p) => p !== plan && !isDonePlan(p) && p.eventId === plan.eventId && p.date === date);
        if (clash) {
          showToast('嗰日已經排咗呢個項目');
          return;
        }
        const oldDate = plan.date;
        plan.date = date;
        const ev = resolvePlanTarget(plan.eventId);
        if (ev && !ev.isPlace) {
          const oldHrs = getEventTimeRange(ev, oldDate);
          const newHrs = getEventTimeRange(ev, date);
          if (newHrs.start && (!plan.time || plan.time === oldHrs.start)) {
            plan.time = newHrs.start;
            plan.endTime = newHrs.end || '';
          }
        }
        state.plans.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
        savePlans();
        renderAll();
        showToast(`已搬去 ${formatShortDate(date)}${plan.time ? ` ${plan.time}` : ''}`);
      } else if (d.eventId) {
        openScheduleModal({ eventId: d.eventId, date });
      }
    };

    document.addEventListener('pointerdown', (e) => {
      const item = e.target.closest('#planCalendar .pc-item');
      if (!item || !state.user || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = {
        item,
        planId: item.dataset.planOpen || '',
        eventId: item.dataset.planSchedule || '',
        x: e.clientX,
        y: e.clientY,
        touch: e.pointerType !== 'mouse',
        active: false,
        over: null,
        timer: 0
      };
      if (drag.touch) drag.timer = setTimeout(() => drag && begin(), HOLD_MS);
    });

    document.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.active) {
        const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
        if (drag.touch) {
          if (moved > 8) end(false); // a swipe before the hold: let the page scroll
          return;
        }
        if (moved < 6) return;
        begin();
      }
      drag.ghost.style.left = `${e.clientX - drag.dx}px`;
      drag.ghost.style.top = `${e.clientY - drag.dy}px`;
      setOver(dayAt(e.clientX, e.clientY));
    });

    // While a touch drag is on, stop the page from scrolling under the finger.
    document.addEventListener(
      'touchmove',
      (e) => {
        if (drag && drag.active) e.preventDefault();
      },
      { passive: false }
    );
    document.addEventListener('pointerup', () => end(true));
    document.addEventListener('pointercancel', () => end(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') end(false);
    });
    // The click that ends a drag must not also open the item.
    document.addEventListener(
      'click',
      (e) => {
        if (suppressClick && e.target.closest('#planCalendar')) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true
    );
    document.addEventListener('contextmenu', (e) => {
      if (e.target.closest('#planCalendar .pc-item')) e.preventDefault();
    });
  }

  function initPlanCalendar() {
    initPlanDrag();
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-add-event]')) {
        openAddEventModal();
        return;
      }
      if (e.target.closest('[data-open-auth-plan]')) {
        openAuthModal('plan');
        return;
      }
      if (e.target.closest('[data-open-auth-save]')) {
        hideSyncNudge();
        openAuthModal('save');
        return;
      }
      if (e.target.closest('[data-share-saved]')) {
        shareSavedList();
        return;
      }
      if (e.target.closest('[data-sync-nudge-close]')) {
        restSyncNudge();
        return;
      }
      if (e.target.closest('#scheduleVisitedBtn') && scheduleCtx) {
        const evId = scheduleCtx.eventId;
        closeScheduleModal();
        toggleVisited(evId);
        return;
      }
      const visitedBtn = e.target.closest('[data-toggle-visited]');
      if (visitedBtn) {
        toggleVisited(visitedBtn.dataset.toggleVisited);
        return;
      }
      if (e.target.closest('#scheduleDetailBtn') && scheduleCtx) {
        const evId = scheduleCtx.eventId;
        closeScheduleModal();
        // Let the sheet's history step settle before the detail drawer adds its own.
        setTimeout(() => {
          if (isPlacePlanId(evId)) openPlaceDetail(extractPlaceId(evId));
          else if (openEventHook) openEventHook(evId);
        }, 250);
        return;
      }
      const nav = e.target.closest('[data-plan-cal-nav]');
      if (nav) {
        const dir = Number(nav.dataset.planCalNav);
        state.planCalAnchor = dir === 0 ? getTodayIso() : addDays(getPlanCalStart(), dir * 7);
        renderPlanView();
        return;
      }
      const openPlan = e.target.closest('[data-plan-open]');
      if (openPlan) {
        openScheduleModal({ planId: openPlan.dataset.planOpen });
        return;
      }
      const quickSched = e.target.closest('[data-quick-schedule]');
      if (quickSched) {
        quickScheduleEvent({
          eventId: quickSched.dataset.quickSchedule,
          date: quickSched.dataset.date,
          start: quickSched.dataset.start || '',
          end: quickSched.dataset.end || ''
        });
        return;
      }
      const schedPickDate = e.target.closest('[data-sched-pick-date]');
      if (schedPickDate && scheduleCtx) {
        const nextDate = schedPickDate.dataset.schedPickDate;
        const dateInp = document.getElementById('scheduleDate');
        if (dateInp) dateInp.value = nextDate;
        const ev = getAllEventsIncludingArchived().find((x) => x.id === scheduleCtx.eventId);
        if (ev) refreshScheduleChips(ev, nextDate, true);
        return;
      }
      const schedPickTime = e.target.closest('[data-sched-pick-time]');
      if (schedPickTime && scheduleCtx) {
        const tEl = document.getElementById('scheduleTime');
        const eEl = document.getElementById('scheduleEndTime');
        if (tEl) tEl.value = schedPickTime.dataset.schedPickTime || '';
        if (eEl) eEl.value = schedPickTime.dataset.schedPickEnd || '';
        const ev = getAllEventsIncludingArchived().find((x) => x.id === scheduleCtx.eventId);
        const curDate = document.getElementById('scheduleDate')?.value || '';
        if (ev) refreshScheduleChips(ev, curDate, false);
        return;
      }
      const sched = e.target.closest('[data-plan-schedule]');
      if (sched) {
        const evId = sched.dataset.planSchedule;
        const date = sched.dataset.date;
        if (state.user && date && sched.dataset.instantAdd === '1') {
          const ev = getAllEventsIncludingArchived().find((x) => x.id === evId);
          const already = state.plans.find((p) => p.eventId === evId && p.date === date);
          const sessions = ev ? getEventSessionsForDate(ev, date) : [];
          if (ev && !already && sessions.length === 1 && sessions[0].start) {
            quickScheduleEvent({ eventId: evId, date, start: sessions[0].start, end: sessions[0].end });
            return;
          }
        }
        openScheduleModal({ eventId: evId, date });
        return;
      }
      const slot = e.target.closest('[data-plan-slot]');
      if (slot) {
        const [date, time] = slot.dataset.planSlot.split('|');
        openAddEventModal(time ? { date, time, endTime: minutesToTime(timeToMinutes(time) + 60) } : { date });
      }
    });
    document.getElementById('scheduleForm')?.addEventListener('submit', submitSchedule);
    document.getElementById('scheduleDate')?.addEventListener('change', (e) => {
      if (!scheduleCtx) return;
      const ev = getAllEventsIncludingArchived().find((x) => x.id === scheduleCtx.eventId);
      if (ev) refreshScheduleChips(ev, e.target.value, true);
    });
    document.getElementById('closeScheduleBtn')?.addEventListener('click', () => closeScheduleModal());
    document.getElementById('cancelScheduleBtn')?.addEventListener('click', () => closeScheduleModal());
    document.getElementById('scheduleRemoveBtn')?.addEventListener('click', () => {
      if (!scheduleCtx || !scheduleCtx.planId) return;
      state.plans = state.plans.filter((p) => p.id !== scheduleCtx.planId);
      savePlans();
      closeScheduleModal();
      renderAll();
      showToast('已移出我的行程');
    });
    const backdrop = document.getElementById('scheduleBackdrop');
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) closeScheduleModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeScheduleModal();
    });
  }

  function renderPlanView() {
    const container = document.getElementById('planContainer');
    if (!container) return;

    // Ensure places-data.json is loaded if user has any wanted or scheduled parks
    const hasSavedOrPlannedPlaces = Array.from(state.savedIds).some(isPlacePlanId) || state.plans.some((p) => isPlacePlanId(p.eventId));
    const placesPending = hasSavedOrPlannedPlaces && !state.placesData;
    if (placesPending && !state.placesLoadFailed) {
      loadFixedPlaces().then((d) => {
        state.placesLoadFailed = !d;
        if (state.view === 'plan') renderPlanView();
      });
    }
    const placesNote = !placesPending ? '' : state.placesLoadFailed
      ? '<div class="empty-state"><p class="empty-title">好去處資料暫時載入唔到</p><button type="button" class="btn btn-sm" data-retry-places>再試一次</button></div>'
      : '<div class="empty-state"><p class="empty-title">載入緊你想去嘅好去處…</p></div>';

    const allMap = new Map(getAllEventsIncludingArchived().map((e) => [e.id, e]));
    renderPlanCalendar(allMap);
    const listIds = new Set([...state.savedIds, ...state.plans.filter((p) => p.done).map((p) => p.eventId)]);
    const savedItems = Array.from(listIds)
      .map((id) => resolvePlanTarget(id, allMap))
      .filter(Boolean);
    if (!savedItems.length && placesNote) {
      container.innerHTML = placesNote;
      return;
    }

    if (!state.user && savedItems.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <img class="empty-mascot" src="./mascot-favorite.png?v=2" alt="" width="88" height="88" aria-hidden="true">
          <p class="empty-title">免費登入・同步你嘅親子行程</p>
          <p>免登入可先試存 2 個心水活動或好去處；免費登入即可無限收藏、排入「我的行程」並於手機同電腦 App 同步。</p>
          <div class="empty-actions">
            <button type="button" class="btn btn-primary" data-open-auth-plan>免費登入</button>
            <button type="button" class="btn btn-outline" data-jump-view="weekends">先瀏覽週末精選</button>
          </div>
        </div>
      `;
      return;
    }

    if (state.plans.length === 0 && savedItems.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <img class="empty-mascot" src="./mascot-favorite.png?v=2" alt="" width="88" height="88" aria-hidden="true">
          <p class="empty-title">暫時未有收藏活動或想去好去處</p>
          <p>喺「活動」撳心心收藏，或者喺「公園・好去處」撳「想去」，都會喺呢度出現；再撳「排時間」就會放入上面嘅日曆。</p>
          <button type="button" class="btn btn-primary" data-jump-view="weekends">瀏覽週末精選</button>
        </div>
      `;
      return;
    }

    const today = getTodayIso();

    let savedHtml = '';
    if (savedItems.length > 0) {
      const renderSavedRow = (ev) => {
        if (ev.isPlace) {
          const p = ev.place;
          const meta = PLACE_CAT_META[p.category] || { short: '好去處', cls: 'place-park' };
          const planned = isPlanned(ev.id);
          const visited = isVisited(ev.id);
          const thumb = p.thumb || (Array.isArray(p.images) && p.images[0]) || '';
          return `
            <div class="plan-row">
              <div class="plan-left">
                ${thumb ? `<img class="plan-place-thumb" src="${esc(thumb)}" alt="" width="68" height="68" loading="lazy" data-place-focus="${esc(p.id)}" data-place-thumb>` : ''}
                <div class="dir-col-stack">
                  <button type="button" class="item-title-btn" data-place-focus="${esc(p.id)}">${esc(ev.title)}</button>
                  <div class="item-badges">
                    <span class="place-cat-pill is-${meta.cls}">${esc(meta.short)}</span>
                    ${visited ? '<span class="tag tag-visited">已去</span>' : ''}
                    ${planned ? '<span class="tag tag-free">已排入行程</span>' : ''}
                    ${p.isFree ? '<span class="tag tag-free">免費</span>' : ''}
                    <span class="tag">${esc(p.district)}</span>
                  </div>
                  <div class="item-meta-strip">
                    <span class="meta-cell">${ICONS.mapPin}<span>${esc(p.transit || p.address || p.district)}</span></span>
                    ${p.parking ? `<span class="meta-cell">${ICONS.car}<span>${esc(p.parking.slice(0, 26))}${p.parking.length > 26 ? '…' : ''}</span></span>` : ''}
                  </div>
                </div>
              </div>
              <div class="dir-actions saved-actions">
                <button type="button" class="btn btn-sm btn-secondary btn-add-to-plan" ${scheduleBtnAttrs(ev.id, today)}>${ICONS.clock}<span>${planned ? '改時間' : '排入行程'}</span></button>
                <button type="button" class="btn btn-sm btn-quiet${visited ? ' is-visited' : ''}" data-toggle-visited="${esc(ev.id)}" aria-pressed="${visited}">${ICONS.check}<span>${visited ? '改返未去' : '已去'}</span></button>
                <button type="button" class="icon-btn save-icon-btn${isPlaceWanted(p.id) ? ' is-saved' : ''}" data-toggle-place-want="${esc(p.id)}" aria-pressed="${isPlaceWanted(p.id)}" aria-label="${isPlaceWanted(p.id) ? '取消想去' : '想去'}" title="${isPlaceWanted(p.id) ? '取消想去' : '想去'}">${ICONS.heart}</button>
                <a class="btn btn-sm btn-quiet${p.url ? '' : ' span-2'}" href="${esc(fixedPlaceMapsUrl(p, 'transit'))}" target="_blank" rel="noopener noreferrer">${ICONS.nav}<span>${esc(getRouteLabel())}</span></a>
                ${p.url ? `<a class="btn btn-sm btn-quiet" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>官方頁</span></a>` : ''}
              </div>
            </div>
          `;
        }
        const planned = isPlanned(ev.id);
        const defaultDate =
          (ev.dates && ev.dates.find((d) => d >= today)) ||
          (ev.specialDates && ev.specialDates.find((s) => s.date && s.date >= today)?.date) ||
          state.selectedDate ||
          today;
        const firstLink = ev.links && ev.links[0];
        const expired = isEventExpired(ev, today);
        const visited = isVisited(ev.id);
        return `
          <div class="plan-row">
            <div class="plan-left">
              ${renderEventThumbnail(ev, 'plan-thumb-btn')}
              <div class="dir-col-stack">
                <button type="button" class="item-title-btn" data-open-event="${esc(ev.id)}">${esc(ev.title)}</button>
                <div class="item-badges">
                  ${expired ? '<span class="tag tag-archived">已結束</span>' : ''}
                  ${visited ? '<span class="tag tag-visited">已去</span>' : ''}
                  ${planned ? '<span class="tag tag-free">已排入行程</span>' : ''}
                  ${praiseTag(ev)}
                  ${ev.isFree ? '<span class="tag tag-free">免費</span>' : ''}
                  ${ev.dateText ? `<span class="tag">${esc(ev.dateText.slice(0, 32))}${ev.dateText.length > 32 ? '…' : ''}</span>` : ''}
                </div>
                <div class="item-meta-strip">
                  <span class="meta-cell">${ICONS.mapPin}<span>${esc(ev.location || ev.district)}</span></span>
                  <span class="meta-cell">${ICONS.car}<span>${esc(ev.parkingShort)}</span></span>
                </div>
              </div>
            </div>
            <div class="dir-actions${expired ? '' : ' saved-actions'}">
              ${expired ? '' : `<button type="button" class="btn btn-sm btn-secondary btn-add-to-plan" ${scheduleBtnAttrs(ev.id, defaultDate)}>${ICONS.clock}<span>${planned ? '改時間' : `排入 ${formatShortDate(defaultDate)}`}</span></button>`}
              ${expired ? '' : `<button type="button" class="btn btn-sm btn-quiet${visited ? ' is-visited' : ''}" data-toggle-visited="${esc(ev.id)}" aria-pressed="${visited}">${ICONS.check}<span>${visited ? '改返未去' : '已去'}</span></button>`}
              ${renderSaveIconButton(ev)}
              <a class="btn btn-sm btn-quiet${firstLink ? '' : ' span-2'}" href="${esc(googleMapsUrl(ev))}" target="_blank" rel="noopener noreferrer">${ICONS.nav}<span>${esc(getRouteLabel())}</span></a>
              ${firstLink ? `<a class="btn btn-sm btn-quiet" href="${esc(firstLink.url)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>官方頁</span></a>` : ''}
              ${renderShareIconButton(ev)}
            </div>
          </div>
        `;
      };
      // Visited and ended items sit in a collapsed group at the bottom so active ones stay on top.
      const isDoneWith = (ev) => (!ev.isPlace && isEventExpired(ev, today)) || (isVisited(ev.id) && !isPlanned(ev.id));
      const endedItems = savedItems.filter(isDoneWith);
      const liveItems = savedItems.filter((ev) => !isDoneWith(ev));
      const hasShareableEvents = liveItems.some((ev) => !ev.isPlace);
      const savedRows =
        liveItems.map(renderSavedRow).join('') +
        (endedItems.length
          ? `
            <details class="plan-ended" data-plan-ended${state.planEndedOpen ? ' open' : ''}>
              <summary class="plan-ended-summary">
                <span>已去／已結束 ${endedItems.length} 項</span>
                <svg class="plan-ended-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-chevron-right"></use></svg>
              </summary>
              ${endedItems.map(renderSavedRow).join('')}
            </details>
          `
          : '');

      savedHtml = `
        <div class="plan-day-group plan-saved-group">
          <div class="plan-day-head">
            <span class="plan-day-title"><span class="plan-saved-head-icon">${ICONS.heart}</span><span>已收藏／想去清單</span></span>
            <span class="mono-stat">${liveItems.length} 項</span>
          </div>
          ${hasShareableEvents ? `<div class="saved-share-row"><span>夾屋企人去邊個？一條連結 send 晒你揀嘅活動。</span><button type="button" class="btn btn-sm btn-secondary" data-share-saved>${ICONS.share}<span>Share 畀屋企人</span></button></div>` : ''}
          ${savedRows}
        </div>
      `;
    }

    container.innerHTML = guestSyncStripHtml() + savedHtml + placesNote;
    container.querySelector('[data-plan-ended]')?.addEventListener('toggle', (e) => {
      state.planEndedOpen = e.currentTarget.open;
    });
  }

  function splitTopLevelText(str, seps) {
    const out = [];
    let cur = '';
    let depth = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if ('（([［「《'.includes(ch)) depth++;
      else if ('）)]］」》'.includes(ch)) depth = Math.max(0, depth - 1);
      if (depth === 0 && seps.includes(ch)) {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function wrapAtomicDateTimeHtml(rawText) {
    const escaped = esc(rawText);
    return escaped.replace(
      /(?:20\d{2}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}(?:\s*[–\-—~～]\s*\d{1,2})?\s*日(?:\s*[（(][^）)]{1,6}[）)])?|(?:20\d{2}\s*年\s*)?\d{1,2}\s*月|\b\d{1,2}(?:\s*[–\-—~～]\s*\d{1,2})?\s*日|\b20\d{2}\s*年|\d{1,2}(?:\s*[–\-—]\s*\d{1,2})?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+20\d{2})?|\b\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?/g,
      (m) => `<span class="dt-nowrap">${m}</span>`
    );
  }

  function renderDetailNoteBlock(noteText, isEn) {
    const clean = String(noteText || '').trim();
    if (!clean) return '';
    const subClauses = splitTopLevelText(clean, isEn ? ';' : '；;。');
    if (subClauses.length >= 2) {
      return `<div class="detail-date-lines detail-date-sublines">${subClauses
        .map((c) => `<div class="detail-date-line">${wrapAtomicDateTimeHtml(c)}</div>`)
        .join('')}</div>`;
    }
    return `<div class="detail-schedule-footnote">${wrapAtomicDateTimeHtml(clean)}</div>`;
  }

  function parseSharedTimeDateList(rawText, evDates, isEn) {
    if (isEn) return null;
    const text = String(rawText || '').trim();
    if (!text || splitTopLevelText(text, '。').length >= 2) return null;

    // Split optional trailing parenthetical note (...)
    let main = text;
    let note = '';
    const noteM = main.match(/^(.+?)\s*[（(]([^）)]+)[）)]$/);
    if (noteM && splitTopLevelText(noteM[1], '（(').length === 1) {
      main = noteM[1].trim();
      note = noteM[2].trim();
    }

    // Separate optional trailing shared time (e.g. "，12:00–21:00" or " 10:00–18:00")
    let sharedTime = '';
    const timeM = main.match(/^(.+?)(?:[，,\s]+(?:每日\s*)?)(\d{1,2}:\d{2}\s*[–\-—~～]\s*\d{1,2}:\d{2})$/);
    if (timeM) {
      main = timeM[1].trim();
      sharedTime = timeM[2].trim();
    }

    // Must contain multiple date tokens separated by 、 / 及 / 和
    if (!/[、及和]/.test(main)) return null;
    // Reject if main contains range words like 至 or non-date prose
    if (/[至到逢每]|星期/.test(main)) return null;

    const tokens = main
      .split(/[、,，]|(?:及|和)/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length < 2) return null;

    let curYear = 2026;
    if (evDates && evDates[0]) {
      const ym = String(evDates[0]).match(/^(\d{4})-/);
      if (ym) curYear = Number(ym[1]);
    }
    let curMonth = 0;
    const dates = [];

    for (const tok of tokens) {
      let m;
      if ((m = tok.match(/^(?:(20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/))) {
        const expY = Boolean(m[1]);
        const mo = Number(m[2]);
        const dy = Number(m[3]);
        if (expY) curYear = Number(m[1]);
        else if (curMonth && mo < curMonth) curYear += 1;
        curMonth = mo;
        dates.push({ year: curYear, month: mo, day: dy });
      } else if (curMonth && (m = tok.match(/^(\d{1,2})\s*日?$/))) {
        const dy = Number(m[1]);
        dates.push({ year: curYear, month: curMonth, day: dy });
      } else {
        return null;
      }
    }
    if (dates.length < 2) return null;
    if (dates.some((d) => d.month < 1 || d.month > 12 || d.day < 1 || d.day > 31)) return null;

    // Group consecutive calendar days into compact spans
    const WK_SHORT_ZH = ['日', '一', '二', '三', '四', '五', '六'];
    const withTs = dates.map((d) => {
      const dt = new Date(d.year, d.month - 1, d.day);
      const iso = `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
      return { ...d, iso, dow: dt.getDay(), ts: Date.UTC(d.year, d.month - 1, d.day) };
    });

    const spans = [];
    for (const item of withTs) {
      const prev = spans[spans.length - 1];
      if (prev && item.ts - prev.end.ts === 86400000) {
        prev.end = item;
        prev.count += 1;
      } else {
        spans.push({ start: item, end: item, count: 1 });
      }
    }

    const firstYear = withTs[0].year;
    const multiYear = withTs.some((d) => d.year !== firstYear);
    let shownYear = firstYear;

    const pills = spans.map((sp) => {
      const s = sp.start;
      const e = sp.end;
      const showYr = multiYear && s.year !== shownYear;
      if (showYr) shownYear = s.year;
      const yrPrefix = showYr ? `${s.year}年` : '';
      if (sp.count === 1) {
        return {
          iso: s.iso,
          label: `${yrPrefix}${s.month}月${s.day}日`,
          wk: `（${WK_SHORT_ZH[s.dow]}）`
        };
      }
      const sameMonth = s.year === e.year && s.month === e.month;
      const endPart = sameMonth
        ? `${e.day}日`
        : `${e.year !== s.year ? `${e.year}年` : ''}${e.month}月${e.day}日`;
      const wkStr = sp.count === 2
        ? `（${WK_SHORT_ZH[s.dow]}、${WK_SHORT_ZH[e.dow]}）`
        : `（${WK_SHORT_ZH[s.dow]}至${WK_SHORT_ZH[e.dow]}）`;
      return {
        iso: s.iso,
        label: `${yrPrefix}${s.month}月${s.day}–${endPart}`,
        wk: wkStr
      };
    });

    return { pills, sharedTime, note };
  }

  function parseMultiRangeSchedule(rawText, isEn) {
    if (isEn) return null;
    const text = String(rawText || '').trim();
    if (!text || splitTopLevelText(text, '。').length >= 2) return null;

    let main = text;
    let note = '';
    const noteM = main.match(/^(.+?)\s*[（(]([^）)]+)[）)]$/);
    if (noteM && splitTopLevelText(noteM[1], '（(').length === 1) {
      main = noteM[1].trim();
      note = noteM[2].trim();
    }

    const parts = splitTopLevelText(main, '、；;');
    if (parts.length < 2) return null;

    const rows = [];
    let firstYear = 2026;
    const ym = main.match(/(20\d{2})\s*年/);
    if (ym) firstYear = Number(ym[1]);

    for (const p of parts) {
      const m = p.match(
        /^(?:(20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日?\s*(?:至|[–\-—~～])\s*(?:(20\d{2})\s*年\s*)?(?:(\d{1,2})\s*月\s*)?(\d{1,2})\s*日(?:\s+(.*))?$/
      );
      if (!m) return null;
      const y1 = m[1] ? Number(m[1]) : firstYear;
      const mo1 = Number(m[2]);
      const d1 = Number(m[3]);
      const y2 = m[4] ? Number(m[4]) : y1;
      const mo2 = m[5] ? Number(m[5]) : mo1;
      const d2 = Number(m[6]);
      const rest = (m[7] || '').trim();
      const sameMonth = y1 === y2 && mo1 === mo2;
      const rangeLabel = sameMonth
        ? `${y1 !== firstYear ? `${y1}年` : ''}${mo1}月${d1}–${d2}日`
        : `${y1 !== firstYear ? `${y1}年` : ''}${mo1}月${d1}日–${y2 !== y1 ? `${y2}年` : ''}${mo2}月${d2}日`;
      rows.push({ rangeLabel, rest });
    }
    return { rows, note };
  }

  function parseHeadlineWithParenthetical(rawText, isEn) {
    const text = String(rawText || '').trim();
    if (!text) return null;
    if (!isEn && splitTopLevelText(text, '。；;').length >= 2) return null;
    if (isEn && splitTopLevelText(text, ';').length >= 2) return null;

    const m = text.match(/^(.+?)\s*[（(]([^）)]+)[）)]$/);
    if (!m) return null;
    const head = m[1].trim();
    const inside = m[2].trim();
    if (!head || !inside) return null;
    // Only unpack when parenthetical has multiple clauses (；/;) or is reasonably detailed
    const hasMulti = splitTopLevelText(inside, isEn ? ';' : '；;。').length >= 2;
    if (!hasMulti && inside.length < 22) return null;

    // Extract optional clean trailing time on headline (e.g. "2026年11月10日至2027年1月3日，10:00–22:00")
    let headDate = head;
    let headTime = '';
    const tm = head.match(/^(.+?)(?:[，,\s]+(?:每日\s*)?)(\d{1,2}:\d{2}\s*[–\-—~～]\s*\d{1,2}:\d{2})$/);
    if (tm && !/[；;。]/.test(tm[1])) {
      headDate = tm[1].trim();
      headTime = tm[2].trim();
    }
    return { headDate, headTime, inside };
  }

  function parseStructuredDateSchedule(rawText, evDates, isEn) {
    const text = String(rawText || '').trim();
    if (!text) return null;
    // Reject prose containing top-level Chinese full stops (handled by multi-clause renderer)
    if (!isEn && splitTopLevelText(text, '。').length >= 2) return null;

    const semiParts = splitTopLevelText(text, '；;');
    const seps = semiParts.length >= 2 ? '；;' : (isEn ? ',' : '、');
    const parts = splitTopLevelText(text, seps);
    if (parts.length < 1) return null;

    let defaultYear = 2026;
    if (evDates && evDates[0]) {
      const ym = String(evDates[0]).match(/^(\d{4})-/);
      if (ym) defaultYear = Number(ym[1]);
    }
    const firstYm = text.match(/(20\d{2})\s*年|\b(20\d{2})\b/);
    if (firstYm) defaultYear = Number(firstYm[1] || firstYm[2]);

    const EN_MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const WK_SHORT_ZH = ['日', '一', '二', '三', '四', '五', '六'];
    const WK_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const EN_MON_LABEL = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const PURE_TIME_RE = /^\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?$/;

    let lastYear = defaultYear;
    let lastMonth = 0;
    const parsed = [];

    for (const p of parts) {
      let year = lastYear;
      let month = 0;
      let day = 0;
      let explicitYear = false;
      let rest = '';

      const zhM = p.match(/^(?:(20\d{2})\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日(?:\s*[（(](?:星期|週|周)?[日一二三四五六][)）])?\s*(.*)$/);
      if (zhM) {
        rest = (zhM[4] || '').trim();
        if (!rest || /^[至到\-–—~～、,及和]/.test(rest)) return null;
        explicitYear = Boolean(zhM[1]);
        year = explicitYear ? Number(zhM[1]) : lastYear;
        month = Number(zhM[2]);
        day = Number(zhM[3]);
      } else {
        const enM = p.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+(20\d{2}))?\s*(.*)$/i);
        if (!enM) return null;
        rest = (enM[4] || '').trim();
        if (!rest || /^[–\-—~]|^to\b/i.test(rest)) return null;
        explicitYear = Boolean(enM[3]);
        year = explicitYear ? Number(enM[3]) : lastYear;
        month = EN_MONTHS[enM[2].toLowerCase()];
        day = Number(enM[1]);
      }

      // Single-part entry must start with a time (avoid converting a single date-prefixed sentence)
      if (parts.length === 1 && !/^[（(]?\d{1,2}:\d{2}/.test(rest)) return null;
      if (month < 1 || month > 12 || day < 1 || day > 31) return null;
      if (!explicitYear && lastMonth && month < lastMonth) year = lastYear + 1;
      lastYear = year;
      lastMonth = month;
      parsed.push({ year, month, day, rest });
    }

    if (parsed.length < 1) return null;

    // Extract shared trailing parenthetical note attached to the last item (e.g. Science Museum)
    let footnote = '';
    if (parsed.length >= 2) {
      const lastEntry = parsed[parsed.length - 1];
      const earlierAllPure = parsed.slice(0, -1).every((x) => {
        const subs = splitTopLevelText(x.rest, '、,');
        return subs.length > 0 && subs.every((t) => PURE_TIME_RE.test(t.replace(/^[（(]|[）)]$/g, '').trim()));
      });
      if (earlierAllPure) {
        const noteM = lastEntry.rest.match(/^(\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?)\s*[（(]([^）)]+)[）)]$/);
        if (noteM && noteM[2].length >= 6) {
          lastEntry.rest = noteM[1].trim();
          footnote = noteM[2].trim();
        }
      }
    }

    const groups = [];
    const byIso = new Map();
    const firstYear = parsed[0].year;
    let multiYear = false;
    for (const item of parsed) {
      if (item.year !== firstYear) multiYear = true;
      const iso = `${item.year}-${String(item.month).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`;
      let g = byIso.get(iso);
      if (!g) {
        const dt = new Date(item.year, item.month - 1, item.day);
        g = {
          iso,
          year: item.year,
          month: item.month,
          day: item.day,
          wk: isEn ? WK_SHORT_EN[dt.getDay()] : WK_SHORT_ZH[dt.getDay()],
          monLabel: EN_MON_LABEL[item.month - 1],
          slots: []
        };
        byIso.set(iso, g);
        groups.push(g);
      }
      const cleanRest = item.rest.replace(/^[（(](\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?)[）)]$/, '$1');
      const subTimes = splitTopLevelText(cleanRest, '、,');
      const allPure = subTimes.length > 1 && subTimes.every((t) => PURE_TIME_RE.test(t));
      if (allPure) {
        subTimes.forEach((st) => {
          if (!g.slots.includes(st)) g.slots.push(st);
        });
      } else if (!g.slots.includes(cleanRest)) {
        g.slots.push(cleanRest);
      }
    }

    return { groups, multiYear, firstYear, footnote, isEn };
  }

  // Format a single clause's right-hand value into clean time-chip + text lines (handles multiple "、" time slots).
  function renderAlignedSlotValue(text) {
    const clean = String(text || '').trim().replace(/^[，,、：:\s]+/, '');
    if (!clean) return '';
    const PURE_TIME_RE = /^\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?$/;
    if (PURE_TIME_RE.test(clean)) {
      return `<div class="detail-schedule-slots"><span class="detail-time-chip">${esc(clean)}</span></div>`;
    }
    // Split multiple timed items separated by top-level "、" or "；" when each starts with a time range (e.g. "11:00–14:00 氣球展示、15:00–16:30 巡遊")
    const parts = splitTopLevelText(clean, '、；;');
    const timedParts = parts.filter((p) => /^\d{1,2}:\d{2}/.test(p));
    if (parts.length >= 2 && timedParts.length >= 2) {
      const itemsHtml = parts
        .map((p) => {
          const tm = p.match(/^(\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?)\s*[，,：:]?\s*(.*)$/);
          if (tm) {
            const desc = (tm[2] || '').replace(/^[（(]([^()（）]+)[）)]$/, '$1').trim();
            return `<div class="detail-slot-note"><span class="detail-slot-time">${esc(tm[1])}</span>${desc ? `<span>${wrapAtomicDateTimeHtml(desc)}</span>` : ''}</div>`;
          }
          return `<div class="detail-slot-note">${wrapAtomicDateTimeHtml(p)}</div>`;
        })
        .join('');
      return `<div class="detail-schedule-slots is-notes">${itemsHtml}</div>`;
    }
    const leadTm = clean.match(/^(\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?)\s*[，,：:]?\s*(.*)$/);
    if (leadTm) {
      const desc = (leadTm[2] || '').replace(/^[（(]([^()（）]+)[）)]$/, '$1').trim();
      return `<div class="detail-schedule-slots is-notes"><div class="detail-slot-note"><span class="detail-slot-time">${esc(leadTm[1])}</span>${desc ? `<span>${wrapAtomicDateTimeHtml(desc)}</span>` : ''}</div></div>`;
    }
    return `<div class="detail-schedule-slots is-notes"><div class="detail-slot-note">${wrapAtomicDateTimeHtml(clean)}</div></div>`;
  }

  // Parse multi-sentence dateText (e.g. "2026年12月18日至12月27日，10:00–20:00（Balloon Park）。12月27日 11:00–14:00 展示、15:00–16:30 巡遊")
  // into aligned 2-column table rows + optional footnote lines.
  function parseClauseScheduleTable(rawText, evDates, isEn) {
    if (isEn) return null;
    const text = String(rawText || '').trim();
    if (!text) return null;
    const clauses = splitTopLevelText(text, '。；;');
    if (clauses.length < 2) return null;

    const inferYear = (m) => {
      if (Array.isArray(evDates)) {
        const hit = evDates.find((iso) => Number(String(iso).slice(5, 7)) === m);
        if (hit) return Number(hit.slice(0, 4));
      }
      return m <= 4 ? 2027 : 2026;
    };

    const rows = [];
    const footnotes = [];

    for (const rawClause of clauses) {
      const clause = rawClause.replace(/^[\s•·]+/, '').trim();
      if (!clause) continue;

      // Case A: Leading date range (e.g. "2026年12月18日至12月27日，10:00–20:00（Balloon Park 氣球市集）" or "即日至2027年1月3日，10:00–22:00")
      const rangeM = clause.match(
        /^((?:即日起?至|由\s*)?(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日(?:\s*[至\-–—~～]\s*(?:\d{4}\s*年\s*)?(?:\d{1,2}\s*月\s*)?\d{1,2}\s*日)?|(?:即日起?至\s*(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日))\s*[，,：:\s]*(.*)$/
      );
      if (rangeM && rangeM[2]) {
        const rawKey = rangeM[1].replace(/\s+/g, '');
        // Check if it's a single exact date (M月D日) so we can add weekday + jump link
        const singleM = rawKey.match(/^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日$/);
        if (singleM) {
          const yr = singleM[1] ? Number(singleM[1]) : inferYear(Number(singleM[2]));
          const mo = Number(singleM[2]);
          const dy = Number(singleM[3]);
          const iso = `${yr}-${pad2(mo)}-${pad2(dy)}`;
          const wk = WEEKDAYS_ZH[parseIso(iso).getDay()].replace('星期', '');
          rows.push({ key: `${mo}月${dy}日`, wk: `（${wk}）`, iso, isDate: true, val: rangeM[2].trim() });
        } else {
          // Compact redundant year / repeated month in range label (e.g. "2026年12月18日至12月27日" -> "12月18–27日")
          let label = rawKey.replace(/^2026年/, '');
          label = label.replace(/^(\d{1,2})月(\d{1,2})日至\1月(\d{1,2})日$/, '$1月$2–$3日');
          rows.push({ key: label, wk: '', iso: '', isDate: true, val: rangeM[2].trim() });
        }
        continue;
      }

      // Case B: Short label + top-level colon (ignore colons inside parentheses or HH:MM times)
      let topColonIdx = -1;
      let pDepth = 0;
      for (let ci = 0; ci < clause.length; ci++) {
        const ch = clause[ci];
        if (ch === '(' || ch === '（') pDepth += 1;
        else if (ch === ')' || ch === '）') pDepth = Math.max(0, pDepth - 1);
        else if (pDepth === 0 && (ch === '：' || (ch === ':' && !(/\d/.test(clause[ci - 1] || '') && /\d/.test(clause[ci + 1] || ''))))) {
          topColonIdx = ci;
          break;
        }
      }
      if (topColonIdx >= 2 && topColonIdx <= 28) {
        const keyPart = clause.slice(0, topColonIdx).trim();
        const valPart = clause.slice(topColonIdx + 1).trim();
        if (keyPart && valPart && !/^\d{1,2}$/.test(keyPart)) {
          rows.push({ key: keyPart, wk: '', iso: '', isDate: false, val: valPart });
          continue;
        }
      }

      footnotes.push(clause);
    }

    if (rows.length < 2 && !(rows.length === 1 && footnotes.length >= 1)) return null;
    return { rows, footnotes };
  }

  function renderDetailDateSection(ev, jumpDates) {
    const raw = (ev.dateText || '').trim();
    const isEn = Boolean(window.GK_I18N && window.GK_I18N.lang === 'en');
    const jumpSet = new Set(jumpDates || []);
    const todayIso = getTodayIso();

    if (!raw) {
      return `<span>${esc('請見官方頁')}</span>`;
    }

    const schedule = parseStructuredDateSchedule(raw, ev.dates, isEn);
    if (schedule) {
      const PURE_TIME_RE = /^\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?$/;
      let shownYear = schedule.firstYear;

      const rowItems = schedule.groups
        .map((g) => {
          const showYr = schedule.multiYear && g.year !== shownYear;
          if (showYr) shownYear = g.year;
          const dateMain = schedule.isEn
            ? `${g.day} ${g.monLabel}${showYr ? ` ${g.year}` : ''}`
            : `${showYr ? `${g.year}年` : ''}${g.month}月${g.day}日`;
          const wkHtml = schedule.isEn
            ? `<span class="detail-schedule-wk">${esc(g.wk)}</span>`
            : `<span class="detail-schedule-wk">（${esc(g.wk)}）</span>`;
          const canJump = jumpSet.has(g.iso);
          const dateEl = canJump
            ? `<button type="button" class="detail-schedule-date is-jump" data-jump-date="${esc(g.iso)}">${esc(dateMain)}${wkHtml}</button>`
            : `<span class="detail-schedule-date">${esc(dateMain)}${wkHtml}</span>`;

          const allPure = g.slots.every((s) => PURE_TIME_RE.test(s));
          const slotsHtml = allPure
            ? g.slots.map((s) => `<span class="detail-time-chip">${esc(s)}</span>`).join('')
            : g.slots
                .map((s) => {
                  const tm = s.match(/^(\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?)\s*(.+)$/);
                  if (tm) {
                    const desc = tm[2].replace(/^[（(](.+)[）)]$/, '$1').trim();
                    return `<div class="detail-slot-note"><span class="detail-slot-time">${esc(tm[1])}</span><span>${wrapAtomicDateTimeHtml(desc)}</span></div>`;
                  }
                  return `<div class="detail-slot-note">${wrapAtomicDateTimeHtml(s)}</div>`;
                })
                .join('');

          const isPast = g.iso && g.iso < todayIso;
          const isSelectedRow = g.iso && g.iso === state.selectedDate;
          const rowCls = ['detail-schedule-tr'];
          if (isPast) rowCls.push('is-past-date');
          if (isSelectedRow) rowCls.push('is-selected-date');
          return {
            isPast,
            html: `
            <tr class="${rowCls.join(' ')}">
              <td class="ds-col-key is-date">${dateEl}</td>
              <td class="ds-col-val"><div class="detail-schedule-slots${allPure ? '' : ' is-notes'}">${slotsHtml}</div></td>
            </tr>
          `
          };
        });

      const upcomingRows = rowItems.filter((r) => !r.isPast).map((r) => r.html).join('');
      const pastRows = rowItems.filter((r) => r.isPast).map((r) => r.html);
      const footHtml = schedule.footnote
        ? renderDetailNoteBlock(schedule.footnote, isEn)
        : '';

      if (upcomingRows && pastRows.length) {
        return `<table class="detail-schedule-table"><tbody>${upcomingRows}</tbody></table><details class="detail-past-sessions"><summary>查看已過場次（${pastRows.length} 場）</summary><table class="detail-schedule-table is-past-table"><tbody>${pastRows.join('')}</tbody></table></details>${footHtml}`;
      }
      return `<table class="detail-schedule-table"><tbody>${rowItems.map((r) => r.html).join('')}</tbody></table>${footHtml}`;
    }

    // Pattern 2: Multi-range date blocks with times (e.g. AIRSIDE market, winter camp blocks)
    const multiRange = parseMultiRangeSchedule(raw, isEn);
    if (multiRange) {
      const PURE_TIME_RE = /^\d{1,2}:\d{2}(?:\s*[–\-—~～]\s*\d{1,2}:\d{2})?$/;
      const rowsHtml = multiRange.rows
        .map((r) => {
          const slotHtml = r.rest
            ? (PURE_TIME_RE.test(r.rest)
                ? `<div class="detail-schedule-slots"><span class="detail-time-chip">${esc(r.rest)}</span></div>`
                : renderAlignedSlotValue(r.rest))
            : '';
          return `
            <tr class="detail-schedule-tr">
              <td class="ds-col-key is-date"><span class="detail-schedule-date">${esc(r.rangeLabel)}</span></td>
              <td class="ds-col-val">${slotHtml}</td>
            </tr>
          `;
        })
        .join('');
      return `<table class="detail-schedule-table"><tbody>${rowsHtml}</tbody></table>${renderDetailNoteBlock(multiRange.note, isEn)}`;
    }

    // Pattern 3: Shared-time / shared-note multi-date list (e.g. Stanley Plaza, Noah's Ark, Repulse Bay)
    const sharedList = parseSharedTimeDateList(raw, ev.dates, isEn);
    if (sharedList) {
      if (sharedList.sharedTime) {
        const todayIso3 = getTodayIso();
        const rowItems = sharedList.pills.map((p) => {
          const canJump = jumpSet.has(p.iso);
          const dateEl = canJump
            ? `<button type="button" class="detail-schedule-date is-jump" data-jump-date="${esc(p.iso)}">${esc(p.label)}<span class="detail-schedule-wk">${esc(p.wk)}</span></button>`
            : `<span class="detail-schedule-date">${esc(p.label)}<span class="detail-schedule-wk">${esc(p.wk)}</span></span>`;
          const isPast = p.iso && p.iso < todayIso3;
          const isSelectedRow = p.iso && p.iso === state.selectedDate;
          const rowCls = ['detail-schedule-tr'];
          if (isPast) rowCls.push('is-past-date');
          if (isSelectedRow) rowCls.push('is-selected-date');
          return {
            isPast,
            html: `
              <tr class="${rowCls.join(' ')}">
                <td class="ds-col-key is-date">${dateEl}</td>
                <td class="ds-col-val"><div class="detail-schedule-slots"><span class="detail-time-chip">${esc(sharedList.sharedTime)}</span></div></td>
              </tr>
            `
          };
        });
        const upcomingRows = rowItems.filter((r) => !r.isPast).map((r) => r.html).join('');
        const pastRows = rowItems.filter((r) => r.isPast).map((r) => r.html);
        if (upcomingRows && pastRows.length) {
          return `<table class="detail-schedule-table"><tbody>${upcomingRows}</tbody></table><details class="detail-past-sessions"><summary>查看已過場次（${pastRows.length} 場）</summary><table class="detail-schedule-table is-past-table"><tbody>${pastRows.join('')}</tbody></table></details>${renderDetailNoteBlock(sharedList.note, isEn)}`;
        }
        return `<table class="detail-schedule-table"><tbody>${rowItems.map((r) => r.html).join('')}</tbody></table>${renderDetailNoteBlock(sharedList.note, isEn)}`;
      }
      const pillsHtml = sharedList.pills
        .map((p) => {
          const canJump = jumpSet.has(p.iso);
          return canJump
            ? `<button type="button" class="detail-schedule-date is-jump" data-jump-date="${esc(p.iso)}">${esc(p.label)}<span class="detail-schedule-wk">${esc(p.wk)}</span></button>`
            : `<span class="detail-date-pill">${esc(p.label)}<span class="detail-schedule-wk">${esc(p.wk)}</span></span>`;
        })
        .join('');
      return `<div class="detail-date-pills">${pillsHtml}</div>${renderDetailNoteBlock(sharedList.note, isEn)}`;
    }

    // Pattern 4: Headline date/range + parenthetical multi-clause details (museums, farms, malls)
    const headParen = parseHeadlineWithParenthetical(raw, isEn);
    if (headParen) {
      const headHtml = headParen.headTime
        ? `<table class="detail-schedule-table"><tbody><tr class="detail-schedule-tr"><td class="ds-col-key is-date"><span class="detail-schedule-date">${wrapAtomicDateTimeHtml(headParen.headDate)}</span></td><td class="ds-col-val"><div class="detail-schedule-slots"><span class="detail-time-chip">${esc(headParen.headTime)}</span></div></td></tr></tbody></table>`
        : `<div class="detail-date-head"><span>${wrapAtomicDateTimeHtml(headParen.headDate)}</span></div>`;
      return `${headHtml}${renderDetailNoteBlock(headParen.inside, isEn)}`;
    }

    // Pattern 5: Structured multi-sentence table (main range + special dates / named sections, e.g. Merry Balloon)
    const clauseTable = parseClauseScheduleTable(raw, ev.dates, isEn);
    if (clauseTable) {
      const rowsHtml = clauseTable.rows
        .map((r) => {
          const wkHtml = r.wk ? `<span class="detail-schedule-wk">${esc(r.wk)}</span>` : '';
          const keyEl = r.iso && jumpSet.has(r.iso)
            ? `<button type="button" class="detail-schedule-date is-jump" data-jump-date="${esc(r.iso)}">${esc(r.key)}${wkHtml}</button>`
            : `<span class="detail-schedule-date">${esc(r.key)}${wkHtml}</span>`;
          return `
            <tr class="detail-schedule-tr">
              <td class="ds-col-key${r.isDate ? ' is-date' : ''}">${keyEl}</td>
              <td class="ds-col-val">${renderAlignedSlotValue(r.val)}</td>
            </tr>
          `;
        })
        .join('');
      const footHtml = clauseTable.footnotes.length
        ? `<div class="detail-schedule-footnote">${clauseTable.footnotes.map((f) => wrapAtomicDateTimeHtml(f)).join('；')}</div>`
        : '';
      return `<table class="detail-schedule-table"><tbody>${rowsHtml}</tbody></table>${footHtml}`;
    }

    // Pattern 6: Multi-clause fallback: break long run-on descriptions cleanly at top-level 。 / ； / ;
    const clauses = splitTopLevelText(raw, isEn ? ';' : '。；;');
    if (clauses.length >= 2) {
      return `<div class="detail-date-lines">${clauses
        .map((c) => `<div class="detail-date-line">${wrapAtomicDateTimeHtml(c)}</div>`)
        .join('')}</div>`;
    }
    if (isEn && raw.length > 90) {
      const enSentences = raw.split(/\.\s+(?=[A-Z0-9])/).map((s) => s.trim()).filter(Boolean);
      if (enSentences.length >= 2) {
        return `<div class="detail-date-lines">${enSentences
          .map((c) => `<div class="detail-date-line">${wrapAtomicDateTimeHtml(c)}</div>`)
          .join('')}</div>`;
      }
    }
    return `<span class="detail-date-plain">${wrapAtomicDateTimeHtml(raw)}</span>`;
  }

  let detailReturnFocus = null;

  function renderDetailDrawer() {
    const backdrop = document.getElementById('detailBackdrop');
    const drawer = document.getElementById('detailDrawer');
    const topMeta = document.getElementById('detailTopMeta');
    const content = document.getElementById('detailContent');
    if (!backdrop || !drawer || !topMeta || !content) return;

    const wasHidden = drawer.hidden;

    if (!state.activeEventId && !state.activePlaceId) {
      backdrop.hidden = true;
      drawer.hidden = true;
      if (!wasHidden && detailReturnFocus && detailReturnFocus.isConnected && typeof detailReturnFocus.focus === 'function') {
        const ret = detailReturnFocus;
        detailReturnFocus = null;
        requestAnimationFrame(() => ret.focus({ preventScroll: true }));
      }
      return;
    }

    if (wasHidden && document.activeElement && !drawer.contains(document.activeElement)) {
      detailReturnFocus = document.activeElement;
    }

    if (state.activePlaceId) {
      if (!state.placesData) {
        backdrop.hidden = true;
        drawer.hidden = true;
        return;
      }
      const p = (state.placesData.places || []).find((x) => x.id === state.activePlaceId);
      if (!p) {
        state.activePlaceId = null;
        backdrop.hidden = true;
        drawer.hidden = true;
        writeUrlState();
        return;
      }
      const meta = PLACE_CAT_META[p.category] || { label: '好去處', cls: 'place-park' };
      const isNewPlace = wasHidden || content.dataset.placeId !== p.id;
      topMeta.innerHTML = `
        <span class="place-cat-pill is-${meta.cls}">${esc(meta.label)}</span>
        ${p.starTier === 5 ? '<span class="tag tag-star5-place">人氣必去</span>' : ''}
        ${p.isNew2024_2026 ? '<span class="tag tag-new-place">新公園</span>' : ''}
        <span class="tag">${esc(p.district)}</span>
      `;
      content.innerHTML = renderFixedPlaceDrawerBody(p);
      delete content.dataset.eventId;
      content.dataset.placeId = p.id;
      backdrop.hidden = false;
      drawer.hidden = false;
      if (isNewPlace) {
        requestAnimationFrame(() => {
          content.scrollTop = 0;
          if (wasHidden) document.getElementById('closeDetailBtn')?.focus({ preventScroll: true });
        });
      }
      return;
    }

    const ev = getAllEventsIncludingArchived().find((e) => e.id === state.activeEventId);
    if (!ev) {
      state.activeEventId = null;
      backdrop.hidden = true;
      drawer.hidden = true;
      return;
    }

    // A newly opened event always starts at the top (re-renders of the same event keep the scroll).
    delete content.dataset.placeId;
    const isNewEvent = wasHidden || content.dataset.eventId !== ev.id;
    backdrop.hidden = false;
    drawer.hidden = false;
    if (isNewEvent) {
      content.dataset.eventId = ev.id;
      requestAnimationFrame(() => {
        content.scrollTop = 0;
        drawer.scrollTop = 0;
        if (wasHidden) document.getElementById('closeDetailBtn')?.focus({ preventScroll: true });
      });
    }

    const saved = state.savedIds.has(ev.id);
    const favCount = getEventFavCount(ev.id);
    const expired = isEventExpired(ev);
    const origin = getActiveOrigin();
    const distLabel = formatDistanceLabel(ev);
    const todayIso = getTodayIso();
    const upcomingEvDates = (ev.dates || []).filter((d) => !isSessionExpiredOnDate(ev, d, { today: todayIso }));
    const defaultPlanDate =
      upcomingEvDates.includes(state.selectedDate)
        ? state.selectedDate
        : upcomingEvDates[0] ||
          (ev.dates && ev.dates.includes(state.selectedDate) ? state.selectedDate : null) ||
          (state.selectedDate >= todayIso ? state.selectedDate : todayIso);
    const alreadyPlanned = isPlanned(ev.id, defaultPlanDate);

    topMeta.innerHTML = `
      ${expired ? '<span class="tag tag-archived">已結束（歸檔）</span>' : ''}
      <span class="tag ${ev.scheduleType === 'dated' ? 'tag-accent' : ''}">${ev.scheduleType === 'dated' ? '限定日期' : '長駐檔期'}</span>
      ${distLabel && origin.key !== 'none' ? `<span class="tag ${isNearActiveOrigin(ev) ? 'tag-near' : ''}">距${esc(origin.label)} ${esc(distLabel)}</span>` : ''}
      ${praiseTag(ev)}
      ${ev.isFree ? '<span class="tag tag-free">免費</span>' : ''}
      ${ev.isPaid || (ev.tags || []).includes('收費活動') ? '<span class="tag tag-paid">收費活動</span>' : ''}
      ${isKlookEvent(ev) ? '<span class="tag tag-klook">from Klook</span>' : ''}
      ${ev.needsBooking ? '<span class="tag tag-warn">要報名／預約</span>' : ''}
    `;

    const banners = [];
    if (expired) banners.push('此活動已結束並自動歸檔，資料僅供參考。');
    if (ev.needsConfirm) banners.push('此活動日期或場次標記為待確認，出發前請核實官方頁面。');
    if (ev.weatherSensitive) banners.push('此為戶外或天氣敏感活動，出發前留意天氣狀況。');

    const jumpDates = ev.dates && ev.dates.length > 0 ? ev.dates : (ev.specialDates || []).map((s) => s.date);
    const sourceLinks = [...(ev.links || [])];
    if (getEventPhoto(ev) && !sourceLinks.some((link) => link.url === ev.imageSourceUrl)) {
      sourceLinks.unshift({ url: ev.imageSourceUrl, label: '官網相片來源' });
    }

    const visitedEv = isVisited(ev.id);
    content.innerHTML = `
      ${renderZoomableHero(ev)}
      ${renderEventGallery(ev)}
      <h2 class="detail-title" id="detailTitle">${esc(ev.title)}</h2>
      <div class="detail-share-row">
        <button type="button" class="btn btn-secondary" data-share-event="${esc(ev.id)}" aria-label="分享畀朋友">${ICONS.share}<span>分享</span></button>
        <button type="button" class="btn btn-secondary" data-toggle-save="${esc(ev.id)}" aria-label="收藏活動" aria-pressed="${saved}">
          ${ICONS.heart}
          <span>${saved ? '已收藏' : window.GK_I18N && window.GK_I18N.lang === 'en' ? 'Save' : '收藏'}</span>
          ${favCount > 0 ? `<span class="fav-count">${favCount}</span>` : ''}
        </button>
        <button type="button" class="btn btn-secondary visited-btn${visitedEv ? ' is-visited' : ''}" data-toggle-visited="${esc(ev.id)}" aria-pressed="${visitedEv}" aria-label="${visitedEv ? '改返未去' : '標記去咗，唔再喺日曆顯示'}">
          ${ICONS.check}
          <span>${visitedEv ? '已去' : '去咗'}</span>
        </button>
        <button type="button" class="btn btn-secondary hide-btn" data-toggle-hide="${esc(ev.id)}" aria-pressed="${Boolean(state.user) && state.hiddenIds.has(ev.id)}" aria-label="${state.user ? (state.hiddenIds.has(ev.id) ? '取消不感興趣' : '我不感興趣') : '我不感興趣（會員功能，登入後可用）'}">${ICONS.eyeOff}<span>${state.user && state.hiddenIds.has(ev.id) ? '已收埋' : '不感興趣'}</span>${ICONS.memberLock}</button>
      </div>
      ${banners.map((b) => `<div class="detail-banner">${esc(b)}</div>`).join('')}
      ${buildEventOverviewHtml(ev)}

      <div class="detail-kv-list">
        <div class="detail-kv">
          <div class="detail-k">費用與年齡</div>
          <div class="detail-v">
            <span>${esc(ev.costAge || ev.costSummary)}</span>
          </div>
        </div>

        <div class="detail-kv">
          <div class="detail-k">日期時間</div>
          <div class="detail-v">
            ${renderDetailDateSection(ev, jumpDates)}
          </div>
        </div>

        <div class="detail-kv">
          <div class="detail-k">地點與交通</div>
          <div class="detail-v">
            <span>${esc(ev.location || ev.district)}</span>
            <div class="link-list">
              <a class="ext-link-btn" href="${esc(googleMapsUrl(ev))}" target="_blank" rel="noopener noreferrer">${ICONS.nav}<span>Google Maps 路線（自選搭車／揸車）</span></a>
            </div>
          </div>
        </div>

        <div class="detail-kv">
          <div class="detail-k">停車場</div>
          <div class="detail-v">
            <span>${esc(ev.parking || '未列停車場資料，出發前請自行查詢')}</span>
          </div>
        </div>

        <div class="detail-kv">
          <div class="detail-k">官方來源</div>
          <div class="detail-v">
            ${
              sourceLinks.length > 0
                ? `<div class="link-list">${sourceLinks
                    .map((l) => `<a class="ext-link-btn" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>${esc(l.label)}</span></a>`)
                    .join('')}</div>`
                : `<div class="link-list">
                    ${
                      ev.mainPageUrl
                        ? `<a class="ext-link-btn" href="${esc(ev.mainPageUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>前往官方主頁</span></a>`
                        : ''
                    }
                    <a class="ext-link-btn" href="${esc(`https://www.google.com/search?q=${encodeURIComponent(`${ev.title} 香港`)}`)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>搜尋活動資訊</span></a>
                  </div>
                  ${ev.sourceLabel ? `<span class="dir-subtext">${esc(ev.sourceLabel)}</span>` : ''}`
            }
          </div>
        </div>
      </div>

      <div class="detail-planner-box">
        <p class="planner-box-title">加入我的行程</p>
        <label for="detailPlanNote" class="sr-only">備忘（會一齊加入我的行程）</label>
        <textarea id="detailPlanNote" class="text-input text-area planner-note" rows="2" placeholder="備忘（例如：14:30 到、帶替換衫）"></textarea>
        <div class="planner-controls">
          <label for="detailPlanDate" class="sr-only">選擇日期</label>
          <input type="date" id="detailPlanDate" class="text-input" value="${esc(defaultPlanDate)}">
          <button type="button" class="btn btn-primary" id="detailAddPlanBtn" data-event-id="${esc(ev.id)}">
            ${ICONS.addToPlan}
            <span>加入我的行程</span>
            ${ICONS.memberLock}
          </button>
        </div>
      </div>
    `;
  }

  function renderLoadedFilesList() {
    const el = document.getElementById('loadedFilesList');
    if (!el) return;
    const meta = (state.dataset && state.dataset.meta) || {};
    const files = meta.files || [];
    if (files.length === 0) {
      el.innerHTML = '<span>未載入任何 Markdown 檔案</span>';
      return;
    }
    el.innerHTML = files
      .map((f) => `<span>${esc(f.name)}（${f.count} 項活動）</span>`)
      .join('');
  }

  // --- One day, every event: 限定／特別場次 vs 長駐展覽 ---
  function openDaySheet(dateIso, tab) {
    const wasOpen = Boolean(state.daySheet);
    state.selectedDate = dateIso;
    const [y, m] = dateIso.split('-').map(Number);
    state.currentMonth = { year: y, month: m };
    const bucket = getDayBucket(dateIso, getFilteredEvents());
    state.daySheet = { date: dateIso, tab: tab || (bucket.dated.length ? 'limited' : 'ongoing') };
    if (!wasOpen) pushAppHistory('daySheet', { date: dateIso });
    renderAll();
    document.getElementById('closeDaySheetBtn')?.focus();
  }

  function closeDaySheet(opts = {}) {
    if (!state.daySheet) return false;
    const date = state.daySheet.date;
    state.daySheet = null;
    document.getElementById('daySheet').hidden = true;
    document.getElementById('dayBackdrop').hidden = true;
    if (!opts.fromPop) popAppHistoryLayer('daySheet');
    document.querySelector(`[data-select-date="${date}"]`)?.focus();
    return true;
  }

  function renderDaySheet(filteredEvents) {
    const sheet = document.getElementById('daySheet');
    const body = document.getElementById('daySheetBody');
    if (!sheet || !body || !state.daySheet) return;
    const { date, tab } = state.daySheet;
    const bucket = getDayBucket(date, filteredEvents);
    const limited = bucket.dated.filter((e) => entryKind(e) === 'limited');
    const sessions = bucket.dated.filter((e) => entryKind(e) === 'session');
    const endingIds = new Set(bucket.ending.map((e) => e.id));
    const others = bucket.ongoing.filter((e) => !endingIds.has(e.id));
    const ongoingCount = bucket.ending.length + others.length;

    document.getElementById('daySheetTitle').textContent = formatZhDate(date);
    document.getElementById('daySheetSub').textContent =
      `限定 ${limited.length}｜特別場次 ${sessions.length}｜長駐 ${ongoingCount}${bucket.plansForDay.length ? `｜已排 ${bucket.plansForDay.length}` : ''}`;
    const tabs = { limited: document.getElementById('dayTabLimited'), ongoing: document.getElementById('dayTabOngoing') };
    tabs.limited.textContent = `限定／特別場次 ${limited.length + sessions.length}`;
    tabs.ongoing.textContent = `長駐展覽 ${ongoingCount}`;
    for (const [k, btn] of Object.entries(tabs)) {
      btn.classList.toggle('is-active', k === tab);
      btn.setAttribute('aria-selected', String(k === tab));
    }
    body.setAttribute('aria-labelledby', tab === 'limited' ? 'dayTabLimited' : 'dayTabOngoing');

    // Same categories as the main filter row, with counts calculated accurately for THIS day & tab.
    const filterBox = document.getElementById('daySheetFilters');
    if (filterBox) {
      const savedFilter = state.filter;
      const activeList = getFilterList().filter((f) => f !== 'hidden');
      const activeSet = new Set(activeList);
      const withoutGroup = (groupName) => activeList.filter((f) => (FILTER_GROUPS[f] || f) !== groupName);
      const nonPrice = withoutGroup('price');
      let dayBasePool = [];
      try {
        state.filter = 'all';
        const baseBucket = getDayBucket(date, getAllEvents().filter(matchesFilter));
        const seenDay = new Set();
        const rawPool = tab === 'limited'
          ? baseBucket.dated.map((e) => e.event)
          : [...baseBucket.ending, ...baseBucket.ongoing];
        for (const ev of rawPool) {
          if (ev && !seenDay.has(ev.id)) {
            seenDay.add(ev.id);
            dayBasePool.push(ev);
          }
        }
        const countFor = (nextFilterStr) => {
          state.filter = nextFilterStr;
          return dayBasePool.filter(matchesFilter).length;
        };
        const stripLabelHtml = (el) => {
          const clone = el.cloneNode(true);
          clone.querySelectorAll('.chip-count, .price-count').forEach((n) => n.remove());
          return clone.innerHTML;
        };
        const allBtn = `<button type="button" class="chip${activeList.length === 0 ? ' is-active' : ''}" data-filter="all" data-day-filter="all" aria-pressed="${activeList.length === 0}"><span>全部</span><span class="chip-count" aria-hidden="true">${countFor('all')}</span></button>`;
        const priceItems = [...document.querySelectorAll('#priceFilter [data-price-filter]:not([data-price-filter="all"])')]
          .map((btn) => {
            const value = btn.dataset.priceFilter;
            const active = activeSet.has(value);
            const cnt = countFor([...nonPrice, value].join('+'));
            return `<button type="button" class="chip${active ? ' is-active' : ''}" data-filter="${esc(value)}" data-day-filter="${esc(value)}" aria-pressed="${active}">${stripLabelHtml(btn)}<span class="chip-count" aria-hidden="true">${cnt}</span></button>`;
          });
        const topicItems = [...document.querySelectorAll('#filterStrip .chip[data-filter]:not([hidden]):not(.chip-hidden):not([data-filter="all"])')]
          .map((chip) => {
            const value = chip.dataset.filter;
            const active = activeSet.has(value);
            const g = FILTER_GROUPS[value] || value;
            const cnt = countFor([...withoutGroup(g), value].join('+'));
            return `<button type="button" class="chip${active ? ' is-active' : ''}" data-filter="${esc(value)}" data-day-filter="${esc(value)}" aria-pressed="${active}">${stripLabelHtml(chip)}<span class="chip-count" aria-hidden="true">${cnt}</span></button>`;
          });
        filterBox.innerHTML = [allBtn, ...priceItems, ...topicItems].join('');
      } finally {
        state.filter = savedFilter;
      }
    }

    const group = (title, count, rows, cls = '') =>
      count
        ? `<div class="agenda-group ${cls}"><div class="agenda-group-head"><span class="agenda-group-title">${title}</span><span class="agenda-group-count">${count} 項</span></div>${rows}</div>`
        : '';
    const hasFilter = state.filter !== 'all' || Boolean(state.search.trim());
    const resetBtnHtml = hasFilter ? '<button type="button" class="btn btn-sm btn-reset-filter" data-reset-filters>重設篩選睇全部</button>' : '';
    let html;
    if (tab === 'limited') {
      html =
        group('限定活動（過咗就冇）', limited.length, limited.map((en) => renderEventAgendaRow(en.event, date, en.highlight, en)).join(''), 'is-limited-group') +
        group('長駐展覽特別場次', sessions.length, sessions.map((en) => renderEventAgendaRow(en.event, date, en.highlight, en)).join(''));
      if (!html) html = `<div class="empty-state"><p class="empty-title">呢日冇限定活動</p><p>${hasFilter ? '目前正套用篩選，重設後可睇齊當日全部活動。' : '可以睇「長駐展覽」分頁。'}</p>${resetBtnHtml}</div>`;
    } else {
      html =
        group('今日係最後一日', bucket.ending.length, bucket.ending.map((ev) => renderEventAgendaRow(ev, date, '長駐展覽今日完')).join('')) +
        group('長駐展覽', others.length, others.map((ev) => renderEventAgendaRow(ev, date, '')).join(''));
      if (!html) html = `<div class="empty-state"><p class="empty-title">呢日冇長駐展覽開放</p>${resetBtnHtml}</div>`;
    }
    const sameView = sheet.dataset.renderedTab === tab && sheet.dataset.renderedDate === date && !sheet.hidden;
    const scroller = document.getElementById('daySheetScroll') || body;
    const keepScroll = sameView ? scroller.scrollTop : 0;
    body.innerHTML = html;
    scroller.scrollTop = keepScroll;
    sheet.dataset.renderedTab = tab;
    sheet.dataset.renderedDate = date;
    sheet.hidden = false;
    document.getElementById('dayBackdrop').hidden = false;
  }

  // --- Hong Kong Map View ---
  const LEAFLET_JS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
  const LEAFLET_CSS = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
  // Primary: Esri World Street Map (no API key required, crisp bilingual Traditional Chinese + English HK labels);
  // Automatic fallback: OpenStreetMap (a different provider, so one outage cannot take out both; CARTO tiles need an API key since 2026-09-25).
  const MAP_PRIMARY_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
  const MAP_PRIMARY_ATTR = '&copy; Esri, OSM';
  const MAP_FALLBACK_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const MAP_FALLBACK_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  const MAP_KIND_ORDER = { limited: 0, session: 1, ongoing: 2 };
  const PLACE_CAT_META = {
    park: { short: '公園', label: '公園／遊樂場', cls: 'place-park' },
    mallpark: { short: '商場公園', label: '商場公園', cls: 'place-mallpark' },
    farm: { short: '農莊', label: '親子農莊', cls: 'place-farm' },
    museum: { short: '博物館', label: '博物館／展覽館', cls: 'place-museum' },
    indoor: { short: '室內', label: '室內／圖書館', cls: 'place-indoor' },
    nature: { short: '郊遊', label: '郊遊／海灘／離島', cls: 'place-nature' }
  };
  const mapView = { promise: null, placesPromise: null, map: null, layer: null, tiles: null, tileFallbackUsed: false, markers: new Map(), fitKey: '', places: [], focusKeys: new Set(), focusLabel: '', userLoc: null, userZoomed: false, overviewZoom: 11, L: null };
  const placesMapView = { map: null, layer: null, tiles: null, tileFallbackUsed: false, fitKey: '', fixedPlaces: [], clusters: [], focusRegion: '', focusDistricts: new Set(), nearIds: null, userZoomed: false, programmaticMove: false, overviewZoom: 11, renderMode: '', focusLabel: '', userLoc: null, L: null };

  async function loadFixedPlaces() {
    if (state.placesData) return state.placesData;
    if (mapView.placesPromise) return mapView.placesPromise;
    mapView.placesPromise = fetch('./places-data.json', { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`places ${r.status}`);
        return r.json();
      })
      .then((d) => {
        state.placesData = d;
        return d;
      })
      .catch(() => {
        mapView.placesPromise = null;
        return null;
      });
    return mapView.placesPromise;
  }

  const PLACE_PLAN_PREFIX = 'gkplace:';
  function placePlanId(placeId) {
    return `${PLACE_PLAN_PREFIX}${placeId}`;
  }
  function isPlacePlanId(id) {
    return typeof id === 'string' && id.startsWith(PLACE_PLAN_PREFIX);
  }
  function extractPlaceId(id) {
    return isPlacePlanId(id) ? id.slice(PLACE_PLAN_PREFIX.length) : '';
  }
  function findFixedPlace(placeId) {
    if (!placeId) return null;
    const all = (state.placesData && state.placesData.places) || [];
    return all.find((x) => x.id === placeId) || null;
  }
  function placeToPlanEvent(p) {
    if (!p) return null;
    return {
      id: placePlanId(p.id),
      placeId: p.id,
      isPlace: true,
      title: placeName(p),
      location: p.address || p.district || '',
      district: p.district || '',
      parking: p.parking || '',
      parkingShort: p.parking ? p.parking.slice(0, 22) : '',
      dateText: p.hours || '隨時開放',
      costAge: p.admission || (p.isFree ? '免費' : '收費'),
      isFree: Boolean(p.isFree),
      scheduleType: 'ongoing',
      dates: [],
      specialDates: [],
      links: p.url ? [{ url: p.url, label: '官方網頁' }] : [],
      place: p
    };
  }
  function resolvePlanTarget(id, eventMap) {
    if (!id) return null;
    if (isPlacePlanId(id)) {
      return placeToPlanEvent(findFixedPlace(extractPlaceId(id)));
    }
    if (eventMap) return eventMap.get(id) || null;
    return getAllEventsIncludingArchived().find((x) => x.id === id) || null;
  }
  function isPlaceWanted(placeId) {
    return Boolean(placeId) && state.savedIds.has(placePlanId(placeId));
  }
  async function togglePlaceWanted(placeId) {
    if (!placeId) return 'noop';
    const user = state.user || (await ensureSignedInUser());
    const key = placePlanId(placeId);
    const wasWanted = state.savedIds.has(key);
    if (wasWanted) {
      state.savedIds.delete(key);
      pendingSaveEdits.set(key, false);
      showToast('已移出「想去」');
    } else {
      if (!user && getActiveGuestSavedCount() >= 2) {
        setPendingAuthAction({ type: 'placeWant', placeId });
        openAuthModal('saveLimit');
        return 'gated';
      }
      state.savedIds.add(key);
      pendingSaveEdits.set(key, true);
      trackFunnel('place_want', placeId);
      showToast(user ? '已加入「想去」，可喺「收藏／我的行程」排日子' : '已暫存「想去」（免登入可先存 2 項）');
    }
    saveBookmarks();
    if (!user && !wasWanted) maybeShowSyncNudge();
    return wasWanted ? 'removed' : 'added';
  }

  const PLACE_VISITS_KEY = 'gokids_place_visits_v1';
  function savePlaceVisits() {
    try {
      localStorage.setItem(PLACE_VISITS_KEY, JSON.stringify(state.placeVisits || {}));
      return true;
    } catch (_) {
      return false;
    }
  }
  function getPlaceVisit(placeId) {
    const v = state.placeVisits && state.placeVisits[placeId];
    return v && v.visited ? v : null;
  }
  function syncPlacePlanDone(placeId, done) {
    const key = placePlanId(placeId);
    const today = getTodayIso();
    let touched = false;
    for (const pl of state.plans) {
      if (done && pl.date > today) continue;
      if (pl.eventId === key && Boolean(pl.done) !== done) {
        pl.done = done;
        touched = true;
      }
    }
    if (touched) savePlans();
  }
  function togglePlaceVisit(placeId, visited) {
    if (!state.placeVisits) state.placeVisits = {};
    const cur = state.placeVisits[placeId];
    if (!(visited ?? !(cur && cur.visited))) {
      state.placeVisits[placeId] = { ...cur, visited: false };
      syncPlacePlanDone(placeId, false);
      if (!savePlaceVisits()) {
        showToast('儲存失敗（瀏覽器空間已滿），請清理空間再試');
      } else {
        showToast('已取消「已去」印章');
      }
      return null;
    }
    const next = { visited: true, visitedAt: cur?.visitedAt || getTodayIso(), rating: cur?.rating || 0 };
    state.placeVisits[placeId] = next;
    syncPlacePlanDone(placeId, true);
    trackFunnel('place_stamp', placeId);
    if (!savePlaceVisits()) {
      showToast('儲存失敗（瀏覽器空間已滿），請清理空間再試');
    } else {
      showToast('蓋咗「已去」印章！可以順手畀粒星評分');
    }
    return next;
  }
  function setPlaceRating(placeId, stars) {
    const val = Math.max(1, Math.min(5, Number(stars) || 0));
    if (!val) return null;
    if (!state.placeVisits) state.placeVisits = {};
    const cur = state.placeVisits[placeId];
    const next = { visited: true, visitedAt: cur?.visitedAt || getTodayIso(), rating: val };
    state.placeVisits[placeId] = next;
    syncPlacePlanDone(placeId, true);
    trackFunnel('place_rate', `${placeId}:${val}`);
    if (!savePlaceVisits()) {
      showToast('儲存失敗（瀏覽器空間已滿），請清理空間再試');
    } else {
      showToast(`已評分 ${val}★ 並蓋上「已去」印章`);
    }
    return next;
  }

  const PLACE_CROWD_META = {
    low: { label: '人流鬆動', cls: 'is-crowd-low' },
    medium: { label: '人流中等', cls: 'is-crowd-mid' },
    high: { label: '假日旺場', cls: 'is-crowd-high' }
  };

  function matchesPlaceFilters(p, opts = {}) {
    const cat = opts.ignoreCat ? 'all' : (opts.overrideCat ?? state.placeCat);
    const dist = opts.ignoreDistrict ? 'all' : state.placeDistrict;
    const traits = opts.overrideTraits ?? state.placeTraits;
    const q = (state.placeSearch || '').trim().toLowerCase();

    if (cat !== 'all' && p.category !== cat) return false;
    if (dist !== 'all' && p.district !== dist) return false;

    if (traits.has('wanted') && !isPlaceWanted(p.id)) return false;
    if (traits.has('visited') && !getPlaceVisit(p.id)) return false;
    if (traits.has('unvisited') && getPlaceVisit(p.id)) return false;
    if (traits.has('star5') && p.starTier !== 5) return false;
    if (traits.has('new') && !p.isNew2024_2026) return false;
    if (traits.has('free') && !p.isFree) return false;
    if (traits.has('large') && p.sizeTier !== 'large') return false;
    if (traits.has('quiet') && p.crowdLevel !== 'low') return false;
    if (traits.has('lawn') && !(p.playFunctions || []).includes('lawn')) return false;
    if (traits.has('kite') && !p.kiteFriendly && !(p.playFunctions || []).includes('kite')) return false;
    if (traits.has('cycling') && !(p.playFunctions || []).includes('cycling')) return false;
    if (traits.has('watersand') && !(p.playFunctions || []).includes('watersand')) return false;
    if (traits.has('slides') && !(p.playFunctions || []).includes('slides')) return false;
    if (traits.has('trail') && !p.easyTrail && !(p.playFunctions || []).includes('trail')) return false;
    if (traits.has('indoor') && !p.isIndoor) return false;
    if (traits.has('parking') && !p.easyParking) return false;
    if (traits.has('mtr') && !p.mtrDirect) return false;

    if (q) {
      const hay = [
        p.name,
        p.nameEn,
        p.district,
        p.region,
        p.address,
        p.transit,
        p.parking,
        p.highlights,
        p.sizeLabel,
        p.crowdNote,
        (p.facilities || []).join(' '),
        (p.parentComments || []).join(' '),
        (p.tags || []).join(' ')
      ].join(' ').toLowerCase();
      const tokens = q.split(/[\s　]+/).filter(Boolean);
      for (const t of tokens) {
        if (!hay.includes(t)) return false;
      }
    }
    return true;
  }

  function getFilteredFixedPlaces() {
    const all = (state.placesData && state.placesData.places) || [];
    const filtered = all.filter((p) => matchesPlaceFilters(p));
    return filtered.sort((a, b) => {
      const sa = a.starTier === 5 ? 1 : 0;
      const sb = b.starTier === 5 ? 1 : 0;
      if (sb !== sa) return sb - sa;
      const na = a.isNew2024_2026 ? 1 : 0;
      const nb = b.isNew2024_2026 ? 1 : 0;
      if (nb !== na) return nb - na;
      const pa = Array.isArray(a.images) && a.images.length ? 1 : 0;
      const pb = Array.isArray(b.images) && b.images.length ? 1 : 0;
      if (pb !== pa) return pb - pa;
      const ra = typeof a.googleRating === 'number' ? a.googleRating : 0;
      const rb = typeof b.googleRating === 'number' ? b.googleRating : 0;
      if (rb !== ra) return rb - ra;
      return (b.googleReviews || 0) - (a.googleReviews || 0);
    });
  }

  function updatePlacesToolbarCounts() {
    const all = (state.placesData && state.placesData.places) || [];
    const distSel = document.getElementById('placeDistrictSelect');
    if (distSel) {
      const distBase = all.filter((p) => matchesPlaceFilters(p, { ignoreDistrict: true }));
      const distMap = new Map();
      for (const p of distBase) {
        if (!p.district) continue;
        distMap.set(p.district, (distMap.get(p.district) || 0) + 1);
      }
      const cur = state.placeDistrict;
      if (cur !== 'all' && !distMap.has(cur)) distMap.set(cur, 0);
      const distList = [...distMap.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-HK'));
      const html = `<option value="all">全部地區（${distBase.length}）</option>` +
        distList.map(([d, c]) => `<option value="${esc(d)}">${esc(d)}（${c}）</option>`).join('');
      if (distSel.innerHTML !== html) distSel.innerHTML = html;
      distSel.value = cur;
    }

    document.querySelectorAll('[data-place-cat-count]').forEach((el) => {
      const cat = el.dataset.placeCatCount;
      const n = all.filter((p) => matchesPlaceFilters(p, { overrideCat: cat })).length;
      el.textContent = String(n);
    });

    document.querySelectorAll('[data-place-trait-count]').forEach((el) => {
      const tr = el.dataset.placeTraitCount;
      const nextTraits = new Set(state.placeTraits);
      if (tr === 'visited') nextTraits.delete('unvisited');
      if (tr === 'unvisited') nextTraits.delete('visited');
      nextTraits.add(tr);
      const n = all.filter((p) => matchesPlaceFilters(p, { overrideTraits: nextTraits })).length;
      el.textContent = String(n);
    });

    // Update Play Passport progress pill
    const visitedTotal = all.filter((x) => getPlaceVisit(x.id)).length;
    const totalCount = all.length || 121;
    const passCountEl = document.getElementById('passportCount');
    const passTotalEl = document.getElementById('passportTotal');
    const passFillEl = document.getElementById('passportFill');
    const passBarEl = document.getElementById('placesPassportBar');
    if (passCountEl) passCountEl.textContent = String(visitedTotal);
    if (passTotalEl) passTotalEl.textContent = String(totalCount);
    if (passFillEl) passFillEl.style.width = `${Math.min(100, Math.round((visitedTotal / Math.max(1, totalCount)) * 100))}%`;
    if (passBarEl) passBarEl.setAttribute('aria-pressed', String(state.placeTraits.has('visited')));

    // Update always-visible active filter summary & reset bar
    const activeBar = document.getElementById('placesActiveBar');
    const activeSummary = document.getElementById('placesActiveSummary');
    const activeLabels = [];
    if (state.placeCat !== 'all') activeLabels.push((PLACE_CAT_META[state.placeCat] || {}).short || state.placeCat);
    if (state.placeDistrict !== 'all') activeLabels.push(state.placeDistrict);
    if ((state.placeSearch || '').trim()) activeLabels.push(`「${state.placeSearch.trim()}」`);
    const TRAIT_NAMES = {
      star5: '人氣', new: '新公園', large: '大型場', quiet: '少人鬆動',
      wanted: '想去', visited: '已去印章', unvisited: '未去過', free: '免費', parking: '易泊車',
      mtr: '港鐵直達', lawn: '大草地', kite: '風箏場', cycling: '單車徑',
      watersand: '玩水玩沙', slides: '長滑梯／彈床', trail: '親子郊遊徑', indoor: '室內／落雨'
    };
    for (const tr of state.placeTraits) activeLabels.push(TRAIT_NAMES[tr] || tr);
    if (activeBar) {
      activeBar.hidden = activeLabels.length === 0;
      if (activeSummary) activeSummary.textContent = activeLabels.length ? `已篩選：${activeLabels.join(' · ')}` : '';
    }
  }

  function placeName(p) {
    return (window.GK_I18N && window.GK_I18N.lang === 'en' && p.nameEn) || p.name;
  }

  function fixedPlaceMapsUrl(p, mode) {
    const dest = encodeURIComponent(p.googleMapsQuery || `${p.lat},${p.lng}`);
    const origin = getActiveOrigin();
    const origParam = origin && origin.key !== 'none' && origin.query ? `&origin=${encodeURIComponent(origin.query)}` : '';
    return `https://www.google.com/maps/dir/?api=1${origParam}&destination=${dest}&travelmode=${mode === 'driving' ? 'driving' : 'transit'}`;
  }

  function fixedPlaceGoogleUrl(p) {
    if (p.googleMapsUri) return p.googleMapsUri;
    const query = p.googleMapsQuery || `${p.name} 香港`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  function formatPlaceRating(p) {
    if (typeof p.googleRating !== 'number') return '';
    const r = p.googleRating.toFixed(1);
    const rev = typeof p.googleReviews === 'number' && p.googleReviews > 0
      ? ` (${p.googleReviews >= 1000 ? `${(p.googleReviews / 1000).toFixed(1).replace(/\.0$/, '')}k+` : `${p.googleReviews}+`})`
      : '';
    return `★ ${r}${rev}`;
  }

  function renderPlaceVisitBoxHtml(p, justStamped = false) {
    const visit = getPlaceVisit(p.id);
    const wanted = isPlaceWanted(p.id);
    const planned = isPlanned(placePlanId(p.id));
    const myRating = visit ? (visit.rating || 0) : 0;
    const starBtns = [1, 2, 3, 4, 5].map((n) => `
      <button type="button" class="place-rate-star${n <= myRating ? ' is-lit' : ''}" data-rate-place="${esc(p.id)}" data-rate-val="${n}" aria-pressed="${n === myRating}" aria-label="評 ${n} 粒星" title="評 ${n} 粒星">★</button>
    `).join('');
    const stampSvg = `
      <span class="place-stamp-seal${justStamped ? ' is-pop' : ''}" aria-hidden="true">
        <svg viewBox="0 0 44 44" width="38" height="38" fill="none">
          <circle cx="22" cy="22" r="19" stroke="currentColor" stroke-width="2.2" stroke-dasharray="3 1.5"></circle>
          <circle cx="22" cy="22" r="15" stroke="currentColor" stroke-width="1.2"></circle>
          <text x="22" y="20" text-anchor="middle" fill="currentColor" font-size="9.5" font-weight="900" letter-spacing="1">已去</text>
          <text x="22" y="30" text-anchor="middle" fill="currentColor" font-size="6.2" font-weight="800" letter-spacing="0.6">GO KIDS</text>
        </svg>
      </span>
    `;
    return `
      <div class="place-visit-box${visit ? ' is-stamped' : ''}">
        <div class="place-visit-actions">
          <button type="button" class="place-want-btn${wanted ? ' is-wanted' : ''}" data-toggle-place-want="${esc(p.id)}" aria-pressed="${wanted ? 'true' : 'false'}">
            ${ICONS.heart}
            <span>${wanted ? '已想去' : '想去'}</span>
          </button>
          <button type="button" class="place-stamp-btn${visit ? ' is-stamped' : ''}" data-toggle-place-visit="${esc(p.id)}" aria-pressed="${visit ? 'true' : 'false'}">
            ${visit
              ? `${stampSvg}<span class="place-stamp-copy"><span class="place-stamp-ink">已蓋印章</span><span class="place-stamp-date">${esc((visit.visitedAt || '').replace(/-/g, '/'))}</span></span>`
              : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-stamp"></use></svg><span>蓋「已去」印章</span>`}
          </button>
          <button type="button" class="place-sched-btn" ${scheduleBtnAttrs(placePlanId(p.id), getTodayIso())}>
            ${ICONS.clock}
            <span>${planned ? '改行程時間' : '排入行程'}</span>
          </button>
        </div>
        <div class="place-rate-wrap" role="group" aria-label="我嘅評分">
          <span class="place-rate-label">${myRating ? `我評 ${myRating}★` : '我嘅評分'}</span>
          <span class="place-rate-stars">${starBtns}</span>
        </div>
      </div>
    `;
  }

  // After 想去 / stamp / rating: counts, cards and pins only. The open drawer updates its own box.
  function refreshPlaceMarks() {
    renderHeaderAndStats(getFilteredEvents());
    if (state.view === 'places') renderPlacesView();
    else if (state.view === 'plan') renderPlanView();
  }

  function syncPlaceVisitInDrawer(placeId, justStamped = false) {
    if (state.activePlaceId !== placeId) return;
    const p = ((state.placesData && state.placesData.places) || []).find((x) => x.id === placeId);
    const box = document.querySelector('#detailContent .place-visit-box');
    if (!p || !box) return;
    box.outerHTML = renderPlaceVisitBoxHtml(p, justStamped);
  }

  function renderFixedPlaceDrawerBody(p) {
    const crowd = PLACE_CROWD_META[p.crowdLevel] || null;
    const ratingText = formatPlaceRating(p);
    const facs = Array.isArray(p.facilities) ? p.facilities : [];
    const imgs = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
    const comments = Array.isArray(p.parentComments) ? p.parentComments.filter(Boolean) : [];
    return `
      <div class="place-drawer-body" data-place-pop-id="${esc(p.id)}">
        ${imgs.length ? `
          <div class="place-pop-gallery place-drawer-gallery${imgs.length > 1 ? ' is-multi' : ''}">
            ${imgs.map((src, i) => `
              <button type="button" class="place-pop-photo-wrap" data-zoom-place-photo="${i}" title="點擊放大・左右掃睇相">
                <img class="place-pop-photo" src="${esc(src)}" alt="${esc(placeName(p))} 實景圖 ${i + 1}" loading="lazy" decoding="async" data-place-img>
                ${imgs.length > 1 ? `<span class="place-photo-idx">${i + 1}/${imgs.length}</span>` : ''}
              </button>
            `).join('')}
          </div>
        ` : ''}

        ${renderPlaceVisitBoxHtml(p, false)}

        <div class="place-pop-badges">
          <span class="tag ${p.isFree ? 'tag-free' : 'tag-paid'}">${p.isFree ? '免費' : '收費'}</span>
          ${p.isIndoor ? '<span class="tag">室內／落雨</span>' : ''}
          ${p.easyParking ? '<span class="tag">易泊車</span>' : ''}
          ${p.mtrDirect ? '<span class="tag">港鐵直達</span>' : ''}
          ${ratingText ? `<span class="place-rating-pill" title="Google 參考評分">${esc(ratingText)}</span>` : ''}
          ${crowd ? `<span class="place-crowd-pill ${crowd.cls}">${esc(crowd.label)}</span>` : ''}
        </div>

        <h2 class="detail-title" id="detailTitle">${esc(placeName(p))}</h2>
        <div class="place-drawer-addr">${esc(p.district)} · ${esc(p.address)}</div>
        <p class="place-drawer-desc">${esc(p.highlights)}</p>

        ${(p.sizeLabel || facs.length || p.crowdNote) ? `
          <div class="place-analysis-box">
            ${p.sizeLabel ? `<div class="place-analysis-row"><strong>場地大細：</strong><span>${esc(p.sizeLabel)}</span></div>` : ''}
            ${p.crowdNote ? `<div class="place-analysis-row"><strong>人潮分析：</strong><span>${esc(p.crowdNote)}</span></div>` : ''}
            ${facs.length ? `<div class="place-fac-list">${facs.map((f) => `<span class="place-fac-chip">${esc(f)}</span>`).join('')}</div>` : ''}
          </div>
        ` : ''}

        ${comments.length ? `
          <div class="place-comments-box">
            <div class="place-comments-head">家長實評／貼士</div>
            <ul class="place-comments-list">
              ${comments.map((c) => `<li>${esc(c)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div class="place-pop-info">
          <div><strong>開放：</strong>${esc(p.hours)}</div>
          <div><strong>收費：</strong>${esc(p.admission)}</div>
          <div><strong>坐車：</strong>${esc(p.transit)}</div>
          <div><strong>泊車：</strong>${esc(p.parking)}</div>
        </div>

        <div class="place-drawer-actions">
          <a class="btn btn-primary" href="${esc(fixedPlaceMapsUrl(p, 'transit'))}" target="_blank" rel="noopener noreferrer">${ICONS.nav}<span>搭車路線</span></a>
          <a class="btn btn-secondary" href="${esc(fixedPlaceMapsUrl(p, 'driving'))}" target="_blank" rel="noopener noreferrer">${ICONS.car}<span>揸車導航</span></a>
          <a class="btn btn-secondary btn-google-crowd" href="${esc(fixedPlaceGoogleUrl(p))}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>Google 即時人潮／評價</span></a>
          ${p.url ? `<a class="btn btn-quiet btn-google-crowd" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${ICONS.ext}<span>官方網頁</span></a>` : ''}
        </div>
      </div>
    `;
  }

  function openPlaceDetail(placeId) {
    if (!placeId) return;
    const wasOpen = Boolean(state.activeEventId || state.activePlaceId);
    state.activeEventId = null;
    state.activePlaceId = placeId;
    if (!wasOpen) pushAppHistory('detail', { placeId });
    trackFunnel('place_open', placeId);
    renderDetailDrawer();
    writeUrlState();
  }

  function renderFixedPlaceList(places) {
    const listEl = document.getElementById('placesMapList');
    const countEl = document.getElementById('placesMapListCount');
    const titleEl = document.getElementById('placesMapListTitle');
    const jumpCountEl = document.getElementById('placesJumpCount');
    const allPlaces = (state.placesData && state.placesData.places) || [];
    const visitedTotal = allPlaces.filter((x) => getPlaceVisit(x.id)).length;
    if (titleEl) titleEl.textContent = '全港固定好去處';
    if (countEl) countEl.textContent = visitedTotal ? `共 ${places.length} 個｜已去 ${visitedTotal}` : `共 ${places.length} 個地點`;
    if (jumpCountEl) jumpCountEl.textContent = String(places.length);
    if (!listEl) return;
    if (!places.length) {
      listEl.innerHTML = `<div class="empty-state"><p class="empty-title">搵唔到符合條件嘅固定好去處</p><p>試下轉其他類別標籤或者清除搜尋字。</p><button type="button" class="btn btn-sm btn-reset-filter" data-reset-place-filters>重設好去處篩選</button></div>`;
      return;
    }
    listEl.innerHTML = places
      .map((p) => {
        const meta = PLACE_CAT_META[p.category] || { short: '地點', cls: 'place-park' };
        const crowd = PLACE_CROWD_META[p.crowdLevel] || null;
        const ratingText = formatPlaceRating(p);
        const facs = Array.isArray(p.facilities) ? p.facilities.slice(0, 3) : [];
        const thumb = p.thumb || (Array.isArray(p.images) && p.images[0] ? p.images[0] : '');
        const photoCount = Array.isArray(p.images) ? p.images.length : 0;
        const firstComment = Array.isArray(p.parentComments) && p.parentComments[0] ? p.parentComments[0] : '';
        const visit = getPlaceVisit(p.id);
        const wanted = isPlaceWanted(p.id);
        const myRating = visit ? (visit.rating || 0) : 0;
        const inlineStars = visit
          ? `<span class="place-card-inline-rate" role="group" aria-label="我嘅評分">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="place-inline-star${n <= myRating ? ' is-lit' : ''}" data-rate-place="${esc(p.id)}" data-rate-val="${n}" aria-pressed="${n === myRating}" aria-label="評 ${n} 粒星">★</button>`).join('')}</span>`
          : '';
        // Max 3 clean badges per card for airy scanability
        const badgePills = [];
        if (p.starTier === 5) badgePills.push('<span class="tag tag-star5-place">5★必去</span>');
        else if (p.isNew2024_2026) badgePills.push('<span class="tag tag-new-place">新場</span>');
        badgePills.push(`<span class="tag ${p.isFree ? 'tag-free' : 'tag-paid'}">${p.isFree ? '免費' : '收費'}</span>`);
        if (crowd && badgePills.length < 3) badgePills.push(`<span class="place-crowd-pill ${crowd.cls}">${esc(crowd.label)}</span>`);
        return `
          <article class="map-list-row map-place-row${thumb ? ' has-thumb' : ''}${visit ? ' is-visited' : ''} is-${meta.cls}">
            <div class="place-card-top${thumb ? ' has-thumb' : ''}">
              ${thumb ? `
                <span class="map-place-thumb-wrap">
                  <img class="map-place-thumb" src="${esc(thumb)}" alt="" width="80" height="80" loading="lazy" decoding="async" data-place-thumb>
                  <span class="map-place-badge is-${meta.cls}">${esc(meta.short)}</span>
                  ${visit ? `<span class="place-thumb-stamp">已去${visit.rating ? ` ${visit.rating}★` : ''}</span>` : (photoCount > 1 ? `<span class="map-place-photocnt">${photoCount}相</span>` : '')}
                </span>
              ` : `<span class="map-place-badge is-${meta.cls}">${esc(meta.short)}</span>`}
              <div class="place-card-head-copy">
                <button type="button" class="place-card-hit" data-place-focus="${esc(p.id)}">${esc(placeName(p))}</button>
                <div class="ev-kind-row">
                  ${badgePills.join('')}
                  <span class="map-place-dist">${esc(p.district)}</span>
                </div>
                ${(ratingText || p.sizeLabel) ? `
                  <span class="place-list-stats">
                    ${ratingText ? `<span class="place-rating-pill">${esc(ratingText)}</span>` : ''}
                    ${p.sizeLabel ? `<span class="place-size-pill">${esc(p.sizeLabel)}</span>` : ''}
                  </span>
                ` : ''}
              </div>
            </div>
            <div class="place-card-body">
              ${facs.length ? `<span class="place-fac-mini">${facs.map((f) => `<span class="place-fac-chip">${esc(f)}</span>`).join('')}</span>` : ''}
              ${firstComment ? `<span class="map-place-comment"><span class="map-place-comment-text">「${esc(firstComment)}」</span></span>` : ''}
              <span class="map-place-mini"><strong>坐車：</strong>${esc(p.transit)}</span>
            </div>
            <div class="place-card-foot">
              <button type="button" class="place-mini-want-btn${wanted ? ' is-wanted' : ''}" aria-pressed="${wanted ? 'true' : 'false'}" data-toggle-place-want="${esc(p.id)}" title="${wanted ? '已加入想去（撳一下取消）' : '加入想去，之後喺我的行程排期'}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#glyph-heart"></use></svg><span>${wanted ? '已想去' : '想去'}</span></button>
              <button type="button" class="place-mini-stamp-btn${visit ? ' is-stamped' : ''}" aria-pressed="${visit ? 'true' : 'false'}" data-toggle-place-visit="${esc(p.id)}" title="${visit ? '已去（撳一下取消）' : '標記已去'}">${visit ? `已去${visit.rating ? ` ${visit.rating}★` : ' ✓'}` : '+ 去過'}</button>
              ${inlineStars}
            </div>
          </article>
        `;
      })
      .join('');
  }

  function placeRegionGroup(p) {
    if (p.region === '港島') return '香港島';
    if (p.region === '九龍') return '九龍';
    return '新界及離島';
  }

  function groupFixedPlacesByRegion(places) {
    const order = ['香港島', '九龍', '新界及離島'];
    const map = new Map();
    for (const p of places) {
      const key = placeRegionGroup(p);
      if (!map.has(key)) map.set(key, { key, items: [] });
      map.get(key).items.push(p);
    }
    const anchors = {
      '香港島': [22.266, 114.178],
      '九龍': [22.326, 114.185],
      '新界及離島': [22.425, 114.105]
    };
    const out = [];
    for (const key of order) {
      const g = map.get(key);
      if (!g || !g.items.length) continue;
      const lat = g.items.length >= 6 ? anchors[key][0] : g.items.reduce((s, x) => s + x.lat, 0) / g.items.length;
      const lng = g.items.length >= 6 ? anchors[key][1] : g.items.reduce((s, x) => s + x.lng, 0) / g.items.length;
      out.push({ key, lat, lng, items: g.items });
    }
    return out;
  }

  function isPlacesMapFocused() {
    return placesMapView.focusDistricts.size > 0 || Boolean(placesMapView.focusRegion) || Boolean(placesMapView.nearIds) || Boolean(placesMapView.userZoomed);
  }

  function placesInFocus() {
    const { fixedPlaces, nearIds, focusDistricts, focusRegion } = placesMapView;
    if (nearIds) return fixedPlaces.filter((p) => nearIds.has(p.id));
    if (focusDistricts.size) return fixedPlaces.filter((p) => focusDistricts.has(p.district || p.region || '其他'));
    if (focusRegion) return fixedPlaces.filter((p) => placeRegionGroup(p) === focusRegion);
    return fixedPlaces;
  }

  function clearPlacesFocus() {
    if (!isPlacesMapFocused()) return false;
    placesMapView.focusRegion = '';
    placesMapView.focusDistricts = new Set();
    placesMapView.nearIds = null;
    placesMapView.userZoomed = false;
    placesMapView.userLoc = null;
    placesMapView.fitKey = '';
    popAppHistoryLayer('placesFocus');
    return true;
  }

  function updatePlacesFocusBar() {
    const bar = document.getElementById('placesFocusBar');
    if (!bar) return;
    bar.hidden = !isPlacesMapFocused();
    const backLbl = document.getElementById('placesFocusBackLabel');
    if (backLbl) {
      backLbl.textContent = (placesMapView.focusDistricts.size && placesMapView.focusRegion)
        ? placesMapView.focusRegion
        : '全港地圖';
    }
    const title = document.getElementById('placesFocusTitle');
    if (title) {
      if (!isPlacesMapFocused()) title.textContent = '';
      else if (placesMapView.nearIds) title.textContent = `你附近｜${placesInFocus().length} 個好去處`;
      else if (placesMapView.focusDistricts.size) title.textContent = `${[...placesMapView.focusDistricts][0]}｜${placesInFocus().length} 個好去處`;
      else if (placesMapView.focusRegion) title.textContent = `${placesMapView.focusRegion}｜${placesInFocus().length} 個好去處`;
      else title.textContent = '已放大檢視';
    }
  }

  function revealPlacesMapBox() {
    const wrap = document.querySelector('#viewPlaces .map-canvas-wrap');
    if (!wrap) return;
    const topbar = document.querySelector('.topbar')?.offsetHeight || 0;
    const rect = wrap.getBoundingClientRect();
    if (rect.top >= topbar && rect.bottom <= window.innerHeight) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - topbar - 8), behavior: reduce ? 'auto' : 'smooth' });
  }

  function groupFixedPlacesByDistrict(places) {
    const groups = new Map();
    for (const p of places) {
      const key = p.district || p.region || '其他';
      if (!groups.has(key)) groups.set(key, { key, items: [] });
      groups.get(key).items.push(p);
    }
    const out = [];
    for (const g of groups.values()) {
      const lat = g.items.reduce((s, x) => s + x.lat, 0) / g.items.length;
      const lng = g.items.reduce((s, x) => s + x.lng, 0) / g.items.length;
      const catCounts = new Map();
      for (const x of g.items) catCounts.set(x.category, (catCounts.get(x.category) || 0) + 1);
      const topCat = [...catCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'park';
      out.push({ key: g.key, lat, lng, topCat, items: g.items });
    }
    return out;
  }

  function runPlacesProgrammaticMove(fn) {
    if (!placesMapView.map) return;
    placesMapView.programmaticMove = true;
    clearTimeout(placesMapView._progTimer);
    const done = () => {
      clearTimeout(placesMapView._progTimer);
      placesMapView.programmaticMove = false;
    };
    placesMapView.map.once('moveend', done);
    placesMapView._progTimer = setTimeout(done, 900);
    fn();
  }

  function fitPlacesOverview(animate) {
    const L = placesMapView.L;
    if (!L || !placesMapView.map || !placesMapView.fixedPlaces.length) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bounds = L.latLngBounds(placesMapView.fixedPlaces.map((p) => [p.lat, p.lng]));
    placesMapView.overviewZoom = Math.min(14, placesMapView.map.getBoundsZoom(bounds, false, L.point(76, 76)));
    runPlacesProgrammaticMove(() => {
      if (animate && !reduce) placesMapView.map.flyToBounds(bounds, { padding: [38, 38], maxZoom: 14, duration: 0.6 });
      else placesMapView.map.fitBounds(bounds, { padding: [38, 38], maxZoom: 14 });
    });
  }

  function placesRenderMode(z, narrow) {
    const v = placesMapView;
    if (v.focusDistricts.size || v.nearIds || state.placeDistrict !== 'all' || z >= 13) return 'leaf';
    if (v.focusRegion) return 'district';
    if (v.fixedPlaces.length <= 15) return 'leaf';
    return z < 12 && narrow && v.fixedPlaces.length > 20 ? 'region' : 'district';
  }

  function renderFixedPlaceMarkers() {
    const L = placesMapView.L;
    if (!L || !placesMapView.map) return;
    placesMapView.layer.clearLayers();
    const narrow = window.matchMedia('(max-width: 768px)').matches;

    const shortPlacePinName = (p) => {
      const en = window.GK_I18N && window.GK_I18N.lang === 'en';
      let s = placeName(p) || '';
      if (en) {
        s = s.replace(/\s*\([^)]*\)/g, '').split(/\s*[&|–—]\s*|\s+-\s+/)[0].trim();
        return s.length <= 14 ? s : `${s.slice(0, 13).trim()}…`;
      }
      // 「對出／直連／旁／上蓋『XX公園』」 → 直接用個公園名
      const mOut = /(?:對出|直連|旁|上蓋)[「『]([^」』]+)[」』]/.exec(s);
      if (mOut) s = mOut[1];
      s = s.replace(/[（(「『].*$/, '').replace(/[＆&].*$/, '').replace(/ 免費.*$/, '').trim();
      // 「地區 名稱」→ 用名稱；後半係樓層／期數／通稱就留返前半
      const cut = s.indexOf(' ');
      if (cut > 0 && !s.startsWith('M+')) {
        const tail = s.slice(cut + 1).trim();
        if (tail === '海濱公園') s = s.replace(' ', '');
        else s = /^(?:L?[0-9]|OC )/.test(tail) ? s.slice(0, cut) : tail;
      }
      s = s
        .replace(/\s+(?:L\d|MALL|Sai Sha|OIKOS|歷奇王國|YM²|室內親子層|愉景新城|新世紀廣場).*$/, '')
        .replace(/(?:共融遊樂場|主題區|大草坪|擴建海濱|暨植物園)$/, '')
        .replace(/海濱(?:公園|長廊)$/, '海濱')
        .replace(/^香港(?=科學館|太空館|歷史博物館|文化博物館|鐵路博物館|海事博物館|故宮)/, '')
        .replace(/^故宮文化博物館$/, '故宮')
        .replace(/(歷史|文化|鐵路|海事)博物館$/, '$1館')
        .replace(/自然教育(中心|徑)$/, '自然$1')
        .replace(/基金有機農莊$|有機農莊$|音樂農莊$/, '農莊')
        .replace(/有機生態園$/, '生態園')
        .replace(/商場$/, '')
        .replace(/^.*JCCAC$/, 'JCCAC')
        .replace(/公共圖書館$/, '圖書館')
        .replace(/^維多利亞公園$/, '維園')
        .trim();
      return s.length <= 8 ? s : `${s.slice(0, 7).trim()}…`;
    };

    const showIndividual = (p) => {
      const meta = PLACE_CAT_META[p.category] || { short: '地點', cls: 'place-park' };
      const shortName = shortPlacePinName(p);
      const visit = getPlaceVisit(p.id);
      const stampBadge = visit ? `<span class="map-pin-visited">✓${visit.rating ? visit.rating : ''}</span>` : '';
      const marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({
          className: `map-marker is-${meta.cls} is-spread`,
          html: `<span class="map-pin is-${meta.cls} is-place-leaf">${esc(shortName)}${stampBadge}</span>`,
          iconSize: null
        }),
        title: `${meta.short}｜${placeName(p)}`,
        zIndexOffset: p.starTier === 5 ? 1600 : 1200,
        keyboard: true
      });
      marker.on('click', () => openPlaceDetail(p.id));
      marker.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') openPlaceDetail(p.id); });
      marker.addTo(placesMapView.layer);
    };

    const showDistrictClusters = (clusters) => {
      for (const cl of clusters) {
        if (cl.items.length === 1) {
          showIndividual(cl.items[0]);
          continue;
        }
        const meta = PLACE_CAT_META[cl.topCat] || { short: '好去處', cls: 'place-park' };
        const shortDist = cl.key.split('／')[0];
        const marker = L.marker([cl.lat, cl.lng], {
          icon: L.divIcon({
            className: `map-marker is-${meta.cls}`,
            html: `<span class="map-pin is-${meta.cls}">${esc(shortDist)}<span class="map-pin-count">${cl.items.length}</span></span>`,
            iconSize: null
          }),
          title: `${cl.key}｜${cl.items.length} 個好去處`,
          zIndexOffset: 700 + cl.items.length * 10,
          keyboard: true
        });
        marker.on('click', () => enterPlacesFocus(cl.key));
        marker.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') enterPlacesFocus(cl.key); });
        marker.addTo(placesMapView.layer);
      }
    };

    const zoom = placesMapView.map.getZoom();
    // Zoom-aware clustering: pinch-zooming in automatically unpacks Regions -> Districts (z12) -> Individual Parks (z13+)
    const mode = placesRenderMode(zoom, narrow);
    placesMapView.renderMode = mode;

    if (mode === 'region') {
      const regions = groupFixedPlacesByRegion(placesMapView.fixedPlaces);
      for (const rg of regions) {
        const marker = L.marker([rg.lat, rg.lng], {
          icon: L.divIcon({
            className: 'map-marker is-place-region',
            html: `<span class="map-pin is-place-region">${esc(rg.key)}<span class="map-pin-count">${rg.items.length}</span></span>`,
            iconSize: null
          }),
          title: `${rg.key}｜${rg.items.length} 個好去處`,
          zIndexOffset: 900 + rg.items.length,
          keyboard: true
        });
        marker.on('click', () => enterPlacesRegion(rg.key));
        marker.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') enterPlacesRegion(rg.key); });
        marker.addTo(placesMapView.layer);
      }
    } else if (mode === 'district') {
      showDistrictClusters(placesMapView.focusRegion ? groupFixedPlacesByDistrict(placesInFocus()) : placesMapView.clusters);
    } else {
      for (const p of placesInFocus()) showIndividual(p);
    }

    if (placesMapView.userLoc) {
      L.marker([placesMapView.userLoc.lat, placesMapView.userLoc.lng], {
        icon: L.divIcon({ className: 'map-marker is-me', html: '<span class="map-me" aria-hidden="true"></span>', iconSize: null }),
        title: '你而家喺度',
        interactive: false,
        zIndexOffset: 2500
      }).addTo(placesMapView.layer);
    }
    updatePlacesFocusBar();
  }

  function enterPlacesRegion(regionKey) {
    const L = placesMapView.L;
    const items = placesMapView.fixedPlaces.filter((p) => placeRegionGroup(p) === regionKey);
    if (!L || !placesMapView.map || !items.length) return;
    if (!isPlacesMapFocused()) pushAppHistory('placesFocus');
    placesMapView.focusRegion = regionKey;
    placesMapView.focusDistricts = new Set();
    placesMapView.nearIds = null;
    placesMapView.userZoomed = false;
    placesMapView.userLoc = null;
    placesMapView.focusLabel = `${regionKey}｜${items.length} 個好去處`;
    renderFixedPlaceMarkers();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bounds = L.latLngBounds(items.map((p) => [p.lat, p.lng]));
    const fitOpts = { paddingTopLeft: [34, 68], paddingBottomRight: [34, 78], maxZoom: 12 };
    runPlacesProgrammaticMove(() => {
      if (reduce) placesMapView.map.fitBounds(bounds, fitOpts);
      else placesMapView.map.flyToBounds(bounds, { ...fitOpts, duration: 0.55 });
    });
  }

  function enterPlacesFocus(districtKey) {
    const L = placesMapView.L;
    const cluster = placesMapView.clusters.find((c) => c.key === districtKey);
    if (!L || !placesMapView.map || !cluster) return;
    if (!placesMapView.focusDistricts.size && !placesMapView.userZoomed) pushAppHistory('placesFocus');
    placesMapView.focusDistricts = new Set([districtKey]);
    placesMapView.nearIds = null;
    placesMapView.userZoomed = false;
    placesMapView.userLoc = null;
    placesMapView.focusLabel = `${districtKey}｜${cluster.items.length} 個好去處`;
    renderFixedPlaceMarkers();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bounds = L.latLngBounds(cluster.items.map((p) => [p.lat, p.lng]));
    const fitOpts = { paddingTopLeft: [36, 72], paddingBottomRight: [36, 78], maxZoom: 15 };
    runPlacesProgrammaticMove(() => {
      if (reduce) placesMapView.map.fitBounds(bounds, fitOpts);
      else placesMapView.map.flyToBounds(bounds, { ...fitOpts, duration: 0.6 });
    });
  }

  function exitPlacesFocus(opts = {}) {
    if (!isPlacesMapFocused()) return false;
    // Step back from district level to region level on mobile when focusRegion is active
    if (placesMapView.focusDistricts.size > 0 && placesMapView.focusRegion) {
      const reg = placesMapView.focusRegion;
      placesMapView.focusDistricts = new Set();
      placesMapView.userZoomed = false;
      renderFixedPlaceMarkers();
      const items = placesMapView.fixedPlaces.filter((p) => placeRegionGroup(p) === reg);
      if (placesMapView.L && placesMapView.map && items.length) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const bounds = placesMapView.L.latLngBounds(items.map((p) => [p.lat, p.lng]));
        const fitOpts = { paddingTopLeft: [34, 68], paddingBottomRight: [34, 78], maxZoom: 12 };
        runPlacesProgrammaticMove(() => {
          if (reduce) placesMapView.map.fitBounds(bounds, fitOpts);
          else placesMapView.map.flyToBounds(bounds, { ...fitOpts, duration: 0.55 });
        });
      }
      if (!opts.fromPop) popAppHistoryLayer('placesFocus');
      return true;
    }
    const hadNear = Boolean(placesMapView.nearIds);
    placesMapView.focusRegion = '';
    placesMapView.focusDistricts = new Set();
    placesMapView.nearIds = null;
    placesMapView.userZoomed = false;
    placesMapView.userLoc = null;
    renderFixedPlaceMarkers();
    if (hadNear) renderFixedPlaceList(placesMapView.fixedPlaces);
    fitPlacesOverview(true);
    if (!opts.fromPop) popAppHistoryLayer('placesFocus');
    return true;
  }

  function focusFixedPlace(id) {
    // Full list opens the overlay detail drawer directly without jumping up to the map.
    openPlaceDetail(id);
  }

  function locateNearbyPlaces() {
    if (!navigator.geolocation) {
      showToast('呢部機用唔到定位');
      return;
    }
    const btn = document.getElementById('placesLocateBtn');
    btn?.classList.add('is-busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btn?.classList.remove('is-busy');
        if (state.view !== 'places' || !placesMapView.map || !placesMapView.L) return;
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (lat < 22.1 || lat > 22.6 || lng < 113.8 || lng > 114.5) {
          showToast('你而家唔喺香港範圍，顯示返全港地圖');
          return;
        }
        const rankedFixed = placesMapView.fixedPlaces
          .map((p) => ({ p, km: distanceKm(lat, lng, p.lat, p.lng) }))
          .sort((a, b) => a.km - b.km);
        const nearFixed = rankedFixed.filter((r) => r.km <= 4.5);
        const showNear = nearFixed.length ? nearFixed : rankedFixed.slice(0, 4);
        if (!isPlacesMapFocused()) pushAppHistory('placesFocus');
        placesMapView.userLoc = { lat, lng };
        placesMapView.focusRegion = '';
        placesMapView.focusDistricts = new Set();
        placesMapView.userZoomed = false;
        placesMapView.nearIds = new Set(showNear.map((r) => r.p.id));
        placesMapView.focusLabel = `你附近｜${showNear.length} 個好去處`;
        renderFixedPlaceMarkers();
        renderFixedPlaceList(showNear.map((r) => r.p));
        revealPlacesMapBox();
        const bounds = placesMapView.L.latLngBounds([[lat, lng], ...showNear.map((r) => [r.p.lat, r.p.lng])]);
        runPlacesProgrammaticMove(() => {
          const fitOpts = { paddingTopLeft: [36, 72], paddingBottomRight: [36, 78], maxZoom: 15 };
          if (prefersReducedMotion()) placesMapView.map.fitBounds(bounds, fitOpts);
          else placesMapView.map.flyToBounds(bounds, { ...fitOpts, duration: 0.6 });
        });
        showToast(`已定位，附近有 ${showNear.length} 個公園／好去處`);
      },
      (err) => {
        btn?.classList.remove('is-busy');
        showToast(err && err.code === 1 ? '未開定位權限，未能搵附近好去處' : '暫時攞唔到定位');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }

  async function renderPlacesView() {
    if (!(await loadFixedPlaces())) {
      const box = document.getElementById('placesMapList');
      if (box) box.innerHTML = '<div class="empty-state"><p class="empty-title">好去處資料暫時載入唔到</p><button type="button" class="btn btn-sm" data-retry-places>再試一次</button></div>';
      return;
    }
    document.querySelectorAll('[data-place-cat]').forEach((b) => {
      const active = b.dataset.placeCat === state.placeCat;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('[data-place-cat-toggle]').forEach((b) => {
      const active = state.placeCat === b.dataset.placeCatToggle;
      const dimmed = state.placeCat !== 'all' && !active;
      b.classList.toggle('is-active', active);
      b.classList.toggle('is-dimmed', dimmed);
      b.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('[data-place-trait]').forEach((b) => {
      const active = state.placeTraits.has(b.dataset.placeTrait);
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    updatePlacesToolbarCounts();

    const fixedPlaces = getFilteredFixedPlaces();
    const clusters = groupFixedPlacesByDistrict(fixedPlaces);
    placesMapView.fixedPlaces = fixedPlaces;
    placesMapView.clusters = clusters;

    if (placesMapView.focusDistricts.size) {
      const live = new Set(clusters.map((c) => c.key));
      const kept = [...placesMapView.focusDistricts].filter((k) => live.has(k));
      if (!kept.length) {
        clearPlacesFocus();
      } else {
        placesMapView.focusDistricts = new Set(kept);
      }
    } else if (placesMapView.focusRegion) {
      const hasRegion = fixedPlaces.some((p) => placeRegionGroup(p) === placesMapView.focusRegion);
      if (!hasRegion) clearPlacesFocus();
    }

    // Full list below always reflects all filtered places cleanly (independent of map zoom).
    renderFixedPlaceList(placesMapView.nearIds ? placesInFocus() : fixedPlaces);

    const statusEl = document.getElementById('placesMapStatus');
    let L;
    try {
      L = await loadLeaflet();
    } catch (_) {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = '地圖載入唔到，請檢查網絡後再試；右邊清單仍然可用。';
      }
      return;
    }
    if (statusEl) statusEl.hidden = true;
    if (state.view !== 'places') return;

    const canvas = document.getElementById('placesMapCanvas');
    if (!canvas) return;
    if (!placesMapView.map) {
      placesMapView.map = L.map(canvas, { zoomControl: true, scrollWheelZoom: true }).setView([22.35, 114.12], 11);
      placesMapView.layer = L.layerGroup().addTo(placesMapView.map);
      const LocateControl = L.Control.extend({
        options: { position: 'topleft' },
        onAdd() {
          const box = L.DomUtil.create('div', 'leaflet-bar map-locate');
          box.innerHTML = `<a href="#" role="button" id="placesLocateBtn" title="搵我附近好去處" aria-label="搵我附近好去處"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg></a>`;
          L.DomEvent.disableClickPropagation(box);
          L.DomEvent.on(box.querySelector('a'), 'click', (e) => {
            L.DomEvent.preventDefault(e);
            locateNearbyPlaces();
          });
          return box;
        }
      });
      new LocateControl().addTo(placesMapView.map);
      // Re-cluster smoothly AND push Back-button focus state when user manually pinches / taps + past overview zoom
      placesMapView.map.on('zoomend', () => {
        if (state.view !== 'places' || !placesMapView.map) return;
        const z = placesMapView.map.getZoom();
        if (!placesMapView.programmaticMove) {
          const baseZ = placesMapView.overviewZoom || 11;
          if (z > baseZ && !isPlacesMapFocused()) {
            placesMapView.userZoomed = true;
            pushAppHistory('placesFocus');
            updatePlacesFocusBar();
          } else if (z <= baseZ && placesMapView.userZoomed && !placesMapView.focusRegion && !placesMapView.focusDistricts.size && !placesMapView.nearIds) {
            placesMapView.userZoomed = false;
            popAppHistoryLayer('placesFocus');
            updatePlacesFocusBar();
          }
        }
        const isNarrow = window.matchMedia('(max-width: 768px)').matches;
        const nextMode = placesRenderMode(z, isNarrow);
        if (nextMode !== placesMapView.renderMode) renderFixedPlaceMarkers();
      });
    }
    if (!placesMapView.tiles) {
      let tileErrCount = 0;
      const primary = L.tileLayer(MAP_PRIMARY_TILES, {
        attribution: MAP_PRIMARY_ATTR,
        maxZoom: 19,
        minZoom: 10
      });
      primary.on('tileload', () => { tileErrCount = 0; });
      primary.on('tileerror', () => {
        tileErrCount += 1;
        if (tileErrCount >= 3 && !placesMapView.tileFallbackUsed && placesMapView.map) {
          placesMapView.tileFallbackUsed = true;
          placesMapView.tiles.clearLayers();
          L.tileLayer(MAP_FALLBACK_TILES, { attribution: MAP_FALLBACK_ATTR, maxZoom: 19, minZoom: 10 }).addTo(placesMapView.tiles);
        }
      });
      placesMapView.tiles = L.layerGroup([primary]).addTo(placesMapView.map);
      placesMapView.map.setMaxBounds([[22.1, 113.8], [22.6, 114.5]]);
    }
    canvas.classList.toggle('is-dark', document.documentElement.dataset.theme === 'dark');
    placesMapView.map.invalidateSize();
    placesMapView.L = L;
    renderFixedPlaceMarkers();
    const fitKey = `places|${state.placeCat}|${state.placeDistrict}|${[...state.placeTraits].sort().join(',')}|${state.placeSearch}|${fixedPlaces.length}`;
    if (fitKey !== placesMapView.fitKey && fixedPlaces.length) {
      placesMapView.fitKey = fitKey;
      if (!isPlacesMapFocused()) fitPlacesOverview(false);
    }
  }

  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (mapView.promise) return mapView.promise;
    mapView.promise = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET_CSS;
      css.integrity = 'sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw==';
      css.crossOrigin = 'anonymous';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = LEAFLET_JS;
      js.integrity = 'sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g==';
      js.crossOrigin = 'anonymous';
      js.onload = () => resolve(window.L);
      js.onerror = () => {
        mapView.promise = null;
        reject(new Error('leaflet'));
      };
      document.head.appendChild(js);
    });
    return mapView.promise;
  }

  function getMapScopeDates() {
    const today = getTodayIso();
    if (state.mapScope === 'today') return [today];
    if (state.mapScope === 'weekend') {
      const wk = getCurrentWeekend();
      return [wk.sat, wk.sun].filter((d) => d >= today);
    }
    return Array.from({ length: 14 }, (_, i) => addDays(today, i));
  }

  // Where an event stands inside the chosen days: limited dates, a special session, or just open.
  function getMapEntry(ev, dates) {
    const limitedDates = [];
    const sessions = [];
    let open = false;
    for (const d of dates) {
      if (ev.scheduleType === 'dated') {
        if ((ev.dates || []).includes(d)) limitedDates.push(d);
      } else if (ev.scheduleType === 'ongoing') {
        const sp = (ev.specialDates || []).find((s) => s.date === d);
        if (sp) sessions.push(sp);
        if (sp || isOngoingOpenOnDate(ev, d)) open = true;
      }
    }
    if (limitedDates.length) return { ev, kind: 'limited', dates: limitedDates, note: '' };
    if (sessions.length) return { ev, kind: 'session', dates: sessions.map((s) => s.date), note: sessions[0].note };
    if (open) return { ev, kind: 'ongoing', dates: [], note: '' };
    return null;
  }

  function mapEntryWhen(entry) {
    if (entry.kind === 'ongoing') {
      return entry.ev.ongoingRange ? `長駐至 ${formatShortDate(entry.ev.ongoingRange.end)}` : '長駐';
    }
    const days = entry.dates.map((d) => `${formatShortDate(d)}（${WEEKDAYS_ZH[parseIso(d).getDay()].replace('星期', '')}）`).join('、');
    if (entry.kind === 'session') return `${days}${entry.note ? `｜${entry.note}` : ''}`;
    const all = entry.ev.dates || [];
    return all.length <= 1 ? `${days}｜只此一日` : days;
  }

  function groupMapPlaces(entries) {
    const places = new Map();
    for (const entry of entries) {
      const key = `${entry.ev.lat.toFixed(3)},${entry.ev.lng.toFixed(3)}`;
      if (!places.has(key)) places.set(key, { key, lat: entry.ev.lat, lng: entry.ev.lng, entries: [] });
      places.get(key).entries.push(entry);
    }
    for (const place of places.values()) {
      place.entries.sort((a, b) => MAP_KIND_ORDER[a.kind] - MAP_KIND_ORDER[b.kind] || (a.dates[0] || '').localeCompare(b.dates[0] || ''));
      place.kind = place.entries[0].kind;
      place.firstDate = place.entries
        .filter((e) => e.kind === place.kind)
        .flatMap((e) => e.dates)
        .sort()[0];
    }
    return [...places.values()];
  }

  function renderMapPopup(place) {
    const first = place.entries[0].ev;
    // Many events only have district-level coordinates, so one pin can cover several venues.
    const venues = new Set(place.entries.map((e) => e.ev.location || e.ev.district));
    const placeHeading = venues.size > 1 ? `${first.district || '呢區'}一帶｜${place.entries.length} 個活動` : first.location || first.district || '';
    const rows = place.entries
      .map((entry) => {
        const label = entry.kind === 'limited' ? '限定' : entry.kind === 'session' ? '特別場次' : '長駐';
        return `
          <div class="map-pop-item is-${entry.kind}">
            ${renderEventPhoto(entry.ev, 'map-pop-thumb') || renderThumbPlaceholder(entry.ev, 'map-pop-thumb')}
            <div class="map-pop-copy">
              <span class="ev-kind-row"><span class="ev-kind">${label}</span></span>
              <button type="button" class="map-pop-title" data-open-event="${esc(entry.ev.id)}">${esc(entry.ev.title)}</button>
              <span class="map-pop-when">${esc(mapEntryWhen(entry))}</span>
            </div>
          </div>
        `;
      })
      .join('');
    return `
      <div class="map-pop">
        <div class="map-pop-place">${esc(placeHeading)}</div>
        ${rows}
        <a class="btn btn-sm btn-quiet map-pop-nav" href="${esc(googleMapsUrl(first))}" target="_blank" rel="noopener noreferrer">${ICONS.nav}<span>路線導航</span></a>
      </div>
    `;
  }

  function renderMapList(entries, placeKeyOf) {
    const listEl = document.getElementById('mapList');
    const countEl = document.getElementById('mapListCount');
    const titleEl = document.getElementById('mapListTitle');
    if (titleEl) titleEl.textContent = '地圖上嘅活動';
    if (!listEl) return;
    const rows = entries
      .filter((e) => e.kind !== 'ongoing')
      .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || MAP_KIND_ORDER[a.kind] - MAP_KIND_ORDER[b.kind]);
    const ongoingRows = entries
      .filter((e) => e.kind === 'ongoing')
      .sort(
        (a, b) =>
          Number(isNewEvent(b.ev)) - Number(isNewEvent(a.ev)) ||
          (a.ev.ongoingRange?.end || '9999').localeCompare(b.ev.ongoingRange?.end || '9999')
      );
    const limitedCount = rows.filter((e) => e.kind === 'limited').length;
    if (countEl) countEl.textContent = `限定 ${limitedCount}｜場次 ${rows.length - limitedCount}｜長駐 ${ongoingRows.length}`;
    const ongoingHtml = ongoingRows.length
      ? `<div class="map-list-group">長駐展覽・${ongoingRows.length} 項</div>` +
        ongoingRows
          .map((entry) => {
            const end = entry.ev.ongoingRange?.end;
            return `
          <button type="button" class="map-list-row is-ongoing" data-map-focus="${esc(placeKeyOf(entry))}">
            <span class="map-list-date"><span>長駐</span><span>${end ? `至${formatShortDate(end)}` : ''}</span></span>
            <span class="map-list-copy">
              ${isNewEvent(entry.ev) ? `<span class="ev-kind-row">${NEW_TAG}</span>` : ''}
              <span class="map-list-name">${esc(entry.ev.title)}</span>
              <span class="map-list-where">${esc(entry.ev.district || entry.ev.location || '')}</span>
            </span>
            ${renderEventPhoto(entry.ev, 'map-list-thumb') || renderThumbPlaceholder(entry.ev, 'map-list-thumb')}
          </button>`;
          })
          .join('')
      : '';
    if (!rows.length && ongoingRows.length) {
      listEl.innerHTML = `<div class="map-list-group">呢段日子冇限定活動</div>${ongoingHtml}`;
      return;
    }
    if (!rows.length) {
      const hasFilter = state.filter !== 'all' || Boolean(state.search.trim()) || state.mapLimitedOnly;
      listEl.innerHTML = `<div class="empty-state"><p class="empty-title">呢段日子冇限定活動</p><p>${hasFilter ? '目前正套用篩選或搜尋條件，重設後可睇齊全部活動。' : '可以揀「未來 14 日」或者睇地圖上嘅長駐展覽。'}</p>${hasFilter ? '<button type="button" class="btn btn-sm btn-reset-filter" data-reset-filters>重設篩選睇全部</button>' : ''}</div>`;
      return;
    }
    listEl.innerHTML = rows
      .map((entry) => {
        const d = entry.dates[0];
        return `
          <button type="button" class="map-list-row is-${entry.kind}" data-map-focus="${esc(placeKeyOf(entry))}">
            <span class="map-list-date"><span>${formatShortDate(d)}</span><span>${WEEKDAYS_ZH[parseIso(d).getDay()].replace('星期', '週')}</span></span>
            <span class="map-list-copy">
              <span class="ev-kind-row"><span class="ev-kind">${entry.kind === 'limited' ? '限定' : '特別場次'}</span>${isNewEvent(entry.ev) ? NEW_TAG : ''}${entry.dates.length > 1 ? `<span class="ev-scarcity">共 ${entry.dates.length} 日</span>` : ''}</span>
              <span class="map-list-name">${esc(entry.ev.title)}</span>
              <span class="map-list-where">${esc(entry.ev.district || entry.ev.location || '')}${entry.note ? `｜${esc(entry.note)}` : ''}</span>
            </span>
            ${renderEventPhoto(entry.ev, 'map-list-thumb') || renderThumbPlaceholder(entry.ev, 'map-list-thumb')}
          </button>
        `;
      })
      .join('') + ongoingHtml;
  }

  async function renderMapView(filteredEvents) {
    document.querySelectorAll('[data-map-scope]').forEach((btn) => {
      const active = btn.dataset.mapScope === state.mapScope;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const onlyBtn = document.getElementById('mapLimitedOnly');
    if (onlyBtn) {
      onlyBtn.classList.toggle('is-active', state.mapLimitedOnly);
      onlyBtn.setAttribute('aria-pressed', String(state.mapLimitedOnly));
    }

    const placeKeyOf = (entry) => `${entry.ev.lat.toFixed(3)},${entry.ev.lng.toFixed(3)}`;
    const dates = getMapScopeDates();
    const entries = filteredEvents
      .filter((ev) => Number.isFinite(ev.lat) && Number.isFinite(ev.lng))
      .map((ev) => getMapEntry(ev, dates))
      .filter((entry) => entry && (!state.mapLimitedOnly || entry.kind !== 'ongoing'));
    const places = groupMapPlaces(entries);
    renderMapList(entries, placeKeyOf);

    const statusEl = document.getElementById('mapStatus');
    let L;
    try {
      L = await loadLeaflet();
    } catch (_) {
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.textContent = '地圖載入唔到，請檢查網絡後再試；右邊清單仍然可用。';
      }
      return;
    }
    if (statusEl) statusEl.hidden = true;
    if (state.view !== 'map') return;

    const canvas = document.getElementById('mapCanvas');
    if (!mapView.map) {
      mapView.map = L.map(canvas, { zoomControl: true, scrollWheelZoom: true }).setView([22.35, 114.12], 11);
      mapView.layer = L.layerGroup().addTo(mapView.map);
      const LocateControl = L.Control.extend({
        options: { position: 'topleft' },
        onAdd() {
          const box = L.DomUtil.create('div', 'leaflet-bar map-locate');
          box.innerHTML = `<a href="#" role="button" id="mapLocateBtn" title="搵我附近" aria-label="搵我附近"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg></a>`;
          L.DomEvent.disableClickPropagation(box);
          L.DomEvent.on(box.querySelector('a'), 'click', (e) => {
            L.DomEvent.preventDefault(e);
            locateNearby();
          });
          return box;
        }
      });
      new LocateControl().addTo(mapView.map);
      // Same Back-button rule as the Parks map: pinched in past the overview = one step to undo.
      mapView.map.on('zoomend', () => {
        if (state.view !== 'map') return;
        const z = mapView.map.getZoom();
        if (z > mapView.overviewZoom && !isMapFocused()) {
          mapView.userZoomed = true;
          mapView.focusLabel = '已放大檢視';
          pushAppHistory('mapFocus');
          updateMapFocusBar();
        } else if (z <= mapView.overviewZoom && mapView.userZoomed) {
          clearMapUserZoom();
        }
      });
    }
    if (!mapView.tiles) {
      let tileErrCount = 0;
      const primary = L.tileLayer(MAP_PRIMARY_TILES, {
        attribution: MAP_PRIMARY_ATTR,
        maxZoom: 19,
        minZoom: 10
      });
      primary.on('tileload', () => { tileErrCount = 0; });
      primary.on('tileerror', () => {
        tileErrCount += 1;
        if (tileErrCount >= 3 && !mapView.tileFallbackUsed && mapView.map) {
          mapView.tileFallbackUsed = true;
          mapView.tiles.clearLayers();
          L.tileLayer(MAP_FALLBACK_TILES, { attribution: MAP_FALLBACK_ATTR, maxZoom: 19, minZoom: 10 }).addTo(mapView.tiles);
        }
      });
      mapView.tiles = L.layerGroup([primary]).addTo(mapView.map);
      mapView.map.setMaxBounds([[22.1, 113.8], [22.6, 114.5]]);
    }
    canvas.classList.toggle('is-dark', document.documentElement.dataset.theme === 'dark');
    mapView.map.invalidateSize();

    mapView.L = L;
    mapView.places = places;
    // Districts that no longer have events (range or filter changed) drop out of the zoomed view.
    if (mapView.focusKeys.size) {
      const live = new Set(places.map((p) => p.key));
      const kept = [...mapView.focusKeys].filter((k) => live.has(k));
      if (!kept.length && !mapView.userLoc) {
        mapView.focusKeys = new Set();
        popAppHistoryLayer('mapFocus');
      } else {
        mapView.focusKeys = new Set(kept);
        if (mapView.userLoc) mapView.focusLabel = `你附近｜${countFocusedEvents()} 個活動`;
      }
    }
    renderMapMarkers();

    const fitKey = `events|${state.mapScope}|${state.mapLimitedOnly}|${state.filter}|${state.district}|${state.search || ''}|${places.length}`;
    if (fitKey !== mapView.fitKey && places.length) {
      mapView.fitKey = fitKey;
      clearMapUserZoom();
      if (!isMapFocused()) fitMapOverview(false);
    }
  }

  function clearMapUserZoom() {
    if (!mapView.userZoomed) return;
    mapView.userZoomed = false;
    mapView.focusLabel = '';
    popAppHistoryLayer('mapFocus');
    updateMapFocusBar();
  }

  function isMapFocused() {
    return mapView.focusKeys.size > 0 || Boolean(mapView.userLoc) || mapView.userZoomed;
  }

  function countFocusedEvents() {
    return mapView.places.filter((p) => mapView.focusKeys.has(p.key)).reduce((n, p) => n + p.entries.length, 0);
  }

  function mapPinHtml(kind, label, count, name) {
    return `<span class="map-pin is-${kind}">${label}${count > 1 ? `<span class="map-pin-count">${count}</span>` : ''}${name ? `<span class="map-pin-name">${esc(name)}</span>` : ''}</span>`;
  }

  function mapPopupOptions() {
    const canvas = document.getElementById('mapCanvas');
    const narrow = window.matchMedia('(max-width: 768px)').matches;
    return {
      maxWidth: narrow ? 250 : 300,
      minWidth: narrow ? 220 : 240,
      maxHeight: narrow ? Math.round((canvas?.clientHeight || 400) * 0.5) : 360,
      autoPanPaddingTopLeft: [16, 56],
      autoPanPaddingBottomRight: [16, 56]
    };
  }

  // Events in one district share a single coordinate, so when a district is opened
  // its events fan out in rings around that point (one pin per event).
  function spreadMapEntries(place) {
    const n = place.entries.length;
    if (n === 1) return [{ entry: place.entries[0], lat: place.lat, lng: place.lng }];
    const out = [];
    const mPerLat = 111320;
    const mPerLng = 111320 * Math.cos((place.lat * Math.PI) / 180);
    let i = 0;
    let ring = 0;
    while (i < n) {
      const perRing = 6 + ring * 6;
      const radius = 120 + ring * 120;
      const take = Math.min(perRing, n - i);
      for (let k = 0; k < take; k += 1) {
        const a = -Math.PI / 2 + (2 * Math.PI * k) / take + ring * 0.4;
        out.push({
          entry: place.entries[i + k],
          lat: place.lat + (Math.sin(a) * radius) / mPerLat,
          // Pins are wide labels, so the ring is stretched sideways to keep them apart.
          lng: place.lng + (Math.cos(a) * radius * 1.9) / mPerLng
        });
      }
      i += take;
      ring += 1;
    }
    return out;
  }

  function renderMapMarkers() {
    const L = mapView.L;
    if (!L || !mapView.map) return;
    mapView.layer.clearLayers();
    mapView.markers.clear();
    const popupOpts = mapPopupOptions();
    for (const place of mapView.places) {
      if (mapView.focusKeys.has(place.key)) {
        for (const spot of spreadMapEntries(place)) {
          const entry = spot.entry;
          const label = entry.kind === 'ongoing' ? '長駐' : formatShortDate(entry.dates[0]);
          const marker = L.marker([spot.lat, spot.lng], {
            icon: L.divIcon({ className: `map-marker is-${entry.kind} is-spread`, html: mapPinHtml(entry.kind, label, 1, entry.ev.title), iconSize: null }),
            title: entry.ev.title,
            zIndexOffset: entry.kind === 'limited' ? 2000 : entry.kind === 'session' ? 1800 : 1600,
            keyboard: true
          });
          marker.bindPopup(renderMapPopup({ ...place, entries: [entry] }), popupOpts);
          marker.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') marker.openPopup(); });
          marker.addTo(mapView.layer);
        }
        continue;
      }
      const count = place.entries.filter((e) => e.kind === place.kind).length;
      const label = place.kind === 'ongoing' ? '長駐' : formatShortDate(place.firstDate);
      const marker = L.marker([place.lat, place.lng], {
        icon: L.divIcon({ className: `map-marker is-${place.kind}`, html: mapPinHtml(place.kind, label, place.entries.length > 1 ? place.entries.length : count), iconSize: null }),
        title: place.entries.map((e) => e.ev.title).join('、'),
        zIndexOffset: place.kind === 'limited' ? 1000 : place.kind === 'session' ? 600 : 300,
        keyboard: true
      });
      if (place.entries.length > 1) {
        marker.on('click', () => enterMapFocus(place.key));
        marker.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') enterMapFocus(place.key); });
      } else {
        marker.bindPopup(renderMapPopup(place), popupOpts);
        marker.on('click', () => enterMapFocus(place.key, { keepPopup: true }));
        marker.on('keypress', (e) => { if (e.originalEvent.key === 'Enter') enterMapFocus(place.key, { keepPopup: true }); });
      }
      marker.addTo(mapView.layer);
      mapView.markers.set(place.key, marker);
    }
    if (mapView.userLoc) {
      L.marker([mapView.userLoc.lat, mapView.userLoc.lng], {
        icon: L.divIcon({ className: 'map-marker is-me', html: '<span class="map-me" aria-hidden="true"></span>', iconSize: null }),
        title: '你而家喺度',
        interactive: false,
        zIndexOffset: 2500
      }).addTo(mapView.layer);
    }
    updateMapFocusBar();
  }

  function fitMapOverview(animate) {
    const L = mapView.L;
    if (!L || !mapView.map || !mapView.places.length) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bounds = L.latLngBounds(mapView.places.map((p) => [p.lat, p.lng]));
    mapView.overviewZoom = Math.min(14, mapView.map.getBoundsZoom(bounds, false, L.point(80, 80)));
    if (animate && !reduce) mapView.map.flyToBounds(bounds, { padding: [40, 40], maxZoom: 14, duration: 0.6 });
    else mapView.map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }

  function updateMapFocusBar() {
    const bar = document.getElementById('mapFocusBar');
    if (!bar) return;
    bar.hidden = !isMapFocused();
    const title = document.getElementById('mapFocusTitle');
    if (title) title.textContent = mapView.focusLabel;
  }

  // Bring the whole map box (with its 全港地圖 button) into view below the sticky top bar.
  function revealMapBox() {
    const wrap = document.querySelector('.map-canvas-wrap');
    if (!wrap) return;
    const topbar = document.querySelector('.topbar')?.offsetHeight || 0;
    const rect = wrap.getBoundingClientRect();
    if (rect.top >= topbar && rect.bottom <= window.innerHeight) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - topbar - 8), behavior: reduce ? 'auto' : 'smooth' });
  }

  function flyToSpots(spots, maxZoom) {
    const L = mapView.L;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bounds = L.latLngBounds(spots);
    const fitOpts = { paddingTopLeft: [32, 72], paddingBottomRight: [32, 48], maxZoom };
    if (reduce) mapView.map.fitBounds(bounds, fitOpts);
    else mapView.map.flyToBounds(bounds, { ...fitOpts, duration: 0.6 });
  }

  // Tap a district pin: zoom into that district and show each event on its own pin.
  // The phone's back button (or 全港地圖) zooms back out to the whole map.
  function enterMapFocus(key, opts = {}) {
    const L = mapView.L;
    const place = mapView.places.find((p) => p.key === key);
    if (!L || !mapView.map || !place) return;
    if (!isMapFocused()) pushAppHistory('mapFocus');
    mapView.focusKeys = new Set([key]);
    mapView.userLoc = null;
    mapView.userZoomed = false;
    const first = place.entries[0].ev;
    mapView.focusLabel = `${first.district || first.location || '呢區'}｜${place.entries.length} 個活動`;
    renderMapMarkers();
    revealMapBox();
    const spots = spreadMapEntries(place);
    if (spots.length > 1) {
      flyToSpots(spots.map((s) => [s.lat, s.lng]), 17);
    } else {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const marker = mapView.markers.get(key);
      if (reduce) mapView.map.setView([place.lat, place.lng], 15);
      else mapView.map.flyTo([place.lat, place.lng], 15, { duration: 0.6 });
      if (marker) {
        if (opts.keepPopup) mapView.map.once('moveend', () => marker.openPopup());
        else marker.openPopup();
      }
    }
  }

  function distanceKm(aLat, aLng, bLat, bLng) {
    const rad = Math.PI / 180;
    const dLat = (bLat - aLat) * rad;
    const dLng = (bLng - aLng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  const NEARBY_KM = 4;

  // GPS button: zoom to where the phone is and open up every event within a few km.
  function locateNearby() {
    if (!navigator.geolocation) {
      showToast('呢部機用唔到定位');
      return;
    }
    const btn = document.getElementById('mapLocateBtn');
    btn?.classList.add('is-busy');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btn?.classList.remove('is-busy');
        if (state.view !== 'map' || !mapView.map) return;
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (lat < 22.1 || lat > 22.6 || lng < 113.8 || lng > 114.5) {
          showToast('你而家唔喺香港範圍，顯示返全港地圖');
          return;
        }
        const ranked = mapView.places
          .map((p) => ({ p, km: distanceKm(lat, lng, p.lat, p.lng) }))
          .sort((a, b) => a.km - b.km);
        let near = ranked.filter((r) => r.km <= NEARBY_KM);
        // Nothing close by: still show the nearest few so the button always finds something.
        if (!near.length) near = ranked.slice(0, 2);
        if (!isMapFocused()) pushAppHistory('mapFocus');
        mapView.userLoc = { lat, lng };
        mapView.userZoomed = false;
        mapView.focusKeys = new Set(near.map((r) => r.p.key));
        const total = countFocusedEvents();
        mapView.focusLabel = total ? `你附近｜${total} 個活動` : '你附近暫時冇活動';
        renderMapMarkers();
        revealMapBox();
        const spots = [[lat, lng]];
        for (const r of near) for (const s of spreadMapEntries(r.p)) spots.push([s.lat, s.lng]);
        flyToSpots(spots, 16);
        if (!ranked.length) showToast('呢個日子範圍冇活動，試下揀「未來 14 日」');
      },
      (err) => {
        btn?.classList.remove('is-busy');
        showToast(err && err.code === 1 ? '請喺瀏覽器設定允許 GO KIDS 使用位置' : '暫時搵唔到你嘅位置，請稍後再試');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function exitMapFocus(opts = {}) {
    if (!isMapFocused()) return false;
    mapView.focusKeys = new Set();
    mapView.userLoc = null;
    mapView.userZoomed = false;
    mapView.focusLabel = '';
    mapView.map?.closePopup();
    renderMapMarkers();
    revealMapBox();
    fitMapOverview(true);
    if (!opts.fromPop) popAppHistoryLayer('mapFocus');
    return true;
  }

  function focusMapPlace(key) {
    if (!mapView.map) return;
    enterMapFocus(key, { keepPopup: true });
  }

  // On the map page the shared search/filter toolbar sits under the map; elsewhere it stays on top.
  function placeToolbar() {
    const toolbar = document.querySelector('section.toolbar:not(.places-toolbar)');
    const slot = document.getElementById('mapToolbarSlot');
    const home = document.getElementById('toolbarHome');
    if (!toolbar || !slot || !home) return;
    const onMap = state.view === 'map';
    // Leaving the map forgets the zoomed-in district; the map reopens on the whole of HK.
    if (!onMap && isMapFocused()) {
      mapView.focusKeys = new Set();
      mapView.userLoc = null;
      mapView.userZoomed = false;
      mapView.fitKey = '';
    }
    if (state.view !== 'places' && isPlacesMapFocused()) {
      clearPlacesFocus();
    }
    if (onMap && toolbar.parentElement !== slot) slot.appendChild(toolbar);
    else if (!onMap && toolbar.parentElement === slot) home.after(toolbar);
    toolbar.classList.toggle('is-in-map', onMap);
    // 收藏 is a personal list, and 公園・好去處 subpage has its own dedicated play-function filters.
    toolbar.hidden = state.view === 'plan' || state.view === 'places';
  }

  // English site: swap each event's text for its English copy (events-en.js). Tags and districts
  // stay Chinese in the data because filters match on them; i18n.js translates them on screen.
  const EN_EVENT_FIELDS = ['title', 'summary', 'location', 'dateText', 'costAge', 'costSummary', 'parking', 'parkingShort'];
  function applyEventLanguage() {
    if (!window.GK_I18N || window.GK_I18N.lang !== 'en' || !state.dataset) return;
    const en = window.__KID_EVENTS_EN__ || {};
    for (const ev of state.dataset.events || []) {
      if (ev._enApplied) continue;
      ev._enApplied = true;
      const t = en[ev.id];
      if (!t) continue;
      for (const k of EN_EVENT_FIELDS) if (t[k]) ev[k] = t[k];
      (ev.specialDates || []).forEach((s, i) => {
        if (t.notes && t.notes[i]) s.note = t.notes[i];
      });
      (ev.links || []).forEach((l, i) => {
        if (t.linkLabels && t.linkLabels[i]) l.label = t.linkLabels[i];
      });
    }
  }

  // --- Mini Month Calendar Picker (merged into #decideDates) ---
  let miniCalMonth = null; // { year, month }

  function renderMiniCal() {
    const grid = document.getElementById('miniCalGrid');
    const label = document.getElementById('miniCalMonthLabel');
    const clearBtn = document.getElementById('miniCalClearBtn');
    if (!grid) return;
    const todayIso = getTodayIso();
    const activeIso = state.dateFilter || state.decideDay || todayIso;
    if (!miniCalMonth) {
      const [y, m] = activeIso.split('-').map(Number);
      miniCalMonth = { year: y, month: m };
    }
    const { year, month } = miniCalMonth;
    if (label) label.textContent = `${year} 年 ${month} 月`;
    if (clearBtn) clearBtn.hidden = !state.dateFilter;

    const firstDay = new Date(year, month - 1, 1);
    const offset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const startDt = new Date(year, month - 1, 1 - offset);
    const baseEvents = getFilteredEventsIgnoringDate().filter((ev) => !state.hiddenIds.has(ev.id));

    const cells = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate() + i);
      const iso = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
      const inMonth = dt.getMonth() + 1 === month;
      const dow = dt.getDay();
      const isWk = dow === 0 || dow === 6;
      const isToday = iso === todayIso;
      const isPast = iso < todayIso;
      const isSelected = iso === activeIso;
      const datedCount = isPast ? 0 : getDayBucket(iso, baseEvents).dated.filter((e) => !e.event.isAlert).length;
      const cls = ['mini-cal-day'];
      if (!inMonth) cls.push('is-out');
      if (isPast) cls.push('is-past');
      if (isWk) cls.push('is-wk');
      if (isToday) cls.push('is-today');
      if (isSelected) cls.push('is-selected');
      cells.push(
        `<button type="button" class="${cls.join(' ')}" data-mini-cal-day="${iso}"${isPast ? ' disabled' : ''} aria-pressed="${isSelected}" aria-label="${esc(`${dt.getMonth() + 1}月${dt.getDate()}日，${datedCount} 項限定活動`)}">` +
          `<span class="mini-cal-num">${dt.getDate()}</span>` +
          (datedCount > 0 ? `<span class="mini-cal-badge"><span class="mini-cal-dot" aria-hidden="true"></span>${datedCount}</span>` : '') +
        `</button>`
      );
    }
    grid.innerHTML = cells.join('');
  }

  function openMiniCal() {
    const backdrop = document.getElementById('miniCalBackdrop');
    if (!backdrop) return;
    const anchor = state.dateFilter || state.decideDay || getTodayIso();
    const [y, m] = anchor.split('-').map(Number);
    miniCalMonth = { year: y, month: m };
    renderMiniCal();
    backdrop.hidden = false;
  }

  function closeMiniCal() {
    const backdrop = document.getElementById('miniCalBackdrop');
    if (!backdrop || backdrop.hidden) return false;
    backdrop.hidden = true;
    return true;
  }

  function renderAll() {
    applyEventLanguage();
    placeToolbar();
    resolveEventAliases();
    updateHiddenChip();
    const filtered = getFilteredEvents();
    renderHeaderAndStats(filtered);
    const listLandingEl = document.getElementById('listLanding');
    if (listLandingEl && state.view !== 'calendar') listLandingEl.hidden = true;
    const decideLandingEl = document.getElementById('decideLanding');
    if (decideLandingEl && state.view !== 'calendar') decideLandingEl.hidden = true;
    if (state.view === 'calendar') {
      renderWeekendTicket(filtered);
    } else if (state.view === 'weekends') {
      renderWeekendView(filtered);
    } else if (state.view === 'directory') {
      if (state.exploreMode === 'list') {
        renderDirectoryView(filtered);
      } else {
        renderCalendarGrid(filtered);
        renderAgendaPane(filtered);
      }
    } else if (state.view === 'plan') {
      renderPlanView();
    } else if (state.view === 'map') {
      renderMapView(filtered);
    } else if (state.view === 'places') {
      renderPlacesView();
    }
    if (state.daySheet) renderDaySheet(filtered);
    if (state.activeEventId || state.activePlaceId) {
      renderDetailDrawer();
    }
    scheduleZeroFilterCheck(filtered);
    writeUrlState();
  }

  // --- Markdown Import Helpers ---
  async function ingestMarkdownFiles(fileObjects) {
    if (!window.KidEventParser) {
      showToast('找不到解析器模組');
      return;
    }
    const mdItems = [];
    for (const f of fileObjects) {
      if (!f.name.toLowerCase().endsWith('.md') && !f.name.toLowerCase().endsWith('.txt')) continue;
      if (/^readme\.md$/i.test(f.name)) continue;
      const text = await f.text();
      const parsed = window.KidEventParser.parseMarkdown(text, f.name);
      if (parsed.events.length > 0) {
        mdItems.push({ name: f.name, lastModified: f.lastModified || 0, parsed });
      }
    }

    if (mdItems.length === 0) {
      showToast('檔案內沒有找到符合格式的 ### 活動條目');
      return;
    }

    mdItems.sort((a, b) => {
      const aMaster = a.name === '活動清單.md' ? 1 : 0;
      const bMaster = b.name === '活動清單.md' ? 1 : 0;
      if (aMaster !== bMaster) return aMaster - bMaster;
      return a.lastModified - b.lastModified;
    });

    const merged = window.KidEventParser.mergeParsedFiles(mdItems.map((m) => m.parsed));
    merged.meta.syncedAt = new Date().toISOString();
    state.dataset = merged;
    state.datasetSource = 'imported';
    try {
      localStorage.setItem(STORAGE_KEYS.importedDataset, JSON.stringify(merged));
    } catch (_) {}

    let pushedCloud = false;
    if (state.user) {
      pushedCloud = await pushDatasetToSupabase(merged);
    }

    renderLoadedFilesList();
    renderAll();
    showToast(
      pushedCloud
        ? `已匯入 ${merged.events.length} 項活動並同步至 Supabase`
        : `已成功匯入 ${mdItems.length} 個檔案，共 ${merged.events.length} 項活動`
    );
  }

  // --- Event Listeners ---
  function bindEvents() {
    // Portrait posters inside 16:9 banner slots switch to contain so text/graphics are never cropped off.
    document.addEventListener('load', (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.classList && img.classList.contains('banner-media-img')) {
        if (img.naturalWidth > 0 && img.naturalHeight > img.naturalWidth * 1.12) {
          img.classList.add('is-poster');
        }
      }
    }, true);

    // Origin picker
    const originSelect = document.getElementById('originSelect');
    const originCustomInput = document.getElementById('originCustomInput');
    if (originSelect) {
      originSelect.addEventListener('change', () => {
        state.originKey = originSelect.value;
        if (originCustomInput) {
          originCustomInput.hidden = state.originKey !== 'custom';
          if (state.originKey === 'custom') originCustomInput.focus();
        }
        saveOriginLocal();
        scheduleCloudSave();
        renderAll();
        showToast(`出發點已切換為「${getActiveOrigin().label}」`);
      });
    }
    if (originCustomInput) {
      originCustomInput.addEventListener('input', () => {
        state.originCustom = originCustomInput.value;
        saveOriginLocal();
        scheduleCloudSave();
        renderAll();
      });
    }

    function switchView(nextView) {
      if (!nextView) return;
      const targetView = (nextView === 'weekends' || nextView === 'directory') ? 'calendar' : nextView;
      const prevView = state.view;
      state.view = targetView;
      if (prevView !== targetView) {
        pushAppHistory('view', { view: targetView });
        trackView(targetView);
        // Every page (including the map) opens unfiltered.
        resetAllFilters({ quiet: true });
        // …and starts at the top, not at the previous page's scroll position.
        window.scrollTo({ top: 0, behavior: 'auto' });
        const viewIdMap = { calendar: 'viewCalendar', plan: 'viewPlan', map: 'viewMap', places: 'viewPlaces' };
        const entering = document.getElementById(viewIdMap[targetView]);
        if (entering && !prefersReducedMotion()) {
          entering.classList.remove('gk-view-enter');
          void entering.offsetWidth;
          entering.classList.add('gk-view-enter');
          entering.addEventListener('animationend', () => entering.classList.remove('gk-view-enter'), { once: true });
        }
        document.querySelectorAll(`[data-view="${targetView}"] svg`).forEach((ico) => playUiMotion(ico, 'tab'));
        return;
      }
      renderAll();
      if (targetView === 'calendar') {
        const reduce = prefersReducedMotion();
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      }
    }

    openEventHook = (id) => openEventDetail(id);
    function openEventDetail(eventId) {
      if (!eventId) return;
      if (detailSession && detailSession.id !== eventId) flushDetailBounce();
      const wasOpen = Boolean(state.activeEventId || state.activePlaceId);
      state.activePlaceId = null;
      state.activeEventId = eventId;
      detailSession = { id: eventId, openedAt: Date.now(), engaged: false };
      if (!wasOpen) pushAppHistory('detail', { eventId });
      trackView('event', eventId);
      renderDetailDrawer();
      writeUrlState();
    }

    // Delegated clicks
    document.addEventListener('click', async (e) => {
      if (detailSession && e.target.closest('#detailDrawer')) {
        if (e.target.closest('a[href], [data-toggle-save], [data-share-event], [data-plan-schedule], #detailAddPlanBtn, #detailExportIcsBtn, [data-review-out], [data-jump-date], [data-open-lightbox]')) {
          detailSession.engaged = true;
        }
      }

      const backHome = e.target.closest('[data-back-home]');
      if (backHome) {
        e.preventDefault();
        flushDetailBounce();
        state.activeEventId = null;
        state.activePlaceId = null;
        state.view = 'calendar';
        renderDetailDrawer();
        const cur = window.history.state;
        if (cur && cur.gokids && !cur.rootGuard) window.history.replaceState({ ...cur, layer: 'view', view: 'calendar' }, '');
        renderAll();
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        return;
      }

      const viewBtn = e.target.closest('[data-view]');
      if (viewBtn) {
        switchView(viewBtn.dataset.view);
        return;
      }

      const jumpViewBtn = e.target.closest('[data-jump-view]');
      if (jumpViewBtn) {
        switchView(jumpViewBtn.dataset.jumpView);
        if (jumpViewBtn.id === 'weekendTicketBtn') {
          const heading = document.getElementById(`weekend-${getCurrentWeekend().sat}`);
          if (heading) {
            heading.focus({ preventScroll: true });
            heading.scrollIntoView({ block: 'start' });
          }
        }
        return;
      }

      if (e.target.closest('#mapFocusBack')) {
        exitMapFocus();
        return;
      }

      if (e.target.closest('#placesFocusBack')) {
        exitPlacesFocus();
        return;
      }

      if (e.target.closest('#placesPassportBar')) {
        if (state.placeTraits.has('visited')) state.placeTraits.delete('visited');
        else {
          state.placeTraits.delete('unvisited');
          state.placeTraits.add('visited');
        }
        if (placesMapView.userZoomed) clearPlacesFocus(); else placesMapView.fitKey = '';
        renderPlacesView();
        writeUrlState();
        return;
      }

      const placesJumpBtn = e.target.closest('[data-places-jump]');
      if (placesJumpBtn) {
        const target = placesJumpBtn.dataset.placesJump;
        document.querySelectorAll('[data-places-jump]').forEach((b) => b.classList.toggle('is-active', b === placesJumpBtn));
        const destEl = document.getElementById(target === 'list' ? 'placesMapListPanel' : 'placesMapCanvas');
        if (destEl) {
          const topbar = document.querySelector('.topbar')?.offsetHeight || 0;
          const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: Math.max(0, destEl.getBoundingClientRect().top + window.scrollY - topbar - 10), behavior: reduce ? 'auto' : 'smooth' });
        }
        return;
      }

      const legendCatBtn = e.target.closest('[data-place-cat-toggle]');
      if (legendCatBtn) {
        const cat = legendCatBtn.dataset.placeCatToggle;
        state.placeCat = state.placeCat === cat ? 'all' : cat;
        if (state.placeCat !== 'all') trackFunnel('place_filter', `cat:${state.placeCat}`);
        clearPlacesFocus();
        renderPlacesView();
        writeUrlState();
        return;
      }

      const placeCatBtn = e.target.closest('[data-place-cat]');
      if (placeCatBtn) {
        state.placeCat = placeCatBtn.dataset.placeCat || 'all';
        if (state.placeCat !== 'all') trackFunnel('place_filter', `cat:${state.placeCat}`);
        clearPlacesFocus();
        renderPlacesView();
        writeUrlState();
        return;
      }

      const placeTraitBtn = e.target.closest('[data-place-trait]');
      if (placeTraitBtn) {
        const tr = placeTraitBtn.dataset.placeTrait;
        if (state.placeTraits.has(tr)) state.placeTraits.delete(tr);
        else {
          if (tr === 'visited') state.placeTraits.delete('unvisited');
          if (tr === 'unvisited') state.placeTraits.delete('visited');
          state.placeTraits.add(tr);
          trackFunnel('place_filter', `trait:${tr}`);
        }
        if (placesMapView.userZoomed) clearPlacesFocus(); else placesMapView.fitKey = '';
        renderPlacesView();
        writeUrlState();
        return;
      }

      if (e.target.closest('[data-retry-places]')) {
        state.placesLoadFailed = false;
        if (state.view === 'plan') renderPlanView(); else renderPlacesView();
        return;
      }

      if (e.target.closest('[data-reset-place-filters]')) {
        state.placeCat = 'all';
        state.placeDistrict = 'all';
        state.placeTraits.clear();
        state.placeSearch = '';
        const inp = document.getElementById('placeSearchInput');
        if (inp) inp.value = '';
        clearPlacesFocus();
        renderPlacesView();
        writeUrlState();
        return;
      }

      const mascotHit = e.target.closest('.brand-logo-img, .featured-mascot, .section-mascot, .map-head-mascot, .empty-mascot');
      if (mascotHit) {
        playUiMotion(mascotHit, 'mascot');
      }

      const placeWantBtn = e.target.closest('[data-toggle-place-want]');
      if (placeWantBtn) {
        e.stopPropagation();
        const pid = placeWantBtn.dataset.togglePlaceWant;
        const inDrawer = Boolean(placeWantBtn.closest('#detailDrawer'));
        togglePlaceWanted(pid).then((status) => {
          if (status === 'gated' || status === 'noop') return;
          syncPlaceVisitInDrawer(pid, false);
          refreshPlaceMarks();
          const sel = `[data-toggle-place-want="${cssEsc(pid)}"]`;
          if (status === 'added') {
            triggerNavBadgeBump('plan');
            document.querySelectorAll(`${sel} svg`).forEach((icon) => playUiMotion(icon, 'heart'));
          }
          const scopeSel = inDrawer ? `#detailContent ${sel}` : (state.view === 'plan' ? `#viewPlan ${sel}` : `#placesMapList ${sel}`);
          (document.querySelector(scopeSel) || document.querySelector(sel))?.focus({ preventScroll: true });
        });
        return;
      }

      const placeStampBtn = e.target.closest('[data-toggle-place-visit]');
      if (placeStampBtn && !e.target.closest('.leaflet-popup')) {
        e.stopPropagation();
        const pid = placeStampBtn.dataset.togglePlaceVisit;
        const inDrawer = Boolean(placeStampBtn.closest('#detailDrawer'));
        const res = togglePlaceVisit(pid);
        syncPlaceVisitInDrawer(pid, Boolean(res));
        refreshPlaceMarks();
        const sel = `[data-toggle-place-visit="${cssEsc(pid)}"]`;
        if (res) {
          document.querySelectorAll(sel).forEach((btn) => playUiMotion(btn, 'stamp'));
          playUiMotion(document.getElementById('passportCount'), 'bump');
        }
        const scopeSel = inDrawer ? `#detailContent ${sel}` : (state.view === 'plan' ? `#viewPlan ${sel}` : `#placesMapList ${sel}`);
        (document.querySelector(scopeSel) || document.querySelector(sel))?.focus({ preventScroll: true });
        return;
      }

      const placeRateBtn = e.target.closest('[data-rate-place]');
      if (placeRateBtn && !e.target.closest('.leaflet-popup')) {
        e.stopPropagation();
        const pid = placeRateBtn.dataset.ratePlace;
        const starVal = Number(placeRateBtn.dataset.rateVal);
        const inDrawer = Boolean(placeRateBtn.closest('#detailDrawer'));
        setPlaceRating(pid, starVal);
        syncPlaceVisitInDrawer(pid, false);
        refreshPlaceMarks();
        const sel = `[data-rate-place="${cssEsc(pid)}"][data-rate-val="${starVal}"]`;
        document.querySelectorAll(sel).forEach((btn) => playUiMotion(btn, 'star'));
        const scopeSel = inDrawer ? `#detailContent ${sel}` : (state.view === 'plan' ? `#viewPlan ${sel}` : `#placesMapList ${sel}`);
        (document.querySelector(scopeSel) || document.querySelector(sel))?.focus({ preventScroll: true });
        return;
      }

      const placeFocusBtn = e.target.closest('[data-place-focus]');
      if (placeFocusBtn) {
        focusFixedPlace(placeFocusBtn.dataset.placeFocus);
        return;
      }

      const mapScopeBtn = e.target.closest('[data-map-scope]');
      if (mapScopeBtn) {
        state.mapScope = mapScopeBtn.dataset.mapScope;
        renderAll();
        return;
      }

      if (e.target.closest('#mapLimitedOnly')) {
        state.mapLimitedOnly = !state.mapLimitedOnly;
        renderAll();
        return;
      }

      const mapFocusBtn = e.target.closest('[data-map-focus]');
      if (mapFocusBtn) {
        focusMapPlace(mapFocusBtn.dataset.mapFocus);
        return;
      }

      const dayFilterBtn = e.target.closest('[data-day-filter]');
      if (dayFilterBtn) {
        toggleFilterValue(dayFilterBtn.dataset.dayFilter);
        renderAll();
        return;
      }

      const kindBtn = e.target.closest('[data-kind-filter]');
      if (kindBtn) {
        const nextKind = kindBtn.dataset.kindFilter;
        state.kindFilter = state.kindFilter === nextKind ? 'all' : nextKind;
        if (state.kindFilter !== 'all') trackUxOnce('filter_use', `kind:${state.kindFilter}`);
        renderAll();
        return;
      }

      const exploreModeBtn = e.target.closest('[data-explore-mode]');
      if (exploreModeBtn) {
        const nextMode = exploreModeBtn.dataset.exploreMode;
        if (nextMode === 'calendar' || nextMode === 'list') {
          state.exploreMode = nextMode;
          renderAll();
        }
        return;
      }

      if (e.target.closest('#dateFilterClear')) {
        e.preventDefault();
        e.stopPropagation();
        state.dateFilter = '';
        const dateInp = document.getElementById('dateFilterInput');
        if (dateInp) dateInp.value = '';
        renderAll();
        return;
      }

      const railBtn = e.target.closest('[data-rail-scroll]');
      if (railBtn) {
        const rail = document.getElementById(railBtn.dataset.railScroll);
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (rail) rail.scrollBy({ left: Number(railBtn.dataset.railDir) * Math.max(280, rail.clientWidth * 0.8), behavior: reduce ? 'auto' : 'smooth' });
        return;
      }

      const rainBtn = e.target.closest('[data-weather-indoor]');
      if (rainBtn) {
        toggleFilterValue('indoor');
        state.showOngoingInAgenda = null;
        trackFunnel('decide', 'weather_indoor');
        renderAll();
        return;
      }

      if (e.target.closest('[data-open-mini-cal]')) {
        openMiniCal();
        return;
      }

      if (e.target.closest('[data-clear-date-filter]') || e.target.closest('#miniCalClearBtn')) {
        state.dateFilter = '';
        state.decideDay = '';
        closeMiniCal();
        renderAll();
        return;
      }

      if (e.target.closest('#miniCalCloseBtn') || e.target.id === 'miniCalBackdrop') {
        closeMiniCal();
        return;
      }

      if (e.target.closest('#miniCalPrevBtn')) {
        if (!miniCalMonth) {
          const [y, m] = getTodayIso().split('-').map(Number);
          miniCalMonth = { year: y, month: m };
        }
        miniCalMonth.month -= 1;
        if (miniCalMonth.month < 1) { miniCalMonth.month = 12; miniCalMonth.year -= 1; }
        renderMiniCal();
        return;
      }

      if (e.target.closest('#miniCalNextBtn')) {
        if (!miniCalMonth) {
          const [y, m] = getTodayIso().split('-').map(Number);
          miniCalMonth = { year: y, month: m };
        }
        miniCalMonth.month += 1;
        if (miniCalMonth.month > 12) { miniCalMonth.month = 1; miniCalMonth.year += 1; }
        renderMiniCal();
        return;
      }

      if (e.target.closest('#miniCalTodayBtn')) {
        const today = getTodayIso();
        state.dateFilter = '';
        state.decideDay = today;
        state.selectedDate = today;
        closeMiniCal();
        renderAll();
        return;
      }

      const miniCalDayBtn = e.target.closest('[data-mini-cal-day]');
      if (miniCalDayBtn) {
        const iso = miniCalDayBtn.dataset.miniCalDay;
        if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
          const quickDays = getDecideDays();
          state.dateFilter = quickDays.includes(iso) ? '' : iso;
          state.decideDay = iso;
          state.selectedDate = iso;
          closeMiniCal();
          trackFunnel('decide', 'calendar_pick');
          renderAll();
          const railEl = document.getElementById('decideRail');
          if (railEl) railEl.scrollTo({ left: 0, behavior: 'auto' });
        }
        return;
      }

      const decideDayBtn = e.target.closest('[data-decide-day]');
      if (decideDayBtn) {
        const iso = decideDayBtn.dataset.decideDay;
        if (state.decideDay !== iso || state.dateFilter) {
          state.dateFilter = '';
          state.decideDay = iso;
          trackFunnel('decide', 'day_filter');
          renderAll();
          const railEl = document.getElementById('decideRail');
          if (railEl) railEl.scrollTo({ left: 0, behavior: 'auto' });
        }
        return;
      }

      const decideFilter = e.target.closest('[data-decide-filter]');
      if (decideFilter) {
        toggleFilterValue(decideFilter.dataset.decideFilter);
        state.showOngoingInAgenda = null;
        trackFunnel('decide', decideFilter.dataset.decideFilter);
        renderAll();
        return;
      }
      const decideAge = e.target.closest('[data-decide-age]');
      if (decideAge) {
        state.ageStage = state.ageStage === decideAge.dataset.decideAge ? 'all' : decideAge.dataset.decideAge;
        state.showOngoingInAgenda = null;
        trackFunnel('decide', 'age');
        renderAll();
        if (state.user) saveMemberAgeStage(state.ageStage);
        return;
      }
      if (e.target.closest('[data-decide-reset]')) {
        state.filter = 'all';
        state.kindFilter = 'all';
        state.dateFilter = '';
        state.district = 'all';
        state.ageStage = 'all';
        state.decideDay = '';
        state.search = '';
        state.showOngoingInAgenda = null;
        const dateInp = document.getElementById('dateFilterInput');
        if (dateInp) dateInp.value = '';
        const searchInp = document.getElementById('searchInput');
        if (searchInp) searchInp.value = '';
        renderAll();
        return;
      }

      const priceBtn = e.target.closest('#priceFilter [data-price-filter]');
      if (priceBtn) {
        setPriceFilter(priceBtn.dataset.priceFilter);
        if (priceBtn.dataset.priceFilter && priceBtn.dataset.priceFilter !== 'all') {
          trackUxOnce('filter_use', `price:${priceBtn.dataset.priceFilter}`);
        }
        state.showOngoingInAgenda = null;
        renderAll();
        return;
      }

      const filterChip = e.target.closest('#filterStrip .chip[data-filter]');
      if (filterChip) {
        if (filterChip.dataset.filter === 'hidden' && !(await ensureSignedInUser())) {
          openAuthModal('hide');
          return;
        }
        if (filterChip.dataset.filter === 'all') {
          clearTopicFilters();
        } else {
          const val = filterChip.dataset.filter;
          const wasOn = getFilterList().includes(val);
          toggleFilterValue(val);
          if (!wasOn) trackUxOnce('filter_use', `chip:${val}`);
        }
        state.showOngoingInAgenda = null;
        renderAll();
        return;
      }

      const openEvBtn = e.target.closest('[data-open-event]');
      if (openEvBtn) {
        openEventDetail(openEvBtn.dataset.openEvent);
        return;
      }

      const calModeBtn = e.target.closest('[data-cal-mode]');
      if (calModeBtn) {
        state.calMode = calModeBtn.dataset.calMode;
        renderAll();
        return;
      }

      const travelBtn = e.target.closest('[data-travel-mode]');
      if (travelBtn) {
        state.travelMode = travelBtn.dataset.travelMode;
        saveOriginLocal();
        renderAll();
        showToast(state.travelMode === 'driving' ? '已切換為揸車模式（顯示泊車資訊）' : '已切換為搭車模式（公共交通路線）');
        return;
      }

      if (e.target.closest('#shareSiteBtn')) {
        const shareUrl = window.location.protocol.startsWith('http')
          ? `${window.location.origin}${window.location.pathname}`
          : 'https://gokids-hk.com/';
        if (navigator.share) {
          try {
            await navigator.share({
              title: 'GO KIDS HK：香港親子週末活動日曆',
              text: '全港親子週末好去處日曆，支援自選出發點、搭車／駕車路線同活動詳情',
              url: shareUrl
            });
            return;
          } catch (_) {}
        }
        try {
          await navigator.clipboard.writeText(shareUrl);
          showToast('已複製 GO KIDS HK 分享連結');
        } catch (_) {
          showToast(shareUrl);
        }
        return;
      }

      const reviewOut = e.target.closest('[data-review-out]');
      if (reviewOut) trackFunnel('review_out', reviewOut.dataset.reviewOut);

      const shareBtn = e.target.closest('[data-share-event]');
      if (shareBtn) {
        shareEvent(shareBtn.dataset.shareEvent);
        return;
      }

      const daySheetBtn = e.target.closest('[data-day-sheet]');
      if (daySheetBtn) {
        openDaySheet(daySheetBtn.dataset.daySheet, daySheetBtn.dataset.dayTab);
        return;
      }

      const dayTabBtn = e.target.closest('#daySheet [data-day-tab]');
      if (dayTabBtn && state.daySheet) {
        state.daySheet.tab = dayTabBtn.dataset.dayTab;
        renderAll();
        dayTabBtn.focus();
        return;
      }

      const dayBtn = e.target.closest('[data-select-date]');
      if (dayBtn) {
        openDaySheet(dayBtn.dataset.selectDate);
        return;
      }

      const saveBtn = e.target.closest('[data-toggle-save]');
      if (saveBtn) {
        toggleSaved(saveBtn.dataset.toggleSave);
        return;
      }

      const hideBtn = e.target.closest('[data-toggle-hide]');
      if (hideBtn) {
        toggleHidden(hideBtn.dataset.toggleHide);
        return;
      }

      const quickPlanBtn = e.target.closest('[data-quick-plan]');
      if (quickPlanBtn) {
        togglePlan(quickPlanBtn.dataset.quickPlan, quickPlanBtn.dataset.planDate || state.selectedDate);
        return;
      }

      const toggleOngoing = e.target.closest('#toggleOngoingBtn');
      if (toggleOngoing) {
        const currentlyExpanded = toggleOngoing.getAttribute('aria-expanded') === 'true';
        state.showOngoingInAgenda = !currentlyExpanded;
        renderAgendaPane(getFilteredEvents());
        return;
      }

      if (e.target.closest('[data-reset-filters]')) {
        resetAllFilters();
        return;
      }

      const jumpDateBtn = e.target.closest('[data-jump-date]');
      if (jumpDateBtn) {
        const d = jumpDateBtn.dataset.jumpDate;
        state.selectedDate = d;
        state.dateFilter = d;
        state.decideDay = d;
        const [y, m] = d.split('-').map(Number);
        state.currentMonth = { year: y, month: m };
        state.view = 'calendar';
        state.activeEventId = null;
        renderDetailDrawer();
        renderAll();
        document.getElementById('decideLanding')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      const detailPlanBtn = e.target.closest('#detailAddPlanBtn');
      if (detailPlanBtn) {
        const evId = detailPlanBtn.dataset.eventId;
        const dateVal = (document.getElementById('detailPlanDate') || {}).value || state.selectedDate;
        const noteVal = (document.getElementById('detailPlanNote') || {}).value || '';
        openScheduleModal({ eventId: evId, date: dateVal, note: noteVal });
        return;
      }

      const detailIcsBtn = e.target.closest('#detailExportIcsBtn');
      if (detailIcsBtn) {
        const evId = detailIcsBtn.dataset.eventId;
        const dateVal = (document.getElementById('detailPlanDate') || {}).value || state.selectedDate;
        const noteVal = (document.getElementById('detailPlanNote') || {}).value || '';
        exportSingleOrAllIcs([{ id: `single-${Date.now()}`, eventId: evId, date: dateVal, note: noteVal }]);
        return;
      }

      const dirSeg = e.target.closest('[data-dir-type]');
      if (dirSeg) {
        state.dirType = dirSeg.dataset.dirType;
        document.querySelectorAll('[data-dir-type]').forEach((b) => b.classList.toggle('is-active', b === dirSeg));
        renderAll();
        return;
      }

      const removePlanBtn = e.target.closest('[data-plan-remove]');
      if (removePlanBtn) {
        const pid = removePlanBtn.dataset.planRemove;
        state.plans = state.plans.filter((p) => p.id !== pid);
        savePlans();
        renderAll();
        showToast('已刪除該行程');
        return;
      }

      // Auth modal actions
      if (e.target.closest('#closeAuthDoneBtn')) {
        closeAuthModal();
        return;
      }
      if (e.target.closest('#authGoAddEventBtn')) {
        closeAuthModal();
        openAddEventModal();
        return;
      }
      if (e.target.closest('#signOutBtn')) {
        // Sign out on this device even if Supabase is slow to answer.
        clearTimeout(initInstallApp._afterAuthTimer);
        pendingAfterAuthBanner = false;
        window.google?.accounts?.id?.disableAutoSelect?.();
        if (sbClient) {
          await Promise.race([sbClient.auth.signOut({ scope: 'local' }).catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
        }
        try {
          Object.keys(localStorage)
            .filter((k) => /^sb-.*-auth-token$/.test(k))
            .forEach((k) => localStorage.removeItem(k));
        } catch (_) {}
        state.user = null;
        state.syncState = 'idle';
        state.savedIds = new Set();
        state.hiddenIds = new Set();
        state.plans = [];
        pendingHideEdits.clear();
        pendingSaveEdits.clear();
        persistPendingEdits();
        state.customEvents = [];
        try {
          localStorage.removeItem(STORAGE_KEYS.plans);
          localStorage.removeItem(STORAGE_KEYS.saved);
          localStorage.removeItem(STORAGE_KEYS.hidden);
          localStorage.removeItem(STORAGE_KEYS.customEvents);
        } catch (_) {}
        if (state.filter === 'saved' || state.filter === 'hidden') state.filter = 'all';
        closeAuthModal();
        renderSyncUi();
        renderAll();
        showToast('已登出帳號');
        return;
      }

      if (e.target.closest('[data-auth-open-install]')) {
        closeAuthModal({ skipFocusRestore: true });
        if (installPromptEvent) runInstallPrompt('auth_card');
        else openInstallModal('auth_card');
        return;
      }

      const authModeBtn = e.target.closest('[data-auth-mode]');
      if (authModeBtn) {
        state.authMode = authModeBtn.dataset.authMode;
        state.authNotice = null;
        renderAuthModalBody();
        document.getElementById('authEmail')?.focus();
        return;
      }

      const oauthBtn = e.target.closest('[data-oauth-provider]');
      if (oauthBtn) {
        const provider = oauthBtn.dataset.oauthProvider;
        const providerNames = { google: 'Google', apple: 'Apple', azure: 'Outlook / Microsoft' };
        const providerEnabled = Boolean((enabledOAuth && enabledOAuth[provider]) || state.authProviders[provider]);
        if (!providerEnabled) {
          state.authNotice = {
            kind: 'info',
            text: `${providerNames[provider] || provider} 一鍵登入尚待管理員於 Supabase 開通 OAuth。你而家可以直接用下方電郵（支援 Gmail、iCloud、Outlook）即時註冊或收免密碼登入連結！`
          };
          renderAuthModalBody();
          document.getElementById('authEmail')?.focus();
          return;
        }
        if (provider === 'google' && isInAppBrowser()) {
          trackFunnel('oauth_click', 'google_inapp');
          state.authNotice = {
            kind: 'info',
            text: 'Google 會擋住 Threads／IG 等 App 內置瀏覽器登入。請撳右上角「⋯」揀用 Safari／Chrome 開啟再用 Google，或者直接喺下面填電郵同密碼即刻開好帳號（唔使驗證信）。'
          };
          renderAuthModalBody();
          document.getElementById('authEmail')?.focus();
          return;
        }
        trackFunnel('oauth_click', provider);
        if (!sbClient) return;
        const rememberCb = document.getElementById('authRememberCheck');
        if (rememberCb) state.rememberLogin = rememberCb.checked;
        persistRememberLoginPref('');
        const redirectTo = window.location.protocol.startsWith('http')
          ? `${window.location.origin}${window.location.pathname}`
          : 'https://gokids-hk.com/';
        const { error } = await sbClient.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo,
            scopes: provider === 'azure' ? 'email profile openid' : undefined
          }
        });
        if (error) {
          state.authNotice = { kind: 'error', text: `未能連接 ${providerNames[provider] || provider}：${error.message}` };
          renderAuthModalBody();
        }
        return;
      }
    });

    document.addEventListener('click', (e) => {
      const toggle = e.target.closest('[data-toggle-password]');
      if (!toggle) return;
      const input = toggle.parentElement?.querySelector('input');
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', String(show));
      toggle.setAttribute('aria-label', show ? '隱藏密碼' : '顯示密碼');
      toggle.querySelector('use')?.setAttribute('href', show ? '#glyph-eye-off' : '#glyph-eye');
    });

    document.addEventListener('submit', async (e) => {
      if (!e.target || e.target.id !== 'authNewPasswordForm') return;
      e.preventDefault();
      if (!sbClient) return;
      const pw = (document.getElementById('authNewPassword')?.value || '');
      if (pw.length < 6) {
        state.authNotice = { kind: 'error', text: '請輸入最少 6 位密碼。' };
        renderAuthModalBody();
        return;
      }
      const btn = document.getElementById('authNewPasswordBtn');
      if (btn) btn.disabled = true;
      const { error } = await sbClient.auth.updateUser({ password: pw });
      if (error) {
        state.authNotice = { kind: 'error', text: `改唔到密碼：${error.message}` };
        renderAuthModalBody();
        const input = document.getElementById('authNewPassword');
        if (input) input.value = pw;
        return;
      }
      state.authMode = 'signin';
      state.authNotice = null;
      closeAuthModal();
      showToast('新密碼已儲存，下次用新密碼登入');
    });

    // Email Auth form submit (Sign up / Password sign in / Magic link)
    document.addEventListener('submit', async (e) => {
      if (e.target && e.target.id === 'authEmailForm') {
        e.preventDefault();
        if (!sbClient) return;
        const emailInput = document.getElementById('authEmail');
        const passInput = document.getElementById('authPassword');
        const rememberCb = document.getElementById('authRememberCheck');
        const submitBtn = document.getElementById('authSubmitBtn');
        const email = emailInput ? emailInput.value.trim() : '';
        const password = passInput ? passInput.value : '';
        if (!email) return;

        if (rememberCb) state.rememberLogin = rememberCb.checked;
        persistRememberLoginPref(email);

        const redirectTo = window.location.protocol.startsWith('http')
          ? `${window.location.origin}${window.location.pathname}`
          : 'https://gokids-hk.com/';

        if (submitBtn) submitBtn.disabled = true;

        if (state.authMode === 'reset') {
          const { error } = await sbClient.auth.resetPasswordForEmail(email, { redirectTo });
          state.authNotice = error
            ? { kind: 'error', text: `寄唔到重設連結：${error.message}` }
            : { kind: 'ok', text: `重設密碼連結已寄到 ${email}。打開電郵撳連結，返嚟就可以設定新密碼（睇埋垃圾郵件）。` };
          renderAuthModalBody();
          return;
        }

        if (state.authMode === 'magic') {
          const { error } = await sbClient.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: redirectTo }
          });
          if (error) {
            state.authNotice = { kind: 'error', text: `寄出登入連結失敗：${error.message}` };
          } else {
            state.authNotice = {
              kind: 'ok',
              text: `登入連結已寄到 ${email}，請打開收件箱點擊連結即可自動登入（支援 Gmail、iCloud、Outlook）。`
            };
          }
          renderAuthModalBody();
          return;
        }

        if (!password || password.length < 6) {
          state.authNotice = { kind: 'error', text: '請輸入最少 6 位密碼。' };
          renderAuthModalBody();
          return;
        }
        if (submitBtn) submitBtn.textContent = '登入中…';
        const onSignedIn = (user, msg) => {
          if (user) {
            state.user = user;
            renderSyncUi();
          }
          closeAuthModal();
          showToast(msg);
        };
        const signIn = await sbClient.auth.signInWithPassword({ email, password });
        if (!signIn.error) {
          onSignedIn(signIn.data && signIn.data.user, '歡迎返嚟，已登入帳號');
          return;
        }
        if (/not confirmed/i.test(signIn.error.message || '')) {
          state.authNotice = { kind: 'error', text: '呢個電郵之前註冊咗但未驗證：請撳下面「寄登入連結到電郵」，一撳就登入。' };
          renderAuthModalBody();
          return;
        }
        // Wrong password, or a new email: try making the account. An existing email refuses, so it was the password.
        const signUp = await sbClient.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
        if (!signUp.error && signUp.data && signUp.data.session) {
          onSignedIn(signUp.data.session.user, '已開好帳號並登入');
          return;
        }
        const exists = (signUp.error && /already|registered|exists/i.test(signUp.error.message || '')) ||
          (signUp.data && signUp.data.user && Array.isArray(signUp.data.user.identities) && signUp.data.user.identities.length === 0);
        state.authNotice = {
          kind: 'error',
          text: exists || !signUp.error
            ? '密碼唔啱。密碼已保留，可以撳眼仔睇下有冇打錯字；唔記得就撳「忘記密碼？」。'
            : `登入唔到：${signUp.error.message}`
        };
        renderAuthModalBody();
        const pw = document.getElementById('authPassword');
        if (pw) {
          pw.focus();
          pw.setSelectionRange?.(pw.value.length, pw.value.length);
        }
      }
    });

    document.addEventListener('change', (e) => {
      const mailPref = e.target.closest('[data-mail-pref]');
      if (mailPref) {
        const key = mailPref.dataset.mailPref;
        saveMailPrefs({ [key]: mailPref.type === 'checkbox' ? mailPref.checked : mailPref.value });
        return;
      }
      const doneCb = e.target.closest('[data-plan-done]');
      if (doneCb) {
        const p = state.plans.find((x) => x.id === doneCb.dataset.planDone);
        if (p) {
          p.done = doneCb.checked;
          savePlans();
          renderPlanView();
        }
        return;
      }

      if (e.target && e.target.id === 'authRememberCheck') {
        state.rememberLogin = e.target.checked;
        try {
          localStorage.setItem(STORAGE_KEYS.rememberLogin, state.rememberLogin ? '1' : '0');
          if (!state.rememberLogin) {
            state.rememberedEmail = '';
            localStorage.removeItem(STORAGE_KEYS.rememberedEmail);
          }
        } catch (_) {}
        return;
      }

      if (e.target && e.target.id === 'decideDistrict') {
        state.district = e.target.value || 'all';
        state.showOngoingInAgenda = null;
        trackFunnel('decide', 'district');
        renderAll();
        return;
      }

      if (e.target && e.target.id === 'dateFilterInput') {
        const val = (e.target.value || '').trim();
        state.dateFilter = /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : '';
        if (state.dateFilter) {
          state.selectedDate = state.dateFilter;
          state.fortnightStart = state.dateFilter;
          const [y, m] = state.dateFilter.split('-').map(Number);
          state.currentMonth = { year: y, month: m };
        }
        state.showOngoingInAgenda = null;
        renderAll();
        return;
      }

      if (e.target && e.target.id === 'districtSelect') {
        state.district = e.target.value || 'all';
        if (state.district !== 'all') trackUxOnce('filter_use', `dist:${state.district}`);
        state.showOngoingInAgenda = null;
        renderAll();
        return;
      }

      if (e.target && e.target.id === 'ageSelect') {
        const value = e.target.value;
        state.ageStage = AGE_STAGES.includes(value) ? value : 'all';
        if (state.ageStage !== 'all') trackUxOnce('filter_use', `age:${state.ageStage}`);
        state.showOngoingInAgenda = null;
        renderAll();
        if (state.user) saveMemberAgeStage(state.ageStage);
        return;
      }

      if (e.target && e.target.id === 'dirSortSelect') {
        state.dirSort = e.target.value;
        renderDirectoryView(getFilteredEvents());
      }
    });

    function resetAllFilters(opts = {}) {
      state.filter = 'all';
      state.kindFilter = 'all';
      state.dateFilter = '';
      state.district = 'all';
      state.ageStage = 'all';
      state.decideDay = '';
      state.search = '';
      state.dirType = 'all';
      state.mapLimitedOnly = false;
      state.showOngoingInAgenda = null;
      const input = document.getElementById('searchInput');
      if (input) input.value = '';
      const dateInp = document.getElementById('dateFilterInput');
      if (dateInp) dateInp.value = '';
      const districtSel = document.getElementById('districtSelect');
      if (districtSel) districtSel.value = 'all';
      document.querySelectorAll('[data-dir-type]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.dirType === 'all');
      });
      const mapLimitedBtn = document.getElementById('mapLimitedOnly');
      if (mapLimitedBtn) {
        mapLimitedBtn.classList.remove('is-active');
        mapLimitedBtn.setAttribute('aria-pressed', 'false');
      }
      renderAll();
      if (!opts.quiet) showToast('已重設全部篩選');
    }

    document.addEventListener('input', (e) => {
      const noteInput = e.target.closest('[data-plan-note]');
      if (noteInput) {
        const p = state.plans.find((x) => x.id === noteInput.dataset.planNote);
        if (p) {
          p.note = noteInput.value;
          savePlans();
        }
      }
    });

    const placeSearchInp = document.getElementById('placeSearchInput');
    if (placeSearchInp) {
      let placeSearchTimer = 0;
      const runPlaceSearch = () => {
        clearTimeout(placeSearchTimer);
        placeSearchTimer = setTimeout(() => {
          state.placeSearch = placeSearchInp.value;
          if (placesMapView.userZoomed) clearPlacesFocus(); else placesMapView.fitKey = '';
          renderPlacesView();
        }, 180);
      };
      placeSearchInp.addEventListener('input', (e) => { if (!e.isComposing) runPlaceSearch(); });
      placeSearchInp.addEventListener('compositionend', runPlaceSearch);
    }

    const placeDistrictSel = document.getElementById('placeDistrictSelect');
    if (placeDistrictSel) {
      placeDistrictSel.addEventListener('change', () => {
        state.placeDistrict = placeDistrictSel.value || 'all';
        clearPlacesFocus();
        renderPlacesView();
      });
    }

    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.search = searchInput.value;
        state.showOngoingInAgenda = null;
        renderAll();
        clearTimeout(searchZeroTimer);
        const rawVal = state.search;
        if (rawVal && rawVal.trim().length >= 2) {
          searchZeroTimer = setTimeout(() => {
            if (state.search !== rawVal) return;
            if (getFilteredEvents().length === 0) {
              const clean = sanitizeSearchForLearning(rawVal);
              if (clean) trackUxOnce('search_zero', clean);
            }
          }, 900);
        }
      });
    }

    const clearBtn = document.getElementById('clearFilterBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', resetAllFilters);
    }

    // Period navigation (7 days or Month)
    document.getElementById('dayStrip')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-strip-date]');
      if (!btn) return;
      state.selectedDate = btn.dataset.stripDate;
      if (state.dateFilter && state.dateFilter !== state.selectedDate) {
        state.dateFilter = '';
        const dateInp = document.getElementById('dateFilterInput');
        if (dateInp) dateInp.value = '';
      }
      renderAll();
    });

    document.getElementById('prevPeriodBtn')?.addEventListener('click', () => {
      if (state.calMode === '7days' && isPhoneCal()) return stepCalDay(-1);
      if (state.calMode === '7days') {
        state.fortnightStart = addDays(state.fortnightStart || state.selectedDate, -7);
        state.selectedDate = state.fortnightStart;
        const [y, m] = state.selectedDate.split('-').map(Number);
        state.currentMonth = { year: y, month: m };
      } else {
        let { year, month } = state.currentMonth;
        month -= 1;
        if (month < 1) {
          month = 12;
          year -= 1;
        }
        state.currentMonth = { year, month };
      }
      renderAll();
    });

    document.getElementById('nextPeriodBtn')?.addEventListener('click', () => {
      if (state.calMode === '7days' && isPhoneCal()) return stepCalDay(1);
      if (state.calMode === '7days') {
        state.fortnightStart = addDays(state.fortnightStart || state.selectedDate, 7);
        state.selectedDate = state.fortnightStart;
        const [y, m] = state.selectedDate.split('-').map(Number);
        state.currentMonth = { year: y, month: m };
      } else {
        let { year, month } = state.currentMonth;
        month += 1;
        if (month > 12) {
          month = 1;
          year += 1;
        }
        state.currentMonth = { year, month };
      }
      renderAll();
    });

    document.getElementById('jumpTodayBtn')?.addEventListener('click', () => {
      const today = getTodayIso();
      state.selectedDate = today;
      state.fortnightStart = today;
      const [y, m] = today.split('-').map(Number);
      state.currentMonth = { year: y, month: m };
      renderAll();
    });

    // Featured banner carousel arrows
    document.getElementById('bannerPrevBtn')?.addEventListener('click', () => {
      const rail = document.getElementById('featuredBanners');
      if (rail) rail.scrollBy({ left: -400, behavior: 'smooth' });
    });

    document.getElementById('bannerNextBtn')?.addEventListener('click', () => {
      const rail = document.getElementById('featuredBanners');
      if (rail) rail.scrollBy({ left: 400, behavior: 'smooth' });
    });

    // Open the full-size swipeable viewer from either Event or Fixed Place detail photos.
    document.addEventListener('click', (e) => {
      const placeZoomBtn = e.target.closest?.('[data-zoom-place-photo]');
      if (placeZoomBtn) {
        const p = ((state.placesData && state.placesData.places) || []).find((x) => x.id === state.activePlaceId);
        if (!p) return;
        const photos = Array.isArray(p.images) ? p.images.filter(Boolean) : [];
        const idx = Number(placeZoomBtn.dataset.zoomPlacePhoto) || 0;
        openLightbox(photos, idx, placeName(p));
        return;
      }
      const zoomBtn = e.target.closest?.('[data-zoom-photo]');
      if (!zoomBtn) return;
      const ev = getAllEventsIncludingArchived().find((item) => item.id === state.activeEventId);
      if (!ev) return;
      const shown = zoomBtn.querySelector('img')?.getAttribute('src');
      const photos = getEventGallery(ev).length ? getEventGallery(ev) : [getEventPhoto(ev)].filter(Boolean);
      openLightbox(photos, Math.max(0, photos.indexOf(shown)), ev.title);
    });
    bindLightbox();

    // Swap the detail photo when a gallery thumbnail is chosen.
    document.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-gallery-src]');
      if (!btn) return;
      const hero = btn.closest('.detail-gallery')?.parentElement?.querySelector('.detail-hero-photo');
      if (!hero) return;
      hero.src = btn.dataset.gallerySrc;
      btn.parentElement.querySelectorAll('[data-gallery-src]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });

    // Keep the activity and fixed-place details available when a photo cannot load (CSP-safe, no inline onerror).
    document.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (img.matches?.('img[data-place-img]')) {
          const wrap = img.closest('.place-pop-photo-wrap');
          if (wrap) wrap.style.display = 'none';
          return;
        }
        if (img.matches?.('img[data-place-thumb]')) {
          img.style.display = 'none';
          return;
        }
        if (!img.matches?.('img[data-event-photo]')) return;
        const thumb = img.closest('.event-thumb-btn') || (img.classList.contains('fortnight-ev-thumb') && img);
        const ev = thumb && getAllEventsIncludingArchived().find((item) => item.id === (img.closest('[data-open-event]')?.dataset.openEvent));
        if (ev) {
          img.outerHTML = renderThumbPlaceholder(ev, img.classList.contains('fortnight-ev-thumb') ? 'fortnight-ev-thumb' : '');
          return;
        }
        (img.closest('.banner-media-btn, .detail-gallery-btn') || img).remove();
      },
      true
    );

    document.getElementById('prevDayBtn')?.addEventListener('click', () => {
      state.selectedDate = addDays(state.selectedDate, -1);
      const [y, m] = state.selectedDate.split('-').map(Number);
      state.currentMonth = { year: y, month: m };
      renderAll();
    });

    document.getElementById('nextDayBtn')?.addEventListener('click', () => {
      state.selectedDate = addDays(state.selectedDate, 1);
      const [y, m] = state.selectedDate.split('-').map(Number);
      state.currentMonth = { year: y, month: m };
      renderAll();
    });

    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      const isDark = document.documentElement.dataset.theme === 'dark';
      const next = isDark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(STORAGE_KEYS.theme, next);
      } catch (_) {}
      if (state.view === 'map' || state.view === 'places') renderAll();
    });

    const closeDetail = (opts = {}) => {
      if (!state.activeEventId && !state.activePlaceId) return false;
      if (state.activePlaceId) {
        state.activePlaceId = null;
        renderDetailDrawer();
        if (!opts.fromPop) popAppHistoryLayer('detail');
        writeUrlState();
        setTimeout(flushPendingAfterAuthBanner, 300);
        return true;
      }
      const viewedMs = detailSession ? Date.now() - detailSession.openedAt : 0;
      flushDetailBounce();
      state.activeEventId = null;
      renderDetailDrawer();
      if (!opts.fromPop) popAppHistoryLayer('detail');
      writeUrlState();
      if (pendingAfterAuthBanner) {
        setTimeout(flushPendingAfterAuthBanner, 300);
      } else if (!installPopupShownThisSession && (installPopupDeferred || viewedMs >= 1200)) {
        setTimeout(() => maybeShowInstallPopup(installPopupDeferred ? 'after_8s' : 'after_detail'), 350);
      }
      return true;
    };
    document.getElementById('closeDetailBtn')?.addEventListener('click', () => closeDetail());
    document.getElementById('closeDaySheetBtn')?.addEventListener('click', () => closeDaySheet());
    document.getElementById('dayBackdrop')?.addEventListener('click', () => closeDaySheet());
    document.getElementById('detailBackdrop')?.addEventListener('click', () => closeDetail());

    // Handle Android / PWA / browser Back button cleanly instead of quitting the app immediately
    window.addEventListener('popstate', (e) => {
      const st = e.state;
      const goingBack = !st || (st.idx || 0) <= histIdx;
      if (st) histIdx = st.idx || 0;
      if (ignorePopCount > 0) { ignorePopCount -= 1; writeUrlState(); return; }
      if (!st || !st.gokids) return;
      const closed = closeLightbox({ fromPop: true }) || closeAuthModal({ fromPop: true, userDismiss: true }) || closeAddEventModal({ fromPop: true })
        || closeScheduleModal({ fromPop: true }) || closeDetail({ fromPop: true }) || closeDaySheet({ fromPop: true })
        || (state.view === 'map' && exitMapFocus({ fromPop: true })) || (state.view === 'places' && exitPlacesFocus({ fromPop: true }));
      if (closed) {
        writeUrlState();
        if (st.rootGuard || (st.view && st.view !== state.view)) {
          pushAppHistory('view', { view: state.view });
        }
        return;
      }
      if (!st.rootGuard) {
        if (st.view && st.view !== state.view) {
          state.view = st.view;
          renderAll();
          window.scrollTo({ top: 0, behavior: 'auto' });
        } else if (goingBack) {
          window.history.back();
        }
        return;
      }
      if (state.view !== 'calendar') {
        state.view = 'calendar';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'auto' });
        pushAppHistory('view', { view: 'calendar' });
        return;
      }
      if (Date.now() - lastExitPromptAt < 2200) return;
      lastExitPromptAt = Date.now();
      writeUrlState();
      pushAppHistory('view', { view: 'calendar' });
      showToast('再按一次上一頁即可離開 GO KIDS HK');
    });

    // Auth modal open/close
    const authBackdrop = document.getElementById('authBackdrop');
    document.getElementById('openAuthBtn')?.addEventListener('click', () => openAuthModal(''));
    document.getElementById('closeAuthBtn')?.addEventListener('click', () => closeAuthModal({ userDismiss: true }));
    authBackdrop?.addEventListener('click', (e) => {
      if (e.target === authBackdrop) closeAuthModal({ userDismiss: true });
    });

    // Add Custom Event modal (requires signed-in account)
    const addBackdrop = document.getElementById('addEventBackdrop');
    document.getElementById('openAddEventBtn')?.addEventListener('click', openAddEventModal);
    document.getElementById('closeAddEventBtn')?.addEventListener('click', closeAddEventModal);
    document.getElementById('cancelAddEventBtn')?.addEventListener('click', closeAddEventModal);
    addBackdrop?.addEventListener('click', (e) => {
      if (e.target === addBackdrop) closeAddEventModal();
    });

    document.getElementById('addEventForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!state.user) {
        closeAddEventModal();
        setPendingAuthAction({ type: 'addEvent' });
        openAuthModal('addEvent');
        return;
      }
      const title = document.getElementById('customTitle').value.trim();
      const date = document.getElementById('customDate').value;
      if (!title || !date) return;

      const time = document.getElementById('customTime').value.trim();
      let endTime = (document.getElementById('customEndTime')?.value || '').trim();
      if (!time || (endTime && endTime <= time)) endTime = '';
      const timeText = time ? (endTime ? `${time}–${endTime}` : time) : '';
      const location = document.getElementById('customLocation').value.trim();
      const parking = document.getElementById('customParking').value.trim();
      const costAge = document.getElementById('customCost').value.trim();
      const linkUrl = document.getElementById('customLink').value.trim();
      const summary = document.getElementById('customNotes').value.trim();
      const ageTag = document.getElementById('customAge')?.value || '不限';
      const addToPlan = document.getElementById('customAddToPlan').checked;
      const inferred = inferOriginCoords(location);

      const id = `custom-${Date.now()}`;
      const newEv = {
        id,
        title,
        tags: ['自訂活動', ageTag],
        dateText: timeText ? `${date} ${timeText}` : date,
        location: location || '自訂地點',
        district: inferred ? inferred.label : location || '香港',
        region: '自訂',
        lat: inferred ? inferred.lat : null,
        lng: inferred ? inferred.lng : null,
        parking: parking || '未列泊車資料',
        parkingLevel: parking ? 'confirmed' : 'unknown',
        parkingShort: parking ? parking.slice(0, 18) : '未列泊車資料',
        costAge: costAge || '自訂活動',
        costSummary: costAge.includes('免費') ? '免費' : '自訂',
        summary,
        links: linkUrl ? [{ label: '活動連結', url: linkUrl }] : [],
        sourceLabel: '家長手動新增',
        sourceFile: '自訂新增',
        isAlert: false,
        nearHome: false,
        isFree: costAge.includes('免費'),
        needsBooking: false,
        isOutdoor: false,
        weatherSensitive: false,
        scheduleType: 'dated',
        dates: [date],
        ongoingRange: null,
        specialDates: [],
        closedWeekdays: [],
        onlyWeekdays: null,
        needsConfirm: false,
        primaryTime: timeText
      };

      state.customEvents.unshift(newEv);
      saveCustomEvents();
      if (addToPlan) {
        state.plans.push({
          id: `plan-${Date.now()}`,
          eventId: id,
          date,
          time,
          endTime,
          note: '',
          done: false
        });
        savePlans();
      }

      e.target.reset();
      closeAddEventModal();
      state.selectedDate = date;
      state.planCalAnchor = date;
      const [y, m] = date.split('-').map(Number);
      state.currentMonth = { year: y, month: m };
      renderAll();
      showToast(addToPlan ? '已加入我的行程' : '已儲存我的活動');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        const lb = document.getElementById('photoLightbox');
        if (lb && !lb.hidden) {
          const items = [...lb.querySelectorAll('button:not([hidden]):not(:disabled)')];
          if (items.length) {
            const idx = items.indexOf(document.activeElement);
            e.preventDefault();
            items[(idx + (e.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
          }
          return;
        }
        const openModals = [...document.querySelectorAll('.modal-backdrop:not([hidden]) .modal-panel')].filter((el) => el.offsetParent !== null);
        const topDialog = openModals.length
          ? openModals[openModals.length - 1]
          : ((state.activeEventId || state.activePlaceId) ? document.getElementById('detailDrawer') : null);
        if (topDialog && !topDialog.hidden) {
          const focusables = [...topDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
            .filter((el) => el.offsetParent !== null);
          if (focusables.length) {
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && (document.activeElement === first || !topDialog.contains(document.activeElement))) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && (document.activeElement === last || !topDialog.contains(document.activeElement))) {
              e.preventDefault();
              first.focus();
            }
          }
          return;
        }
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches('[role="gridcell"][data-select-date]')) {
        e.preventDefault();
        openDaySheet(e.target.dataset.selectDate);
        return;
      }
      if (e.key === 'Escape') {
        if (closeMiniCal()) return;
        if (closeLightbox()) return;
        if (closeInstallModal()) return;
        if (closeTipModal()) return;
        if (authBackdrop && !authBackdrop.hidden) { closeAuthModal({ userDismiss: true }); return; }
        if (closeScheduleModal()) return;
        if (addBackdrop && !addBackdrop.hidden) { closeAddEventModal(); return; }
        if (state.activeEventId || state.activePlaceId) {
          closeDetail();
          return;
        }
        if (closeDaySheet()) return;
      }
    });
  }

  async function init() {
    initSupabaseClient();
    loadLocalState();
    readUrlState();
    handleMailLinks();
    syncOriginInputs();
    bindEvents();
    initInstallApp();
    initEventTips();
    initPlanCalendar();
    loadOAuthAvailability();
    loadHkWeather();
    scheduleHumanOpenTrack();
    renderAll();
    if (!hasPendingAuthCallbackInUrl()) {
      initAppHistoryGuard();
    }
    const startupTasks = [pullDatasetFromSupabase(), initAuthSession(), pullFavoriteCountsFromSupabase(), loadPostList(), loadEventGuides()];
    const needsPlacesEarly = state.view === 'places' || Boolean(state.activePlaceId) || Array.from(state.savedIds).some(isPlacePlanId) || state.plans.some((p) => isPlacePlanId(p.eventId));
    if (needsPlacesEarly) {
      startupTasks.push(
        loadFixedPlaces().then((d) => {
          if (d && state.activePlaceId) renderDetailDrawer();
          return d;
        })
      );
    }
    await Promise.all(startupTasks);
    if (state.view === 'plan') renderPlanView();
    if (state.view === 'places') renderPlacesView();
    if (state.activePlaceId) {
      const contentEl = document.getElementById('detailContent');
      if (contentEl && contentEl.dataset.placeId === state.activePlaceId) {
        syncPlaceVisitInDrawer(state.activePlaceId, false);
      } else {
        renderDetailDrawer();
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
