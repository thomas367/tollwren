import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

import type { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import { PlanCodeAlreadyExistsError } from '#modules/catalog/domain/errors/planCodeAlreadyExistsError.ts';
import { parseCreatePlanRequest, toCreatePlanResponse } from '#modules/catalog/presentation/dtos/createPlanDto.ts';

export function createPlanHandler(createPlan: Pick<CreatePlan, 'execute'>): RequestHandler {
    return async (req, res, next) => {
        let input: ReturnType<typeof parseCreatePlanRequest>;

        try {
            input = parseCreatePlanRequest(req.body);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request body' });
            return;
        }

        try {
            const plan = await createPlan.execute({ id: randomUUID(), ...input });

            return res.status(201).json(toCreatePlanResponse(plan));
        } catch (error) {
            if (error instanceof PlanCodeAlreadyExistsError) {
                res.status(409).json({ error: error.message });
                return;
            }
            next(error);
        }
    };
}
