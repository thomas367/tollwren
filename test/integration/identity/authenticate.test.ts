import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import type { TokenService } from '#modules/identity/application/ports/tokenService.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';
import { createAuthenticateMiddleware } from '#modules/identity/presentation/middlewares/authenticate.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

const validToken = 'abc.def.ghi';

const validPayload = {
    userId: '550e8400-e29b-41d4-a716-446655440000',
    role: UserRole.USER,
};

function setup() {
    const verifyAccessToken = jest.fn<TokenService['verifyAccessToken']>();
    const tokenService = { verifyAccessToken };

    const protectedHandler = jest.fn<() => void>();
    const unexpectedNext = jest.fn<() => void>();

    const app = express();

    app.use(express.json());

    app.get('/protected', createAuthenticateMiddleware(tokenService), (req, res) => {
        protectedHandler();

        res.status(200).json({
            auth: req.auth,
        });
    });

    app.use(errorHandler);

    app.use((_req, res) => {
        unexpectedNext();

        if (!res.headersSent) {
            res.sendStatus(404);
        }
    });

    return {
        app,
        verifyAccessToken,
        protectedHandler,
        unexpectedNext,
    };
}

describe('createAuthenticateMiddleware', () => {
    describe('Successful authentication', () => {
        it.each([UserRole.USER, UserRole.ADMIN])('should authenticate a valid token with role %s', async (role) => {
            const { app, verifyAccessToken, protectedHandler, unexpectedNext } = setup();

            const payload = {
                ...validPayload,
                role,
            };

            verifyAccessToken.mockResolvedValueOnce(payload);

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({ auth: payload });
            expect(verifyAccessToken).toHaveBeenCalledTimes(1);
            expect(verifyAccessToken).toHaveBeenCalledWith(validToken);
            expect(protectedHandler).toHaveBeenCalledTimes(1);
            expect(unexpectedNext).not.toHaveBeenCalled();
        });

        it('should attach the authenticated payload to the request', async () => {
            const { app, verifyAccessToken } = setup();

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(response.status).toBe(200);
            expect(response.body).toEqual({
                auth: {
                    userId: validPayload.userId,
                    role: validPayload.role,
                },
            });
        });

        it('should pass only the extracted token to the token service', async () => {
            const { app, verifyAccessToken } = setup();

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(verifyAccessToken).toHaveBeenCalledTimes(1);
            expect(verifyAccessToken).toHaveBeenCalledWith(validToken);
        });

        it('should preserve the original token casing', async () => {
            const { app, verifyAccessToken } = setup();

            const token = 'AbC.DeF.GhI';

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(verifyAccessToken).toHaveBeenCalledWith(token);
        });

        it.each(['bearer', 'BEARER', 'BeArEr'])('should accept the authentication scheme %s', async (scheme) => {
            const { app, verifyAccessToken } = setup();

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            const response = await request(app).get('/protected').set('Authorization', `${scheme} ${validToken}`);

            expect(response.status).toBe(200);
            expect(verifyAccessToken).toHaveBeenCalledWith(validToken);
        });

        it('should accept multiple spaces between the scheme and token', async () => {
            const { app, verifyAccessToken } = setup();

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            const response = await request(app).get('/protected').set('Authorization', `Bearer   ${validToken}`);

            expect(response.status).toBe(200);
            expect(verifyAccessToken).toHaveBeenCalledWith(validToken);
        });

        it('should not include the WWW-Authenticate header on successful authentication', async () => {
            const { app, verifyAccessToken } = setup();

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(response.status).toBe(200);
            expect(response.headers['www-authenticate']).toBeUndefined();
        });

        it('should continue the middleware chain exactly once', async () => {
            const { app, verifyAccessToken, protectedHandler, unexpectedNext } = setup();

            verifyAccessToken.mockResolvedValueOnce(validPayload);

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(response.status).toBe(200);
            expect(protectedHandler).toHaveBeenCalledTimes(1);
            expect(unexpectedNext).not.toHaveBeenCalled();
        });
    });

    describe('Missing or malformed authorization headers', () => {
        it('should return 401 when the authorization header is missing', async () => {
            const { app, verifyAccessToken, protectedHandler, unexpectedNext } = setup();

            const response = await request(app).get('/protected');

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired access token',
            });
            expect(response.headers['www-authenticate']).toBe('Bearer realm="tollwren"');
            expect(verifyAccessToken).not.toHaveBeenCalled();
            expect(protectedHandler).not.toHaveBeenCalled();
            expect(unexpectedNext).not.toHaveBeenCalled();
        });

        it.each([
            {
                scenario: 'an empty authorization header',
                authorization: '',
            },
            {
                scenario: 'a missing token',
                authorization: 'Bearer',
            },
            {
                scenario: 'an unsupported authentication scheme',
                authorization: 'Basic abc.def.ghi',
            },
            {
                scenario: 'a missing authentication scheme',
                authorization: 'abc.def.ghi',
            },
            {
                scenario: 'a missing separator',
                authorization: 'Bearerabc.def.ghi',
            },
            {
                scenario: 'a token containing spaces',
                authorization: 'Bearer abc def',
            },
            {
                scenario: 'additional credentials',
                authorization: 'Bearer abc.def.ghi extra',
            },
            {
                scenario: 'multiple Bearer tokens',
                authorization: 'Bearer abc, Bearer def',
            },
            {
                scenario: 'unsupported token characters',
                authorization: 'Bearer abc!@#def',
            },
        ])('should return 401 for $scenario', async ({ authorization }) => {
            const { app, verifyAccessToken, protectedHandler, unexpectedNext } = setup();

            const response = await request(app).get('/protected').set('Authorization', authorization);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired access token',
            });
            expect(response.headers['www-authenticate']).toBe('Bearer realm="tollwren"');
            expect(verifyAccessToken).not.toHaveBeenCalled();
            expect(protectedHandler).not.toHaveBeenCalled();
            expect(unexpectedNext).not.toHaveBeenCalled();
        });
    });

    describe('Token verification failures', () => {
        it('should return 401 when token verification fails', async () => {
            const { app, verifyAccessToken, protectedHandler, unexpectedNext } = setup();

            verifyAccessToken.mockRejectedValueOnce(new InvalidAccessTokenError());

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(response.status).toBe(401);
            expect(response.body).toEqual({
                error: 'Invalid or expired access token',
            });
            expect(response.headers['www-authenticate']).toBe('Bearer realm="tollwren"');
            expect(verifyAccessToken).toHaveBeenCalledTimes(1);
            expect(verifyAccessToken).toHaveBeenCalledWith(validToken);
            expect(protectedHandler).not.toHaveBeenCalled();
            expect(unexpectedNext).not.toHaveBeenCalled();
        });

        it('should not expose the rejected token in the response', async () => {
            const { app, verifyAccessToken } = setup();

            verifyAccessToken.mockRejectedValueOnce(new InvalidAccessTokenError());

            const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

            expect(response.status).toBe(401);
            expect(response.text).not.toContain(validToken);
            expect(response.body).not.toHaveProperty('auth');
            expect(response.body).not.toHaveProperty('accessToken');
        });
    });

    describe('Unexpected errors', () => {
        it('should forward unexpected errors to the global error handler', async () => {
            const { app, verifyAccessToken, protectedHandler, unexpectedNext } = setup();

            const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

            verifyAccessToken.mockRejectedValueOnce(new Error('Token verification service failed'));

            try {
                const response = await request(app).get('/protected').set('Authorization', `Bearer ${validToken}`);

                expect(response.status).toBe(500);
                expect(response.body).toEqual({
                    error: 'Internal server error',
                });
                expect(response.headers['www-authenticate']).toBeUndefined();
                expect(verifyAccessToken).toHaveBeenCalledTimes(1);
                expect(protectedHandler).not.toHaveBeenCalled();
                expect(unexpectedNext).not.toHaveBeenCalled();
            } finally {
                consoleSpy.mockRestore();
            }
        });
    });
});
