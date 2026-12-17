import { beforeEach, describe, expect, it } from '@jest/globals';

import { loadJwtConfig } from '#modules/identity/infrastructure/config/jwtConfig.ts';

describe('loadJwtConfig', () => {
    let env: NodeJS.ProcessEnv;

    beforeEach(() => {
        env = {
            JWT_ACCESS_TOKEN_SECRET: 'a'.repeat(64),
            JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS: '900',
            JWT_ISSUER: 'tollwren',
            JWT_AUDIENCE: 'tollwren-api',
        };
    });

    describe('Valid configuration', () => {
        it('should return a valid JWT configuration', () => {
            const config = loadJwtConfig(env);

            expect(config).toStrictEqual({
                secret: Buffer.from('a'.repeat(64), 'hex'),
                expiresInSeconds: 900,
                issuer: 'tollwren',
                audience: 'tollwren-api',
            });
        });

        it('should convert the hexadecimal secret into a 32-byte buffer', () => {
            const config = loadJwtConfig(env);

            expect(Buffer.isBuffer(config.secret)).toBe(true);
            expect(config.secret).toHaveLength(32);
        });

        it('should accept uppercase and lowercase hexadecimal characters', () => {
            const secret = 'aAbBcCdDeEfF0123'.repeat(4);

            env.JWT_ACCESS_TOKEN_SECRET = secret;

            const config = loadJwtConfig(env);

            expect(config.secret).toEqual(Buffer.from(secret, 'hex'));
        });

        it('should convert the expiration string into a number', () => {
            const config = loadJwtConfig(env);

            expect(config.expiresInSeconds).toBe(900);
            expect(typeof config.expiresInSeconds).toBe('number');
        });

        it('should trim surrounding whitespace from the issuer', () => {
            env.JWT_ISSUER = '  tollwren  ';

            const config = loadJwtConfig(env);

            expect(config.issuer).toBe('tollwren');
        });

        it('should trim surrounding whitespace from the audience', () => {
            env.JWT_AUDIENCE = '  tollwren-api  ';

            const config = loadJwtConfig(env);

            expect(config.audience).toBe('tollwren-api');
        });

        it('should support custom configuration values', () => {
            env.JWT_ACCESS_TOKEN_SECRET = 'b'.repeat(64);
            env.JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS = '3600';
            env.JWT_ISSUER = 'custom-issuer';
            env.JWT_AUDIENCE = 'custom-audience';

            const config = loadJwtConfig(env);

            expect(config).toStrictEqual({
                secret: Buffer.from('b'.repeat(64), 'hex'),
                expiresInSeconds: 3600,
                issuer: 'custom-issuer',
                audience: 'custom-audience',
            });
        });
    });

    describe('Secret validation', () => {
        it('should reject a missing secret', () => {
            delete env.JWT_ACCESS_TOKEN_SECRET;

            expect(() => loadJwtConfig(env)).toThrow(
                'JWT_ACCESS_TOKEN_SECRET must contain exactly 64 hexadecimal characters',
            );
        });

        it.each([
            '',
            '   ',
            'a'.repeat(63),
            'a'.repeat(65),
            'g'.repeat(64),
            'a'.repeat(63) + '!',
            'a'.repeat(32) + ' ' + 'a'.repeat(31),
            'a'.repeat(64) + ' ',
        ])('should reject an invalid hexadecimal secret: %s', (secret) => {
            env.JWT_ACCESS_TOKEN_SECRET = secret;

            expect(() => loadJwtConfig(env)).toThrow(
                'JWT_ACCESS_TOKEN_SECRET must contain exactly 64 hexadecimal characters',
            );
        });

        it('should not expose the supplied secret in the error message', () => {
            const secret = 'invalid-sensitive-secret';

            env.JWT_ACCESS_TOKEN_SECRET = secret;

            expect(() => loadJwtConfig(env)).toThrow(
                new Error('JWT_ACCESS_TOKEN_SECRET must contain exactly 64 hexadecimal characters'),
            );
        });
    });

    describe('Expiration validation', () => {
        it('should reject a missing expiration', () => {
            delete env.JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS;

            expect(() => loadJwtConfig(env)).toThrow('JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS must be a positive integer');
        });

        it.each([
            '',
            '   ',
            '0',
            '-1',
            '-900',
            '1.5',
            '900abc',
            '15m',
            '1h',
            '1e3',
            '0x10',
            'NaN',
            'Infinity',
            '9007199254740992',
        ])('should reject an invalid expiration: %s', (expiration) => {
            env.JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS = expiration;

            expect(() => loadJwtConfig(env)).toThrow('JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS must be a positive integer');
        });

        it.each(['1', '60', '900', '3600', '86400'])(
            'should accept a positive integer expiration: %s',
            (expiration) => {
                env.JWT_ACCESS_TOKEN_EXPIRES_IN_SECONDS = expiration;

                const config = loadJwtConfig(env);

                expect(config.expiresInSeconds).toBe(Number(expiration));
            },
        );
    });

    describe('Issuer validation', () => {
        it('should reject a missing issuer', () => {
            delete env.JWT_ISSUER;

            expect(() => loadJwtConfig(env)).toThrow('JWT_ISSUER cannot be empty');
        });

        it.each(['', '   ', '\t', '\n'])('should reject an empty issuer: %s', (issuer) => {
            env.JWT_ISSUER = issuer;

            expect(() => loadJwtConfig(env)).toThrow('JWT_ISSUER cannot be empty');
        });
    });

    describe('Audience validation', () => {
        it('should reject a missing audience', () => {
            delete env.JWT_AUDIENCE;

            expect(() => loadJwtConfig(env)).toThrow('JWT_AUDIENCE cannot be empty');
        });

        it.each(['', '   ', '\t', '\n'])('should reject an empty audience: %s', (audience) => {
            env.JWT_AUDIENCE = audience;

            expect(() => loadJwtConfig(env)).toThrow('JWT_AUDIENCE cannot be empty');
        });
    });
});
