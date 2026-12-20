import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import type { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import type { RefreshAccessToken } from '#modules/identity/application/useCases/refreshAccessToken.ts';
import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { InvalidRefreshTokenError } from '#modules/identity/domain/errors/invalidRefreshTokenError.ts';
import { createIdentityRouter } from '#modules/identity/presentation/routes/identityRouter.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

const validInput = {
    refreshToken: 'original-refresh-token',
};

const tokenResult = {
    accessToken: 'new-access-token',
    expiresInSeconds: 900,
    refreshToken: 'new-refresh-token',
};

function setup() {
    const execute = jest.fn<RefreshAccessToken['execute']>().mockResolvedValue(tokenResult);
    const refreshAccessToken = { execute };
    const registerUser = { execute: jest.fn<RegisterUser['execute']>() };
    const loginUser = { execute: jest.fn<LoginUser['execute']>() };
    const logoutUser = { execute: jest.fn<LogoutUser['execute']>() };
    const app = express();

    app.use(express.json());
    app.use(createIdentityRouter({ registerUser, loginUser, logoutUser, refreshAccessToken }));
    app.use(errorHandler);

    return { app, execute, registerUser, loginUser, logoutUser };
}

describe('POST /auth/refresh', () => {
    describe('Successful refresh', () => {
        it('returns 200 with a new access token and refresh token', async () => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                accessToken: tokenResult.accessToken,
                tokenType: 'Bearer',
                expiresInSeconds: tokenResult.expiresInSeconds,
                refreshToken: tokenResult.refreshToken,
            });

            expect(execute).toHaveBeenCalledTimes(1);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('sets the Cache-Control header to no-store', async () => {
            const { app } = setup();

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(response.headers['cache-control']).toBe('no-store');
        });

        it('returns the expiration duration supplied by the use case', async () => {
            const { app, execute } = setup();

            execute.mockResolvedValueOnce({
                ...tokenResult,
                expiresInSeconds: 1800,
            });

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(response.body.expiresInSeconds).toBe(1800);
        });

        it('returns the replacement refresh token instead of the original token', async () => {
            const { app } = setup();

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(response.body.refreshToken).toBe(tokenResult.refreshToken);
            expect(response.body.refreshToken).not.toBe(validInput.refreshToken);
        });

        it('allows refresh without an Authorization header', async () => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('allows refresh when an invalid access token is supplied', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/refresh')
                .set('Authorization', 'Bearer invalid-access-token')
                .send(validInput);

            expect(response.status).toBe(200);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('passes only the refresh token to the use case', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/refresh')
                .send({
                    ...validInput,
                    userId: '550e8400-e29b-41d4-a716-446655440000',
                    sessionId: '550e8400-e29b-41d4-a716-446655440001',
                    role: 'ADMIN',
                    isActive: true,
                    expiresInSeconds: 999999,
                });

            expect(response.status).toBe(200);
            expect(execute).toHaveBeenCalledTimes(1);
            expect(execute).toHaveBeenCalledWith(validInput);
        });

        it('excludes sensitive information from the response', async () => {
            const { app, execute } = setup();

            const result = {
                ...tokenResult,
                userId: '550e8400-e29b-41d4-a716-446655440000',
                sessionId: '550e8400-e29b-41d4-a716-446655440001',
                tokenHash: 'sensitive-token-hash',
                passwordHash: 'sensitive-password-hash',
                email: 'thomas@example.com',
            };

            execute.mockResolvedValueOnce(result);

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                ...tokenResult,
                tokenType: 'Bearer',
            });
        });

        it('does not execute registration, login or logout during refresh', async () => {
            const { app, registerUser, loginUser, logoutUser } = setup();

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(200);
            expect(registerUser.execute).not.toHaveBeenCalled();
            expect(loginUser.execute).not.toHaveBeenCalled();
            expect(logoutUser.execute).not.toHaveBeenCalled();
        });
    });

    describe('Token integrity', () => {
        it('preserves leading and trailing whitespace in a nonblank refresh token', async () => {
            const { app, execute } = setup();

            const input = {
                refreshToken: '  original-refresh-token  ',
            };

            const response = await request(app).post('/auth/refresh').send(input);

            expect(response.status).toBe(200);
            expect(execute).toHaveBeenCalledWith(input);
        });

        it('preserves the original refresh token case', async () => {
            const { app, execute } = setup();

            const input = {
                refreshToken: 'OrIgInAl-ReFrEsH-ToKeN',
            };

            const response = await request(app).post('/auth/refresh').send(input);

            expect(response.status).toBe(200);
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
                body: { refreshToken: 'refresh-token\u0000' },
                error: 'Refresh token cannot contain null characters',
            },
        ])('returns 400 for $scenario', async ({ body, error }) => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/refresh').send(body);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({ error });
            expect(execute).not.toHaveBeenCalled();
        });

        it('returns 400 for malformed JSON', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/refresh')
                .set('Content-Type', 'application/json')
                .send('{invalid-json');

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Invalid JSON body',
            });
            expect(execute).not.toHaveBeenCalled();
        });
    });

    describe('Authentication errors', () => {
        it('returns a generic 401 response for InvalidRefreshTokenError', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new InvalidRefreshTokenError());

            const response = await request(app).post('/auth/refresh').send(validInput);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired refresh token',
            });

            expect(execute).toHaveBeenCalledTimes(1);
            expect(execute).toHaveBeenCalledWith(validInput);
        });
    });

    describe('Unexpected errors', () => {
        it('returns a generic 500 response without exposing internal error details', async () => {
            const { app, execute } = setup();

            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            execute.mockRejectedValueOnce(new Error('Database connection failed'));

            try {
                const response = await request(app).post('/auth/refresh').send(validInput);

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
