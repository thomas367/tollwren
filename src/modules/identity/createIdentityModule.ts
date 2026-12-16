import type { Pool } from 'pg';

import { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { PostgresUserRepository } from '#modules/identity/infrastructure/repositories/postgresUserRepository.ts';
import { Argon2PasswordHasher } from '#modules/identity/infrastructure/security/argon2PasswordHasher.ts';

export function createIdentityModule(pool: Pool): {
    registerUser: RegisterUser;
} {
    const userRepository = new PostgresUserRepository(pool);

    const passwordHasher = new Argon2PasswordHasher();

    const registerUserUseCase = new RegisterUser(userRepository, passwordHasher);

    return { registerUser: registerUserUseCase };
}
