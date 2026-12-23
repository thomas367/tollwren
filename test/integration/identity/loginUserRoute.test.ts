import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import type { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import type { RefreshAccessToken } from '#modules/identity/application/useCases/refreshAccessToken.ts';
import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { InvalidCredentialsError } from '#modules/identity/domain/errors/invalidCredentialsError.ts';
import { LoginRateLimitExceededError } from '#modules/identity/domain/errors/loginRateLimitExceededError.ts';
import { createIdentityRouter } from '#modules/identity/presentation/routes/identityRouter.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

const validInput = {
    email: 'thomas@example.com',
    password: 'Password1!',
};

const tokenResult = {
    accessToken: 'test-access-token',
    expiresInSeconds: 600,
    refreshToken: 'test-refresh-token',
};

function setup() {
    const execute = jest.fn<LoginUser['execute']>();
    const loginUser = { execute };
    const registerUser = { execute: jest.fn<RegisterUser['execute']>() };
    const logoutUser = { execute: jest.fn<LogoutUser['execute']>() };
    const refreshAccessToken = { execute: jest.fn<RefreshAccessToken['execute']>() };
    const app = express();

    app.use(express.json());
    app.use(createIdentityRouter({ registerUser, loginUser, logoutUser, refreshAccessToken }));
    app.use(errorHandler);

    return { app, execute, registerUser };
}

describe('POST /auth/login', () => {
    it('returns 200 with an access token, refresh token and expiration duration', async () => {
        const { app, execute, registerUser } = setup();

        execute.mockResolvedValueOnce(tokenResult);

        const response = await request(app).post('/auth/login').send(validInput);

        expect(response.status).toBe(200);
        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.body).toEqual({
            accessToken: tokenResult.accessToken,
            tokenType: 'Bearer',
            expiresInSeconds: tokenResult.expiresInSeconds,
            refreshToken: tokenResult.refreshToken,
        });
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith(validInput);
        expect(registerUser.execute).not.toHaveBeenCalled();
    });

    it('excludes sensitive fields from the response even if the use case returns them', async () => {
        const { app, execute } = setup();

        const result = {
            ...tokenResult,
            email: validInput.email,
            password: validInput.password,
            passwordHash: 'sensitive-password-hash',
        };

        execute.mockResolvedValueOnce(result);

        const response = await request(app).post('/auth/login').send(validInput);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({
            accessToken: tokenResult.accessToken,
            tokenType: 'Bearer',
            expiresInSeconds: tokenResult.expiresInSeconds,
            refreshToken: tokenResult.refreshToken,
        });

        expect(response.body).not.toHaveProperty('password');
        expect(response.body).not.toHaveProperty('passwordHash');
        expect(response.body).not.toHaveProperty('email');
    });

    it('passes only email and password to LoginUser', async () => {
        const { app, execute } = setup();

        execute.mockResolvedValueOnce(tokenResult);

        const response = await request(app)
            .post('/auth/login')
            .send({
                ...validInput,
                id: '550e8400-e29b-41d4-a716-446655440000',
                role: 'ADMIN',
                isActive: true,
            });

        expect(response.status).toBe(200);
        expect(execute).toHaveBeenCalledWith(validInput);
    });

    it('leaves email normalization to the use case', async () => {
        const { app, execute } = setup();
        const input = { ...validInput, email: '  THOMAS@EXAMPLE.COM  ' };

        execute.mockResolvedValueOnce(tokenResult);

        const response = await request(app).post('/auth/login').send(input);

        expect(response.status).toBe(200);
        expect(execute).toHaveBeenCalledWith(input);
    });

    it.each(['a', ' Password1! '])('forwards "%s" unchanged without registration checks', async (password) => {
        const { app, execute } = setup();
        const input = { ...validInput, password };

        execute.mockRejectedValueOnce(new InvalidCredentialsError());

        const response = await request(app).post('/auth/login').send(input);

        expect(response.status).toBe(401);
        expect(execute).toHaveBeenCalledWith(input);
    });

    describe('Request validation', () => {
        it.each([
            {
                scenario: 'an empty object',
                body: {},
                error: 'Email must be a string',
            },
            {
                scenario: 'an array',
                body: [],
                error: 'Request body must be an object',
            },
            {
                scenario: 'a missing email',
                body: { password: validInput.password },
                error: 'Email must be a string',
            },
            {
                scenario: 'a non-string email',
                body: { ...validInput, email: 123 },
                error: 'Email must be a string',
            },
            {
                scenario: 'a null email',
                body: { ...validInput, email: null },
                error: 'Email must be a string',
            },
            {
                scenario: 'an empty email',
                body: { ...validInput, email: '' },
                error: 'Email cannot be blank',
            },
            {
                scenario: 'a whitespace-only email',
                body: { ...validInput, email: '   ' },
                error: 'Email cannot be blank',
            },
            {
                scenario: 'a missing password',
                body: { email: validInput.email },
                error: 'Password must be a string',
            },
            {
                scenario: 'a non-string password',
                body: { ...validInput, password: 12345678 },
                error: 'Password must be a string',
            },
            {
                scenario: 'a null password',
                body: { ...validInput, password: null },
                error: 'Password must be a string',
            },
            {
                scenario: 'an empty password',
                body: { ...validInput, password: '' },
                error: 'Password cannot be blank',
            },
            {
                scenario: 'a whitespace-only password',
                body: { ...validInput, password: '   ' },
                error: 'Password cannot be blank',
            },
            {
                scenario: 'a password containing a null character',
                body: { ...validInput, password: 'Password1!\u0000' },
                error: 'Password cannot contain null characters',
            },
        ])('returns 400 for $scenario', async ({ body, error }) => {
            const { app, execute } = setup();

            const response = await request(app).post('/auth/login').send(body);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({ error });
            expect(execute).not.toHaveBeenCalled();
        });

        it('returns 400 for malformed JSON', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/login')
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
        it('returns the generic 401 response for InvalidCredentialsError', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new InvalidCredentialsError());

            const response = await request(app).post('/auth/login').send(validInput);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid email or password',
            });
            expect(execute).toHaveBeenCalledTimes(1);
        });
    });

    describe('Unexpected errors', () => {
        it('returns a generic 500 response without exposing internal error details', async () => {
            const { app, execute } = setup();

            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            execute.mockRejectedValueOnce(new Error('Database connection failed'));

            try {
                const response = await request(app).post('/auth/login').send(validInput);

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

    describe('Login attempt protection', () => {
        it('returns 429 when login attempts are blocked', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new LoginRateLimitExceededError(900));

            const response = await request(app).post('/auth/login').send(validInput);

            expect(response.status).toBe(429);
            expect(response.body).toEqual({
                error: 'Too many login attempts',
            });
            expect(execute).toHaveBeenCalledTimes(1);
        });

        it.each([1, 30, 450, 900])('returns Retry-After with %s seconds', async (retryAfterSeconds) => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new LoginRateLimitExceededError(retryAfterSeconds));

            const response = await request(app).post('/auth/login').send(validInput);

            expect(response.status).toBe(429);
            expect(response.headers['retry-after']).toBe(String(retryAfterSeconds));
        });

        it('prevents caching of blocked login responses', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new LoginRateLimitExceededError(900));

            const response = await request(app).post('/auth/login').send(validInput);

            expect(response.status).toBe(429);
            expect(response.headers['cache-control']).toBe('no-store');
        });
    });
});
