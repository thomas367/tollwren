import type { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import type { PriceVersionRepository } from '#modules/catalog/domain/repositories/priceVersionRepository.ts';
import type { Currency } from '#modules/catalog/domain/valueObjects/money.ts';

export interface GetLatestPriceVersionInput {
    planId: string;
    interval: BillingInterval;
    currency: Currency;
}

export class GetLatestPriceVersion {
    private readonly priceVersionRepository: PriceVersionRepository;

    constructor(priceVersionRepository: PriceVersionRepository) {
        this.priceVersionRepository = priceVersionRepository;
    }

    execute(input: GetLatestPriceVersionInput): Promise<PriceVersion | null> {
        return this.priceVersionRepository.findLatestVersion(input.planId, input.interval, input.currency);
    }
}
