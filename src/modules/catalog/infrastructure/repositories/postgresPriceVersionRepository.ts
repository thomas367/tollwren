import type { Pool } from 'pg';

import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PriceVersionConflictError } from '#modules/catalog/domain/errors/priceVersionConflictError.ts';
import type { PriceVersionRepository } from '#modules/catalog/domain/repositories/priceVersionRepository.ts';
import { type Currency, Money } from '#modules/catalog/domain/valueObjects/money.ts';

interface PriceVersionRow {
    id: string;
    plan_id: string;
    version: number;
    interval: BillingInterval;
    amount_minor: number;
    currency: Currency;
}

export class PostgresPriceVersionRepository implements PriceVersionRepository {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async findById(id: string): Promise<PriceVersion | null> {
        const result = await this.pool.query<PriceVersionRow>('SELECT * FROM price_versions WHERE id = $1', [id]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async findLatestVersion(
        planId: string,
        interval: BillingInterval,
        currency: Currency,
    ): Promise<PriceVersion | null> {
        const result = await this.pool.query<PriceVersionRow>(
            'SELECT * FROM price_versions WHERE plan_id = $1 AND interval = $2 AND currency = $3 ORDER BY version DESC LIMIT 1',
            [planId, interval, currency],
        );

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async save(priceVersion: PriceVersion): Promise<void> {
        const query = `
        INSERT INTO price_versions (id, plan_id, version, interval, amount_minor, currency)
        VALUES ($1, $2, $3, $4, $5, $6)
    `;

        try {
            await this.pool.query(query, [
                priceVersion.id,
                priceVersion.planId,
                priceVersion.version,
                priceVersion.interval,
                priceVersion.price.amountMinor,
                priceVersion.price.currency,
            ]);
        } catch (error) {
            if (
                error instanceof Error &&
                'code' in error &&
                error.code === '23505' &&
                'constraint' in error &&
                error.constraint === 'price_versions_plan_id_interval_currency_version_key'
            ) {
                throw new PriceVersionConflictError();
            }

            throw error;
        }
    }

    private toDomain(row: PriceVersionRow): PriceVersion {
        const money = new Money({ amountMinor: row.amount_minor, currency: row.currency });

        return new PriceVersion({
            id: row.id,
            planId: row.plan_id,
            version: row.version,
            interval: row.interval,
            price: money,
        });
    }
}
