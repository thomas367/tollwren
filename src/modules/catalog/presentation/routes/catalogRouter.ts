import { Router } from 'express';

import type { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import type { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { createPlanHandler } from '#modules/catalog/presentation/handlers/createPlanHandler.ts';
import { publishPriceVersionHandler } from '#modules/catalog/presentation/handlers/publishPriceVersionHandler.ts';

interface CatalogRouterDependencies {
    createPlan: Pick<CreatePlan, 'execute'>;
    publishPriceVersion: Pick<PublishPriceVersion, 'execute'>;
}

export function createCatalogRouter({ createPlan, publishPriceVersion }: CatalogRouterDependencies): Router {
    const router = Router();

    router.post('/plans', createPlanHandler(createPlan));
    router.post('/plans/:planId/priceVersions', publishPriceVersionHandler(publishPriceVersion));

    return router;
}
