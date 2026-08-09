// public/ai-tracker.js - AI Tracker v5 (Feature Extraction)
console.log('📦 AI Tracker v5 - Feature Collector');

class AITracker {
    constructor(config) {
        this.apiKey = config.apiKey;
        this.apiUrl = config.apiUrl || 'http://localhost:3000/api/v1';

        // Stable cross-page visitor id (browser fingerprint + persistence).
        // Lets the platform group sessions of an anonymous shopper.
        this.visitorId = this.getOrCreateVisitorId();

        // Read the bound user BEFORE allocating a session so that a session
        // started by a different account is not reused.
        this.userId = this._readUserId();

        // Reuse an active session within a 30-minute window so navigating
        // between product pages / cart / checkout stays ONE session. A fresh
        // session only starts after 30 min of inactivity (new visit) or when
        // the tracked user changes (different login).
        this.sessionId = this.getOrCreateSessionId();

        // Context signals a model can learn from (cart, checkout, discount…).
        this.signals = [];

        // داده‌های خام
        this.data = {
            session_id: this.sessionId,
            visitor_id: this.visitorId,
            start_time: Date.now(),
            clicks: [],
            mouse_path: [],
            scroll_depths: [],
            hover_events: [],
            page_url: window.location.href,
            referrer: document.referrer,
            device: {
                screen: `${window.screen.width}x${window.screen.height}`,
                platform: navigator.platform,
                language: navigator.language,
                user_agent: navigator.userAgent.substring(0, 100)
            }
        };

        this.init();
    }

    // ---- Stable visitor identity (works even when not logged in) ----

    _fingerprint() {
        const parts = [
            navigator.userAgent,
            navigator.language || '',
            navigator.platform || '',
            screen.width + 'x' + screen.height,
            screen.colorDepth || '',
            new Date().getTimezoneOffset(),
        ];
        let h = 0;
        for (let i = 0; i < parts.length; i++) {
            const s = parts[i] || '';
            for (let j = 0; j < s.length; j++) {
                h = ((h << 5) - h + s.charCodeAt(j)) | 0;
            }
        }
        return 'vis_' + Math.abs(h).toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    }

    getOrCreateVisitorId() {
        const KEY = 'ai_visitor_id';
        try {
            let id = window.__AI_VISITOR_ID__ || localStorage.getItem(KEY);
            if (!id) {
                id = this._fingerprint();
                localStorage.setItem(KEY, id);
                window.__AI_VISITOR_ID__ = id;
            }
            return id;
        } catch (err) {
            // localStorage blocked → cookie fallback
            const match = document.cookie.match(/ai_visitor_id=([^;]+)/);
            if (match) return decodeURIComponent(match[1]);
            const id = this._fingerprint();
            try {
                document.cookie = `ai_visitor_id=${id}; path=/; max-age=31536000`;
            } catch (e) {}
            return id;
        }
    }

    getOrCreateSessionId() {
        const KEY = 'ai_session_id';
        const LAST = 'ai_session_last_active';
        const OWNER = 'ai_session_user';
        const TIMEOUT_MS = 30 * 60 * 1000;
        let id = null;
        let last = 0;
        let owner = '';
        try {
            id = sessionStorage.getItem(KEY);
            last = parseInt(sessionStorage.getItem(LAST) || '0', 10);
            owner = sessionStorage.getItem(OWNER) || '';
        } catch (err) {
            try {
                const c = document.cookie.match(/ai_session_id=([^;]+)/);
                if (c) id = decodeURIComponent(c[1]);
            } catch (e2) {}
        }

        // هویت ذخیره‌شده (owner) با کاربر فعلی فرق دارد → session قبلی متعلق به
        // کاربر دیگری است؛ آن را reuse نکن.
        const currentOwner = String(this.userId || '');
        if (id && owner !== currentOwner) {
            id = null;
        }

        if (id && Date.now() - last < TIMEOUT_MS) {
            this._persistSession(id);
            return id;
        }
        id = 'session_' + this.visitorId.replace(/[^a-z0-9]/g, '') + '_' + Date.now().toString(36);
        this._persistSession(id);
        return id;
    }

    _persistSession(id) {
        const KEY = 'ai_session_id';
        const LAST = 'ai_session_last_active';
        const OWNER = 'ai_session_user';
        try {
            sessionStorage.setItem(KEY, id);
            sessionStorage.setItem(LAST, String(Date.now()));
            sessionStorage.setItem(OWNER, String(this.userId || ''));
        } catch (err) {
            try {
                document.cookie = `ai_session_id=${id}; path=/; max-age=${30*60}`;
                document.cookie = `ai_session_last=${Date.now()}; path=/; max-age=${30*60}`;
                document.cookie = `ai_session_user=${this.userId || ''}; path=/; max-age=${30*60}`;
            } catch (e) {}
        }
    }

    init() {
        this.userId = this.userId || this._readUserId();
        this.trackClicks();
        this.trackMouse();
        this.trackScroll();
        this.trackHover();
        this.trackContextSignals();
        this.setupSendOnExit();
        console.log('🚀 Feature Collector started:', this.sessionId);
    }

    getSessionId() {
        return this.sessionId;
    }

    setUserId(userId) {
        const newId = String(userId || '').trim();
        if (!newId) return;

        // هویت جدید ≠ هویت فعلی → session را عوض کن تا داده‌های کاربر قبلی
        // داخل session این کاربر نریزد (sessionStorage در کل مرورگر مشترک است).
        if (this.userId && this.userId !== newId) {
            this.userId = newId;
            this._startFreshSession();
        } else {
            this.userId = newId;
        }
        try {
            localStorage.setItem('ai_user_id', this.userId);
            window.__AIS_USER_ID__ = this.userId;
        } catch (err) {
            // localStorage مسدود است
        }
    }

    // بعد از logout: session فعلی را ببند و با session جدید شروع کن تا
    // بازدید بعدی (حتی anonymous) با حساب قبلی قاطی نشود.
    clearUserId() {
        this.userId = null;
        try {
            localStorage.removeItem('ai_user_id');
            window.__AIS_USER_ID__ = null;
        } catch (err) {
            // localStorage مسدود است
        }
        this._startFreshSession();
    }

    // یک session کاملاً جدید باز می‌کند (داده‌های قبلی همان‌جا flush می‌شوند).
    _startFreshSession() {
        this.sessionId = 'session_' + this.visitorId.replace(/[^a-z0-9]/g, '') + '_' + Date.now().toString(36);
        this._persistSession(this.sessionId);
        this.data.session_id = this.sessionId;
        this.data.start_time = Date.now();
        this.data.end_time = this.data.start_time;
        this.data.clicks = [];
        this.data.mouse_path = [];
        this.data.scroll_depths = [];
        this.data.hover_events = [];
        this.signals = [];
        console.log('🔄 New session started:', this.sessionId);
    }

    _readUserId() {
        try {
            const stored = window.__AIS_USER_ID__ || localStorage.getItem('ai_user_id') || '';
            if (stored) return stored;
        } catch (err) {
            // localStorage مسدود است
        }
        const meta = document.querySelector('meta[name="ai-user-id"]');
        if (meta && meta.getAttribute('content')) return meta.getAttribute('content');
        const match = document.cookie.match(/ais_user_id=([^;]+)/);
        return match ? decodeURIComponent(match[1]) : null;
    }

    trackClicks() {
        document.addEventListener('click', (e) => {
            this.data.clicks.push({
                tag: e.target.tagName,
                text: (e.target.textContent || '').trim().substring(0, 100),
                className: (e.target.className || '').substring(0, 100),
                id: e.target.id || '',
                href: e.target.closest('a')?.href || '',
                x: e.clientX,
                y: e.clientY,
                time: Date.now()
            });
        });
    }

    trackMouse() {
        let lastTime = Date.now();
        document.addEventListener('mousemove', (e) => {
            const now = Date.now();
            if (now - lastTime > 500) {
                this.data.mouse_path.push({ x: e.clientX, y: e.clientY, time: now });
                lastTime = now;
            }
        });
    }

    trackScroll() {
        window.addEventListener('scroll', () => {
            const depth = window.scrollY / Math.max(document.body.scrollHeight - window.innerHeight, 1);
            this.data.scroll_depths.push({
                depth: Math.round(depth * 100),
                time: Date.now()
            });
        });
    }

    trackHover() {
        let hoverTimer = null;
        let currentElement = null;

        document.addEventListener('mouseover', (e) => {
            const target = e.target;
            if (target.tagName === 'A' || target.tagName === 'BUTTON' || target.closest('[class*="product"]')) {
                currentElement = {
                    tag: target.tagName,
                    text: (target.textContent || '').trim().substring(0, 100),
                    className: (target.className || '').substring(0, 100)
                };
                hoverTimer = Date.now();
            }
        });

        document.addEventListener('mouseout', () => {
            if (hoverTimer && currentElement) {
                const duration = Date.now() - hoverTimer;
                if (duration > 500) {
                    this.data.hover_events.push({
                        ...currentElement,
                        duration_ms: duration,
                        time: Date.now()
                    });
                }
                hoverTimer = null;
                currentElement = null;
            }
        });
    }

    // ---- Funnel / context signals ----
    // Records the important "did they get near paying" moments a model needs:
    // add-to-cart, cart view, checkout start, discount hunt, search, favorites.
    trackContextSignals() {
        this._recordSignal = (type, label = '') => {
            if (!this.signals.some((s) => s.type === type)) {
                this.signals.push({ type, label: String(label).substring(0, 100), time: Date.now() });
            }
        };

        const _targetText = (el) => ((el.textContent || '').trim() + ' ' + (el.getAttribute('aria-label') || '')).toLowerCase();
        const addKw = ['add to cart', 'خرید', 'سبد', 'افزودن', 'buy', 'خرید کن'];
        const checkoutKw = ['checkout', 'پرداخت', 'سفارش', 'ثبت سفارش', 'place order'];
        const priceKw = ['price', 'قیمت', 'تومان', 'تخفیف', 'discount'];
        const promoKw = ['پیشنهاد ویژه', 'تخفیف ویژه', 'پیشنهاد', 'special offer', 'flash sale', '% off', 'off'];
        const searchKw = ['search', 'جستجو', 'جست و جو'];

        document.addEventListener('click', (e) => {
            const el = e.target.closest('a,button') || e.target;
            const text = _targetText(el);
            const href = (el.getAttribute('href') || el.closest('a')?.getAttribute('href') || '');
            const cls = String((el.className || el.closest('button')?.className) || '');

            const nearAdd = addKw.some((k) => text.includes(k));
            const nearCheckout = checkoutKw.some((k) => text.includes(k));
            const nearPrice = priceKw.some((k) => text.includes(k));
            const nearSearch = searchKw.some((k) => text.includes(k));

            if (nearAdd) {
                this._recordSignal('add_to_cart', text);
            } else if (nearCheckout || href.includes('/checkout')) {
                this._recordSignal('checkout_start', text);
            } else if (nearPrice) {
                this._recordSignal('price_hunt', text);
            } else if (nearSearch) {
                this._recordSignal('search', text);
            }

            if (/\/cart|\/basket|سبد/i.test(href + ' ' + cls)) {
                this._recordSignal('cart_view', text);
            }

            // پیشنهاد ویژه / تخفیف‌دار — فقط در جزئیات ثبت می‌شود و outcome را عوض نمی‌کند.
            // کلیک روی یک المانِ تخفیف‌دار (بج «% OFF»، «پیشنهاد ویژه»، «تخفیف») را سیگنال می‌کند.
            const discountBadge = el.closest('[class*="bg-accent"], [class*="badge"], [class*="discount"]');
            const promoText = discountBadge
                ? _targetText(discountBadge)
                : text;
            const nearPromo = promoKw.some((k) => promoText.includes(k));
            if (nearPromo) {
                this._recordSignal('promo_offer', discountBadge?.textContent || text);
            }
        });
    }

    setupSendOnExit() {
        const sendData = () => {
            this.data.end_time = Date.now();
            this.data.duration_seconds = Math.floor((this.data.end_time - this.data.start_time) / 1000);
            const payload = this.preparePayload();

            if (navigator.sendBeacon) {
                const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
                navigator.sendBeacon(`${this.apiUrl}/behavior/collect`, blob);
                console.log('📤 Sent features:', payload.features);
            }
        };

        window.addEventListener('beforeunload', sendData);
        document.addEventListener('click', (e) => {
            const link = e.target.closest('a');
            if (link && link.href && !link.href.startsWith('javascript') && !link.href.startsWith('#')) {
                sendData();
            }
        }, true);
    }

    preparePayload() {
        // ⭐ استخراج ویژگی‌ها از داده‌های خام
        const features = this.extractFeatures();

        return {
            api_key: this.apiKey,
            session_id: this.data.session_id,
            visitor_id: this.visitorId,
            customer_id: this.userId,
            user_id: this.userId,
            signals: this.signals.slice(0, 20),
            page_url: this.data.page_url,
            referrer: this.data.referrer,
            device: this.data.device,
            start_time: new Date(this.data.start_time).toISOString(),
            end_time: new Date(this.data.end_time).toISOString(),
            duration_seconds: this.data.duration_seconds,
            total_clicks: this.data.clicks.length,
            total_mouse_moves: this.data.mouse_path.length,
            max_scroll_depth: Math.max(...this.data.scroll_depths.map(s => s.depth), 0),
            total_hovers: this.data.hover_events.length,
            clicks: this.data.clicks.slice(-50),
            mouse_path_sample: this.data.mouse_path.slice(-50),
            scroll_samples: this.data.scroll_depths.slice(-20),
            hover_samples: this.data.hover_events.slice(-20),
            features: features  // ⭐ Feature Vector
        };
    }

    extractFeatures() {
        const clicks = this.data.clicks;
        const mousePath = this.data.mouse_path;
        const scrollDepths = this.data.scroll_depths;
        const hoverEvents = this.data.hover_events;

        // ۱. ویژگی‌های کلیک
        const uniqueTargets = new Set(clicks.map(c => c.text)).size;

        const priceKeywords = ['price', 'قیمت', 'تومان', 'تخفیف', 'discount', '﷼', '$'];
        const priceRelated = clicks.filter(c =>
            priceKeywords.some(kw => (c.text + c.className).toLowerCase().includes(kw))
        ).length;

        const reviewKeywords = ['review', 'نظر', 'rating', 'امتیاز', 'ستاره'];
        const reviewRelated = clicks.filter(c =>
            reviewKeywords.some(kw => (c.text + c.className).toLowerCase().includes(kw))
        ).length;

        // ۲. ویژگی‌های موس
        const speeds = [];
        for (let i = 1; i < mousePath.length; i++) {
            const dx = mousePath[i].x - mousePath[i - 1].x;
            const dy = mousePath[i].y - mousePath[i - 1].y;
            const dt = Math.max(mousePath[i].time - mousePath[i - 1].time, 1);
            speeds.push(Math.sqrt(dx * dx + dy * dy) / dt);
        }

        const avgMouseSpeed = speeds.length > 0 ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;
        const maxMouseSpeed = speeds.length > 0 ? Math.max(...speeds) : 0;
        const hesitationRatio = speeds.length > 0 ? speeds.filter(s => s < 0.1).length / speeds.length : 0;

        // ۳. ویژگی‌های اسکرول
        const maxScrollDepth = scrollDepths.length > 0 ? Math.max(...scrollDepths.map(s => s.depth)) : 0;
        const scrollCount = scrollDepths.length;

        // ۴. ویژگی‌های hover
        const totalHoverCount = hoverEvents.length;
        const avgHoverDuration = hoverEvents.length > 0
            ? hoverEvents.reduce((s, h) => s + h.duration_ms, 0) / hoverEvents.length
            : 0;
        const maxHoverDuration = hoverEvents.length > 0
            ? Math.max(...hoverEvents.map(h => h.duration_ms))
            : 0;

        // ۵. ویژگی‌های زمانی
        const duration = this.data.duration_seconds || 0;
        const clicksPerMinute = duration > 0 ? (clicks.length / duration) * 60 : 0;

        // ۶. تشخیص دستگاه
        const isMobile = /Mobile|Android|iPhone/i.test(navigator.userAgent);

        return {
            total_clicks: clicks.length,
            unique_click_targets: uniqueTargets,
            price_related_clicks: priceRelated,
            review_related_clicks: reviewRelated,
            avg_mouse_speed: Math.round(avgMouseSpeed * 100) / 100,
            max_mouse_speed: Math.round(maxMouseSpeed * 100) / 100,
            mouse_hesitation_ratio: Math.round(hesitationRatio * 100) / 100,
            max_scroll_depth: maxScrollDepth,
            scroll_count: scrollCount,
            total_hover_count: totalHoverCount,
            avg_hover_duration: Math.round(avgHoverDuration),
            max_hover_duration: maxHoverDuration,
            duration_seconds: duration,
            clicks_per_minute: Math.round(clicksPerMinute * 10) / 10,
            is_mobile: isMobile,
            device_type: isMobile ? 'mobile' : 'desktop'
        };
    }
}

window.AITracker = AITracker;
window.aiTracker = new AITracker({
    apiKey: 'ai_sales_3e321ba882b5752e9571177831a8fb7d',
    apiUrl: 'http://localhost:3000/api/v1'
});