import type { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import type { PriceVersionRepository } from '#modules/catalog/domain/repositories/priceVersionRepository.ts';
import type { Currency } from '#modules/catalog/domain/valueObjects/money.ts';

export class InMemoryPriceVersionRepository implements PriceVersionRepository {
    private readonly prices = new Map<string, PriceVersion>();

    async findById(id: string): Promise<PriceVersion | null> {
        const priceVersion = this.prices.get(id);

        return priceVersion || null;
    }

    async findLatestVersion(
        planId: string,
        interval: BillingInterval,
        currency: Currency,
    ): Promise<PriceVersion | null> {
        const priceVersions = Array.from(this.prices.values()).filter(
            (priceVersion) =>
                priceVersion.planId === planId &&
                priceVersion.interval === interval &&
                priceVersion.price.currency === currency,
        );

        if (priceVersions.length === 0) {
            return null;
        }

        const latestPriceVersion = priceVersions.reduce((latest, current) =>
            current.version > latest.version ? current : latest,
        );

        return latestPriceVersion;
    }

    async save(priceVersion: PriceVersion): Promise<void> {
        const existingPriceVersion = await this.findById(priceVersion.id);
        if (existingPriceVersion) {
            throw new Error(`A price version with id ${priceVersion.id} already exists`);
        }

        this.prices.set(priceVersion.id, priceVersion);
    }
}
