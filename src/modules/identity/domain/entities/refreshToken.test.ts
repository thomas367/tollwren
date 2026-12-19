import { describe, expect, it } from '@jest/globals';

import { RefreshToken, type RefreshTokenProps } from '#modules/identity/domain/entities/refreshToken.ts';
import { RefreshTokenReuseError } from '#modules/identity/domain/errors/refreshTokenReuseError.ts';

const TOKEN_ID = '550e8400-e29b-41d4-a716-446655440000';
const USER_ID = '680e8400-e29b-41d4-a716-446655440001';
const SESSION_ID = '790e8400-e29b-41d4-a716-446655440002';
const TOKEN_HASH = 'a'.repeat(64);

const CREATED_AT = new Date('2026-01-01T00:00:00.000Z');
const EXPIRES_AT = new Date('2026-01-08T00:00:00.000Z');
const USED_AT = new Date('2026-01-02T00:00:00.000Z');
const REVOKED_AT = new Date('2026-01-03T00:00:00.000Z');

function createProps(overrides: Partial<RefreshTokenProps> = {}): RefreshTokenProps {
    return {
        id: TOKEN_ID,
        userId: USER_ID,
        sessionId: SESSION_ID,
        tokenHash: TOKEN_HASH,
        createdAt: new Date(CREATED_AT),
        expiresAt: new Date(EXPIRES_AT),
        usedAt: null,
        revokedAt: null,
        ...overrides,
    };
}

function createToken(overrides: Partial<RefreshTokenProps> = {}): RefreshToken {
    return new RefreshToken(createProps(overrides));
}

describe('RefreshToken', () => {
    describe('Constructor', () => {
        it('should create a valid refresh token', () => {
            const token = createToken();

            expect(token.id).toBe(TOKEN_ID);
            expect(token.userId).toBe(USER_ID);
            expect(token.sessionId).toBe(SESSION_ID);
            expect(token.tokenHash).toBe(TOKEN_HASH);
            expect(token.createdAt).toEqual(CREATED_AT);
            expect(token.expiresAt).toEqual(EXPIRES_AT);
            expect(token.usedAt).toBeNull();
            expect(token.revokedAt).toBeNull();
        });

        it('should reconstruct a consumed refresh token', () => {
            const token = createToken({ usedAt: USED_AT });

            expect(token.usedAt).toEqual(USED_AT);
            expect(token.isUsed()).toBe(true);
            expect(token.isRevoked()).toBe(false);
        });

        it('should reconstruct a revoked refresh token', () => {
            const token = createToken({ revokedAt: REVOKED_AT });

            expect(token.revokedAt).toEqual(REVOKED_AT);
            expect(token.isRevoked()).toBe(true);
            expect(token.isUsed()).toBe(false);
        });

        it('should reconstruct a consumed and subsequently revoked refresh token', () => {
            const token = createToken({
                usedAt: USED_AT,
                revokedAt: REVOKED_AT,
            });

            expect(token.isUsed()).toBe(true);
            expect(token.isRevoked()).toBe(true);
            expect(token.usedAt).toEqual(USED_AT);
            expect(token.revokedAt).toEqual(REVOKED_AT);
        });

        it('should allow consumption and revocation at the same timestamp', () => {
            const token = createToken({
                usedAt: USED_AT,
                revokedAt: USED_AT,
            });

            expect(token.usedAt).toEqual(USED_AT);
            expect(token.revokedAt).toEqual(USED_AT);
        });

        it('should allow reconstruction of a token revoked after expiration', () => {
            const revokedAt = new Date(EXPIRES_AT.getTime() + 1000);

            const token = createToken({ revokedAt });

            expect(token.revokedAt).toEqual(revokedAt);
            expect(token.isRevoked()).toBe(true);
        });
    });

    describe('Identity validation', () => {
        it.each(['', '   ', '\t', '\n'])('should reject an empty token ID: %p', (id) => {
            expect(() => createToken({ id })).toThrow('RefreshToken id cannot be empty');
        });

        it.each(['', '   ', '\t', '\n'])('should reject an empty user ID: %p', (userId) => {
            expect(() => createToken({ userId })).toThrow('RefreshToken userId cannot be empty');
        });

        it.each(['', '   ', '\t', '\n'])('should reject an empty session ID: %p', (sessionId) => {
            expect(() => createToken({ sessionId })).toThrow('RefreshToken sessionId cannot be empty');
        });
    });

    describe('Token hash validation', () => {
        it.each(['a'.repeat(64), '0'.repeat(64), '0123456789abcdef'.repeat(4)])(
            'should accept a valid lowercase hexadecimal hash',
            (tokenHash) => {
                const token = createToken({ tokenHash });

                expect(token.tokenHash).toBe(tokenHash);
            },
        );

        it.each([
            { scenario: 'an empty hash', tokenHash: '' },
            { scenario: 'a whitespace-only hash', tokenHash: ' '.repeat(64) },
            { scenario: 'a hash shorter than 64 characters', tokenHash: 'a'.repeat(63) },
            { scenario: 'a hash longer than 64 characters', tokenHash: 'a'.repeat(65) },
            { scenario: 'an uppercase hexadecimal hash', tokenHash: 'A'.repeat(64) },
            { scenario: 'a non-hexadecimal hash', tokenHash: 'g'.repeat(64) },
            { scenario: 'a hash containing special characters', tokenHash: '!'.repeat(64) },
            { scenario: 'a plaintext token', tokenHash: 'my-refresh-token' },
        ])('should reject $scenario', ({ tokenHash }) => {
            expect(() => createToken({ tokenHash })).toThrow('Invalid refresh token hash');
        });
    });

    describe('Date validation', () => {
        it('should reject an invalid creation date', () => {
            expect(() => createToken({ createdAt: new Date('invalid') })).toThrow(
                'Invalid refresh token creation date',
            );
        });

        it('should reject an invalid expiration date', () => {
            expect(() => createToken({ expiresAt: new Date('invalid') })).toThrow(
                'Invalid refresh token expiration date',
            );
        });

        it('should reject an invalid usage date', () => {
            expect(() => createToken({ usedAt: new Date('invalid') })).toThrow('Invalid refresh token usage date');
        });

        it('should reject an invalid revocation date', () => {
            expect(() => createToken({ revokedAt: new Date('invalid') })).toThrow(
                'Invalid refresh token revocation date',
            );
        });
    });

    describe('Chronological validation', () => {
        it('should reject expiration before creation', () => {
            const expiresAt = new Date(CREATED_AT.getTime() - 1);

            expect(() => createToken({ expiresAt })).toThrow('Expiration must be after creation');
        });

        it('should reject expiration equal to creation', () => {
            expect(() => createToken({ expiresAt: CREATED_AT })).toThrow('Expiration must be after creation');
        });

        it('should reject usage before creation', () => {
            const usedAt = new Date(CREATED_AT.getTime() - 1);

            expect(() => createToken({ usedAt })).toThrow('Usage cannot precede creation');
        });

        it('should reject usage exactly at expiration', () => {
            expect(() => createToken({ usedAt: EXPIRES_AT })).toThrow('Cannot consume an expired refresh token');
        });

        it('should reject usage after expiration', () => {
            const usedAt = new Date(EXPIRES_AT.getTime() + 1);

            expect(() => createToken({ usedAt })).toThrow('Cannot consume an expired refresh token');
        });

        it('should reject revocation before creation', () => {
            const revokedAt = new Date(CREATED_AT.getTime() - 1);

            expect(() => createToken({ revokedAt })).toThrow('Revocation cannot precede creation');
        });

        it('should reject usage after revocation', () => {
            expect(() =>
                createToken({
                    usedAt: REVOKED_AT,
                    revokedAt: USED_AT,
                }),
            ).toThrow('Usage cannot follow revocation');
        });
    });

    describe('isExpired', () => {
        it('should return false before expiration', () => {
            const token = createToken();

            expect(token.isExpired(USED_AT)).toBe(false);
        });

        it('should return false one millisecond before expiration', () => {
            const token = createToken();
            const now = new Date(EXPIRES_AT.getTime() - 1);

            expect(token.isExpired(now)).toBe(false);
        });

        it('should return true exactly at expiration', () => {
            const token = createToken();

            expect(token.isExpired(EXPIRES_AT)).toBe(true);
        });

        it('should return true after expiration', () => {
            const token = createToken();
            const now = new Date(EXPIRES_AT.getTime() + 1);

            expect(token.isExpired(now)).toBe(true);
        });

        it('should reject an invalid current date', () => {
            const token = createToken();

            expect(() => token.isExpired(new Date('invalid'))).toThrow('Invalid current date');
        });
    });

    describe('isUsed', () => {
        it('should return false for an unused token', () => {
            expect(createToken().isUsed()).toBe(false);
        });

        it('should return true for a consumed token', () => {
            expect(createToken({ usedAt: USED_AT }).isUsed()).toBe(true);
        });
    });

    describe('isRevoked', () => {
        it('should return false for a non-revoked token', () => {
            expect(createToken().isRevoked()).toBe(false);
        });

        it('should return true for a revoked token', () => {
            expect(createToken({ revokedAt: REVOKED_AT }).isRevoked()).toBe(true);
        });
    });

    describe('isActive', () => {
        it('should return true for an active token', () => {
            expect(createToken().isActive(USED_AT)).toBe(true);
        });

        it('should return true exactly at creation', () => {
            expect(createToken().isActive(CREATED_AT)).toBe(true);
        });

        it('should return false before creation', () => {
            const now = new Date(CREATED_AT.getTime() - 1);

            expect(createToken().isActive(now)).toBe(false);
        });

        it('should return true one millisecond before expiration', () => {
            const now = new Date(EXPIRES_AT.getTime() - 1);

            expect(createToken().isActive(now)).toBe(true);
        });

        it('should return false exactly at expiration', () => {
            expect(createToken().isActive(EXPIRES_AT)).toBe(false);
        });

        it('should return false for a consumed token', () => {
            const token = createToken({ usedAt: USED_AT });

            expect(token.isActive(REVOKED_AT)).toBe(false);
        });

        it('should return false for a revoked token', () => {
            const token = createToken({ revokedAt: REVOKED_AT });

            expect(token.isActive(REVOKED_AT)).toBe(false);
        });

        it('should return false for a consumed and revoked token', () => {
            const token = createToken({
                usedAt: USED_AT,
                revokedAt: REVOKED_AT,
            });

            expect(token.isActive(REVOKED_AT)).toBe(false);
        });

        it('should reject an invalid current date', () => {
            const token = createToken();

            expect(() => token.isActive(new Date('invalid'))).toThrow('Invalid current date');
        });
    });

    describe('consume', () => {
        it('should consume an active token successfully', () => {
            const token = createToken();

            token.consume(USED_AT);

            expect(token.usedAt).toEqual(USED_AT);
            expect(token.isUsed()).toBe(true);
            expect(token.isActive(USED_AT)).toBe(false);
            expect(token.isRevoked()).toBe(false);
        });

        it('should preserve immutable properties after consumption', () => {
            const token = createToken();

            token.consume(USED_AT);

            expect(token.id).toBe(TOKEN_ID);
            expect(token.userId).toBe(USER_ID);
            expect(token.sessionId).toBe(SESSION_ID);
            expect(token.tokenHash).toBe(TOKEN_HASH);
            expect(token.createdAt).toEqual(CREATED_AT);
            expect(token.expiresAt).toEqual(EXPIRES_AT);
            expect(token.revokedAt).toBeNull();
        });

        it('should allow consumption exactly at creation', () => {
            const token = createToken();

            token.consume(CREATED_AT);

            expect(token.usedAt).toEqual(CREATED_AT);
        });

        it('should allow consumption one millisecond before expiration', () => {
            const token = createToken();
            const now = new Date(EXPIRES_AT.getTime() - 1);

            token.consume(now);

            expect(token.usedAt).toEqual(now);
        });

        it('should reject an invalid usage date', () => {
            const token = createToken();

            expect(() => token.consume(new Date('invalid'))).toThrow('Invalid refresh token usage date');
            expect(token.usedAt).toBeNull();
        });

        it('should reject consumption before creation', () => {
            const token = createToken();
            const now = new Date(CREATED_AT.getTime() - 1);

            expect(() => token.consume(now)).toThrow('Usage cannot precede creation');
            expect(token.usedAt).toBeNull();
        });

        it('should reject consumption exactly at expiration', () => {
            const token = createToken();

            expect(() => token.consume(EXPIRES_AT)).toThrow('Cannot consume an expired refresh token');
            expect(token.usedAt).toBeNull();
        });

        it('should reject consumption after expiration', () => {
            const token = createToken();
            const now = new Date(EXPIRES_AT.getTime() + 1);

            expect(() => token.consume(now)).toThrow('Cannot consume an expired refresh token');
            expect(token.usedAt).toBeNull();
        });

        it('should reject consumption of an already consumed token', () => {
            const token = createToken();

            token.consume(USED_AT);

            expect(() => token.consume(REVOKED_AT)).toThrow(RefreshTokenReuseError);
            expect(token.usedAt).toEqual(USED_AT);
        });

        it('should reject consumption of a revoked token', () => {
            const token = createToken();

            token.revoke(USED_AT);

            expect(() => token.consume(REVOKED_AT)).toThrow('Cannot consume a revoked refresh token');
            expect(token.usedAt).toBeNull();
            expect(token.revokedAt).toEqual(USED_AT);
        });
    });

    describe('revoke', () => {
        it('should revoke an active token successfully', () => {
            const token = createToken();

            token.revoke(REVOKED_AT);

            expect(token.revokedAt).toEqual(REVOKED_AT);
            expect(token.isRevoked()).toBe(true);
            expect(token.isActive(REVOKED_AT)).toBe(false);
            expect(token.isUsed()).toBe(false);
        });

        it('should preserve immutable properties after revocation', () => {
            const token = createToken();

            token.revoke(REVOKED_AT);

            expect(token.id).toBe(TOKEN_ID);
            expect(token.userId).toBe(USER_ID);
            expect(token.sessionId).toBe(SESSION_ID);
            expect(token.tokenHash).toBe(TOKEN_HASH);
            expect(token.createdAt).toEqual(CREATED_AT);
            expect(token.expiresAt).toEqual(EXPIRES_AT);
        });

        it('should allow revocation exactly at creation', () => {
            const token = createToken();

            token.revoke(CREATED_AT);

            expect(token.revokedAt).toEqual(CREATED_AT);
        });

        it('should allow revocation of a consumed token', () => {
            const token = createToken();

            token.consume(USED_AT);
            token.revoke(REVOKED_AT);

            expect(token.usedAt).toEqual(USED_AT);
            expect(token.revokedAt).toEqual(REVOKED_AT);
            expect(token.isUsed()).toBe(true);
            expect(token.isRevoked()).toBe(true);
        });

        it('should allow revocation exactly at consumption', () => {
            const token = createToken();

            token.consume(USED_AT);
            token.revoke(USED_AT);

            expect(token.revokedAt).toEqual(USED_AT);
        });

        it('should allow revocation of an expired token', () => {
            const token = createToken();
            const now = new Date(EXPIRES_AT.getTime() + 1);

            token.revoke(now);

            expect(token.isExpired(now)).toBe(true);
            expect(token.isRevoked()).toBe(true);
            expect(token.revokedAt).toEqual(now);
        });

        it('should reject an invalid revocation date', () => {
            const token = createToken();

            expect(() => token.revoke(new Date('invalid'))).toThrow('Invalid refresh token revocation date');
            expect(token.revokedAt).toBeNull();
        });

        it('should reject revocation before creation', () => {
            const token = createToken();
            const now = new Date(CREATED_AT.getTime() - 1);

            expect(() => token.revoke(now)).toThrow('Revocation cannot precede creation');
            expect(token.revokedAt).toBeNull();
        });

        it('should reject revocation before consumption', () => {
            const token = createToken();

            token.consume(USED_AT);

            expect(() => token.revoke(CREATED_AT)).toThrow('Revocation cannot precede usage');
            expect(token.revokedAt).toBeNull();
            expect(token.usedAt).toEqual(USED_AT);
        });

        it('should be idempotent and preserve the original revocation timestamp', () => {
            const token = createToken();

            token.revoke(USED_AT);
            token.revoke(REVOKED_AT);

            expect(token.revokedAt).toEqual(USED_AT);
            expect(token.isRevoked()).toBe(true);
        });
    });

    describe('Defensive copying', () => {
        it('should protect dates supplied to the constructor from external mutations', () => {
            const props = createProps({
                usedAt: new Date(USED_AT),
                revokedAt: new Date(REVOKED_AT),
            });

            const token = new RefreshToken(props);

            props.createdAt.setUTCFullYear(2050);
            props.expiresAt.setUTCFullYear(2050);
            props.usedAt?.setUTCFullYear(2050);
            props.revokedAt?.setUTCFullYear(2050);

            expect(token.createdAt).toEqual(CREATED_AT);
            expect(token.expiresAt).toEqual(EXPIRES_AT);
            expect(token.usedAt).toEqual(USED_AT);
            expect(token.revokedAt).toEqual(REVOKED_AT);
        });

        it('should protect internal dates from mutations through getters', () => {
            const token = createToken({
                usedAt: new Date(USED_AT),
                revokedAt: new Date(REVOKED_AT),
            });

            token.createdAt.setUTCFullYear(2050);
            token.expiresAt.setUTCFullYear(2050);
            token.usedAt?.setUTCFullYear(2050);
            token.revokedAt?.setUTCFullYear(2050);

            expect(token.createdAt).toEqual(CREATED_AT);
            expect(token.expiresAt).toEqual(EXPIRES_AT);
            expect(token.usedAt).toEqual(USED_AT);
            expect(token.revokedAt).toEqual(REVOKED_AT);
        });

        it('should protect the date supplied to consume from external mutations', () => {
            const token = createToken();
            const now = new Date(USED_AT);

            token.consume(now);

            now.setUTCFullYear(2050);

            expect(token.usedAt).toEqual(USED_AT);
        });

        it('should protect the date supplied to revoke from external mutations', () => {
            const token = createToken();
            const now = new Date(REVOKED_AT);

            token.revoke(now);

            now.setUTCFullYear(2050);

            expect(token.revokedAt).toEqual(REVOKED_AT);
        });
    });
});
