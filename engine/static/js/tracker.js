// static/js/tracker.js
class CustomerBehaviorTracker {
    constructor(apiEndpoint) {
        this.apiEndpoint = apiEndpoint;
        this.sessionId = this.generateSessionId();
        this.mouseEvents = [];
        this.lastSendTime = Date.now();
        this.init();
    }

    init() {
        this.trackMouseMovement();
        this.trackClicks();
        this.trackScroll();
        this.trackSearch();
        this.trackPageViews();
    }

    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    trackMouseMovement() {
        let lastPosition = { x: 0, y: 0 };
        
        document.addEventListener('mousemove', (e) => {
            const event = {
                type: 'mousemove',
                x: e.clientX,
                y: e.clientY,
                target: e.target.tagName,
                targetClass: e.target.className,
                targetId: e.target.id,
                timestamp: Date.now()
            };
            
            this.mouseEvents.push(event);
            
            // ارسال هر 500ms
            if (Date.now() - this.lastSendTime > 500) {
                this.sendEvents();
            }
        });
    }

    trackSearch() {
        const searchInput = document.querySelector('input[type="search"]');
        if (searchInput) {
            searchInput.addEventListener('keyup', (e) => {
                if (e.key === 'Enter') {
                    this.sendSearchEvent(e.target.value);
                }
            });
        }
    }

    sendSearchEvent(query) {
        fetch(`${this.apiEndpoint}/api/v1/behavior/search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                session_id: this.sessionId,
                query: query,
                timestamp: Date.now()
            })
        });
    }

    sendEvents() {
        if (this.mouseEvents.length === 0) return;
        
        fetch(`${this.apiEndpoint}/api/v1/behavior/mouse`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                session_id: this.sessionId,
                events: this.mouseEvents
            })
        });
        
        this.mouseEvents = [];
        this.lastSendTime = Date.now();
    }
}

// راه‌اندازی
const tracker = new CustomerBehaviorTracker('http://localhost:8000');