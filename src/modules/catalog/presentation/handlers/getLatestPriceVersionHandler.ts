import type { RequestHandler } from 'express';

import type { GetLatestPriceVersion } from '#modules/catalog/application/useCases/getLatestPriceVersion.ts';
import {
    parseGetLatestPriceVersionQuery,
    toGetLatestPriceVersionResponse,
} from '#modules/catalog/presentation/dtos/getLatestPriceVersionDto.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getLatestPriceVersionHandler(
    getLatestPriceVersion: Pick<GetLatestPriceVersion, 'execute'>,
): RequestHandler<{ planId: string }> {
    return async (req, res, next) => {
        const { planId } = req.params;

        if (!UUID_REGEX.test(planId)) {
            res.status(400).json({ error: 'Invalid plan ID' });
            return;
        }

        let input: ReturnType<typeof parseGetLatestPriceVersionQuery>;

        try {
            input = parseGetLatestPriceVersionQuery(req.query);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request query' });
            return;
        }

        try {
            const latestPriceVersion = await getLatestPriceVersion.execute({
                planId,
                interval: input.interval,
                currency: input.currency,
            });

            if (latestPriceVersion === null) {
                res.status(404).json({ error: 'No price published for this plan, interval, and currency' });
                return;
            }

            res.status(200).json(toGetLatestPriceVersionResponse(latestPriceVersion));
        } catch (error) {
            next(error);
        }
    };
}
