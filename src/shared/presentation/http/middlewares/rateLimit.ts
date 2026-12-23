import type { RequestHandler } from 'express';

import type { RateLimiter } from '#shared/application/ports/rateLimiter.ts';

export interface RateLimitOptions {
    scope: string;
    limit: number;
    windowSeconds: number;
}

export function createRateLimitMiddleware(rateLimiter: RateLimiter, options: RateLimitOptions): RequestHandler {
    const { scope, limit, windowSeconds } = options;

    if (!scope || !scope.trim() || scope.includes('\u0000')) {
        throw new Error('Invalid rate limit scope');
    }

    if (!Number.isSafeInteger(limit) || limit <= 0) {
        throw new Error('Rate limit must be a positive integer');
    }

    if (!Number.isSafeInteger(windowSeconds) || windowSeconds <= 0) {
        throw new Error('Rate limit window must be a positive integer');
    }

    return async (req, res, next) => {
        try {
            const ip = req.ip;

            if (!ip) {
                throw new Error('Unable to determine client IP address');
            }

            const key = `${scope}:${ip}`;

            const result = await rateLimiter.consume({ key, limit, windowSeconds });

            if (!result.allowed) {
                res.set('Retry-After', String(result.retryAfterSeconds));
                res.set('Cache-Control', 'no-store');
                res.status(429).json({ error: 'Too many requests' });
                return;
            }
        } catch (error) {
            next(error);
            return;
        }

        next();
    };
}
