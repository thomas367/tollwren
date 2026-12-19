import { describe, expect, it } from '@jest/globals';

import { CryptoRefreshTokenService } from '#modules/identity/infrastructure/security/cryptoRefreshTokenService.ts';

describe('CryptoRefreshTokenService', () => {
    const service = new CryptoRefreshTokenService();

    describe('generate', () => {
        it('should generate a 43-character base64url token', () => {
            const token = service.generate();

            expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
        });

        it('should generate a token containing 32 bytes of data', () => {
            const token = service.generate();

            const decoded = Buffer.from(token, 'base64url');

            expect(decoded).toHaveLength(32);
            expect(decoded.toString('base64url')).toBe(token);
        });

        it('should generate different tokens on consecutive calls', () => {
            const firstToken = service.generate();
            const secondToken = service.generate();

            expect(firstToken).not.toBe(secondToken);
        });
    });

    describe('hash', () => {
        it('should return a 64-character lowercase hexadecimal hash', () => {
            const token = service.generate();
            const hash = service.hash(token);

            expect(hash).toMatch(/^[a-f0-9]{64}$/);
        });

        it('should produce the expected SHA-256 hash for a known input', () => {
            const hash = service.hash('abc');

            expect(hash).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
        });

        it('should produce the same hash for the same token', () => {
            const token = service.generate();

            const firstHash = service.hash(token);
            const secondHash = service.hash(token);

            expect(firstHash).toBe(secondHash);
        });

        it('should produce different hashes for different tokens', () => {
            const firstHash = service.hash('firstToken');
            const secondHash = service.hash('secondToken');

            expect(firstHash).not.toBe(secondHash);
        });

        it('should preserve case sensitivity', () => {
            const firstHash = service.hash('RefreshToken');
            const secondHash = service.hash('refreshtoken');

            expect(firstHash).not.toBe(secondHash);
        });

        it('should preserve leading and trailing whitespace', () => {
            const hash = service.hash('refreshToken');

            expect(service.hash(' refreshToken')).not.toBe(hash);
            expect(service.hash('refreshToken ')).not.toBe(hash);
        });

        it('should produce the same hash across different service instances', () => {
            const anotherService = new CryptoRefreshTokenService();
            const token = service.generate();

            expect(service.hash(token)).toBe(anotherService.hash(token));
        });
    });
});
