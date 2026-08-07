import type { StoreConnector } from './connector';
import type { StoreType } from './types';
import { PostgresConnector, PostgresTableMap } from './postgres';
import { MySQLConnector, MySQLTableMap } from './mysql';
import { ShopifyConnector } from './shopify';
import { WooCommerceConnector } from './woocommerce';

export interface CreateConnectorOptions {
    config: Record<string, unknown>;
    map?: PostgresTableMap & MySQLTableMap;
}

/**
 * Factory that builds the correct connector instance for a store type.
 *
 * ```ts
 * const connector = createConnector('POSTGRES', {
 *   config: { host, database, username, password },
 *   map: { productsTable: 'products' },
 * });
 * ```
 */
export function createConnector(
    type: StoreType,
    { config, map = {} }: CreateConnectorOptions
): StoreConnector {
    switch (type) {
        case 'POSTGRES':
            return new PostgresConnector(config, map);
        case 'MYSQL':
            return new MySQLConnector(config, map);
        case 'SHOPIFY':
            return new ShopifyConnector(config);
        case 'WOOCOMMERCE':
            return new WooCommerceConnector(config);
        case 'CUSTOM':
            throw new Error(
                'CUSTOM connectors require an explicit implementation. Use one of the built-in connectors.'
            );
        default:
            throw new Error(`Unsupported store type: ${String(type)}`);
    }
}