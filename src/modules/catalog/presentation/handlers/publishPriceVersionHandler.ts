import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

import type { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { FreePlanPriceError } from '#modules/catalog/domain/errors/freePlanPriceError.ts';
import { PlanNotFoundError } from '#modules/catalog/domain/errors/planNotFoundError.ts';
import { PriceVersionConflictError } from '#modules/catalog/domain/errors/priceVersionConflictError.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import {
    parsePublishPriceVersionRequest,
    toPublishPriceVersionResponse,
} from '#modules/catalog/presentation/dtos/publishPriceVersionDto.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function publishPriceVersionHandler(
    publishPriceVersion: Pick<PublishPriceVersion, 'execute'>,
): RequestHandler<{ planId: string }> {
    return async (req, res, next) => {
        const { planId } = req.params;

        if (!UUID_REGEX.test(planId)) {
            res.status(400).json({ error: 'Invalid plan ID' });
            return;
        }

        let input: ReturnType<typeof parsePublishPriceVersionRequest>;

        try {
            input = parsePublishPriceVersionRequest(req.body);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request body' });
            return;
        }

        try {
            const priceVersion = await publishPriceVersion.execute({
                id: randomUUID(),
                planId,
                interval: input.interval,
                price: new Money({ amountMinor: input.amountMinor, currency: input.currency }),
            });

            res.status(201).json(toPublishPriceVersionResponse(priceVersion));
        } catch (error) {
            if (error instanceof PlanNotFoundError) {
                res.status(404).json({ error: error.message });
                return;
            }
            if (error instanceof FreePlanPriceError) {
                res.status(400).json({ error: error.message });
                return;
            }
            if (error instanceof PriceVersionConflictError) {
                res.status(409).json({ error: error.message });
                return;
            }
            next(error);
        }
    };
}
