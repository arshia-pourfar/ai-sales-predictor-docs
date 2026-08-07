# AI Sales Predictor — SDK

Standalone browser tracker installed by external stores. Collects raw behavior
signals and extracts a feature vector. **No machine learning runs on the client.**

## Install

```html
<script src="https://your-gateway.com/sdk/ai-tracker.js"></script>
<script>
  new AITracker({
    apiKey: 'YOUR_API_KEY',
    apiUrl: 'https://your-gateway.com/api/v1',
    debug: true
  });
</script>
```

## Options

| Option       | Type    | Default                    | Description                                   |
|--------------|---------|----------------------------|-----------------------------------------------|
| `apiKey`     | string  | —                          | SDK API key used to authenticate to the gateway |
| `apiUrl`     | string  | `http://localhost:3000/api/v1` | Gateway base URL                           |
| `debug`      | boolean | `false`                    | Log collected data to the browser console     |
| `sampleRate` | number  | `3`                        | Mouse path samples per second (sampling rate) |
| `autoStart`  | boolean | `true`                     | Set to `false` to start tracking manually     |

## Methods

- `init()` — attach all event listeners
- `trackClicks()` — click events
- `trackMouse()` — mouse movement path
- `trackScroll()` — scroll depth
- `trackHover()` — element hover duration
- `extractFeatures()` — compute the feature vector
- `sendSession()` — POST the whole session payload
- `getSessionId()` / `getUserId()` — current IDs
- `setUserId(id)` — tell the tracker who is browsing (for purchase linking)

## Payload

Sent to `POST {apiUrl}/behavior/collect` via `navigator.sendBeacon()`:

```json
{
  "api_key": "...",
  "user_id": "...",
  "customer_id": "...",
  "session_id": "session_...",
  "page_url": "https://store.example.com/products/458",
  "referrer": "...",
  "device": { "screen": "1920x1080", "user_agent": "..." },
  "duration_seconds": 45,
  "clicks": [ ],
  "mouse_path": [ ],
  "scroll_samples": [ ],
  "hover_samples": [ ],
  "features": {
    "total_clicks": 12,
    "unique_click_targets": 8,
    "price_related_clicks": 3,
    "review_related_clicks": 2,
    "avg_mouse_speed": 0.5,
    "max_mouse_speed": 2.1,
    "mouse_hesitation_ratio": 0.1,
    "max_scroll_depth": 75,
    "scroll_count": 6,
    "total_hover_count": 4,
    "avg_hover_duration": 800,
    "max_hover_duration": 1500,
    "duration_seconds": 45,
    "clicks_per_minute": 16,
    "is_mobile": false,
    "device_type": "desktop"
  }
}
```

## Purchase linking

When a user signs in, tell the tracker so orders for that customer can be
linked to their browsing session (required for accurate auto-labeling):

```js
AITracker.setUserId(customerKey);
// or set a <meta name="ai-user-id" content="..."> tag / __AIS_USER_ID__ global
```