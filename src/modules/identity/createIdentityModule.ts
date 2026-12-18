import { randomBytes } from 'node:crypto';

import type { Pool } from 'pg';

import { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { loadJwtConfig } from '#modules/identity/infrastructure/config/jwtConfig.ts';
import { PostgresUserRepository } from '#modules/identity/infrastructure/repositories/postgresUserRepository.ts';
import { Argon2PasswordHasher } from '#modules/identity/infrastructure/security/argon2PasswordHasher.ts';
import { JwtTokenService } from '#modules/identity/infrastructure/security/jwtTokenService.ts';

export async function createIdentityModule(pool: Pool): Promise<{
    registerUser: RegisterUser;
    loginUser: LoginUser;
}> {
    const userRepository = new PostgresUserRepository(pool);

    const passwordHasher = new Argon2PasswordHasher();
    const jwtConfig = loadJwtConfig(process.env);
    const jwtService = new JwtTokenService(jwtConfig);
    const dummyPasswordHash = await passwordHasher.hash(randomBytes(32).toString('hex'));

    const registerUserUseCase = new RegisterUser(userRepository, passwordHasher);
    const loginUserUseCase = new LoginUser(userRepository, passwordHasher, jwtService, dummyPasswordHash);

    return { registerUser: registerUserUseCase, loginUser: loginUserUseCase };
}
