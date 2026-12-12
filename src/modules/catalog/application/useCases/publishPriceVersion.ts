import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import type { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { FreePlanPriceError } from '#modules/catalog/domain/errors/freePlanPriceError.ts';
import { PlanNotFoundError } from '#modules/catalog/domain/errors/planNotFoundError.ts';
import { PriceVersionConflictError } from '#modules/catalog/domain/errors/priceVersionConflictError.ts';
import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';
import type { PriceVersionRepository } from '#modules/catalog/domain/repositories/priceVersionRepository.ts';
import type { Money } from '#modules/catalog/domain/valueObjects/money.ts';

export interface PublishPriceVersionInput {
    id: string;
    planId: string;
    interval: BillingInterval;
    price: Money;
}

const MAX_PUBLISH_ATTEMPTS = 3;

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
            throw new PlanNotFoundError(input.planId);
        }

        if (existingPlan.code === PlanCode.FREE && input.price.amountMinor > 0) {
            throw new FreePlanPriceError();
        }

        for (let attempt = 1; attempt <= MAX_PUBLISH_ATTEMPTS; attempt++) {
            const latestVersion = await this.priceVersionRepository.findLatestVersion(
                input.planId,
                input.interval,
                input.price.currency,
            );

            const newPriceVersion = new PriceVersion({
                id: input.id,
                planId: input.planId,
                version: latestVersion ? latestVersion.version + 1 : 1,
                interval: input.interval,
                price: input.price,
            });

            try {
                await this.priceVersionRepository.save(newPriceVersion);

                return newPriceVersion;
            } catch (error) {
                if (!(error instanceof PriceVersionConflictError) || attempt === MAX_PUBLISH_ATTEMPTS) {
                    throw error;
                }
            }
        }

        throw new PriceVersionConflictError();
    }
}
