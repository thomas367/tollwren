import { describe, expect, it } from '@jest/globals';

import { User, type UserProps } from '#modules/identity/domain/entities/user.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';

const createUserProps = (overrides: Partial<UserProps> = {}): UserProps => ({
    id: '550e8400-e29b-41d4-a716-446655440000',
    email: new Email('thomas@example.com'),
    passwordHash: 'hashed-password',
    role: UserRole.USER,
    isActive: true,
    ...overrides,
});

describe('User', () => {
    describe('constructor', () => {
        it('should create a valid user', () => {
            const props = createUserProps();
            const user = new User(props);

            expect(user.id).toBe(props.id);
            expect(user.email.equals(props.email)).toBe(true);
            expect(user.passwordHash).toBe(props.passwordHash);
            expect(user.role).toBe(UserRole.USER);
            expect(user.isActive).toBe(true);
        });

        it('should create a valid admin', () => {
            const user = new User(createUserProps({ role: UserRole.ADMIN }));

            expect(user.role).toBe(UserRole.ADMIN);
        });

        it('should create an inactive user', () => {
            const user = new User(createUserProps({ isActive: false }));

            expect(user.isActive).toBe(false);
        });

        it.each(['', '   ', '\t'])('should reject an empty user id: %s', (id) => {
            expect(() => new User(createUserProps({ id }))).toThrow();
        });

        it('should reject an email that is not an Email instance', () => {
            const email = 'thomas@example.com' as unknown as Email;

            expect(() => new User(createUserProps({ email }))).toThrow();
        });

        it('should reject an invalid user role', () => {
            const role = 'SUPER_ADMIN' as UserRole;

            expect(() => new User(createUserProps({ role }))).toThrow('Invalid user role');
        });

        it('should reject a non-boolean active state', () => {
            const isActive = 'true' as unknown as boolean;

            expect(() => new User(createUserProps({ isActive }))).toThrow('User active state must be a boolean');
        });

        it.each(['', '   ', '\t', 'hash\0value'])('should reject an invalid password hash: %s', (passwordHash) => {
            expect(() => new User(createUserProps({ passwordHash }))).toThrow('Invalid password hash');
        });
    });

    describe('activate', () => {
        it('should activate an inactive user', () => {
            const user = new User(createUserProps({ isActive: false }));

            user.activate();

            expect(user.isActive).toBe(true);
        });

        it('should keep an already active user active', () => {
            const user = new User(createUserProps());

            user.activate();

            expect(user.isActive).toBe(true);
        });
    });

    describe('deactivate', () => {
        it('should deactivate an active user', () => {
            const user = new User(createUserProps());

            user.deactivate();

            expect(user.isActive).toBe(false);
        });

        it('should keep an already inactive user inactive', () => {
            const user = new User(createUserProps({ isActive: false }));

            user.deactivate();

            expect(user.isActive).toBe(false);
        });
    });

    describe('changePasswordHash', () => {
        it('should update the password hash', () => {
            const user = new User(createUserProps());

            user.changePasswordHash('new-hashed-password');

            expect(user.passwordHash).toBe('new-hashed-password');
        });

        it.each(['', '   ', '\t', 'hash\0value'])(
            'should reject an invalid password hash and preserve the original: %s',
            (passwordHash) => {
                const props = createUserProps();
                const user = new User(props);

                expect(() => user.changePasswordHash(passwordHash)).toThrow('Invalid password hash');
                expect(user.passwordHash).toBe(props.passwordHash);
            },
        );
    });
});
