import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { RegisterUser, type RegisterUserInput } from '#modules/identity/application/useCases/registerUser.ts';
import { User } from '#modules/identity/domain/entities/user.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { EmailAlreadyExistsError } from '#modules/identity/domain/errors/emailAlreadyExistsError.ts';
import { InvalidPasswordError } from '#modules/identity/domain/errors/invalidPasswordError.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';
import { FakePasswordHasher } from '#test/helpers/identity/fakePasswordHasher.ts';
import { InMemoryUserRepository } from '#test/helpers/identity/inMemoryUserRepository.ts';

describe('RegisterUser', () => {
    let userRepository: InMemoryUserRepository;
    let passwordHasher: FakePasswordHasher;
    let registerUser: RegisterUser;

    let input: RegisterUserInput;

    beforeEach(() => {
        userRepository = new InMemoryUserRepository();
        passwordHasher = new FakePasswordHasher();
        registerUser = new RegisterUser(userRepository, passwordHasher);

        input = {
            id: '550e8400-e29b-41d4-a716-446655440000',
            email: 'thomas@example.com',
            password: 'Password1!',
        };
    });

    describe('Successful registration', () => {
        it('should register a new user', async () => {
            const result = await registerUser.execute(input);

            expect(result).toStrictEqual({
                id: input.id,
                email: input.email,
                role: UserRole.USER,
                isActive: true,
            });
        });

        it('should persist the registered user', async () => {
            await registerUser.execute(input);

            const user = await userRepository.findById(input.id);

            expect(user).toBeInstanceOf(User);
            expect(user?.id).toBe(input.id);
            expect(user?.email.email).toBe(input.email);
        });

        it('should normalize the email before saving', async () => {
            const result = await registerUser.execute({
                ...input,
                email: '  THOMAS@Example.COM  ',
            });

            const user = await userRepository.findById(input.id);

            expect(result.email).toBe('thomas@example.com');
            expect(user?.email.email).toBe('thomas@example.com');
        });

        it('should assign the USER role by default', async () => {
            await registerUser.execute(input);

            const user = await userRepository.findById(input.id);

            expect(user?.role).toBe(UserRole.USER);
        });

        it('should create an active user by default', async () => {
            await registerUser.execute(input);

            const user = await userRepository.findById(input.id);

            expect(user?.isActive).toBe(true);
        });

        it('should hash the original password using the injected password hasher', async () => {
            const hashSpy = jest.spyOn(passwordHasher, 'hash');

            await registerUser.execute(input);

            expect(hashSpy).toHaveBeenCalledTimes(1);
            expect(hashSpy).toHaveBeenCalledWith(input.password);
        });

        it('should persist the hash returned by the password hasher', async () => {
            jest.spyOn(passwordHasher, 'hash').mockResolvedValueOnce('generated-password-hash');

            await registerUser.execute(input);

            const user = await userRepository.findById(input.id);

            expect(user?.passwordHash).toBe('generated-password-hash');
            expect(user?.passwordHash).not.toBe(input.password);
        });

        it('should not expose the password or password hash in the result', async () => {
            const result = await registerUser.execute(input);

            expect(result).not.toHaveProperty('password');
            expect(result).not.toHaveProperty('passwordHash');
        });
    });

    describe('Validation', () => {
        it('should reject an invalid email without hashing or saving', async () => {
            const hashSpy = jest.spyOn(passwordHasher, 'hash');
            const saveSpy = jest.spyOn(userRepository, 'save');

            await expect(
                registerUser.execute({
                    ...input,
                    email: 'invalid-email',
                }),
            ).rejects.toThrow('Invalid email format');

            expect(hashSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should reject an invalid password without hashing or saving', async () => {
            const hashSpy = jest.spyOn(passwordHasher, 'hash');
            const saveSpy = jest.spyOn(userRepository, 'save');

            await expect(
                registerUser.execute({
                    ...input,
                    password: 'weak',
                }),
            ).rejects.toThrow(InvalidPasswordError);

            expect(hashSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should reject a password containing whitespace without trimming it', async () => {
            await expect(
                registerUser.execute({
                    ...input,
                    password: 'Password1! ',
                }),
            ).rejects.toThrow(InvalidPasswordError);

            expect(await userRepository.findById(input.id)).toBeNull();
        });
    });

    describe('Email uniqueness', () => {
        it('should reject an already registered email', async () => {
            await registerUser.execute(input);

            const hashSpy = jest.spyOn(passwordHasher, 'hash');
            const saveSpy = jest.spyOn(userRepository, 'save');

            await expect(
                registerUser.execute({
                    ...input,
                    id: '550e8400-e29b-41d4-a716-446655440001',
                }),
            ).rejects.toThrow(EmailAlreadyExistsError);

            expect(hashSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should reject an already registered email regardless of casing and whitespace', async () => {
            await registerUser.execute(input);

            await expect(
                registerUser.execute({
                    ...input,
                    id: '550e8400-e29b-41d4-a716-446655440001',
                    email: '  THOMAS@EXAMPLE.COM  ',
                }),
            ).rejects.toThrow(EmailAlreadyExistsError);
        });

        it('should reject an email belonging to a deactivated user', async () => {
            const existingUser = new User({
                id: '550e8400-e29b-41d4-a716-446655440001',
                email: new Email(input.email),
                passwordHash: 'hashed:Existing1!',
                role: UserRole.USER,
                isActive: false,
            });

            await userRepository.save(existingUser);

            await expect(registerUser.execute(input)).rejects.toThrow(EmailAlreadyExistsError);

            expect(await userRepository.findById(input.id)).toBeNull();
        });

        it('should preserve the existing user when duplicate registration fails', async () => {
            await registerUser.execute(input);

            const duplicateInput = {
                ...input,
                id: '550e8400-e29b-41d4-a716-446655440001',
                password: 'Different1!',
            };

            await expect(registerUser.execute(duplicateInput)).rejects.toThrow(EmailAlreadyExistsError);

            const existingUser = await userRepository.findById(input.id);

            expect(existingUser?.passwordHash).toBe(`hashed:${input.password}`);
            expect(await userRepository.findById(duplicateInput.id)).toBeNull();
        });
    });

    describe('Dependency failures', () => {
        it('should propagate an email lookup failure without hashing or saving', async () => {
            const error = new Error('Database connection failed');

            jest.spyOn(userRepository, 'findByEmail').mockRejectedValueOnce(error);

            const hashSpy = jest.spyOn(passwordHasher, 'hash');
            const saveSpy = jest.spyOn(userRepository, 'save');

            await expect(registerUser.execute(input)).rejects.toBe(error);

            expect(hashSpy).not.toHaveBeenCalled();
            expect(saveSpy).not.toHaveBeenCalled();
        });

        it('should propagate a password hashing failure without saving', async () => {
            const error = new Error('Password hashing failed');

            jest.spyOn(passwordHasher, 'hash').mockRejectedValueOnce(error);

            const saveSpy = jest.spyOn(userRepository, 'save');

            await expect(registerUser.execute(input)).rejects.toBe(error);

            expect(saveSpy).not.toHaveBeenCalled();
            expect(await userRepository.findById(input.id)).toBeNull();
        });

        it('should propagate a repository save failure', async () => {
            const error = new Error('Failed to save user');

            jest.spyOn(userRepository, 'save').mockRejectedValueOnce(error);

            await expect(registerUser.execute(input)).rejects.toBe(error);

            expect(await userRepository.findById(input.id)).toBeNull();
        });

        it('should propagate an email conflict detected during persistence', async () => {
            const error = new EmailAlreadyExistsError();

            jest.spyOn(userRepository, 'save').mockRejectedValueOnce(error);

            await expect(registerUser.execute(input)).rejects.toBe(error);

            expect(await userRepository.findById(input.id)).toBeNull();
        });
    });
});
