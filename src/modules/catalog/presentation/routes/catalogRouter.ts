import { Router } from 'express';
import type { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import { createPlanHandler } from '#modules/catalog/presentation/handlers/createPlanHandler.ts';

export function createCatalogRouter(createPlan: Pick<CreatePlan, 'execute'>): Router {
    const router = Router();

    router.post('/plans', createPlanHandler(createPlan));

    return router;
}
