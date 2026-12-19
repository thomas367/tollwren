import type { RefreshToken } from '#modules/identity/domain/entities/refreshToken.ts';
import type { RefreshTokenRotationResult } from '#modules/identity/domain/enums/refreshTokenRotationResult.ts';

export interface RefreshTokenReplacement {
    id: string;
    tokenHash: string;
}

export interface RefreshTokenRepository {
    save(refreshToken: RefreshToken): Promise<void>;

    findByTokenHash(tokenHash: string): Promise<RefreshToken | null>;

    rotate(currentTokenHash: string, replacement: RefreshTokenReplacement): Promise<RefreshTokenRotationResult>;

    revokeSession(sessionId: string): Promise<void>;
}
