import type { RefreshTokenService } from '#modules/identity/application/ports/refreshTokenService.ts';
import type { RefreshTokenRepository } from '#modules/identity/domain/repositories/refreshTokenRepository.ts';

export interface LogoutUserInput {
    refreshToken: string;
}

export class LogoutUser {
    private readonly refreshTokenService: RefreshTokenService;
    private readonly refreshTokenRepository: RefreshTokenRepository;

    constructor(refreshTokenService: RefreshTokenService, refreshTokenRepository: RefreshTokenRepository) {
        this.refreshTokenService = refreshTokenService;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    async execute(input: LogoutUserInput): Promise<void> {
        const tokenHash = this.refreshTokenService.hash(input.refreshToken);
        const tokenFound = await this.refreshTokenRepository.findByTokenHash(tokenHash);

        if (!tokenFound) {
            return;
        }

        await this.refreshTokenRepository.revokeSession(tokenFound.sessionId);
    }
}
