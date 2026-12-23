import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { LoginAttemptLimiter } from '#modules/identity/application/ports/loginAttemptLimiter.ts';
import { LoginUser, type LoginUserInput } from '#modules/identity/application/useCases/loginUser.ts';
import { User } from '#modules/identity/domain/entities/user.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { InvalidCredentialsError } from '#modules/identity/domain/errors/invalidCredentialsError.ts';
import { InvalidEmailError } from '#modules/identity/domain/errors/invalidEmailError.ts';
import { LoginRateLimitExceededError } from '#modules/identity/domain/errors/loginRateLimitExceededError.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';
import { FakePasswordHasher } from '#test/helpers/identity/fakePasswordHasher.ts';
import { FakeRefreshTokenService } from '#test/helpers/identity/fakeRefreshTokenService.ts';
import { FakeTokenService } from '#test/helpers/identity/fakeTokenService.ts';
import { InMemoryRefreshTokenRepository } from '#test/helpers/identity/inMemoryRefreshTokenRepository.ts';
import { InMemoryUserRepository } from '#test/helpers/identity/inMemoryUserRepository.ts';

const NOW = new Date('2026-12-19T12:00:00.000Z');
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('LoginUser', () => {
    let userRepository: InMemoryUserRepository;
    let passwordHasher: FakePasswordHasher;
    let tokenService: FakeTokenService;
    let refreshTokenService: FakeRefreshTokenService;
    let refreshTokenRepository: InMemoryRefreshTokenRepository;
    let loginUser: LoginUser;

    let input: LoginUserInput;
    let user: User;
    let dummyPasswordHash: string;
    let loginAttemptLimiter: {
        check: jest.Mock<LoginAttemptLimiter['check']>;
        recordFailure: jest.Mock<LoginAttemptLimiter['recordFailure']>;
        recordSuccess: jest.Mock<LoginAttemptLimiter['recordSuccess']>;
    };

    beforeEach(async () => {
        jest.useFakeTimers();
        jest.setSystemTime(NOW);

        userRepository = new InMemoryUserRepository();
        passwordHasher = new FakePasswordHasher();
        tokenService = new FakeTokenService();
        refreshTokenService = new FakeRefreshTokenService();
        refreshTokenRepository = new InMemoryRefreshTokenRepository();

        dummyPasswordHash = await passwordHasher.hash('DummyPassword1!');

        loginAttemptLimiter = {
            check: jest.fn<LoginAttemptLimiter['check']>().mockResolvedValue(undefined),
            recordFailure: jest.fn<LoginAttemptLimiter['recordFailure']>().mockResolvedValue(undefined),
            recordSuccess: jest.fn<LoginAttemptLimiter['recordSuccess']>().mockResolvedValue(undefined),
        };

        loginUser = new LoginUser(
            userRepository,
            passwordHasher,
            tokenService,
            dummyPasswordHash,
            refreshTokenService,
            refreshTokenRepository,
            loginAttemptLimiter,
        );

        input = {
            email: 'thomas@example.com',
            password: 'Password1!',
        };

        user = new User({
            id: '550e8400-e29b-41d4-a716-446655440000',
            email: new Email(input.email),
            passwordHash: await passwordHasher.hash(input.password),
            role: UserRole.USER,
            isActive: true,
        });

        await userRepository.save(user);
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    describe('Successful authentication', () => {
        it('should authenticate a user with valid credentials', async () => {
            const result = await loginUser.execute(input);

            expect(result).toStrictEqual({
                accessToken: 'fake-token-1',
                expiresInSeconds: 900,
                refreshToken: 'fake-refresh-token-1',
            });
        });

        it('should normalize the email before looking up the user', async () => {
            const result = await loginUser.execute({
                ...input,
                email: '  THOMAS@EXAMPLE.COM  ',
            });

            expect(result.accessToken).toBe('fake-token-1');
            expect(result.refreshToken).toBe('fake-refresh-token-1');
        });

        it('should verify the password against the stored password hash', async () => {
            const verifySpy = jest.spyOn(passwordHasher, 'verify');

            await loginUser.execute(input);

            expect(verifySpy).toHaveBeenCalledTimes(1);
            expect(verifySpy).toHaveBeenCalledWith(input.password, user.passwordHash);
        });

        it('should generate an access token with the correct user ID and role', async () => {
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await loginUser.execute(input);

            expect(generateSpy).toHaveBeenCalledTimes(1);
            expect(generateSpy).toHaveBeenCalledWith({
                userId: user.id,
                role: user.role,
            });
        });

        it('should generate an access token containing the ADMIN role for an admin user', async () => {
            const admin = new User({
                id: '550e8400-e29b-41d4-a716-446655440001',
                email: new Email('admin@example.com'),
                passwordHash: await passwordHasher.hash(input.password),
                role: UserRole.ADMIN,
                isActive: true,
            });

            await userRepository.save(admin);

            const result = await loginUser.execute({
                email: admin.email.email,
                password: input.password,
            });

            const payload = await tokenService.verifyAccessToken(result.accessToken);

            expect(payload).toStrictEqual({
                userId: admin.id,
                role: UserRole.ADMIN,
            });
        });

        it('should return the expiration duration provided by the token service', async () => {
            jest.spyOn(tokenService, 'generateAccessToken').mockResolvedValueOnce({
                accessToken: 'custom-token',
                expiresInSeconds: 1800,
            });

            const result = await loginUser.execute(input);

            expect(result).toStrictEqual({
                accessToken: 'custom-token',
                expiresInSeconds: 1800,
                refreshToken: 'fake-refresh-token-1',
            });
        });

        it('should not expose sensitive user information', async () => {
            const result = await loginUser.execute(input);

            expect(result).not.toHaveProperty('password');
            expect(result).not.toHaveProperty('passwordHash');
            expect(result).not.toHaveProperty('email');
            expect(result).not.toHaveProperty('tokenHash');
            expect(result).not.toHaveProperty('sessionId');
        });

        it('should authenticate an existing user without enforcing the registration password policy', async () => {
            const legacyPassword = 'legacy';

            user.changePasswordHash(await passwordHasher.hash(legacyPassword));

            await userRepository.save(user);

            const result = await loginUser.execute({
                ...input,
                password: legacyPassword,
            });

            expect(result.accessToken).toBe('fake-token-1');
            expect(result.refreshToken).toBe('fake-refresh-token-1');
        });

        it('should not modify the user during authentication', async () => {
            const saveSpy = jest.spyOn(userRepository, 'save');

            await loginUser.execute(input);

            expect(saveSpy).not.toHaveBeenCalled();
        });
    });

    describe('Refresh token issuance', () => {
        it('should generate exactly one refresh token during login', async () => {
            const generateSpy = jest.spyOn(refreshTokenService, 'generate');

            await loginUser.execute(input);

            expect(generateSpy).toHaveBeenCalledTimes(1);
        });

        it('should hash the generated refresh token', async () => {
            const hashSpy = jest.spyOn(refreshTokenService, 'hash');

            const result = await loginUser.execute(input);

            expect(hashSpy).toHaveBeenCalledTimes(1);
            expect(hashSpy).toHaveBeenCalledWith(result.refreshToken);
        });

        it('should persist exactly one refresh token', async () => {
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await loginUser.execute(input);

            expect(saveSpy).toHaveBeenCalledTimes(1);
        });

        it('should persist the hashed refresh token and return the raw token', async () => {
            const result = await loginUser.execute(input);

            const tokenHash = refreshTokenService.hash(result.refreshToken);
            const saved = await refreshTokenRepository.findByTokenHash(tokenHash);

            expect(result.refreshToken).toBe('fake-refresh-token-1');
            expect(saved).not.toBeNull();
            expect(saved?.tokenHash).toBe(tokenHash);
            expect(saved?.tokenHash).not.toBe(result.refreshToken);

            const rawTokenLookup = await refreshTokenRepository.findByTokenHash(result.refreshToken);

            expect(rawTokenLookup).toBeNull();
        });

        it('should associate the refresh token with the authenticated user', async () => {
            const result = await loginUser.execute(input);

            const tokenHash = refreshTokenService.hash(result.refreshToken);
            const saved = await refreshTokenRepository.findByTokenHash(tokenHash);

            expect(saved?.userId).toBe(user.id);
        });

        it('should generate independent UUIDs for the token and session', async () => {
            const result = await loginUser.execute(input);

            const tokenHash = refreshTokenService.hash(result.refreshToken);
            const saved = await refreshTokenRepository.findByTokenHash(tokenHash);

            expect(saved?.id).toMatch(UUID_REGEX);
            expect(saved?.sessionId).toMatch(UUID_REGEX);
            expect(saved?.id).not.toBe(saved?.sessionId);
            expect(saved?.id).not.toBe(user.id);
            expect(saved?.sessionId).not.toBe(user.id);
        });

        it('should create an active, unused and unrevoked refresh token', async () => {
            const result = await loginUser.execute(input);

            const tokenHash = refreshTokenService.hash(result.refreshToken);
            const saved = await refreshTokenRepository.findByTokenHash(tokenHash);

            expect(saved?.isActive(NOW)).toBe(true);
            expect(saved?.isUsed()).toBe(false);
            expect(saved?.isRevoked()).toBe(false);
            expect(saved?.usedAt).toBeNull();
            expect(saved?.revokedAt).toBeNull();
        });

        it('should set the creation date to the current time', async () => {
            const result = await loginUser.execute(input);

            const tokenHash = refreshTokenService.hash(result.refreshToken);
            const saved = await refreshTokenRepository.findByTokenHash(tokenHash);

            expect(saved?.createdAt).toEqual(NOW);
        });

        it('should set the expiration exactly seven days after login', async () => {
            const result = await loginUser.execute(input);

            const tokenHash = refreshTokenService.hash(result.refreshToken);
            const saved = await refreshTokenRepository.findByTokenHash(tokenHash);

            expect(saved?.expiresAt).toEqual(new Date('2026-12-26T12:00:00.000Z'));
        });

        it('should create independent sessions for consecutive logins', async () => {
            const firstResult = await loginUser.execute(input);
            const secondResult = await loginUser.execute(input);

            const firstHash = refreshTokenService.hash(firstResult.refreshToken);
            const secondHash = refreshTokenService.hash(secondResult.refreshToken);

            const first = await refreshTokenRepository.findByTokenHash(firstHash);
            const second = await refreshTokenRepository.findByTokenHash(secondHash);

            expect(first).not.toBeNull();
            expect(second).not.toBeNull();

            expect(firstResult.refreshToken).not.toBe(secondResult.refreshToken);
            expect(first?.id).not.toBe(second?.id);
            expect(first?.sessionId).not.toBe(second?.sessionId);
            expect(first?.tokenHash).not.toBe(second?.tokenHash);

            expect(first?.userId).toBe(user.id);
            expect(second?.userId).toBe(user.id);

            expect(first?.isActive(NOW)).toBe(true);
            expect(second?.isActive(NOW)).toBe(true);
        });

        it('should calculate expiration independently for each login', async () => {
            const firstResult = await loginUser.execute(input);

            jest.setSystemTime(new Date('2026-12-21T12:00:00.000Z'));

            const secondResult = await loginUser.execute(input);

            const firstHash = refreshTokenService.hash(firstResult.refreshToken);
            const secondHash = refreshTokenService.hash(secondResult.refreshToken);

            const first = await refreshTokenRepository.findByTokenHash(firstHash);
            const second = await refreshTokenRepository.findByTokenHash(secondHash);

            expect(first?.expiresAt).toEqual(new Date('2026-12-26T12:00:00.000Z'));
            expect(second?.expiresAt).toEqual(new Date('2026-12-28T12:00:00.000Z'));
        });
    });

    describe('Invalid credentials', () => {
        it('should reject an unknown email', async () => {
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'unknown@example.com',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should reject an incorrect password', async () => {
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should reject a deactivated user with valid credentials', async () => {
            user.deactivate();

            await userRepository.save(user);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should reject a deactivated user with an incorrect password', async () => {
            user.deactivate();

            await userRepository.save(user);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should not trim the supplied password', async () => {
            const password = ` ${input.password} `;
            const verifySpy = jest.spyOn(passwordHasher, 'verify');

            await expect(
                loginUser.execute({
                    ...input,
                    password,
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(verifySpy).toHaveBeenCalledWith(password, user.passwordHash);
        });
    });

    describe('Email validation', () => {
        it('should reject an invalid email before performing a repository lookup', async () => {
            const findSpy = jest.spyOn(userRepository, 'findByEmail');
            const verifySpy = jest.spyOn(passwordHasher, 'verify');
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'invalid-email',
                }),
            ).rejects.toThrow(InvalidEmailError);

            expect(findSpy).not.toHaveBeenCalled();
            expect(verifySpy).not.toHaveBeenCalled();
            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });
    });

    describe('Dummy password hash behavior', () => {
        it('should verify the supplied password against the dummy hash when the user does not exist', async () => {
            const verifySpy = jest.spyOn(passwordHasher, 'verify');

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'unknown@example.com',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(verifySpy).toHaveBeenCalledTimes(1);
            expect(verifySpy).toHaveBeenCalledWith(input.password, dummyPasswordHash);
        });

        it('should reject a missing user even when dummy password verification succeeds', async () => {
            const verifySpy = jest.spyOn(passwordHasher, 'verify').mockResolvedValueOnce(true);
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'unknown@example.com',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(verifySpy).toHaveBeenCalledWith(input.password, dummyPasswordHash);
            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should perform password verification even when the user is inactive', async () => {
            user.deactivate();

            await userRepository.save(user);

            const verifySpy = jest.spyOn(passwordHasher, 'verify');

            await expect(loginUser.execute(input)).rejects.toThrow(InvalidCredentialsError);

            expect(verifySpy).toHaveBeenCalledTimes(1);
            expect(verifySpy).toHaveBeenCalledWith(input.password, user.passwordHash);
        });
    });

    describe('Dependency failures', () => {
        it('should propagate repository lookup failures', async () => {
            const error = new Error('Database connection failed');

            jest.spyOn(userRepository, 'findByEmail').mockRejectedValueOnce(error);

            const verifySpy = jest.spyOn(passwordHasher, 'verify');
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(verifySpy).not.toHaveBeenCalled();
            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate password verification failures', async () => {
            const error = new Error('Password verification failed');

            jest.spyOn(passwordHasher, 'verify').mockRejectedValueOnce(error);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate access token generation failures', async () => {
            const error = new Error('Token generation failed');

            jest.spyOn(tokenService, 'generateAccessToken').mockRejectedValueOnce(error);

            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate refresh token generation failures', async () => {
            const error = new Error('Refresh token generation failed');

            jest.spyOn(refreshTokenService, 'generate').mockImplementationOnce(() => {
                throw error;
            });

            const hashSpy = jest.spyOn(refreshTokenService, 'hash');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(hashSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate refresh token hashing failures', async () => {
            const error = new Error('Refresh token hashing failed');

            jest.spyOn(refreshTokenService, 'hash').mockImplementationOnce(() => {
                throw error;
            });

            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate refresh token persistence failures', async () => {
            const error = new Error('Refresh token persistence failed');

            jest.spyOn(refreshTokenRepository, 'save').mockRejectedValueOnce(error);

            await expect(loginUser.execute(input)).rejects.toBe(error);
        });
    });

    describe('Login attempt protection', () => {
        it('should check the normalized email before authentication', async () => {
            await loginUser.execute({
                ...input,
                email: '  THOMAS@EXAMPLE.COM  ',
            });

            expect(loginAttemptLimiter.check).toHaveBeenCalledTimes(1);
            expect(loginAttemptLimiter.check).toHaveBeenCalledWith(new Email(input.email));
        });

        it('should reset failed attempts after successful authentication', async () => {
            await loginUser.execute(input);

            expect(loginAttemptLimiter.recordSuccess).toHaveBeenCalledTimes(1);
            expect(loginAttemptLimiter.recordSuccess).toHaveBeenCalledWith(new Email(input.email));
            expect(loginAttemptLimiter.recordFailure).not.toHaveBeenCalled();
        });

        it('should record a failed attempt for an incorrect password', async () => {
            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(loginAttemptLimiter.recordFailure).toHaveBeenCalledTimes(1);
            expect(loginAttemptLimiter.recordFailure).toHaveBeenCalledWith(new Email(input.email));
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should record a failed attempt for an unknown email', async () => {
            const unknownEmail = 'unknown@example.com';

            await expect(
                loginUser.execute({
                    ...input,
                    email: unknownEmail,
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(loginAttemptLimiter.recordFailure).toHaveBeenCalledTimes(1);
            expect(loginAttemptLimiter.recordFailure).toHaveBeenCalledWith(new Email(unknownEmail));
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should record a failed attempt for an inactive user', async () => {
            user.deactivate();

            await userRepository.save(user);

            await expect(loginUser.execute(input)).rejects.toThrow(InvalidCredentialsError);

            expect(loginAttemptLimiter.recordFailure).toHaveBeenCalledTimes(1);
            expect(loginAttemptLimiter.recordFailure).toHaveBeenCalledWith(new Email(input.email));
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should reject a blocked email before looking up the user or verifying the password', async () => {
            const error = new LoginRateLimitExceededError(900);

            loginAttemptLimiter.check.mockRejectedValueOnce(error);

            const findByEmailSpy = jest.spyOn(userRepository, 'findByEmail');
            const verifySpy = jest.spyOn(passwordHasher, 'verify');
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(findByEmailSpy).not.toHaveBeenCalled();
            expect(verifySpy).not.toHaveBeenCalled();
            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordFailure).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should reject a concurrent lockout while recording successful authentication', async () => {
            const error = new LoginRateLimitExceededError(895);

            loginAttemptLimiter.recordSuccess.mockRejectedValueOnce(error);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate a concurrent lockout while recording a failed attempt', async () => {
            const error = new LoginRateLimitExceededError(899);

            loginAttemptLimiter.recordFailure.mockRejectedValueOnce(error);

            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toBe(error);

            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should propagate failures when checking login attempts', async () => {
            const error = new Error('Redis connection failed');

            loginAttemptLimiter.check.mockRejectedValueOnce(error);

            const findByEmailSpy = jest.spyOn(userRepository, 'findByEmail');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(findByEmailSpy).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordFailure).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should propagate failures when recording a failed attempt', async () => {
            const error = new Error('Redis connection failed');

            loginAttemptLimiter.recordFailure.mockRejectedValueOnce(error);

            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toBe(error);

            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should prevent token generation when resetting failed attempts fails', async () => {
            const error = new Error('Redis connection failed');

            loginAttemptLimiter.recordSuccess.mockRejectedValueOnce(error);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');
            const refreshSpy = jest.spyOn(refreshTokenService, 'generate');
            const saveSpy = jest.spyOn(refreshTokenRepository, 'save');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(generateSpy).not.toHaveBeenCalled();
            expect(refreshSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should not record a failed attempt when password verification throws', async () => {
            const error = new Error('Password verification failed');

            jest.spyOn(passwordHasher, 'verify').mockRejectedValueOnce(error);

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(loginAttemptLimiter.recordFailure).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should not record a failed attempt when the repository lookup fails', async () => {
            const error = new Error('Database connection failed');

            jest.spyOn(userRepository, 'findByEmail').mockRejectedValueOnce(error);

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(loginAttemptLimiter.recordFailure).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });

        it('should reject an invalid email before checking login attempts', async () => {
            await expect(
                loginUser.execute({
                    ...input,
                    email: 'invalid-email',
                }),
            ).rejects.toThrow(InvalidEmailError);

            expect(loginAttemptLimiter.check).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordFailure).not.toHaveBeenCalled();
            expect(loginAttemptLimiter.recordSuccess).not.toHaveBeenCalled();
        });
    });
});
