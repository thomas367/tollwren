import { randomUUID } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
    RefreshAccessToken,
    type RefreshAccessTokenInput,
} from '#modules/identity/application/useCases/refreshAccessToken.ts';
import { RefreshToken } from '#modules/identity/domain/entities/refreshToken.ts';
import { User } from '#modules/identity/domain/entities/user.ts';
import { RefreshTokenRotationResult } from '#modules/identity/domain/enums/refreshTokenRotationResult.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { InvalidRefreshTokenError } from '#modules/identity/domain/errors/invalidRefreshTokenError.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';
import { FakeRefreshTokenService } from '#test/helpers/identity/fakeRefreshTokenService.ts';
import { FakeTokenService } from '#test/helpers/identity/fakeTokenService.ts';
import { InMemoryRefreshTokenRepository } from '#test/helpers/identity/inMemoryRefreshTokenRepository.ts';
import { InMemoryUserRepository } from '#test/helpers/identity/inMemoryUserRepository.ts';

const NOW = new Date('2026-12-21T12:00:00.000Z');
const CREATED_AT = new Date('2026-12-19T12:00:00.000Z');
const EXPIRES_AT = new Date('2026-12-26T12:00:00.000Z');

describe('RefreshAccessToken', () => {
    let userRepository: InMemoryUserRepository;
    let tokenService: FakeTokenService;
    let refreshTokenService: FakeRefreshTokenService;
    let refreshTokenRepository: InMemoryRefreshTokenRepository;
    let refreshAccessToken: RefreshAccessToken;

    let input: RefreshAccessTokenInput;
    let user: User;
    let originalToken: RefreshToken;

    beforeEach(async () => {
        jest.useFakeTimers();
        jest.setSystemTime(NOW);

        userRepository = new InMemoryUserRepository();
        tokenService = new FakeTokenService();
        refreshTokenService = new FakeRefreshTokenService();
        refreshTokenRepository = new InMemoryRefreshTokenRepository();

        refreshAccessToken = new RefreshAccessToken(
            userRepository,
            tokenService,
            refreshTokenService,
            refreshTokenRepository,
        );

        input = {
            refreshToken: 'original-refresh-token',
        };

        user = new User({
            id: randomUUID(),
            email: new Email('thomas@example.com'),
            passwordHash: 'fake-password-hash',
            role: UserRole.USER,
            isActive: true,
        });

        originalToken = new RefreshToken({
            id: randomUUID(),
            userId: user.id,
            sessionId: randomUUID(),
            tokenHash: refreshTokenService.hash(input.refreshToken),
            createdAt: CREATED_AT,
            expiresAt: EXPIRES_AT,
            usedAt: null,
            revokedAt: null,
        });

        await userRepository.save(user);
        await refreshTokenRepository.save(originalToken);
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe('Successful refresh', () => {
        it('should return a new access token and refresh token', async () => {
            const result = await refreshAccessToken.execute(input);

            expect(result).toStrictEqual({
                accessToken: 'fake-token-1',
                expiresInSeconds: 900,
                refreshToken: 'fake-refresh-token-1',
            });
        });

        it('should hash the supplied refresh token before looking it up', async () => {
            const hashSpy = jest.spyOn(refreshTokenService, 'hash');
            const findSpy = jest.spyOn(refreshTokenRepository, 'findByTokenHash');

            await refreshAccessToken.execute(input);

            expect(hashSpy).toHaveBeenNthCalledWith(1, input.refreshToken);
            expect(findSpy).toHaveBeenCalledTimes(1);
            expect(findSpy).toHaveBeenCalledWith(originalToken.tokenHash);
        });

        it('should retrieve the user associated with the refresh token', async () => {
            const findSpy = jest.spyOn(userRepository, 'findById');

            await refreshAccessToken.execute(input);

            expect(findSpy).toHaveBeenCalledTimes(1);
            expect(findSpy).toHaveBeenCalledWith(originalToken.userId);
        });

        it('should generate an access token with the current user ID and role', async () => {
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await refreshAccessToken.execute(input);

            expect(generateSpy).toHaveBeenCalledTimes(1);
            expect(generateSpy).toHaveBeenCalledWith({
                userId: user.id,
                role: user.role,
            });
        });

        it('should use the current role when the user has been promoted to ADMIN', async () => {
            const promotedUser = new User({
                id: user.id,
                email: user.email,
                passwordHash: user.passwordHash,
                role: UserRole.ADMIN,
                isActive: true,
            });

            jest.spyOn(userRepository, 'findById').mockResolvedValueOnce(promotedUser);

            const result = await refreshAccessToken.execute(input);

            const payload = await tokenService.verifyAccessToken(result.accessToken);

            expect(payload).toStrictEqual({
                userId: user.id,
                role: UserRole.ADMIN,
            });
        });

        it('should return the expiration duration provided by the token service', async () => {
            jest.spyOn(tokenService, 'generateAccessToken').mockResolvedValueOnce({
                accessToken: 'custom-access-token',
                expiresInSeconds: 1800,
            });

            const result = await refreshAccessToken.execute(input);

            expect(result).toStrictEqual({
                accessToken: 'custom-access-token',
                expiresInSeconds: 1800,
                refreshToken: 'fake-refresh-token-1',
            });
        });

        it('should not expose internal or sensitive information', async () => {
            const result = await refreshAccessToken.execute(input);

            expect(result).not.toHaveProperty('tokenHash');
            expect(result).not.toHaveProperty('sessionId');
            expect(result).not.toHaveProperty('passwordHash');
            expect(result).not.toHaveProperty('email');
            expect(result).not.toHaveProperty('userId');
        });

        it('should not modify the user during refresh', async () => {
            const saveSpy = jest.spyOn(userRepository, 'save');

            await refreshAccessToken.execute(input);

            expect(saveSpy).not.toHaveBeenCalled();
        });
    });

    describe('Refresh token rotation', () => {
        it('should generate exactly one replacement refresh token', async () => {
            const generateSpy = jest.spyOn(refreshTokenService, 'generate');

            await refreshAccessToken.execute(input);

            expect(generateSpy).toHaveBeenCalledTimes(1);
        });

        it('should rotate the original token using the hashed replacement', async () => {
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            const result = await refreshAccessToken.execute(input);

            expect(rotateSpy).toHaveBeenCalledTimes(1);
            expect(rotateSpy).toHaveBeenCalledWith(originalToken.tokenHash, {
                id: expect.any(String),
                tokenHash: refreshTokenService.hash(result.refreshToken),
            });
        });

        it('should mark the original refresh token as consumed', async () => {
            await refreshAccessToken.execute(input);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isUsed()).toBe(true);
            expect(original?.usedAt).toEqual(NOW);
            expect(original?.isActive(NOW)).toBe(false);
            expect(original?.isRevoked()).toBe(false);
        });

        it('should persist the replacement refresh token hash', async () => {
            const result = await refreshAccessToken.execute(input);

            const replacementHash = refreshTokenService.hash(result.refreshToken);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(replacement).not.toBeNull();
            expect(replacement?.tokenHash).toBe(replacementHash);
            expect(replacement?.tokenHash).not.toBe(result.refreshToken);
            expect(replacement?.tokenHash).not.toBe(originalToken.tokenHash);
        });

        it('should create a replacement with a different token ID', async () => {
            const result = await refreshAccessToken.execute(input);

            const replacementHash = refreshTokenService.hash(result.refreshToken);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(replacement).not.toBeNull();
            expect(replacement?.id).not.toBe(originalToken.id);
        });

        it('should preserve the original user and session IDs', async () => {
            const result = await refreshAccessToken.execute(input);

            const replacementHash = refreshTokenService.hash(result.refreshToken);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(replacement?.userId).toBe(originalToken.userId);
            expect(replacement?.sessionId).toBe(originalToken.sessionId);
        });

        it('should create an active, unused and unrevoked replacement', async () => {
            const result = await refreshAccessToken.execute(input);

            const replacementHash = refreshTokenService.hash(result.refreshToken);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(replacement?.createdAt).toEqual(NOW);
            expect(replacement?.usedAt).toBeNull();
            expect(replacement?.revokedAt).toBeNull();
            expect(replacement?.isActive(NOW)).toBe(true);
        });

        it('should preserve the original expiration date', async () => {
            const result = await refreshAccessToken.execute(input);

            const replacementHash = refreshTokenService.hash(result.refreshToken);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(replacement?.expiresAt).toEqual(EXPIRES_AT);
        });

        it('should allow refreshing again using the replacement token', async () => {
            const first = await refreshAccessToken.execute(input);

            const second = await refreshAccessToken.execute({
                refreshToken: first.refreshToken,
            });

            expect(second.accessToken).not.toBe(first.accessToken);
            expect(second.refreshToken).not.toBe(first.refreshToken);

            const firstHash = refreshTokenService.hash(first.refreshToken);
            const secondHash = refreshTokenService.hash(second.refreshToken);

            const firstToken = await refreshTokenRepository.findByTokenHash(firstHash);
            const secondToken = await refreshTokenRepository.findByTokenHash(secondHash);

            expect(firstToken?.isUsed()).toBe(true);
            expect(secondToken?.isActive(NOW)).toBe(true);
        });

        it('should never extend the expiration across multiple rotations', async () => {
            const first = await refreshAccessToken.execute(input);

            jest.setSystemTime(new Date('2026-12-23T12:00:00.000Z'));

            const second = await refreshAccessToken.execute({
                refreshToken: first.refreshToken,
            });

            jest.setSystemTime(new Date('2026-12-25T12:00:00.000Z'));

            const third = await refreshAccessToken.execute({
                refreshToken: second.refreshToken,
            });

            const thirdHash = refreshTokenService.hash(third.refreshToken);
            const replacement = await refreshTokenRepository.findByTokenHash(thirdHash);

            expect(replacement?.expiresAt).toEqual(EXPIRES_AT);
            expect(replacement?.sessionId).toBe(originalToken.sessionId);
        });
    });

    describe('Invalid refresh tokens', () => {
        it('should reject an unknown refresh token', async () => {
            const findUserSpy = jest.spyOn(userRepository, 'findById');
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(
                refreshAccessToken.execute({
                    refreshToken: 'unknown-refresh-token',
                }),
            ).rejects.toThrow(InvalidRefreshTokenError);

            expect(findUserSpy).not.toHaveBeenCalled();
            expect(generateSpy).not.toHaveBeenCalled();
            expect(rotateSpy).not.toHaveBeenCalled();
        });

        it('should reject an expired refresh token', async () => {
            jest.setSystemTime(new Date('2026-12-27T12:00:00.000Z'));

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isUsed()).toBe(false);
        });

        it('should reject a refresh token at the exact expiration time', async () => {
            jest.setSystemTime(EXPIRES_AT);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should reject a revoked refresh token', async () => {
            await refreshTokenRepository.revokeSession(originalToken.sessionId);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isRevoked()).toBe(true);
            expect(original?.isUsed()).toBe(false);
        });

        it('should reject a refresh token before its creation date', async () => {
            jest.setSystemTime(new Date('2026-12-18T12:00:00.000Z'));

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should reject a refresh token with additional whitespace', async () => {
            await expect(
                refreshAccessToken.execute({
                    refreshToken: ` ${input.refreshToken} `,
                }),
            ).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should preserve refresh token case sensitivity', async () => {
            await expect(
                refreshAccessToken.execute({
                    refreshToken: input.refreshToken.toUpperCase(),
                }),
            ).rejects.toThrow(InvalidRefreshTokenError);
        });
    });

    describe('Refresh token reuse detection', () => {
        it('should reject a previously consumed refresh token', async () => {
            await refreshAccessToken.execute(input);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should revoke the session when a consumed token is reused', async () => {
            const result = await refreshAccessToken.execute(input);

            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            expect(revokeSpy).toHaveBeenCalledTimes(1);
            expect(revokeSpy).toHaveBeenCalledWith(originalToken.sessionId);

            const replacementHash = refreshTokenService.hash(result.refreshToken);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(original?.isRevoked()).toBe(true);
            expect(replacement?.isRevoked()).toBe(true);
        });

        it('should revoke all descendants when an older refresh token is reused', async () => {
            const first = await refreshAccessToken.execute(input);

            const second = await refreshAccessToken.execute({
                refreshToken: first.refreshToken,
            });

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            const firstHash = refreshTokenService.hash(first.refreshToken);
            const secondHash = refreshTokenService.hash(second.refreshToken);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);
            const firstToken = await refreshTokenRepository.findByTokenHash(firstHash);
            const secondToken = await refreshTokenRepository.findByTokenHash(secondHash);

            expect(original?.isRevoked()).toBe(true);
            expect(firstToken?.isRevoked()).toBe(true);
            expect(secondToken?.isRevoked()).toBe(true);
        });

        it('should reject the latest replacement after reuse detection', async () => {
            const result = await refreshAccessToken.execute(input);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            await expect(
                refreshAccessToken.execute({
                    refreshToken: result.refreshToken,
                }),
            ).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should not generate new tokens when reuse is detected during lookup', async () => {
            await refreshAccessToken.execute(input);

            const accessSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            expect(accessSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(rotateSpy).not.toHaveBeenCalled();
        });

        it('should preserve other sessions belonging to the same user', async () => {
            const otherSession = new RefreshToken({
                id: randomUUID(),
                userId: user.id,
                sessionId: randomUUID(),
                tokenHash: refreshTokenService.hash('other-session-token'),
                createdAt: CREATED_AT,
                expiresAt: EXPIRES_AT,
                usedAt: null,
                revokedAt: null,
            });

            await refreshTokenRepository.save(otherSession);

            await refreshAccessToken.execute(input);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            const other = await refreshTokenRepository.findByTokenHash(otherSession.tokenHash);

            expect(other?.isActive(NOW)).toBe(true);
            expect(other?.isRevoked()).toBe(false);
        });

        it('should reject reuse detected during atomic rotation', async () => {
            jest.spyOn(refreshTokenRepository, 'rotate').mockResolvedValueOnce(RefreshTokenRotationResult.REUSED);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should reject a token invalidated during atomic rotation', async () => {
            jest.spyOn(refreshTokenRepository, 'rotate').mockResolvedValueOnce(RefreshTokenRotationResult.INVALID);

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);
        });
    });

    describe('User account status', () => {
        it('should reject a refresh token when the associated user no longer exists', async () => {
            jest.spyOn(userRepository, 'findById').mockResolvedValueOnce(null);

            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            expect(revokeSpy).toHaveBeenCalledWith(originalToken.sessionId);
            expect(generateSpy).not.toHaveBeenCalled();
            expect(rotateSpy).not.toHaveBeenCalled();

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isRevoked()).toBe(true);
        });

        it('should reject a refresh token belonging to a deactivated user', async () => {
            user.deactivate();

            await userRepository.save(user);

            const revokeSpy = jest.spyOn(refreshTokenRepository, 'revokeSession');
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toThrow(InvalidRefreshTokenError);

            expect(revokeSpy).toHaveBeenCalledWith(originalToken.sessionId);
            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(rotateSpy).not.toHaveBeenCalled();

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isRevoked()).toBe(true);
        });
    });

    describe('Concurrent refresh requests', () => {
        it('should allow only one successful rotation and revoke the session after reuse', async () => {
            const results = await Promise.allSettled([
                refreshAccessToken.execute(input),
                refreshAccessToken.execute(input),
            ]);

            const fulfilled = results.filter((result) => result.status === 'fulfilled');
            const rejected = results.filter((result) => result.status === 'rejected');

            expect(fulfilled).toHaveLength(1);
            expect(rejected).toHaveLength(1);
            expect(rejected[0]?.reason).toBeInstanceOf(InvalidRefreshTokenError);

            const successfulResult = fulfilled[0];

            if (!successfulResult) {
                throw new Error('Expected one successful refresh');
            }

            const replacementHash = refreshTokenService.hash(successfulResult.value.refreshToken);

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);
            const replacement = await refreshTokenRepository.findByTokenHash(replacementHash);

            expect(original?.isRevoked()).toBe(true);
            expect(replacement?.isRevoked()).toBe(true);
        });
    });

    describe('Dependency failures', () => {
        it('should propagate refresh token lookup failures', async () => {
            const error = new Error('Refresh token lookup failed');

            jest.spyOn(refreshTokenRepository, 'findByTokenHash').mockRejectedValueOnce(error);

            const findUserSpy = jest.spyOn(userRepository, 'findById');
            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);

            expect(findUserSpy).not.toHaveBeenCalled();
            expect(rotateSpy).not.toHaveBeenCalled();
        });

        it('should propagate user lookup failures', async () => {
            const error = new Error('User lookup failed');

            jest.spyOn(userRepository, 'findById').mockRejectedValueOnce(error);

            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);

            expect(rotateSpy).not.toHaveBeenCalled();
        });

        it('should propagate refresh token generation failures without consuming the original token', async () => {
            const error = new Error('Refresh token generation failed');

            jest.spyOn(refreshTokenService, 'generate').mockImplementationOnce(() => {
                throw error;
            });

            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);

            expect(rotateSpy).not.toHaveBeenCalled();

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isActive(NOW)).toBe(true);
        });

        it('should propagate hashing failures before looking up the token', async () => {
            const error = new Error('Refresh token hashing failed');

            jest.spyOn(refreshTokenService, 'hash').mockImplementationOnce(() => {
                throw error;
            });

            const findSpy = jest.spyOn(refreshTokenRepository, 'findByTokenHash');

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);

            expect(findSpy).not.toHaveBeenCalled();
        });

        it('should preserve the original token when access token generation fails', async () => {
            const error = new Error('Access token generation failed');

            jest.spyOn(tokenService, 'generateAccessToken').mockRejectedValueOnce(error);

            const rotateSpy = jest.spyOn(refreshTokenRepository, 'rotate');

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);

            expect(rotateSpy).not.toHaveBeenCalled();

            const original = await refreshTokenRepository.findByTokenHash(originalToken.tokenHash);

            expect(original?.isActive(NOW)).toBe(true);
            expect(original?.usedAt).toBeNull();
            expect(original?.revokedAt).toBeNull();
        });

        it('should propagate rotation failures', async () => {
            const error = new Error('Refresh token rotation failed');

            jest.spyOn(refreshTokenRepository, 'rotate').mockRejectedValueOnce(error);

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);
        });

        it('should propagate session revocation failures', async () => {
            const error = new Error('Session revocation failed');

            user.deactivate();

            await userRepository.save(user);

            jest.spyOn(refreshTokenRepository, 'revokeSession').mockRejectedValueOnce(error);

            await expect(refreshAccessToken.execute(input)).rejects.toBe(error);
        });
    });
});
