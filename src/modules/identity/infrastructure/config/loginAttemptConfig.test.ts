import { beforeEach, describe, expect, it } from '@jest/globals';

import { loadLoginAttemptConfig } from '#modules/identity/infrastructure/config/loginAttemptConfig.ts';

describe('loadLoginAttemptConfig', () => {
    let env: NodeJS.ProcessEnv;

    beforeEach(() => {
        env = {
            LOGIN_ATTEMPT_HMAC_SECRET: 'a'.repeat(64),
        };
    });

    describe('Valid configuration', () => {
        it('should return a valid login attempt configuration', () => {
            const config = loadLoginAttemptConfig(env);

            expect(config).toStrictEqual({
                secret: Buffer.from('a'.repeat(64), 'hex'),
            });
        });

        it('should convert the hexadecimal secret into a 32-byte buffer', () => {
            const config = loadLoginAttemptConfig(env);

            expect(Buffer.isBuffer(config.secret)).toBe(true);
            expect(config.secret).toHaveLength(32);
        });

        it('should accept uppercase and lowercase hexadecimal characters', () => {
            const secret = 'aAbBcCdDeEfF0123'.repeat(4);

            env.LOGIN_ATTEMPT_HMAC_SECRET = secret;

            const config = loadLoginAttemptConfig(env);

            expect(config.secret).toEqual(Buffer.from(secret, 'hex'));
        });
    });

    describe('Secret validation', () => {
        it('should reject a missing secret', () => {
            delete env.LOGIN_ATTEMPT_HMAC_SECRET;

            expect(() => loadLoginAttemptConfig(env)).toThrow(
                'LOGIN_ATTEMPT_HMAC_SECRET must contain exactly 64 hexadecimal characters',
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
            ' ' + 'a'.repeat(64),
            'a'.repeat(63) + '\u0000',
        ])('should reject an invalid hexadecimal secret: %s', (secret) => {
            env.LOGIN_ATTEMPT_HMAC_SECRET = secret;

            expect(() => loadLoginAttemptConfig(env)).toThrow(
                'LOGIN_ATTEMPT_HMAC_SECRET must contain exactly 64 hexadecimal characters',
            );
        });

        it('should not expose the supplied secret in the error message', () => {
            const secret = 'invalid-sensitive-secret';

            env.LOGIN_ATTEMPT_HMAC_SECRET = secret;

            expect(() => loadLoginAttemptConfig(env)).toThrow(
                new Error('LOGIN_ATTEMPT_HMAC_SECRET must contain exactly 64 hexadecimal characters'),
            );
        });
    });
});
