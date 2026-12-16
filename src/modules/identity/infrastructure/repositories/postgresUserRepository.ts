import { DatabaseError, type Pool } from 'pg';

import { User } from '#modules/identity/domain/entities/user.ts';
import type { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { EmailAlreadyExistsError } from '#modules/identity/domain/errors/emailAlreadyExistsError.ts';
import type { UserRepository } from '#modules/identity/domain/repositories/userRepository.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';

interface UserRow {
    id: string;
    email: string;
    password_hash: string;
    role: UserRole;
    is_active: boolean;
}

export class PostgresUserRepository implements UserRepository {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async findById(id: string): Promise<User | null> {
        const result = await this.pool.query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async findByEmail(email: Email): Promise<User | null> {
        const result = await this.pool.query<UserRow>('SELECT * FROM users WHERE email = $1', [email.email]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async save(user: User): Promise<void> {
        const query = `
                        INSERT INTO users (id, email, password_hash, role, is_active)
                        VALUES ($1, $2, $3, $4, $5)
                        ON CONFLICT (id) DO UPDATE
                        SET password_hash = EXCLUDED.password_hash,
                        is_active = EXCLUDED.is_active,
                        updated_at = NOW()
                    `;

        try {
            await this.pool.query(query, [user.id, user.email.email, user.passwordHash, user.role, user.isActive]);
        } catch (error) {
            if (error instanceof DatabaseError && error.code === '23505' && error.constraint === 'users_email_unique') {
                throw new EmailAlreadyExistsError();
            }

            throw error;
        }
    }

    private toDomain(row: UserRow): User {
        const email = new Email(row.email);

        return new User({
            id: row.id,
            email,
            passwordHash: row.password_hash,
            role: row.role,
            isActive: row.is_active,
        });
    }
}
