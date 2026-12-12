import { beforeAll, describe, expect, it } from '@jest/globals';

import { Argon2PasswordHasher } from '#modules/identity/infrastructure/security/argon2PasswordHasher.ts';

describe('Argon2PasswordHasher', () => {
    const hasher = new Argon2PasswordHasher();
    const password = '  Example Password!42  ';
    let passwordHash: string;

    beforeAll(async () => {
        passwordHash = await hasher.hash(password);
    });

    it('produces an encoded Argon2id hash', () => {
        expect(passwordHash.startsWith('$argon2id$')).toBe(true);
    });

    it('produces a different valid hash for the same password', async () => {
        const secondHash = await hasher.hash(password);

        expect(secondHash).not.toBe(passwordHash);
        await expect(hasher.verify(password, secondHash)).resolves.toBe(true);
    });

    it('accepts the exact original password', async () => {
        await expect(hasher.verify(password, passwordHash)).resolves.toBe(true);
    });

    it.each([
        ['a different password', 'another password'],
        ['different casing', password.toLowerCase()],
        ['missing leading spaces', password.trimStart()],
        ['missing trailing spaces', password.trimEnd()],
    ])('rejects a mismatch caused by %s', async (_description, candidate) => {
        await expect(hasher.verify(candidate, passwordHash)).resolves.toBe(false);
    });

    it('propagates the error when the stored hash cannot be parsed', async () => {
        await expect(hasher.verify(password, 'malformed-hash')).rejects.toThrow();
    });
});
