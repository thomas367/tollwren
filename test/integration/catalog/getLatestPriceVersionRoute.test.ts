import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';

type CatalogDependencies = Parameters<typeof createCatalogRouter>[0];

const planId = '2b309447-273f-41ae-80e7-ab5a988e40cc';
const priceVersionId = '75d5f895-bd77-4b2a-91af-c5953a378000';
const path = `/plans/${planId}/priceVersions/latest`;
const monthlyEur = { interval: BillingInterval.MONTHLY, currency: 'EUR' } as const;

function setup() {
    const execute = jest.fn<CatalogDependencies['getLatestPriceVersion']['execute']>();
    const app = express();

    app.use(
        createCatalogRouter({
            createPlan: { execute: jest.fn<CatalogDependencies['createPlan']['execute']>() },
            getLatestPriceVersion: { execute },
            publishPriceVersion: { execute: jest.fn<CatalogDependencies['publishPriceVersion']['execute']>() },
            authenticate: () => {
                throw new Error('Public endpoint should not require authentication');
            },
            authorizeAdmin: () => {
                throw new Error('Public endpoint should not require authorization');
            },
        }),
    );

    return { app, execute };
}

describe('GET /plans/:planId/priceVersions/latest', () => {
    it.each([
        { interval: BillingInterval.MONTHLY, currency: 'EUR', amountMinor: 1499, amount: '14.99' },
        { interval: BillingInterval.ANNUAL, currency: 'USD', amountMinor: 5, amount: '0.05' },
        { interval: BillingInterval.MONTHLY, currency: 'EUR', amountMinor: 0, amount: '0.00' },
    ] as const)(
        'returns 200 for a $interval $currency price of $amount',
        async ({ interval, currency, amountMinor, amount }) => {
            const { app, execute } = setup();

            execute.mockResolvedValue(
                new PriceVersion({
                    id: priceVersionId,
                    planId,
                    version: 2,
                    interval,
                    price: new Money({ amountMinor, currency }),
                }),
            );

            const response = await request(app).get(path).query({ interval, currency }).expect(200);

            expect(execute).toHaveBeenCalledTimes(1);
            expect(execute).toHaveBeenCalledWith({ planId, interval, currency });
            expect(response.body).toEqual({
                id: priceVersionId,
                planId,
                version: 2,
                interval,
                amountMinor,
                currency,
                amount,
            });
        },
    );

    it('returns 404 when no price has been published for the requested combination', async () => {
        const { app, execute } = setup();
        execute.mockResolvedValue(null);

        const response = await request(app).get(path).query(monthlyEur).expect(404);

        expect(response.body).toEqual({
            error: 'No price published for this plan, interval, and currency',
        });
        expect(execute).toHaveBeenCalledWith({ planId, ...monthlyEur });
    });

    it('returns 400 for an invalid plan ID before calling the use case', async () => {
        const { app, execute } = setup();

        const response = await request(app).get('/plans/invalid-id/priceVersions/latest').query(monthlyEur).expect(400);

        expect(response.body).toEqual({ error: 'Invalid plan ID' });
        expect(execute).not.toHaveBeenCalled();
    });

    it.each([
        ['missing interval', 'currency=EUR'],
        ['missing currency', 'interval=MONTHLY'],
        ['unsupported interval', 'interval=WEEKLY&currency=EUR'],
        ['unsupported currency', 'interval=MONTHLY&currency=GBP'],
        ['repeated interval', 'interval=MONTHLY&interval=ANNUAL&currency=EUR'],
        ['repeated currency', 'interval=MONTHLY&currency=EUR&currency=USD'],
    ])('returns 400 for %s before calling the use case', async (_description, query) => {
        const { app, execute } = setup();

        const response = await request(app).get(`${path}?${query}`).expect(400);

        expect(response.body).toEqual({ error: expect.any(String) });
        expect(execute).not.toHaveBeenCalled();
    });

    it('returns 500 when the use case fails unexpectedly', async () => {
        const { app, execute } = setup();
        execute.mockRejectedValue(new Error('Database connection failed'));

        await request(app).get(path).query(monthlyEur).expect(500);

        expect(execute).toHaveBeenCalledTimes(1);
    });
});
