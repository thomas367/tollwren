import type { Pool } from 'pg';

import { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { PostgresPlanRepository } from '#modules/catalog/infrastructure/repositories/postgresPlanRepository.ts';
import { PostgresPriceVersionRepository } from '#modules/catalog/infrastructure/repositories/postgresPriceVersionRepository.ts';

export function createCatalogModule(pool: Pool): {
    createPlan: CreatePlan;
    publishPriceVersion: PublishPriceVersion;
} {
    const planRepository = new PostgresPlanRepository(pool);
    const priceVersionRepository = new PostgresPriceVersionRepository(pool);

    const createPlanUseCase = new CreatePlan(planRepository);
    const publishPriceVersionUseCase = new PublishPriceVersion(planRepository, priceVersionRepository);

    return {
        createPlan: createPlanUseCase,
        publishPriceVersion: publishPriceVersionUseCase,
    };
}
