import type { User } from '#modules/identity/domain/entities/user.ts';
import type { Email } from '#modules/identity/domain/valueObjects/email.ts';

export interface UserRepository {
    findById(id: string): Promise<User | null>;
    findByEmail(email: Email): Promise<User | null>;
    save(user: User): Promise<void>;
}
