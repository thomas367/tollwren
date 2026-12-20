import { describe, expect, it, jest } from '@jest/globals';

import { createRedisClient } from '#shared/infrastructure/redis/redisClient.ts';
import type { RedisConfig } from '#shared/infrastructure/redis/redisConfig.ts';

const validConfig: RedisConfig = {
    url: 'redis://127.0.0.1:6379',
    keyPrefix: 'tollwren:test:',
};

describe('createRedisClient', () => {
    it('creates a Redis client with the supplied URL', () => {
        const client = createRedisClient(validConfig);

        expect(client.options.url).toBe(validConfig.url);
    });

    it('applies the supplied key prefix', () => {
        const client = createRedisClient(validConfig);

        expect(client.options.keyPrefix).toBe(validConfig.keyPrefix);
    });

    it('disables the offline queue', () => {
        const client = createRedisClient(validConfig);

        expect(client.options.disableOfflineQueue).toBe(true);
    });

    it('configures a five-second connection timeout', () => {
        const client = createRedisClient(validConfig);

        expect(client.options.socket?.connectTimeout).toBe(5000);
    });

    it('creates a disconnected client', () => {
        const client = createRedisClient(validConfig);

        expect(client.isOpen).toBe(false);
        expect(client.isReady).toBe(false);
    });

    it('creates independent client instances', () => {
        const firstClient = createRedisClient(validConfig);
        const secondClient = createRedisClient(validConfig);

        expect(firstClient).not.toBe(secondClient);
    });

    it('registers an error listener', () => {
        const client = createRedisClient(validConfig);

        expect(client.listenerCount('error')).toBeGreaterThan(0);
    });

    it('logs a generic error without exposing internal details', () => {
        const client = createRedisClient(validConfig);
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        try {
            client.emit('error', new Error('Redis connection failed with sensitive information'));

            expect(consoleSpy).toHaveBeenCalledTimes(1);
            expect(consoleSpy).toHaveBeenCalledWith('Redis client error');
        } finally {
            consoleSpy.mockRestore();
        }
    });
});
