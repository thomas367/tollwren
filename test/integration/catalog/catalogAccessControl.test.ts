import { afterEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import { Plan } from '#modules/catalog/domain/entities/plan.ts';
import { PriceVersion } from '#modules/catalog/domain/entities/priceVersion.ts';
import { BillingInterval } from '#modules/catalog/domain/enums/billingInterval.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { Money } from '#modules/catalog/domain/valueObjects/money.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import type { JwtConfig } from '#modules/identity/infrastructure/config/jwtConfig.ts';
import { JwtTokenService } from '#modules/identity/infrastructure/security/jwtTokenService.ts';
import { createAuthenticateMiddleware } from '#modules/identity/presentation/middlewares/authenticate.ts';
import { authorize } from '#modules/identity/presentation/middlewares/authorize.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

type CatalogDependencies = Parameters<typeof createCatalogRouter>[0];

const USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const PLAN_ID = 'c80109c5-e723-4a81-9214-d60994e9401e';
const PRICE_VERSION_ID = '36a5aa54-a1d4-4216-bd30-c2db293ae25e';

const config: JwtConfig = {
    secret: Buffer.alloc(32, 1),
    expiresInSeconds: 600,
    issuer: 'tollwren-test',
    audience: 'tollwren-test-api',
};

const protectedRoutes = [
    {
        path: '/plans',
        body: {
            code: PlanCode.PRO,
            name: 'Pro',
        },
        operation: 'createPlan',
    },
    {
        path: `/plans/${PLAN_ID}/priceVersions`,
        body: {
            interval: BillingInterval.MONTHLY,
            amountMinor: 1299,
            currency: 'EUR',
        },
        operation: 'publishPriceVersion',
    },
] as const;

const publicRoute = `/plans/${PLAN_ID}/priceVersions/latest`;

const validQuery = {
    interval: BillingInterval.MONTHLY,
    currency: 'EUR',
};

function setup() {
    const app = express();

    const tokenService = new JwtTokenService(config);
    const authenticate = createAuthenticateMiddleware(tokenService);
    const authorizeAdmin = authorize(UserRole.ADMIN);

    const createPlan = jest.fn<CatalogDependencies['createPlan']['execute']>();
    const publishPriceVersion = jest.fn<CatalogDependencies['publishPriceVersion']['execute']>();
    const getLatestPriceVersion = jest.fn<CatalogDependencies['getLatestPriceVersion']['execute']>();

    const plan = new Plan({
        id: PLAN_ID,
        code: PlanCode.PRO,
        name: 'Pro',
        isActive: true,
    });

    const priceVersion = new PriceVersion({
        id: PRICE_VERSION_ID,
        planId: PLAN_ID,
        version: 1,
        interval: BillingInterval.MONTHLY,
        price: new Money({
            amountMinor: 1299,
            currency: 'EUR',
        }),
    });

    createPlan.mockResolvedValue(plan);
    publishPriceVersion.mockResolvedValue(priceVersion);
    getLatestPriceVersion.mockResolvedValue(priceVersion);

    app.use(express.json());

    app.use(
        createCatalogRouter({
            createPlan: { execute: createPlan },
            publishPriceVersion: { execute: publishPriceVersion },
            getLatestPriceVersion: { execute: getLatestPriceVersion },
            authenticate,
            authorizeAdmin,
        }),
    );

    app.use(errorHandler);

    return {
        app,
        tokenService,
        createPlan,
        publishPriceVersion,
        getLatestPriceVersion,
    };
}

describe('Catalog access control', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe.each(protectedRoutes)('POST $path', ({ path, body, operation }) => {
        it('should return 401 when the authorization header is missing', async () => {
            const { app, createPlan, publishPriceVersion } = setup();

            const response = await request(app).post(path).send(body);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired access token',
            });
            expect(response.headers['www-authenticate']).toBe('Bearer realm="tollwren"');
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it.each([
            {
                scenario: 'an unsupported authentication scheme',
                authorization: 'Basic abc.def.ghi',
            },
            {
                scenario: 'a missing Bearer token',
                authorization: 'Bearer',
            },
            {
                scenario: 'a malformed JWT',
                authorization: 'Bearer invalid-token',
            },
        ])('should return 401 for $scenario', async ({ authorization }) => {
            const { app, createPlan, publishPriceVersion } = setup();

            const response = await request(app).post(path).set('Authorization', authorization).send(body);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired access token',
            });
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should return 401 for an expired ADMIN access token', async () => {
            const { app, tokenService, createPlan, publishPriceVersion } = setup();

            const now = 1_800_000_000;
            const timeSpy = jest.spyOn(Date, 'now').mockReturnValue(now * 1000);

            const { accessToken } = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.ADMIN,
            });

            timeSpy.mockReturnValue((now + config.expiresInSeconds + 1) * 1000);

            const response = await request(app).post(path).set('Authorization', `Bearer ${accessToken}`).send(body);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired access token',
            });
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should return 401 for an ADMIN token signed with a different secret', async () => {
            const { app, createPlan, publishPriceVersion } = setup();

            const differentTokenService = new JwtTokenService({
                ...config,
                secret: Buffer.alloc(32, 2),
            });

            const { accessToken } = await differentTokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.ADMIN,
            });

            const response = await request(app).post(path).set('Authorization', `Bearer ${accessToken}`).send(body);

            expect(response.status).toBe(401);
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should return 403 for an authenticated USER', async () => {
            const { app, tokenService, createPlan, publishPriceVersion } = setup();

            const { accessToken } = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            const response = await request(app).post(path).set('Authorization', `Bearer ${accessToken}`).send(body);

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Forbidden',
            });
            expect(response.headers['www-authenticate']).toBeUndefined();
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should ignore a client-provided ADMIN role', async () => {
            const { app, tokenService, createPlan, publishPriceVersion } = setup();

            const { accessToken } = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            const response = await request(app)
                .post(path)
                .set('Authorization', `Bearer ${accessToken}`)
                .set('X-User-Role', UserRole.ADMIN)
                .query({ role: UserRole.ADMIN })
                .send({
                    ...body,
                    role: UserRole.ADMIN,
                });

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Forbidden',
            });
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should authenticate before validating the request DTO', async () => {
            const { app, createPlan, publishPriceVersion } = setup();

            const response = await request(app).post(path).send({});

            expect(response.status).toBe(401);
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should authorize before validating the request DTO', async () => {
            const { app, tokenService, createPlan, publishPriceVersion } = setup();

            const { accessToken } = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.USER,
            });

            const response = await request(app).post(path).set('Authorization', `Bearer ${accessToken}`).send({});

            expect(response.status).toBe(403);
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should return 400 when an ADMIN provides an invalid request body', async () => {
            const { app, tokenService, createPlan, publishPriceVersion } = setup();

            const { accessToken } = await tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.ADMIN,
            });

            const response = await request(app).post(path).set('Authorization', `Bearer ${accessToken}`).send({});

            expect(response.status).toBe(400);
            expect(createPlan).not.toHaveBeenCalled();
            expect(publishPriceVersion).not.toHaveBeenCalled();
        });

        it('should allow an authenticated ADMIN to execute the use case', async () => {
            const context = setup();

            const { accessToken } = await context.tokenService.generateAccessToken({
                userId: USER_ID,
                role: UserRole.ADMIN,
            });

            const response = await request(context.app)
                .post(path)
                .set('Authorization', `Bearer ${accessToken}`)
                .send(body);

            expect(response.status).toBe(201);
            expect(context[operation]).toHaveBeenCalledTimes(1);
            expect(context.getLatestPriceVersion).not.toHaveBeenCalled();

            if (operation === 'createPlan') {
                expect(context.publishPriceVersion).not.toHaveBeenCalled();
            } else {
                expect(context.createPlan).not.toHaveBeenCalled();
            }
        });
    });

    describe('GET /plans/:planId/priceVersions/latest', () => {
        it('should allow public access without authentication', async () => {
            const { app, getLatestPriceVersion } = setup();

            const response = await request(app).get(publicRoute).query(validQuery);

            expect(response.status).toBe(200);
            expect(response.headers['www-authenticate']).toBeUndefined();
            expect(getLatestPriceVersion).toHaveBeenCalledTimes(1);
        });

        it.each([UserRole.USER, UserRole.ADMIN])('should allow access with a valid %s token', async (role) => {
            const { app, tokenService, getLatestPriceVersion } = setup();

            const { accessToken } = await tokenService.generateAccessToken({
                userId: USER_ID,
                role,
            });

            const response = await request(app)
                .get(publicRoute)
                .set('Authorization', `Bearer ${accessToken}`)
                .query(validQuery);

            expect(response.status).toBe(200);
            expect(getLatestPriceVersion).toHaveBeenCalledTimes(1);
        });

        it('should remain public when an invalid token is provided', async () => {
            const { app, getLatestPriceVersion } = setup();

            const response = await request(app)
                .get(publicRoute)
                .set('Authorization', 'Bearer invalid-token')
                .query(validQuery);

            expect(response.status).toBe(200);
            expect(response.headers['www-authenticate']).toBeUndefined();
            expect(getLatestPriceVersion).toHaveBeenCalledTimes(1);
        });
    });
});
