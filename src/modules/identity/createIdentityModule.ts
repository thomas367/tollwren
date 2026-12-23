import { randomBytes } from 'node:crypto';

import type { RequestHandler } from 'express';
import type { Pool } from 'pg';

import { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import { RefreshAccessToken } from '#modules/identity/application/useCases/refreshAccessToken.ts';
import { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { loadJwtConfig } from '#modules/identity/infrastructure/config/jwtConfig.ts';
import { loadLoginAttemptConfig } from '#modules/identity/infrastructure/config/loginAttemptConfig.ts';
import { PostgresRefreshTokenRepository } from '#modules/identity/infrastructure/repositories/postgresRefreshTokenRepository.ts';
import { PostgresUserRepository } from '#modules/identity/infrastructure/repositories/postgresUserRepository.ts';
import { Argon2PasswordHasher } from '#modules/identity/infrastructure/security/argon2PasswordHasher.ts';
import { CryptoRefreshTokenService } from '#modules/identity/infrastructure/security/cryptoRefreshTokenService.ts';
import { JwtTokenService } from '#modules/identity/infrastructure/security/jwtTokenService.ts';
import { RedisLoginAttemptLimiter } from '#modules/identity/infrastructure/security/redisLoginAttemptLimiter.ts';
import { createAuthenticateMiddleware } from '#modules/identity/presentation/middlewares/authenticate.ts';
import type { RedisClient } from '#shared/infrastructure/redis/redisClient.ts';

export async function createIdentityModule(
    pool: Pool,
    redisClient: RedisClient,
): Promise<{
    registerUser: RegisterUser;
    loginUser: LoginUser;
    logoutUser: LogoutUser;
    refreshAccessToken: RefreshAccessToken;
    authenticate: RequestHandler;
}> {
    const userRepository = new PostgresUserRepository(pool);
    const refreshTokenRepository = new PostgresRefreshTokenRepository(pool);

    const passwordHasher = new Argon2PasswordHasher();
    const jwtConfig = loadJwtConfig(process.env);
    const jwtService = new JwtTokenService(jwtConfig);
    const loginAttemptConfig = loadLoginAttemptConfig(process.env);
    const loginAttemptLimiter = new RedisLoginAttemptLimiter(redisClient, loginAttemptConfig.secret);
    const refreshTokenService = new CryptoRefreshTokenService();
    const dummyPasswordHash = await passwordHasher.hash(randomBytes(32).toString('hex'));

    const registerUserUseCase = new RegisterUser(userRepository, passwordHasher);
    const loginUserUseCase = new LoginUser(
        userRepository,
        passwordHasher,
        jwtService,
        dummyPasswordHash,
        refreshTokenService,
        refreshTokenRepository,
        loginAttemptLimiter,
    );
    const logoutUserUseCase = new LogoutUser(refreshTokenService, refreshTokenRepository);
    const refreshAccessTokenUseCase = new RefreshAccessToken(
        userRepository,
        jwtService,
        refreshTokenService,
        refreshTokenRepository,
    );
    const authenticate = createAuthenticateMiddleware(jwtService);

    return {
        registerUser: registerUserUseCase,
        loginUser: loginUserUseCase,
        logoutUser: logoutUserUseCase,
        refreshAccessToken: refreshAccessTokenUseCase,
        authenticate,
    };
}
