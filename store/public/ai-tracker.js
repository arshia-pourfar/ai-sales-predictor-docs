// public/ai-tracker.js - AI Tracker v5 (Feature Extraction)
console.log('📦 AI Tracker v5 - Feature Collector');

class AITracker {
    constructor(config) {
        this.apiKey = config.apiKey;
        this.apiUrl = config.apiUrl || 'http://localhost:3000/api/v1';
        this.sessionId = 'session_' + Date.now();
        this.userId = null;

        // داده‌های خام
        this.data = {
            session_id: this.sessionId,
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

    init() {
        this.userId = this._readUserId();
        this.trackClicks();
        this.trackMouse();
        this.trackScroll();
        this.trackHover();
        this.setupSendOnExit();
        console.log('🚀 Feature Collector started:', this.sessionId);
    }

    getSessionId() {
        return this.sessionId;
    }

    setUserId(userId) {
        if (!userId) return;
        this.userId = String(userId);
        try {
            localStorage.setItem('ai_user_id', this.userId);
            window.__AIS_USER_ID__ = this.userId;
        } catch (err) {
            // localStorage مسدود است
        }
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
            customer_id: this.userId,
            user_id: this.userId,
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