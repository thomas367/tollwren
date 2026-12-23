import { once } from 'node:events';

import { createApp } from '#app.ts';
import { pool } from '#shared/infrastructure/database/pool.ts';
import { createRedisClient } from '#shared/infrastructure/redis/redisClient.ts';
import { loadRedisConfig } from '#shared/infrastructure/redis/redisConfig.ts';

const PORT = Number(process.env.PORT);
const REDIS_STARTUP_TIMEOUT_MS = 10_000;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
}

const redisConfig = loadRedisConfig(process.env);
const redisClient = createRedisClient(redisConfig);

try {
    // Establish the Redis connection with a startup deadline
    let timeout: NodeJS.Timeout | undefined;

    try {
        await Promise.race([
            redisClient.connect(),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(() => {
                    reject(new Error('Redis startup timeout'));
                }, REDIS_STARTUP_TIMEOUT_MS);
            }),
        ]);
    } finally {
        clearTimeout(timeout);
    }

    console.log('Redis connected');

    // Create the Express application
    const app = await createApp(pool, redisClient);

    // Start the HTTP server
    const server = app.listen(PORT);

    await once(server, 'listening');

    console.log(`Tollwren API running on http://localhost:${PORT}`);

    // Wait for a termination signal
    await new Promise<void>((resolve) => {
        process.once('SIGINT', () => resolve());
        process.once('SIGTERM', () => resolve());
    });

    console.log('Shutting down Tollwren...');

    // Stop accepting requests and wait for existing requests to finish
    await server[Symbol.asyncDispose]();

    console.log('HTTP server closed');
} catch {
    console.error('Tollwren application failed');
    process.exitCode = 1;
} finally {
    // Close the Redis connection
    try {
        if (redisClient.isReady) {
            await redisClient.close();
            console.log('Redis connection closed');
        } else if (redisClient.isOpen) {
            redisClient.destroy();
            console.log('Redis connection destroyed');
        }
    } finally {
        // Close the PostgreSQL connection pool
        await pool.end();
        console.log('PostgreSQL pool closed');
    }
}
