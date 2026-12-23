import { createClient } from 'redis';

import type { RedisConfig } from '#shared/infrastructure/redis/redisConfig.ts';

export type RedisClient = ReturnType<typeof createRedisClient>;

export function createRedisClient(config: RedisConfig) {
    const client = createClient({
        url: config.url,
        keyPrefix: config.keyPrefix,
        disableOfflineQueue: true,
        socket: {
            connectTimeout: 5000,
        },
    });

    client.on('error', () => {
        console.error('Redis client error');
    });

    return client;
}
