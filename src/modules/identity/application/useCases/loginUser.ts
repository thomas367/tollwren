import { randomUUID } from 'node:crypto';

import type { LoginAttemptLimiter } from '#modules/identity/application/ports/loginAttemptLimiter.ts';
import type { PasswordHasher } from '#modules/identity/application/ports/passwordHasher.ts';
import type { RefreshTokenService } from '#modules/identity/application/ports/refreshTokenService.ts';
import type { TokenService } from '#modules/identity/application/ports/tokenService.ts';
import { RefreshToken } from '#modules/identity/domain/entities/refreshToken.ts';
import { InvalidCredentialsError } from '#modules/identity/domain/errors/invalidCredentialsError.ts';
import type { RefreshTokenRepository } from '#modules/identity/domain/repositories/refreshTokenRepository.ts';
import type { UserRepository } from '#modules/identity/domain/repositories/userRepository.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';

export interface LoginUserInput {
    email: string;
    password: string;
}

export interface LoginUserResult {
    accessToken: string;
    expiresInSeconds: number;
    refreshToken: string;
}

const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class LoginUser {
    private readonly userRepository: UserRepository;
    private readonly passwordHasher: PasswordHasher;
    private readonly tokenService: TokenService;
    private readonly dummyPasswordHash: string;
    private readonly refreshTokenService: RefreshTokenService;
    private readonly refreshTokenRepository: RefreshTokenRepository;
    private readonly loginAttemptLimiter: LoginAttemptLimiter;

    constructor(
        userRepository: UserRepository,
        passwordHasher: PasswordHasher,
        tokenService: TokenService,
        dummyPasswordHash: string,
        refreshTokenService: RefreshTokenService,
        refreshTokenRepository: RefreshTokenRepository,
        loginAttemptLimiter: LoginAttemptLimiter,
    ) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
        this.tokenService = tokenService;
        this.dummyPasswordHash = dummyPasswordHash;
        this.refreshTokenService = refreshTokenService;
        this.refreshTokenRepository = refreshTokenRepository;
        this.loginAttemptLimiter = loginAttemptLimiter;
    }

    async execute(input: LoginUserInput): Promise<LoginUserResult> {
        const email = new Email(input.email);
        await this.loginAttemptLimiter.check(email);
        const existingUser = await this.userRepository.findByEmail(email);
        const passwordHash = existingUser?.passwordHash ?? this.dummyPasswordHash;
        const validPassword = await this.passwordHasher.verify(input.password, passwordHash);

        if (!existingUser || !existingUser.isActive || !validPassword) {
            await this.loginAttemptLimiter.recordFailure(email);

            throw new InvalidCredentialsError();
        }

        await this.loginAttemptLimiter.recordSuccess(email);

        const { accessToken, expiresInSeconds } = await this.tokenService.generateAccessToken({
            userId: existingUser.id,
            role: existingUser.role,
        });

        const rawRefreshToken = this.refreshTokenService.generate();
        const tokenHash = this.refreshTokenService.hash(rawRefreshToken);
        const createdAt = new Date();
        const expiresAt = new Date(createdAt.getTime() + REFRESH_TOKEN_TTL_MS);

        const refreshToken = new RefreshToken({
            id: randomUUID(),
            userId: existingUser.id,
            sessionId: randomUUID(),
            tokenHash,
            createdAt,
            expiresAt,
            usedAt: null,
            revokedAt: null,
        });

        await this.refreshTokenRepository.save(refreshToken);

        return {
            accessToken,
            expiresInSeconds,
            refreshToken: rawRefreshToken,
        };
    }
}
