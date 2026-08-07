/* AI Sales Predictor - SDK (ai-tracker.js)
 *
 * Standalone browser tracker installed by external stores. Collects raw
 * behavior signals only (clicks, mouse movement, scroll depth, hover duration,
 * device info, URL, referrer) and extracts a lightweight feature vector.
 *
 * NO machine learning runs on the client. All analysis happens on the AI Engine.
 *
 * Usage:
 *   <script src="ai-tracker.js"></script>
 *   <script>
 *     new AITracker({
 *       apiKey: "YOUR_API_KEY",
 *       apiUrl: "https://your-gateway.com/api/v1"
 *     });
 *   </script>
 *
 * Data is sent to POST {apiUrl}/behavior/collect via navigator.sendBeacon()
 * when the page is unloaded or becomes hidden.
 */
(function (global) {
  'use strict';

  var DEFAULT_API_URL = 'http://localhost:3000/api/v1';

  function AITracker(config) {
    config = config || {};
    this.apiKey = config.apiKey;
    this.apiUrl = (config.apiUrl || DEFAULT_API_URL).replace(/\/+$/, '');
    this.debug = config.debug === true;

    this.sessionId =
      'session_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    this.startTime = Date.now();
    this.userId = null;

    this.clicks = [];
    this.mousePath = [];
    this.scrollDepths = [];
    this.hoverEvents = [];
    this.maxMouseInterval = Math.max(1, Math.round(1000 / (config.sampleRate || 3)));

    if (config.autoStart !== false) {
      this.init();
    }
  }

  AITracker.VERSION = '1.0.0';

  /* ------------------------------ Public -------------------------------- */

  AITracker.prototype.init = function () {
    this._readUser();
    this.trackClicks();
    this.trackMouse();
    this.trackScroll();
    this.trackHover();
    this.setupSendOnExit();
    this._log('session started', this.sessionId);
    return this;
  };

  AITracker.prototype.trackClicks = function () {
    var self = this;
    document.addEventListener(
      'click',
      function (e) {
        var t = e.target;
        var link = t.closest ? t.closest('a') : null;
        self.clicks.push({
          tag: t.tagName,
          text: (t.textContent || '').trim().slice(0, 100),
          className: (t.className || '').slice(0, 100),
          id: t.id || '',
          href: (link && link.href) || '',
          x: e.clientX,
          y: e.clientY,
          time: Date.now()
        });
        if (self.clicks.length > 500) self.clicks.splice(0, 100);
      },
      { passive: true }
    );
  };

  AITracker.prototype.trackMouse = function () {
    var self = this;
    var lastTime = 0;
    document.addEventListener(
      'mousemove',
      function (e) {
        var now = Date.now();
        if (now - lastTime > self.maxMouseInterval) {
          lastTime = now;
          self.mousePath.push({ x: e.clientX, y: e.clientY, time: now });
          if (self.mousePath.length > 400) self.mousePath.splice(0, 50);
        }
      },
      { passive: true }
    );
  };

  AITracker.prototype.trackScroll = function () {
    var self = this;
    window.addEventListener(
      'scroll',
      function () {
        var denominator = Math.max(
          document.body.scrollHeight - window.innerHeight,
          1
        );
        var depth = Math.round((window.scrollY / denominator) * 100);
        self.scrollDepths.push({ depth: depth, time: Date.now() });
        if (self.scrollDepths.length > 150) self.scrollDepths.splice(0, 20);
      },
      { passive: true }
    );
  };

  AITracker.prototype.trackHover = function () {
    var self = this;
    var current = null;
    var timer = 0;

    function isInteresting(target) {
      var tag = target.tagName || '';
      return (
        tag === 'A' ||
        tag === 'BUTTON' ||
        (target.closest &&
          target.closest(
            '.product, [class*="product"], [data-product-id], [itemprop="price"]'
          )) !== null
      );
    }

    document.addEventListener(
      'mouseover',
      function (e) {
        var t = e.target;
        if (!isInteresting(t) || current === t) return;
        current = t;
        timer = Date.now();
      },
      { passive: true }
    );

    document.addEventListener(
      'mouseout',
      function () {
        if (current && timer) {
          var duration = Date.now() - timer;
          if (duration > 300) {
            self.hoverEvents.push({
              tag: current.tagName,
              text: (current.textContent || '').trim().slice(0, 100),
              className: (current.className || '').slice(0, 100),
              duration_ms: duration,
              time: Date.now()
            });
          }
          current = null;
          timer = 0;
        }
      },
      { passive: true }
    );
  };

  AITracker.prototype.setupSendOnExit = function () {
    var self = this;
    var sent = false;
    var send = function () {
      if (sent) return;
      sent = true;
      self.sendSession();
    };

    window.addEventListener('beforeunload', send);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') send();
    });
  };

  AITracker.prototype.extractFeatures = function () {
    var clicks = this.clicks;
    var path = this.mousePath;
    var scrolls = this.scrollDepths;
    var hovers = this.hoverEvents;
    var duration = Math.floor((Date.now() - this.startTime) / 1000);

    var uniqueTargets = new Set(
      clicks.map(function (c) {
        return c.text;
      })
    ).size;

    var priceKws = ['price', 'discount', '$', 'fa-', 'tooman', 'riyal'];
    var priceRelated = clicks.filter(function (c) {
      var s = (c.text + c.className).toLowerCase();
      return priceKws.some(function (kw) {
        return s.indexOf(kw) >= 0;
      });
    }).length;

    var reviewKws = ['review', 'rating', 'reviews', 'comment'];
    var reviewRelated = clicks.filter(function (c) {
      var s = (c.text + c.className).toLowerCase();
      return reviewKws.some(function (kw) {
        return s.indexOf(kw) >= 0;
      });
    }).length;

    var speeds = [];
    for (var i = 1; i < path.length; i++) {
      var dx = path[i].x - path[i - 1].x;
      var dy = path[i].y - path[i - 1].y;
      var dt = Math.max(path[i].time - path[i - 1].time, 1);
      speeds.push(Math.sqrt(dx * dx + dy * dy) / dt);
    }
    var avgSpeed = 0;
    var maxSpeed = 0;
    if (speeds.length) {
      avgSpeed =
        speeds.reduce(function (a, b) {
          return a + b;
        }, 0) / speeds.length;
      maxSpeed = Math.max.apply(Math, speeds);
    }
    var hesitation =
      speeds.length > 0
        ? speeds.filter(function (s) {
            return s < 0.1;
          }).length / speeds.length
        : 0;

    var maxScroll = 0;
    if (scrolls.length) {
      maxScroll = Math.max.apply(
        Math,
        scrolls.map(function (s) {
          return s.depth;
        })
      );
    }

    var avgHover = 0;
    var maxHover = 0;
    if (hovers.length) {
      avgHover =
        hovers.reduce(function (s, h) {
          return s + h.duration_ms;
        }, 0) / hovers.length;
      maxHover = Math.max.apply(
        Math,
        hovers.map(function (h) {
          return h.duration_ms;
        })
      );
    }

    var clicksPerMin = duration > 0 ? (clicks.length / duration) * 60 : 0;
    var isMobile = /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent);

    return {
      total_clicks: clicks.length,
      unique_click_targets: uniqueTargets,
      price_related_clicks: priceRelated,
      review_related_clicks: reviewRelated,
      avg_mouse_speed: Math.round(avgSpeed * 100) / 100,
      max_mouse_speed: Math.round(maxSpeed * 100) / 100,
      mouse_hesitation_ratio: Math.round(hesitation * 100) / 100,
      max_scroll_depth: maxScroll,
      scroll_count: scrolls.length,
      total_hover_count: hovers.length,
      avg_hover_duration: Math.round(avgHover),
      max_hover_duration: maxHover,
      duration_seconds: duration,
      clicks_per_minute: Math.round(clicksPerMin * 10) / 10,
      is_mobile: isMobile,
      device_type: isMobile ? 'mobile' : 'desktop'
    };
  };

  AITracker.prototype.sendSession = function () {
    var duration = Math.floor((Date.now() - this.startTime) / 1000);
    var user = this._readUser();
    var payload = {
      api_key: this.apiKey,
      user_id: user || undefined,
      customer_id: user || undefined,
      session_id: this.sessionId,
      page_url: window.location.href,
      referrer: document.referrer,
      device: this._deviceInfo(),
      start_time: new Date(this.startTime).toISOString(),
      end_time: new Date().toISOString(),
      duration_seconds: duration,
      total_clicks: this.clicks.length,
      max_scroll_depth: this._maxScroll(),
      clicks: this.clicks.slice(-50),
      mouse_path: this.mousePath.slice(-60),
      scroll_samples: this.scrollDepths.slice(-30),
      hover_samples: this.hoverEvents.slice(-20),
      features: this.extractFeatures()
    };

    var url = this.apiUrl + '/behavior/collect';
    if (navigator.sendBeacon) {
      var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
    } else {
      var req = new XMLHttpRequest();
      req.open('POST', url, true);
      req.setRequestHeader('Content-Type', 'application/json');
      req.send(JSON.stringify(payload));
    }
    this._log('sent session', this.sessionId, duration + 's');
  };

  AITracker.prototype.getSessionId = function () {
    return this.sessionId;
  };

  AITracker.prototype.setUserId = function (id) {
    this.userId = id;
    if (global.localStorage) {
      try {
        global.localStorage.setItem('ais_user_id', String(id));
      } catch (e) {}
    }
    this._log('user id set', id);
  };

  AITracker.prototype.getUserId = function () {
    return this._readUser();
  };

  /* ------------------------------ Internals ------------------------------ */

  AITracker.prototype._deviceInfo = function () {
    return {
      screen:
        (global.screen && global.screen.width + 'x' + global.screen.height) ||
        'unknown',
      platform: navigator.platform || '',
      language: navigator.language || '',
      user_agent: (navigator.userAgent || '').slice(0, 100)
    };
  };

  AITracker.prototype._readUser = function () {
    if (this.userId) return this.userId;
    if (global.__AIS_USER_ID__) return global.__AIS_USER_ID__;
    if (global.localStorage) {
      try {
        var stored = global.localStorage.getItem('ais_user_id');
        if (stored) {
          this.userId = stored;
          return stored;
        }
      } catch (e) {}
    }
    var meta = document.querySelector('meta[name="ai-user-id"]');
    if (meta && meta.content) {
      this.userId = meta.content;
      return meta.content;
    }
    var match = document.cookie.match(/(?:^|;\s*)ais_user_id=([^;]+)/);
    if (match) {
      this.userId = decodeURIComponent(match[1]);
      return this.userId;
    }
    return null;
  };

  AITracker.prototype._maxScroll = function () {
    var max = 0;
    for (var i = 0; i < this.scrollDepths.length; i++) {
      if (this.scrollDepths[i].depth > max) max = this.scrollDepths[i].depth;
    }
    return max;
  };

  AITracker.prototype._log = function () {
    if (!this.debug) return;
    if (window.console && window.console.log) {
      window.console.log.apply(
        window.console,
        ['[ai-tracker]'].concat([].slice.call(arguments))
      );
    }
  };

  global.AITracker = AITracker;
})(window);