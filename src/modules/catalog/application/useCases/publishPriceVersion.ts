import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';
import type { PriceVersionRepository } from '#modules/catalog/domain/repositories/priceVersionRepository.ts';
import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';

export interface PublishPriceVersionInput {
    id: string;
    planId: string;
    interval: BillingInterval;
    price: Money;
}

export class PublishPriceVersion {
    private readonly planRepository: PlanRepository;
    private readonly priceVersionRepository: PriceVersionRepository;

    constructor(planRepository: PlanRepository, priceVersionRepository: PriceVersionRepository) {
        this.planRepository = planRepository;
        this.priceVersionRepository = priceVersionRepository;
    }

    async execute(input: PublishPriceVersionInput): Promise<PriceVersion> {
        const existingPlan = await this.planRepository.findById(input.planId);
        if (!existingPlan) {
            throw new Error(`Plan with ID ${input.planId} does not exist`);
        }

        const latestVersion = await this.priceVersionRepository.findLatestVersion(
            input.planId,
            input.interval,
            input.price.currency,
        );
        const newVersionNumber = latestVersion ? latestVersion.version + 1 : 1;

        const newPriceVersion = new PriceVersion({
            id: input.id,
            planId: input.planId,
            version: newVersionNumber,
            interval: input.interval,
            price: input.price,
        });

        await this.priceVersionRepository.save(newPriceVersion);

        return newPriceVersion;
    }
}
