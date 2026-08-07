import { Callout } from '@/components/docs/Callout';

export default function FaqPage() {
    return (
        <div className="max-w-4xl mx-auto py-12">
            <h1 className="text-4xl font-bold mb-12">Frequently Asked Questions</h1>

            <div className="space-y-8">
                <section>
                    <h2 className="text-xl font-semibold mb-2">Is there a built-in store?</h2>
                    <p className="text-gray-300">
                        No. AI Sales Predictor connects to your existing external store (Shopify, WooCommerce,
                        Magento, or a custom PostgreSQL/MySQL store) through connectors and APIs.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-semibold mb-2">Do I need to write ML code?</h2>
                    <p className="text-gray-300">
                        No. The AI Engine trains and serves models automatically. Just install the SDK and configure
                        your store connection.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-semibold mb-2">What data does the SDK collect?</h2>
                    <p className="text-gray-300">
                        Behavior signals only: clicks, mouse movement, scroll depth, hover duration, device info, and
                        page URL. It never runs machine learning on the client.
                    </p>
                </section>

                <section>
                    <h2 className="text-xl font-semibold mb-2">How does the platform learn when a purchase happens?</h2>
                    <p className="text-gray-300">
                        Your store sends an order webhook. The gateway links the order to the matching session, marks
                        it as purchased, and feeds it as a training sample.
                    </p>
                </section>
            </div>

            <Callout type="info" className="mt-12">
                Still have questions? Check the API Reference for endpoint details.
            </Callout>
        </div>
    );
}