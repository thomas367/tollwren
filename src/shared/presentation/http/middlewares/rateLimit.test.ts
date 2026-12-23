import { describe, expect, it, jest } from '@jest/globals';
import type { Request, Response } from 'express';

import type { RateLimiter } from '#shared/application/ports/rateLimiter.ts';
import { createRateLimitMiddleware, type RateLimitOptions } from '#shared/presentation/http/middlewares/rateLimit.ts';

const validOptions: RateLimitOptions = {
    scope: 'auth:login',
    limit: 10,
    windowSeconds: 60,
};

function setup(ip: string | undefined = '127.0.0.1') {
    const consume = jest.fn<RateLimiter['consume']>();
    const rateLimiter: RateLimiter = { consume };
    const middleware = createRateLimitMiddleware(rateLimiter, validOptions);
    const req = { ip } as Request;
    const res = {} as Response;

    const status = jest.fn().mockReturnValue(res);
    const json = jest.fn().mockReturnValue(res);
    const set = jest.fn().mockReturnValue(res);

    Object.assign(res, { status, json, set });

    const next = jest.fn<(error?: unknown) => void>();

    return {
        middleware,
        consume,
        req,
        res,
        next,
        status,
        json,
        set,
    };
}

describe('createRateLimitMiddleware', () => {
    describe('Configuration validation', () => {
        it.each(['', '   ', 'auth\u0000login'])('rejects invalid scope: "%s"', (scope) => {
            const rateLimiter: RateLimiter = {
                consume: jest.fn<RateLimiter['consume']>(),
            };

            expect(() => {
                createRateLimitMiddleware(rateLimiter, {
                    ...validOptions,
                    scope,
                });
            }).toThrow('Invalid rate limit scope');
        });

        it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('rejects invalid limit: %s', (limit) => {
            const rateLimiter: RateLimiter = {
                consume: jest.fn<RateLimiter['consume']>(),
            };

            expect(() => {
                createRateLimitMiddleware(rateLimiter, {
                    ...validOptions,
                    limit,
                });
            }).toThrow('Rate limit must be a positive integer');
        });

        it.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
            'rejects invalid window duration: %s',
            (windowSeconds) => {
                const rateLimiter: RateLimiter = {
                    consume: jest.fn<RateLimiter['consume']>(),
                };

                expect(() => {
                    createRateLimitMiddleware(rateLimiter, {
                        ...validOptions,
                        windowSeconds,
                    });
                }).toThrow('Rate limit window must be a positive integer');
            },
        );
    });

    describe('Allowed requests', () => {
        it('continues to the next middleware when the request is allowed', async () => {
            const { middleware, consume, req, res, next, status, json, set } = setup();

            consume.mockResolvedValueOnce({
                allowed: true,
                remaining: 9,
            });

            await middleware(req, res, next);

            expect(consume).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledWith();
            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
            expect(set).not.toHaveBeenCalled();
        });

        it('allows the last permitted request when remaining is zero', async () => {
            const { middleware, consume, req, res, next, status, json } = setup();

            consume.mockResolvedValueOnce({
                allowed: true,
                remaining: 0,
            });

            await middleware(req, res, next);

            expect(next).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledWith();
            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });
    });

    describe('Rate limit key', () => {
        it.each(['127.0.0.1', '192.168.1.100', '::1', '2001:db8::1'])(
            'uses the configured scope and client IP address: %s',
            async (ip) => {
                const { middleware, consume, req, res, next } = setup(ip);

                consume.mockResolvedValueOnce({
                    allowed: true,
                    remaining: 9,
                });

                await middleware(req, res, next);

                expect(consume).toHaveBeenCalledTimes(1);
                expect(consume).toHaveBeenCalledWith({
                    key: `${validOptions.scope}:${ip}`,
                    limit: validOptions.limit,
                    windowSeconds: validOptions.windowSeconds,
                });
            },
        );
    });

    describe('Blocked requests', () => {
        it('returns 429 when the rate limit is exceeded', async () => {
            const { middleware, consume, req, res, next, status, json } = setup();

            consume.mockResolvedValueOnce({
                allowed: false,
                remaining: 0,
                retryAfterSeconds: 45,
            });

            await middleware(req, res, next);

            expect(consume).toHaveBeenCalledTimes(1);
            expect(status).toHaveBeenCalledTimes(1);
            expect(status).toHaveBeenCalledWith(429);
            expect(json).toHaveBeenCalledTimes(1);
            expect(json).toHaveBeenCalledWith({
                error: 'Too many requests',
            });
            expect(next).not.toHaveBeenCalled();
        });

        it.each([1, 15, 30, 60])('sets Retry-After to %s seconds', async (retryAfterSeconds) => {
            const { middleware, consume, req, res, next, set } = setup();

            consume.mockResolvedValueOnce({
                allowed: false,
                remaining: 0,
                retryAfterSeconds,
            });

            await middleware(req, res, next);

            expect(set).toHaveBeenCalledWith('Retry-After', String(retryAfterSeconds));
            expect(next).not.toHaveBeenCalled();
        });

        it('prevents caching of blocked responses', async () => {
            const { middleware, consume, req, res, next, set } = setup();

            consume.mockResolvedValueOnce({
                allowed: false,
                remaining: 0,
                retryAfterSeconds: 30,
            });

            await middleware(req, res, next);

            expect(set).toHaveBeenCalledWith('Cache-Control', 'no-store');
            expect(next).not.toHaveBeenCalled();
        });
    });

    describe('Error handling', () => {
        it('forwards an error when the client IP address is unavailable', async () => {
            const { middleware, consume, res, next, status, json } = setup();

            const req = {} as Request;

            await middleware(req, res, next);

            expect(consume).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledWith(new Error('Unable to determine client IP address'));
            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
        });

        it('forwards unexpected rate limiter errors to the error middleware', async () => {
            const { middleware, consume, req, res, next, status, json, set } = setup();

            const error = new Error('Redis connection failed');

            consume.mockRejectedValueOnce(error);

            await middleware(req, res, next);

            expect(consume).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledTimes(1);
            expect(next).toHaveBeenCalledWith(error);
            expect(status).not.toHaveBeenCalled();
            expect(json).not.toHaveBeenCalled();
            expect(set).not.toHaveBeenCalled();
        });
    });
});
