import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PriceVersionConflictError } from '#modules/catalog/domain/errors/priceVersionConflictError.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';

type CatalogDependencies = Parameters<typeof createCatalogRouter>[0];

const planId = 'c80109c5-e723-4a81-9214-d60994e9401e';

function setup() {
    const execute = jest.fn<CatalogDependencies['publishPriceVersion']['execute']>();
    const app = express();

    app.use(express.json());
    app.use(
        createCatalogRouter({
            createPlan: { execute: jest.fn<CatalogDependencies['createPlan']['execute']>() },
            publishPriceVersion: { execute },
            getLatestPriceVersion: {
                execute: jest.fn<CatalogDependencies['getLatestPriceVersion']['execute']>(),
            },
            authenticate: (_req, _res, next) => next(),
            authorizeAdmin: (_req, _res, next) => next(),
        }),
    );

    return { app, execute };
}

describe('POST /plans/:planId/priceVersions', () => {
    const body = { interval: 'MONTHLY', amountMinor: 1299, currency: 'EUR' };

    it('passes the plan ID and price to the use case and returns the published version', async () => {
        const { app, execute } = setup();
        const published = new PriceVersion({
            id: '36a5aa54-a1d4-4216-bd30-c2db293ae25e',
            planId,
            version: 2,
            interval: BillingInterval.MONTHLY,
            price: new Money({ amountMinor: 1299, currency: 'EUR' }),
        });
        execute.mockResolvedValue(published);

        const response = await request(app).post(`/plans/${planId}/priceVersions`).send(body).expect(201);

        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith(
            expect.objectContaining({
                planId,
                interval: BillingInterval.MONTHLY,
                price: published.price,
            }),
        );
        expect(response.body).toEqual({
            id: published.id,
            planId,
            version: 2,
            interval: 'MONTHLY',
            amountMinor: 1299,
            currency: 'EUR',
        });
    });

    it('returns 400 for an invalid plan ID before calling the use case', async () => {
        const { app, execute } = setup();

        await request(app).post('/plans/invalid-id/priceVersions').send(body).expect(400);

        expect(execute).not.toHaveBeenCalled();
    });

    it('returns 400 for an unsupported currency before calling the use case', async () => {
        const { app, execute } = setup();

        await request(app)
            .post(`/plans/${planId}/priceVersions`)
            .send({ ...body, currency: 'GBP' })
            .expect(400);

        expect(execute).not.toHaveBeenCalled();
    });

    it('returns 409 when price version publishing retries are exhausted', async () => {
        const { app, execute } = setup();

        execute.mockRejectedValueOnce(new PriceVersionConflictError());

        const response = await request(app).post(`/plans/${planId}/priceVersions`).send(body).expect(409);

        expect(response.body).toEqual({
            error: 'Price version already exists for this pricing sequence',
        });

        expect(execute).toHaveBeenCalledTimes(1);
    });
});
