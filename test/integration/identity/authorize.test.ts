import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { authorize } from '#modules/identity/presentation/middlewares/authorize.ts';

const USER_ID = '550e8400-e29b-41d4-a716-446655440000';

function setup(role: UserRole | undefined, ...allowedRoles: UserRole[]) {
    const app = express();

    const protectedHandler = jest.fn<() => void>();
    const unexpectedNext = jest.fn<() => void>();

    app.use(express.json());

    app.use((req, _res, next) => {
        if (role !== undefined) {
            req.auth = {
                userId: USER_ID,
                role,
            };
        }

        next();
    });

    app.post('/protected', authorize(...allowedRoles), (req, res) => {
        protectedHandler();

        res.status(200).json({
            auth: req.auth,
        });
    });

    app.use((_req, res) => {
        unexpectedNext();

        if (!res.headersSent) {
            res.sendStatus(404);
        }
    });

    return {
        app,
        protectedHandler,
        unexpectedNext,
    };
}

describe('authorize', () => {
    describe('Middleware configuration', () => {
        it('should throw when no allowed roles are provided', () => {
            expect(() => authorize()).toThrow('At least one role must be specified');
        });

        it('should accept a single allowed role', () => {
            expect(() => authorize(UserRole.ADMIN)).not.toThrow();
        });

        it('should accept multiple allowed roles', () => {
            expect(() => authorize(UserRole.ADMIN, UserRole.USER)).not.toThrow();
        });
    });

    describe('Successful authorization', () => {
        it.each([
            {
                scenario: 'an ADMIN accessing an ADMIN-only endpoint',
                role: UserRole.ADMIN,
                allowedRoles: [UserRole.ADMIN],
            },
            {
                scenario: 'a USER accessing a USER-only endpoint',
                role: UserRole.USER,
                allowedRoles: [UserRole.USER],
            },
            {
                scenario: 'an ADMIN accessing an endpoint allowing both roles',
                role: UserRole.ADMIN,
                allowedRoles: [UserRole.ADMIN, UserRole.USER],
            },
            {
                scenario: 'a USER accessing an endpoint allowing both roles',
                role: UserRole.USER,
                allowedRoles: [UserRole.ADMIN, UserRole.USER],
            },
        ])('should allow $scenario', async ({ role, allowedRoles }) => {
            const { app, protectedHandler, unexpectedNext } = setup(role, ...allowedRoles);

            const response = await request(app).post('/protected');

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                auth: {
                    userId: USER_ID,
                    role,
                },
            });
            expect(response.headers['www-authenticate']).toBeUndefined();
            expect(protectedHandler).toHaveBeenCalledTimes(1);
            expect(unexpectedNext).not.toHaveBeenCalled();
        });

        it('should preserve the authenticated user information', async () => {
            const { app } = setup(UserRole.ADMIN, UserRole.ADMIN);

            const response = await request(app).post('/protected');

            expect(response.status).toBe(200);
            expect(response.body.auth).toEqual({
                userId: USER_ID,
                role: UserRole.ADMIN,
            });
        });

        it('should allow duplicate role declarations', async () => {
            const { app, protectedHandler } = setup(UserRole.USER, UserRole.USER, UserRole.USER);

            const response = await request(app).post('/protected');

            expect(response.status).toBe(200);
            expect(protectedHandler).toHaveBeenCalledTimes(1);
        });
    });

    describe('Missing authentication', () => {
        it.each([UserRole.ADMIN, UserRole.USER])(
            'should return 401 when authentication is missing for role %s',
            async (allowedRole) => {
                const { app, protectedHandler, unexpectedNext } = setup(undefined, allowedRole);

                const response = await request(app).post('/protected');

                expect(response.status).toBe(401);
                expect(response.body).toEqual({
                    error: 'Unauthorized',
                });
                expect(response.headers['www-authenticate']).toBe('Bearer realm="tollwren"');
                expect(protectedHandler).not.toHaveBeenCalled();
                expect(unexpectedNext).not.toHaveBeenCalled();
            },
        );

        it('should return 401 when authentication is missing even if all roles are allowed', async () => {
            const { app, protectedHandler } = setup(undefined, UserRole.ADMIN, UserRole.USER);

            const response = await request(app).post('/protected');

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Unauthorized',
            });
            expect(protectedHandler).not.toHaveBeenCalled();
        });

        it('should ignore a client-provided role when authentication is missing', async () => {
            const { app, protectedHandler } = setup(undefined, UserRole.ADMIN);

            const response = await request(app).post('/protected').send({
                role: UserRole.ADMIN,
            });

            expect(response.status).toBe(401);
            expect(protectedHandler).not.toHaveBeenCalled();
        });
    });

    describe('Insufficient permissions', () => {
        it.each([
            {
                scenario: 'a USER accessing an ADMIN-only endpoint',
                role: UserRole.USER,
                allowedRole: UserRole.ADMIN,
            },
            {
                scenario: 'an ADMIN accessing a USER-only endpoint',
                role: UserRole.ADMIN,
                allowedRole: UserRole.USER,
            },
        ])('should return 403 for $scenario', async ({ role, allowedRole }) => {
            const { app, protectedHandler, unexpectedNext } = setup(role, allowedRole);

            const response = await request(app).post('/protected');

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Forbidden',
            });
            expect(response.headers['www-authenticate']).toBeUndefined();
            expect(protectedHandler).not.toHaveBeenCalled();
            expect(unexpectedNext).not.toHaveBeenCalled();
        });

        it('should ignore a client-provided ADMIN role in the request body', async () => {
            const { app, protectedHandler } = setup(UserRole.USER, UserRole.ADMIN);

            const response = await request(app).post('/protected').send({
                role: UserRole.ADMIN,
            });

            expect(response.status).toBe(403);
            expect(response.body).toEqual({
                error: 'Forbidden',
            });
            expect(protectedHandler).not.toHaveBeenCalled();
        });

        it('should ignore a client-provided ADMIN role in the query parameters', async () => {
            const { app, protectedHandler } = setup(UserRole.USER, UserRole.ADMIN);

            const response = await request(app).post('/protected').query({
                role: UserRole.ADMIN,
            });

            expect(response.status).toBe(403);
            expect(protectedHandler).not.toHaveBeenCalled();
        });

        it('should ignore a client-provided ADMIN role in request headers', async () => {
            const { app, protectedHandler } = setup(UserRole.USER, UserRole.ADMIN);

            const response = await request(app).post('/protected').set('X-User-Role', UserRole.ADMIN);

            expect(response.status).toBe(403);
            expect(protectedHandler).not.toHaveBeenCalled();
        });
    });
});
