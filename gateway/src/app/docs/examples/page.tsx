import { CodeBlock } from '@/components/docs/CodeBlock';

export default function ExamplesPage() {
    return (
        <div className="max-w-4xl mx-auto py-12">
            <h1 className="text-4xl font-bold mb-4">Examples</h1>
            <p className="text-xl text-gray-400 mb-12">
                Copy-paste examples for the most common integrations.
            </p>

            <h2 className="text-2xl font-semibold mb-4">Predict purchase probability</h2>
            <CodeBlock language="bash">
                {`curl -X POST https://your-gateway.com/api/v1/sales/predict \\
  -H "Content-Type: application/json" \\
  -d '{"session_id": "abc-123"}'`}
            </CodeBlock>

            <h2 className="text-2xl font-semibold mt-10 mb-4">Get personalized recommendations</h2>
            <CodeBlock language="bash">
                {`curl -X GET https://your-gateway.com/api/v1/recommendations/abc-123?limit=3 \\
  -H "Authorization: Bearer YOUR_API_KEY"`}
            </CodeBlock>

            <h2 className="text-2xl font-semibold mt-10 mb-4">Report an order webhook</h2>
            <CodeBlock language="bash">
                {`curl -X POST https://your-gateway.com/api/v1/orders/create \\
  -H "Content-Type: application/json" \\
  -d '{
    "customerId": "cust_1",
    "orderId": "ord_1",
    "total": 129.99,
    "items": [{ "id": "458", "name": "Gaming Mouse", "price": 55.5, "quantity": 1 }]
  }'`}
            </CodeBlock>
        </div>
    );
}