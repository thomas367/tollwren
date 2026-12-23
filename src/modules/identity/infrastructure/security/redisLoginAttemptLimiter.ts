import { createHmac } from 'node:crypto';

import { LOGIN_ATTEMPT_POLICY } from '#modules/identity/application/policies/loginAttemptPolicy.ts';
import type { LoginAttemptLimiter } from '#modules/identity/application/ports/loginAttemptLimiter.ts';
import { LoginRateLimitExceededError } from '#modules/identity/domain/errors/loginRateLimitExceededError.ts';
import type { Email } from '#modules/identity/domain/valueObjects/email.ts';
import type { createRedisClient } from '#shared/infrastructure/redis/redisClient.ts';

type RedisClient = ReturnType<typeof createRedisClient>;

type LoginAttemptAction = 'check' | 'failure' | 'success';

const LOGIN_ATTEMPT_SCRIPT = `
    local key = KEYS[1]
    local action = ARGV[1]
    local maxFailures = tonumber(ARGV[2])
    local windowSeconds = tonumber(ARGV[3])
    local cooldownSeconds = tonumber(ARGV[4])

    local failures = tonumber(redis.call('GET', key) or '0')

    if failures >= maxFailures then
        local ttl = redis.call('PTTL', key)

        if ttl < 0 then
            return redis.error_reply('Invalid login cooldown TTL')
        end

        return math.max(1, math.ceil(ttl / 1000))
    end

    if action == 'failure' then
        local count = redis.call('INCR', key)

        if count == maxFailures then
            redis.call('EXPIRE', key, cooldownSeconds)
        elseif count == 1 then
            redis.call('EXPIRE', key, windowSeconds)
        end
    elseif action == 'success' then
        redis.call('DEL', key)
    end

    return 0
`;

export class RedisLoginAttemptLimiter implements LoginAttemptLimiter {
    private readonly client: RedisClient;
    private readonly secret: Buffer;

    constructor(client: RedisClient, secret: Buffer) {
        this.client = client;
        this.secret = secret;
    }

    check(email: Email): Promise<void> {
        return this.execute(email, 'check');
    }

    recordFailure(email: Email): Promise<void> {
        return this.execute(email, 'failure');
    }

    recordSuccess(email: Email): Promise<void> {
        return this.execute(email, 'success');
    }

    private buildKey(email: Email): string {
        const emailHash = createHmac('sha256', this.secret).update(email.email).digest('hex');

        return `auth:login:failures:${emailHash}`;
    }

    private async execute(email: Email, action: LoginAttemptAction): Promise<void> {
        const key = this.buildKey(email);

        const result = await this.client.eval(LOGIN_ATTEMPT_SCRIPT, {
            keys: [key],
            arguments: [
                action,
                String(LOGIN_ATTEMPT_POLICY.maxFailures),
                String(LOGIN_ATTEMPT_POLICY.windowSeconds),
                String(LOGIN_ATTEMPT_POLICY.cooldownSeconds),
            ],
        });

        if (typeof result !== 'number' || !Number.isSafeInteger(result) || result < 0) {
            throw new Error('Invalid login attempt limiter response');
        }

        if (result > 0) {
            throw new LoginRateLimitExceededError(result);
        }
    }
}
