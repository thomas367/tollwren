import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import type { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import type { RefreshAccessToken } from '#modules/identity/application/useCases/refreshAccessToken.ts';
import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { EmailAlreadyExistsError } from '#modules/identity/domain/errors/emailAlreadyExistsError.ts';
import { InvalidEmailError } from '#modules/identity/domain/errors/invalidEmailError.ts';
import { InvalidPasswordError } from '#modules/identity/domain/errors/invalidPasswordError.ts';
import { createIdentityRouter } from '#modules/identity/presentation/routes/identityRouter.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const validInput = {
    email: 'thomas@example.com',
    password: 'Password1!',
};

function setup() {
    const execute = jest.fn<RegisterUser['execute']>();
    const registerUser = { execute };
    const loginUser = { execute: jest.fn<LoginUser['execute']>() };
    const logoutUser = { execute: jest.fn<LogoutUser['execute']>() };
    const refreshAccessToken = { execute: jest.fn<RefreshAccessToken['execute']>() };
    const app = express();

    app.use(express.json());
    app.use(createIdentityRouter({ registerUser, loginUser, logoutUser, refreshAccessToken }));
    app.use(errorHandler);

    return { app, execute };
}

describe('POST /auth/register', () => {
    it('returns 201 with the registered user', async () => {
        const { app, execute } = setup();

        execute.mockImplementation(async (input) => ({
            id: input.id,
            email: input.email,
            role: UserRole.USER,
            isActive: true,
        }));

        const response = await request(app).post('/auth/register').send(validInput);

        expect(response.status).toBe(201);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith({
            id: expect.stringMatching(UUID_REGEX),
            email: validInput.email,
            password: validInput.password,
        });

        expect(response.body).toEqual({
            id: execute.mock.calls[0]?.[0].id,
            email: validInput.email,
            role: UserRole.USER,
            isActive: true,
        });
    });

    it('does not expose sensitive information in the response', async () => {
        const { app, execute } = setup();

        const result = {
            id: '550e8400-e29b-41d4-a716-446655440000',
            email: validInput.email,
            role: UserRole.USER,
            isActive: true,
            password: validInput.password,
            passwordHash: 'sensitive-password-hash',
        };

        execute.mockResolvedValueOnce(result);

        const response = await request(app).post('/auth/register').send(validInput);

        expect(response.status).toBe(201);
        expect(response.body).not.toHaveProperty('password');
        expect(response.body).not.toHaveProperty('passwordHash');
        expect(response.body).toEqual({
            id: result.id,
            email: result.email,
            role: UserRole.USER,
            isActive: true,
        });
    });

    it('ignores client-provided id, role and active status', async () => {
        const { app, execute } = setup();

        const providedId = '550e8400-e29b-41d4-a716-446655440000';

        execute.mockImplementation(async (input) => ({
            id: input.id,
            email: input.email,
            role: UserRole.USER,
            isActive: true,
        }));

        const response = await request(app)
            .post('/auth/register')
            .send({
                ...validInput,
                id: providedId,
                role: UserRole.ADMIN,
                isActive: false,
            });

        expect(response.status).toBe(201);
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith({
            id: expect.stringMatching(UUID_REGEX),
            email: validInput.email,
            password: validInput.password,
        });

        expect(response.body.id).not.toBe(providedId);
        expect(response.body.role).toBe(UserRole.USER);
        expect(response.body.isActive).toBe(true);
    });

    it('passes the original password to the use case without modification', async () => {
        const { app, execute } = setup();

        execute.mockRejectedValueOnce(new InvalidPasswordError('Password cannot contain whitespace'));

        const response = await request(app)
            .post('/auth/register')
            .send({
                ...validInput,
                password: ' Password1! ',
            });

        expect(response.status).toBe(400);
        expect(execute).toHaveBeenCalledWith({
            id: expect.stringMatching(UUID_REGEX),
            email: validInput.email,
            password: ' Password1! ',
        });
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

            const response = await request(app).post('/auth/register').send(body);

            expect(response.status).toBe(400);
            expect(response.body).toEqual({ error });
            expect(execute).not.toHaveBeenCalled();
        });

        it('returns 400 for malformed JSON', async () => {
            const { app, execute } = setup();

            const response = await request(app)
                .post('/auth/register')
                .set('Content-Type', 'application/json')
                .send('{invalid-json');

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Invalid JSON body',
            });
            expect(execute).not.toHaveBeenCalled();
        });
    });

    describe('Domain errors', () => {
        it('returns 400 when the email format is invalid', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new InvalidEmailError('Invalid email format'));

            const response = await request(app)
                .post('/auth/register')
                .send({
                    ...validInput,
                    email: 'invalid-email',
                });

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Invalid email format',
            });
            expect(execute).toHaveBeenCalledTimes(1);
        });

        it('returns 400 when the password violates the password policy', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new InvalidPasswordError('Password must contain at least 8 characters'));

            const response = await request(app)
                .post('/auth/register')
                .send({
                    ...validInput,
                    password: 'weak',
                });

            expect(response.status).toBe(400);
            expect(response.body).toEqual({
                error: 'Password must contain at least 8 characters',
            });
            expect(execute).toHaveBeenCalledTimes(1);
        });

        it('returns 409 when the email is already registered', async () => {
            const { app, execute } = setup();

            execute.mockRejectedValueOnce(new EmailAlreadyExistsError());

            const response = await request(app).post('/auth/register').send(validInput);

            expect(response.status).toBe(409);
            expect(response.body).toEqual({
                error: 'Email address is already registered',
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
                const response = await request(app).post('/auth/register').send(validInput);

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
