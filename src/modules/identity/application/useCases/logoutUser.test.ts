import { randomUUID } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { LogoutUser, type LogoutUserInput } from '#modules/identity/application/useCases/logoutUser.ts';
import { RefreshToken } from '#modules/identity/domain/entities/refreshToken.ts';
import { RefreshTokenRotationResult } from '#modules/identity/domain/enums/refreshTokenRotationResult.ts';
import { FakeRefreshTokenService } from '#test/helpers/identity/fakeRefreshTokenService.ts';
import { InMemoryRefreshTokenRepository } from '#test/helpers/identity/inMemoryRefreshTokenRepository.ts';

const NOW = new Date('2026-12-21T12:00:00.000Z');
const CREATED_AT = new Date('2026-12-19T12:00:00.000Z');
const EXPIRES_AT = new Date('2026-12-26T12:00:00.000Z');

describe('LogoutUser', () => {
    let refreshTokenService: FakeRefreshTokenService;
    let refreshTokenRepository: InMemoryRefreshTokenRepository;
    let logoutUser: LogoutUser;

    let input: LogoutUserInput;
    let originalToken: RefreshToken;

    beforeEach(async () => {
        jest.useFakeTimers();
        jest.setSystemTime(NOW);

        refreshTokenService = new FakeRefreshTokenService();
        refreshTokenRepository = new InMemoryRefreshTokenRepository();

        logoutUser = new LogoutUser(refreshTokenService, refreshTokenRepository);

        input = {
            refreshToken: 'original-refresh-token',
        };

        originalToken = new RefreshToken({
            id: randomUUID(),
            userId: randomUUID(),
            sessionId: randomUUID(),
            tokenHash: refreshTokenService.hash(input.refreshToken),
            createdAt: CREATED_AT,
            expiresAt: EXPIRES_AT,
            usedAt: null,
            revokedAt: null,
        });

        await refreshTokenRepository.save(originalToken);
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe('Successful logout', () => {
        it('should complete successfully without returning a value', async () => {
            await expect(logoutUser.execute(input)).resolves.toBeUndefined();
        });

        it('should hash the supplied refresh token before looking it up', async () => {
            const hashSpy = jest.spyOn(refreshTokenService, 'hash');
            const findSpy = jest.spyOn(refreshTokenRepository, 'findByTokenHash');

            await logoutUser.execute(input);

            expect(hashSpy).toHaveBeenCalledTimes(1);
            expect(hashSpy).toHaveBeenCalledWith(input.refreshToken);
            expect(findSpy).toHaveBeenCalledTimes(1);
            expect(findSpy).toHaveBeenCalledWith(originalToken.tokenHash);
        });

        it('should revoke the session associated with the refresh token', async () => {
            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');

            await logoutUser.execute(input);

            expect(revokeSpy).toHaveBeenCalledTimes(1);
            expect(revokeSpy).toHaveBeenCalledWith(originalToken.sessionId);
        });

        it('should mark the refresh token as revoked', async () => {
            await logoutUser.execute(input);

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.isRevoked()).toBe(true);
            expect(saved?.isActive(NOW)).toBe(false);
            expect(saved?.revokedAt).toEqual(NOW);
            expect(saved?.usedAt).toBeNull();
        });

        it('should preserve the refresh token history after logout', async () => {
            await logoutUser.execute(input);

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved).not.toBeNull();
            expect(saved?.id).toBe(originalToken.id);
            expect(saved?.userId).toBe(originalToken.userId);
            expect(saved?.sessionId).toBe(originalToken.sessionId);
            expect(saved?.tokenHash).toBe(originalToken.tokenHash);
            expect(saved?.createdAt).toEqual(CREATED_AT);
            expect(saved?.expiresAt).toEqual(EXPIRES_AT);
        });

        it('should prevent subsequent refresh token rotation', async () => {
            await logoutUser.execute(input);

            const result = await refreshTokenRepository.rotate(originalToken.tokenHash, {
                id: randomUUID(),
                tokenHash: refreshTokenService.hash('replacement-token'),
            });

            expect(result).toBe(RefreshTokenRotationResult.INVALID);
        });

        it('should not generate a replacement refresh token', async () => {
            const generateSpy = jest.spyOn(refreshTokenService, 'generate');
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await logoutUser.execute(input);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(rotateSpy).not.toHaveBeenCalled();
        });
    });

    describe('Session revocation', () => {
        it('should revoke the entire session when logging out with a consumed token', async () => {
            const replacementHash = refreshTokenService.hash('replacement-token');

            await refreshTokenRepository.rotate(originalToken.tokenHash, {
                id: randomUUID(),
                tokenHash: replacementHash,
            });

            await logoutUser.execute(input);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(original?.isUsed()).toBe(true);
            expect(original?.isRevoked()).toBe(true);
            expect(replacement?.isRevoked()).toBe(true);
            expect(replacement?.isActive(NOW)).toBe(false);
        });

        it('should revoke all previous tokens when logging out with the latest token', async () => {
            const firstHash = refreshTokenService.hash('first-replacement');
            const secondHash = refreshTokenService.hash('second-replacement');

            await refreshTokenRepository.rotate(originalToken.tokenHash, {
                id: randomUUID(),
                tokenHash: firstHash,
            });

            await refreshTokenRepository.rotate(firstHash, {
                id: randomUUID(),
                tokenHash: secondHash,
            });

            await logoutUser.execute({
                refreshToken: 'second-replacement',
            });

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);
            const first = await refreshTokenRepository.findByTokenHash(firstHash);
            const second = await refreshTokenRepository.findByTokenHash(secondHash);

            expect(original?.isRevoked()).toBe(true);
            expect(first?.isRevoked()).toBe(true);
            expect(second?.isRevoked()).toBe(true);
        });

        it('should preserve other sessions belonging to the same user', async () => {
            const otherSession = new RefreshToken({
                id: randomUUID(),
                userId: originalToken.userId,
                sessionId: randomUUID(),
                tokenHash: refreshTokenService.hash('other-session-token'),
                createdAt: CREATED_AT,
                expiresAt: EXPIRES_AT,
                usedAt: null,
                revokedAt: null,
            });

            await refreshTokenRepository.save(otherSession);

            await logoutUser.execute(input);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);
            const other = await refreshTokenRepository.findByTokenHash(otherSession.tokenHash);

            expect(original?.isRevoked()).toBe(true);
            expect(other?.isRevoked()).toBe(false);
            expect(other?.isActive(NOW)).toBe(true);
        });

        it('should revoke an expired refresh token', async () => {
            jest.setSystemTime(new Date('2026-12-27T12:00:00.000Z'));

            await expect(logoutUser.execute(input)).resolves.toBeUndefined();

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.isRevoked()).toBe(true);
        });
    });

    describe('Idempotency', () => {
        it('should complete successfully for an unknown refresh token', async () => {
            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');

            await expect(
                logoutUser.execute({
                    refreshToken: 'unknown-refresh-token',
                }),
            ).resolves.toBeUndefined();

            expect(revokeSpy).not.toHaveBeenCalled();
        });

        it('should leave existing sessions untouched when the token is unknown', async () => {
            await logoutUser.execute({
                refreshToken: 'unknown-refresh-token',
            });

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.isRevoked()).toBe(false);
            expect(saved?.isActive(NOW)).toBe(true);
        });

        it('should allow repeated logout requests', async () => {
            await logoutUser.execute(input);

            await expect(logoutUser.execute(input)).resolves.toBeUndefined();
            await expect(logoutUser.execute(input)).resolves.toBeUndefined();

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.isRevoked()).toBe(true);
        });

        it('should preserve the original revocation timestamp after repeated logout requests', async () => {
            await logoutUser.execute(input);

            jest.setSystemTime(new Date('2026-12-22T12:00:00.000Z'));

            await logoutUser.execute(input);

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.revokedAt).toEqual(NOW);
        });
    });

    describe('Token integrity', () => {
        it('should not trim the supplied refresh token', async () => {
            await logoutUser.execute({
                refreshToken: ` ${input.refreshToken} `,
            });

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.isActive(NOW)).toBe(true);
        });

        it('should preserve refresh token case sensitivity', async () => {
            await logoutUser.execute({
                refreshToken: input.refreshToken.toUpperCase(),
            });

            const saved = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(saved?.isActive(NOW)).toBe(true);
        });
    });

    describe('Dependency failures', () => {
        it('should propagate refresh token hashing failures', async () => {
            const error = new Error('Refresh token hashing failed');

            jest.spyOn(refreshTokenService, 'hash').mockImplementationOnce(() => {
                throw error;
            });

            const findSpy = jest.spyOn(refreshTokenRepository, 'findByTokenHash');
            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');

            await expect(logoutUser.execute(input)).rejects.toBe(error);

            expect(findSpy).not.toHaveBeenCalled();
            expect(revokeSpy).not.toHaveBeenCalled();
        });

        it('should propagate refresh token lookup failures', async () => {
            const error = new Error('Refresh token lookup failed');

            jest.spyOn(refreshTokenRepository, 'findByTokenHash').mockRejectedValueOnce(error);

            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');

            await expect(logoutUser.execute(input)).rejects.toBe(error);

            expect(revokeSpy).not.toHaveBeenCalled();
        });

        it('should propagate session revocation failures', async () => {
            const error = new Error('Session revocation failed');

            jest.spyOn(refreshTokenRepository, 'revokeSession').mockRejectedValueOnce(error);

            await expect(logoutUser.execute(input)).rejects.toBe(error);
        });
    });
});
