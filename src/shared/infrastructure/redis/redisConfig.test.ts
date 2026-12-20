import { describe, expect, it } from '@jest/globals';

import { loadRedisConfig } from '#shared/infrastructure/redis/redisConfig.ts';

const validEnv = {
    REDIS_URL: 'redis://127.0.0.1:6379',
    REDIS_KEY_PREFIX: 'tollwren:',
};

describe('loadRedisConfig', () => {
    describe('Valid configuration', () => {
        it('returns a valid Redis configuration', () => {
            const config = loadRedisConfig(validEnv);

            expect(config).toEqual({
                url: validEnv.REDIS_URL,
                keyPrefix: validEnv.REDIS_KEY_PREFIX,
            });
        });

        it.each([
            'redis://localhost:6379',
            'redis://127.0.0.1:6379',
            'rediss://redis.example.com:6379',
            'redis://username:password@localhost:6379',
            'redis://localhost:6379/1',
        ])('accepts a valid Redis URL %s', (url) => {
            const config = loadRedisConfig({
                ...validEnv,
                REDIS_URL: url,
            });

            expect(config.url).toBe(url);
        });

        it.each(['tollwren:', 'tollwren:test:', 'tollwren-dev:', 'tollwren_dev:', 'tollwren123:', 'TOLLWREN:', 'a:'])(
            'accepts a valid key prefix %s',
            (keyPrefix) => {
                const config = loadRedisConfig({
                    ...validEnv,
                    REDIS_KEY_PREFIX: keyPrefix,
                });

                expect(config.keyPrefix).toBe(keyPrefix);
            },
        );
    });

    describe('Redis URL validation', () => {
        it.each([undefined, '', '   ', '\t', '\n', 'redis://localhost\u0000'])(
            'rejects an empty or invalid REDIS_URL %s',
            (url) => {
                expect(() =>
                    loadRedisConfig({
                        ...validEnv,
                        REDIS_URL: url,
                    }),
                ).toThrow('REDIS_URL cannot be empty');
            },
        );

        it.each(['invalid-url', 'localhost', 'redis://localhost:invalid', 'redis://localhost:99999'])(
            'rejects a malformed Redis URL %s',
            (url) => {
                expect(() =>
                    loadRedisConfig({
                        ...validEnv,
                        REDIS_URL: url,
                    }),
                ).toThrow('REDIS_URL must be a valid URL');
            },
        );

        it.each([
            'http://localhost:6379',
            'https://localhost:6379',
            'ftp://localhost:6379',
            'postgres://localhost:5432',
        ])('rejects an unsupported protocol %s', (url) => {
            expect(() =>
                loadRedisConfig({
                    ...validEnv,
                    REDIS_URL: url,
                }),
            ).toThrow('REDIS_URL must use redis: or rediss:');
        });

        it.each(['redis://', 'rediss://', 'redis:///1'])('rejects a URL without a hostname %s', (url) => {
            expect(() =>
                loadRedisConfig({
                    ...validEnv,
                    REDIS_URL: url,
                }),
            ).toThrow('REDIS_URL must contain a valid hostname');
        });

        it('does not expose credentials in a malformed URL error', () => {
            expect(() =>
                loadRedisConfig({
                    ...validEnv,
                    REDIS_URL: 'redis://username:secret-password@localhost:invalid',
                }),
            ).toThrow(/^REDIS_URL must be a valid URL$/);
        });
    });

    describe('Redis key prefix validation', () => {
        it.each([undefined, '', '   ', '\t', '\n', 'tollwren\u0000:'])(
            'rejects an empty or invalid REDIS_KEY_PREFIX %s',
            (keyPrefix) => {
                expect(() =>
                    loadRedisConfig({
                        ...validEnv,
                        REDIS_KEY_PREFIX: keyPrefix,
                    }),
                ).toThrow('REDIS_KEY_PREFIX cannot be empty');
            },
        );

        it.each([
            'tollwren',
            'tollwren:test',
            'toll wren:',
            'tollwren!:',
            'tollwren.:',
            'tollwren/:',
            'tollwren@:',
            'tollwren*: ',
            ':',
            ':::',
            '---:',
            '___:',
            ' tollwren:',
            'tollwren: ',
            'δοκιμή:',
        ])('rejects an invalid key prefix %s', (keyPrefix) => {
            expect(() =>
                loadRedisConfig({
                    ...validEnv,
                    REDIS_KEY_PREFIX: keyPrefix,
                }),
            ).toThrow('Invalid REDIS_KEY_PREFIX');
        });
    });
});
