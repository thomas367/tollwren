export interface RedisConfig {
    url: string;
    keyPrefix: string;
}

export function loadRedisConfig(env: NodeJS.ProcessEnv): RedisConfig {
    const url = env.REDIS_URL;
    const keyPrefix = env.REDIS_KEY_PREFIX;

    if (!url || !url.trim() || url.includes('\u0000')) {
        throw new Error('REDIS_URL cannot be empty');
    }

    let parsedUrl: URL;

    try {
        parsedUrl = new URL(url);
    } catch {
        throw new Error('REDIS_URL must be a valid URL');
    }

    if (parsedUrl.protocol !== 'redis:' && parsedUrl.protocol !== 'rediss:') {
        throw new Error('REDIS_URL must use redis: or rediss:');
    }

    if (!parsedUrl.hostname) {
        throw new Error('REDIS_URL must contain a valid hostname');
    }

    if (!keyPrefix || !keyPrefix.trim() || keyPrefix.includes('\u0000')) {
        throw new Error('REDIS_KEY_PREFIX cannot be empty');
    }

    if (!/^[a-zA-Z0-9_:-]+:$/.test(keyPrefix) || !/[a-zA-Z0-9]/.test(keyPrefix)) {
        throw new Error('Invalid REDIS_KEY_PREFIX');
    }

    return { url, keyPrefix };
}
