import { User } from '#modules/identity/domain/entities/user.ts';
import { EmailAlreadyExistsError } from '#modules/identity/domain/errors/emailAlreadyExistsError.ts';
import type { UserRepository } from '#modules/identity/domain/repositories/userRepository.ts';
import type { Email } from '#modules/identity/domain/valueObjects/email.ts';

export class InMemoryUserRepository implements UserRepository {
    private readonly users = new Map<string, User>();

    async findById(id: string): Promise<User | null> {
        const user = this.users.get(id);

        return user ? this.copy(user) : null;
    }

    async findByEmail(email: Email): Promise<User | null> {
        const user = Array.from(this.users.values()).find((user) => user.email.equals(email));

        return user ? this.copy(user) : null;
    }

    async save(user: User): Promise<void> {
        const existingUser = this.users.get(user.id);

        if (existingUser) {
            this.users.set(
                user.id,
                new User({
                    id: existingUser.id,
                    email: existingUser.email,
                    passwordHash: user.passwordHash,
                    role: existingUser.role,
                    isActive: user.isActive,
                }),
            );

            return;
        }

        const duplicateEmail = Array.from(this.users.values()).some((existing) => existing.email.equals(user.email));

        if (duplicateEmail) {
            throw new EmailAlreadyExistsError();
        }

        this.users.set(user.id, this.copy(user));
    }

    private copy(user: User): User {
        return new User({
            id: user.id,
            email: user.email,
            passwordHash: user.passwordHash,
            role: user.role,
            isActive: user.isActive,
        });
    }
}
