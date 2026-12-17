import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { LoginUser, type LoginUserInput } from '#modules/identity/application/useCases/loginUser.ts';
import { User } from '#modules/identity/domain/entities/user.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { InvalidCredentialsError } from '#modules/identity/domain/errors/invalidCredentialsError.ts';
import { InvalidEmailError } from '#modules/identity/domain/errors/invalidEmailError.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';
import { FakePasswordHasher } from '#test/helpers/identity/fakePasswordHasher.ts';
import { FakeTokenService } from '#test/helpers/identity/fakeTokenService.ts';
import { InMemoryUserRepository } from '#test/helpers/identity/inMemoryUserRepository.ts';

describe('LoginUser', () => {
    let userRepository: InMemoryUserRepository;
    let passwordHasher: FakePasswordHasher;
    let tokenService: FakeTokenService;
    let loginUser: LoginUser;

    let input: LoginUserInput;
    let user: User;
    let dummyPasswordHash: string;

    beforeEach(async () => {
        userRepository = new InMemoryUserRepository();
        passwordHasher = new FakePasswordHasher();
        tokenService = new FakeTokenService();

        dummyPasswordHash = await passwordHasher.hash('DummyPassword1!');

        loginUser = new LoginUser(userRepository, passwordHasher, tokenService, dummyPasswordHash);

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

    describe('Successful authentication', () => {
        it('should authenticate a user with valid credentials', async () => {
            const result = await loginUser.execute(input);

            expect(result).toStrictEqual({
                accessToken: 'fake-token-1',
                expiresInSeconds: 900,
            });
        });

        it('should normalize the email before looking up the user', async () => {
            const result = await loginUser.execute({
                ...input,
                email: '  THOMAS@EXAMPLE.COM  ',
            });

            expect(result.accessToken).toBe('fake-token-1');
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
            });
        });

        it('should not expose sensitive user information', async () => {
            const result = await loginUser.execute(input);

            expect(result).not.toHaveProperty('password');
            expect(result).not.toHaveProperty('passwordHash');
            expect(result).not.toHaveProperty('email');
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
        });

        it('should not modify the user during authentication', async () => {
            const saveSpy = jest.spyOn(userRepository, 'save');

            await loginUser.execute(input);

            expect(saveSpy).not.toHaveBeenCalled();
        });
    });

    describe('Invalid credentials', () => {
        it('should reject an unknown email', async () => {
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'unknown@example.com',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
        });

        it('should reject an incorrect password', async () => {
            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
        });

        it('should reject a deactivated user with valid credentials', async () => {
            user.deactivate();

            await userRepository.save(user);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await expect(loginUser.execute(input)).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
        });

        it('should reject a deactivated user with an incorrect password', async () => {
            user.deactivate();

            await userRepository.save(user);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await expect(
                loginUser.execute({
                    ...input,
                    password: 'WrongPassword1!',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(generateSpy).not.toHaveBeenCalled();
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

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'invalid-email',
                }),
            ).rejects.toThrow(InvalidEmailError);

            expect(findSpy).not.toHaveBeenCalled();
            expect(verifySpy).not.toHaveBeenCalled();
            expect(generateSpy).not.toHaveBeenCalled();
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

            await expect(
                loginUser.execute({
                    ...input,
                    email: 'unknown@example.com',
                }),
            ).rejects.toThrow(InvalidCredentialsError);

            expect(verifySpy).toHaveBeenCalledWith(input.password, dummyPasswordHash);
            expect(generateSpy).not.toHaveBeenCalled();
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

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(verifySpy).not.toHaveBeenCalled();
            expect(generateSpy).not.toHaveBeenCalled();
        });

        it('should propagate password verification failures', async () => {
            const error = new Error('Password verification failed');

            jest.spyOn(passwordHasher, 'verify').mockRejectedValueOnce(error);

            const generateSpy = jest.spyOn(tokenService, 'generateAccessToken');

            await expect(loginUser.execute(input)).rejects.toBe(error);

            expect(generateSpy).not.toHaveBeenCalled();
        });

        it('should propagate token generation failures', async () => {
            const error = new Error('Token generation failed');

            jest.spyOn(tokenService, 'generateAccessToken').mockRejectedValueOnce(error);

            await expect(loginUser.execute(input)).rejects.toBe(error);
        });
    });
});
