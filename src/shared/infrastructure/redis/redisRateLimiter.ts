import type { RateLimiter, RateLimitInput, RateLimitResult } from '#shared/application/ports/rateLimiter.ts';
import type { createRedisClient } from '#shared/infrastructure/redis/redisClient.ts';

type RedisClient = ReturnType<typeof createRedisClient>;

export class RedisRateLimiter implements RateLimiter {
    private readonly client: RedisClient;

    constructor(client: RedisClient) {
        this.client = client;
    }

    async consume(input: RateLimitInput): Promise<RateLimitResult> {
        const { key, limit, windowSeconds } = input;

        if (!key.trim() || key.includes('\u0000')) {
            throw new Error('Invalid rate limit key');
        }

        if (!Number.isSafeInteger(limit) || limit <= 0) {
            throw new Error('Rate limit must be a positive integer');
        }

        if (!Number.isSafeInteger(windowSeconds) || windowSeconds <= 0) {
            throw new Error('Rate limit window must be a positive integer');
        }

        const [count, , ttl] = await this.client
            .multi()
            .incr(key)
            .expire(key, windowSeconds, 'NX')
            .pTTL(key)
            .execTyped();

        if (!Number.isSafeInteger(count) || count <= 0) {
            throw new Error('Count must be a positive integer');
        }

        if (!Number.isSafeInteger(ttl) || ttl < 0) {
            throw new Error('TTL must be a non-negative integer');
        }

        if (count > limit) {
            return {
                allowed: false,
                remaining: 0,
                retryAfterSeconds: Math.max(1, Math.ceil(ttl / 1000)),
            };
        }

        return {
            allowed: true,
            remaining: limit - count,
        };
    }
}
