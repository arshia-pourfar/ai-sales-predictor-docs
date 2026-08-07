import { CodeBlock } from '@/components/docs/CodeBlock';
import { Callout } from '@/components/docs/Callout';

export default function SdkPage() {
    return (
        <div className="max-w-4xl mx-auto py-12">
            <h1 className="text-4xl font-bold mb-4">SDK</h1>
            <p className="text-xl text-gray-400 mb-12">
                Drop a single script into your store to start collecting behavior signals.
            </p>

            <h2 className="text-2xl font-semibold mb-4">Include the Tracker</h2>
            <CodeBlock language="html">
                {`<script src="https://cdn.ai-sales.com/ai-tracker.js"></script>
<script>
  window.AITracker = new AITracker({
    apiKey: 'YOUR_API_KEY',
    apiUrl: 'https://your-gateway.com/api/v1'
  });
  window.AITracker.init();
</script>`}
            </CodeBlock>

            <Callout type="warning" className="mt-8">
                The SDK only collects and extracts features on the client. All machine learning runs on the AI Engine.
            </Callout>

            <h2 className="text-2xl font-semibold mt-8 mb-4">What it tracks</h2>
            <ul className="list-disc list-inside space-y-2 text-gray-300">
                <li>Click events (target element, coordinates, timestamp)</li>
                <li>Mouse movement path</li>
                <li>Scroll depth</li>
                <li>Element hover duration</li>
                <li>Device information</li>
                <li>Current URL and referrer</li>
            </ul>

            <h2 className="text-2xl font-semibold mt-8 mb-4">Page-level payload</h2>
            <CodeBlock language="json">
                {`{
  "api_key": "YOUR_API_KEY",
  "session_id": "abc-123",
  "page_url": "https://store.example.com/products/458",
  "device": { "type": "desktop", "ua": "..." },
  "duration_seconds": 45,
  "clicks": [],
  "mouse_path": [],
  "scroll_samples": [],
  "hover_samples": [],
  "features": { "totalClicks": 12, "durationSeconds": 45 }
}`}
            </CodeBlock>
        </div>
    );
}