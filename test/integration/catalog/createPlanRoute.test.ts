import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';
import type { PublishPriceVersion } from '#modules/catalog/application/useCases/publishPriceVersion.ts';
import { Plan } from '#modules/catalog/domain/entities/plan.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { PlanCodeAlreadyExistsError } from '#modules/catalog/domain/errors/planCodeAlreadyExistsError.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';

type CatalogDependencies = Parameters<typeof createCatalogRouter>[0];

function setup() {
    const execute = jest.fn<CreatePlan['execute']>();
    const app = express();

    app.use(express.json());
    app.use(
        createCatalogRouter({
            createPlan: { execute },
            publishPriceVersion: { execute: jest.fn<PublishPriceVersion['execute']>() },
            getLatestPriceVersion: {
                execute: jest.fn<CatalogDependencies['getLatestPriceVersion']['execute']>(),
            },
            authenticate: (_req, _res, next) => next(),
            authorizeAdmin: (_req, _res, next) => next(),
        }),
    );

    return { app, execute };
}

describe('POST /plans', () => {
    it('returns 201 with the created plan', async () => {
        const { app, execute } = setup();

        execute.mockImplementation(async (input) => {
            return new Plan({ ...input, isActive: true });
        });

        const response = await request(app).post('/plans').send({ code: PlanCode.PRO, name: 'Pro' });

        expect(response.status).toBe(201);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith({
            id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
            code: PlanCode.PRO,
            name: 'Pro',
        });
        expect(response.body).toEqual({
            id: execute.mock.calls[0]?.[0].id,
            code: PlanCode.PRO,
            name: 'Pro',
            isActive: true,
        });
    });

    it('rejects invalid input and returns 400', async () => {
        const { app, execute } = setup();

        const response = await request(app).post('/plans').send({ code: 'INVALID_CODE', name: '' });

        expect(response.status).toBe(400);
        expect(execute).not.toHaveBeenCalled();
    });

    it('reports duplicate plan code and returns 409', async () => {
        const { app, execute } = setup();

        execute.mockRejectedValueOnce(new PlanCodeAlreadyExistsError(PlanCode.PRO));

        const response = await request(app).post('/plans').send({ code: PlanCode.PRO, name: 'Pro' });

        expect(response.status).toBe(409);
        expect(execute).toHaveBeenCalledTimes(1);
    });
});
