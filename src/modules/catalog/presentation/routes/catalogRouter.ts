import { type RequestHandler, Router } from 'express';

import type { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import type { GetLatestPriceVersion } from '#modules/catalog/application/useCases/getLatestPriceVersion.ts';
import type { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { createPlanHandler } from '#modules/catalog/presentation/handlers/createPlanHandler.ts';
import { getLatestPriceVersionHandler } from '#modules/catalog/presentation/handlers/getLatestPriceVersionHandler.ts';
import { publishPriceVersionHandler } from '#modules/catalog/presentation/handlers/publishPriceVersionHandler.ts';

interface CatalogRouterDependencies {
    createPlan: Pick<CreatePlan, 'execute'>;
    publishPriceVersion: Pick<PublishPriceVersion, 'execute'>;
    getLatestPriceVersion: Pick<GetLatestPriceVersion, 'execute'>;
    authenticate: RequestHandler;
    authorizeAdmin: RequestHandler;
}

export function createCatalogRouter({
    createPlan,
    publishPriceVersion,
    getLatestPriceVersion,
    authenticate,
    authorizeAdmin,
}: CatalogRouterDependencies): Router {
    const router = Router();

    router.post('/plans', authenticate, authorizeAdmin, createPlanHandler(createPlan));
    router.post(
        '/plans/:planId/priceVersions',
        authenticate,
        authorizeAdmin,
        publishPriceVersionHandler(publishPriceVersion),
    );
    router.get('/plans/:planId/priceVersions/latest', getLatestPriceVersionHandler(getLatestPriceVersion));

    return router;
}
