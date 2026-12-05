import type { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import type { Currency } from '#modules/catalog/domain/valueObjects/money.ts';

export interface PriceVersionRepository {
    findById(id: string): Promise<PriceVersion | null>;

    findLatestVersion(planId: string, interval: BillingInterval, currency: Currency): Promise<PriceVersion | null>;

    save(priceVersion: PriceVersion): Promise<void>;
}
