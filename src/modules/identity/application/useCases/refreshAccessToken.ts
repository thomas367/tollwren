import { randomUUID } from 'node:crypto';

import type { RefreshTokenService } from '#modules/identity/application/ports/refreshTokenService.ts';
import type { TokenService } from '#modules/identity/application/ports/tokenService.ts';
import { RefreshTokenRotationResult } from '#modules/identity/domain/enums/refreshTokenRotationResult.ts';
import { InvalidRefreshTokenError } from '#modules/identity/domain/errors/invalidRefreshTokenError.ts';
import type { RefreshTokenRepository } from '#modules/identity/domain/repositories/refreshTokenRepository.ts';
import type { UserRepository } from '#modules/identity/domain/repositories/userRepository.ts';

export interface RefreshAccessTokenInput {
    refreshToken: string;
}

export interface RefreshAccessTokenResult {
    accessToken: string;
    expiresInSeconds: number;
    refreshToken: string;
}

export class RefreshAccessToken {
    private readonly userRepository: UserRepository;
    private readonly tokenService: TokenService;
    private readonly refreshTokenService: RefreshTokenService;
    private readonly refreshTokenRepository: RefreshTokenRepository;

    constructor(
        userRepository: UserRepository,
        tokenService: TokenService,
        refreshTokenService: RefreshTokenService,
        refreshTokenRepository: RefreshTokenRepository,
    ) {
        this.userRepository = userRepository;
        this.tokenService = tokenService;
        this.refreshTokenService = refreshTokenService;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    async execute(input: RefreshAccessTokenInput): Promise<RefreshAccessTokenResult> {
        const tokenHash = this.refreshTokenService.hash(input.refreshToken);
        const tokenFound = await this.refreshTokenRepository.findByTokenHash(tokenHash);

        if (!tokenFound) {
            throw new InvalidRefreshTokenError();
        }

        const user = await this.userRepository.findById(tokenFound.userId);

        if (!user || !user.isActive) {
            await this.refreshTokenRepository.revokeSession(tokenFound.sessionId);
            throw new InvalidRefreshTokenError();
        }

        if (tokenFound.isUsed()) {
            await this.refreshTokenRepository.revokeSession(tokenFound.sessionId);
            throw new InvalidRefreshTokenError();
        }

        const newRawRefreshToken = this.refreshTokenService.generate();
        const newTokenHash = this.refreshTokenService.hash(newRawRefreshToken);
        const { accessToken, expiresInSeconds } = await this.tokenService.generateAccessToken({
            userId: user.id,
            role: user.role,
        });
        const rotationResult = await this.refreshTokenRepository.rotate(tokenHash, {
            id: randomUUID(),
            tokenHash: newTokenHash,
        });

        if (rotationResult !== RefreshTokenRotationResult.ROTATED) {
            throw new InvalidRefreshTokenError();
        }

        return {
            accessToken,
            expiresInSeconds,
            refreshToken: newRawRefreshToken,
        };
    }
}
