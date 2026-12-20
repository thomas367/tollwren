import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import type { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import type { RefreshAccessToken } from '#modules/identity/application/useCases/refreshAccessToken.ts';
import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { createIdentityRouter } from '#modules/identity/presentation/routes/identityRouter.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

const validInput = {
    refreshToken: 'valid-refresh-token',
};

function setup() {
    const execute = jest.fn<LogoutUser['execute']>().mockResolvedValue(undefined);
    const logoutUser = { execute };
    const registerUser = { execute: jest.fn<RegisterUser['execute']>() };
    const loginUser = { execute: jest.fn<LoginUser['execute']>() };
    const refreshAccessToken = { execute: jest.fn<RefreshAccessToken['execute']>() };
    const app = express();

    app.use(express.json());
    app.use(createIdentityRouter({ registerUser, loginUser, logoutUser, refreshAccessToken }));
    app.use(errorHandler);

    return { app, execute, registerUser, loginUser };
}

describe('POST /auth/logout', () => {
    describe('Successful logout', () => {
        it('returns 204 with an empty response body', async () => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/logout').send(validInput);

            expect(response.status).toBe(204);
            expect(response.text).toBe('');
            expect(execute).toHaveBeenCalledTimes(1);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('sets the Cache-Control header to no-store', async () => {
            const { app } = setup();

            const response = await request(app).post('/auth/logout').send(validInput);

            expect(response.status).toBe(204);
            expect(response.headers['cache-control']).toBe('no-store');
        });

        it('allows logout without an Authorization header', async () => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/logout').send(validInput);

            expect(response.status).toBe(204);
            expect(execute).toHaveBeenCalledTimes(1);
        });

        it('allows logout even when an invalid access token is supplied', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/logout')
                .set('Authorization', 'Bearer invalid-access-token')
                .send(validInput);

            expect(response.status).toBe(204);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('passes only the refresh token to LogoutUser', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/logout')
                .send({
                    ...validInput,
                    userId: '550e8400-e29b-41d4-a716-446655440000',
                    sessionId: '550e8400-e29b-41d4-a716-446655440001',
                    role: 'ADMIN',
                    isActive: true,
                });

            expect(response.status).toBe(204);
            expect(execute).toHaveBeenCalledTimes(1);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('does not execute registration or login during logout', async () => {
            const { app, registerUser, loginUser } = setup();

            const response = await request(app).post('/auth/logout').send(validInput);

            expect(response.status).toBe(204);
            expect(registerUser.execute).not.toHaveBeenCalled();
            expect(loginUser.execute).not.toHaveBeenCalled();
        });

        it('returns 204 for repeated successful logout requests', async () => {
            const { app, execute } = setup();

            const first = await request(app).post('/auth/logout').send(validInput);
            const second = await request(app).post('/auth/logout').send(validInput);

            expect(first.status).toBe(204);
            expect(second.status).toBe(204);
            expect(first.text).toBe('');
            expect(second.text).toBe('');
            expect(execute).toHaveBeenCalledTimes(2);
        });
    });

    describe('Token integrity', () => {
        it('preserves leading and trailing whitespace in a nonblank refresh token', async () => {
            const { app, execute } = setup();

            const input = {
                refreshToken: '  valid-refresh-token  ',
            };

            const response = await request(app).post('/auth/logout').send(input);

            expect(response.status).toBe(204);
            expect(execute).toHaveBeenCalledWith(input);
        });

        it('preserves the original refresh token case', async () => {
            const { app, execute } = setup();

            const input = {
                refreshToken: 'VaLiD-ReFrEsH-ToKeN',
            };

            const response = await request(app).post('/auth/logout').send(input);

            expect(response.status).toBe(204);
            expect(execute).toHaveBeenCalledWith(input);
        });
    });

    describe('Request validation', () => {
        it.each([
            {
                scenario: 'an empty object',
                body: {},
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'an array',
                body: [],
                error: 'Request body must be an object',
            },
            {
                scenario: 'a missing refresh token',
                body: { accessToken: 'access-token' },
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'a numeric refresh token',
                body: { refreshToken: 123456 },
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'a boolean refresh token',
                body: { refreshToken: true },
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'a null refresh token',
                body: { refreshToken: null },
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'an object as a refresh token',
                body: { refreshToken: {} },
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'an array as a refresh token',
                body: { refreshToken: [] },
                error: 'Refresh token must be a string',
            },
            {
                scenario: 'an empty refresh token',
                body: { refreshToken: '' },
                error: 'Refresh token cannot be blank',
            },
            {
                scenario: 'a whitespace-only refresh token',
                body: { refreshToken: '   ' },
                error: 'Refresh token cannot be blank',
            },
            {
                scenario: 'a refresh token containing only tabs and newlines',
                body: { refreshToken: '\t\n' },
                error: 'Refresh token cannot be blank',
            },
            {
                scenario: 'a refresh token containing a null character',
                body: { refreshToken: 'valid-refresh-token\u0000' },
                error: 'Refresh token cannot contain null characters',
            },
        ])('returns 400 for $scenario', async ({ body, error }) => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/logout').send(body);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({ error });
            expect(execute).not.toHaveBeenCalled();
        });

        it('returns 400 for malformed JSON', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/logout')
                .set('Content-Type', 'application/json')
                .send('{invalid-json');

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Invalid JSON body',
            });
            expect(execute).not.toHaveBeenCalled();
        });
    });

    describe('Unexpected errors', () => {
        it('returns a generic 500 response without exposing internal error details', async () => {
            const { app, execute } = setup();

            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            execute.mockRejectedValueOnce(new Error('Database connection failed'));

            try {
                const response = await request(app).post('/auth/logout').send(validInput);

                expect(response.status).toBe(500);
                expect(response.body).toEqual({
                    error: 'Internal server error',
                });
                expect(execute).toHaveBeenCalledTimes(1);
            } finally {
                consoleSpy.mockRestore();
            }
        });
    });
});
