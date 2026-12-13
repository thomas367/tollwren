import type { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PriceVersionConflictError } from '#modules/catalog/domain/errors/priceVersionConflictError.ts';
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
        if (this.prices.has(priceVersion.id)) {
            throw new Error(`A price version with id ${priceVersion.id} already exists`);
        }

        const existingVersion = Array.from(this.prices.values()).some(
            (existing) =>
                existing.planId === priceVersion.planId &&
                existing.interval === priceVersion.interval &&
                existing.price.currency === priceVersion.price.currency &&
                existing.version === priceVersion.version,
        );

        if (existingVersion) {
            throw new PriceVersionConflictError();
        }

        this.prices.set(priceVersion.id, priceVersion);
    }
}
