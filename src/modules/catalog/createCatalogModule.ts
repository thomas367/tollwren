import type { Pool } from 'pg';

import { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import { GetLatestPriceVersion } from '#modules/catalog/application/useCases/getLatestPriceVersion.ts';
import { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { PostgresPlanRepository } from '#modules/catalog/infrastructure/repositories/postgresPlanRepository.ts';
import { PostgresPriceVersionRepository } from '#modules/catalog/infrastructure/repositories/postgresPriceVersionRepository.ts';

export function createCatalogModule(pool: Pool): {
    createPlan: CreatePlan;
    publishPriceVersion: PublishPriceVersion;
    getLatestPriceVersion: GetLatestPriceVersion;
} {
    const planRepository = new PostgresPlanRepository(pool);
    const priceVersionRepository = new PostgresPriceVersionRepository(pool);

    const createPlanUseCase = new CreatePlan(planRepository);
    const publishPriceVersionUseCase = new PublishPriceVersion(planRepository, priceVersionRepository);
    const getLatestPriceVersionUseCase = new GetLatestPriceVersion(priceVersionRepository);

    return {
        createPlan: createPlanUseCase,
        publishPriceVersion: publishPriceVersionUseCase,
        getLatestPriceVersion: getLatestPriceVersionUseCase,
    };
}
