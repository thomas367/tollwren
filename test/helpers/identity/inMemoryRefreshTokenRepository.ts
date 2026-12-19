import { RefreshToken } from '#modules/identity/domain/entities/refreshToken.ts';
import { RefreshTokenRotationResult } from '#modules/identity/domain/enums/refreshTokenRotationResult.ts';
import type {
    RefreshTokenReplacement,
    RefreshTokenRepository,
} from '#modules/identity/domain/repositories/refreshTokenRepository.ts';

export class InMemoryRefreshTokenRepository implements RefreshTokenRepository {
    private readonly tokens = new Map<string, RefreshToken>();

    save(refreshToken: RefreshToken): Promise<void> {
        const token = new RefreshToken(refreshToken);

        return Promise.resolve().then(() => {
            this.assertUnique(token);

            if (!token.isUsed() && !token.isRevoked()) {
                for (const existing of this.tokens.values()) {
                    if (existing.sessionId === token.sessionId && !existing.isUsed() && !existing.isRevoked()) {
                        throw new Error('Session already has an unused, unrevoked refresh token');
                    }
                }
            }

            this.tokens.set(token.tokenHash, token);
        });
    }

    findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
        return Promise.resolve().then(() => {
            const token = this.tokens.get(tokenHash);

            return token ? new RefreshToken(token) : null;
        });
    }

    rotate(currentTokenHash: string, replacement: RefreshTokenReplacement): Promise<RefreshTokenRotationResult> {
        const { id, tokenHash } = replacement;

        return Promise.resolve().then(() => {
            const current = this.tokens.get(currentTokenHash);
            const now = new Date();

            if (!current || current.isRevoked() || current.isExpired(now) || now < current.createdAt) {
                return RefreshTokenRotationResult.INVALID;
            }

            if (current.isUsed()) {
                this.revokeSessionTokens(current.sessionId, now);
                return RefreshTokenRotationResult.REUSED;
            }

            const next = new RefreshToken({
                id,
                userId: current.userId,
                sessionId: current.sessionId,
                tokenHash,
                createdAt: now,
                expiresAt: current.expiresAt,
                usedAt: null,
                revokedAt: null,
            });

            this.assertUnique(next);

            current.consume(now);
            this.tokens.set(next.tokenHash, next);

            return RefreshTokenRotationResult.ROTATED;
        });
    }

    revokeSession(sessionId: string): Promise<void> {
        return Promise.resolve().then(() => {
            this.revokeSessionTokens(sessionId, new Date());
        });
    }

    private assertUnique(token: RefreshToken): void {
        if (this.tokens.has(token.tokenHash)) {
            throw new Error('Refresh token hash already exists');
        }

        for (const existing of this.tokens.values()) {
            if (existing.id === token.id) {
                throw new Error('Refresh token ID already exists');
            }
        }
    }

    private revokeSessionTokens(sessionId: string, now: Date): void {
        const revoked: RefreshToken[] = [];

        for (const token of this.tokens.values()) {
            if (token.sessionId === sessionId && !token.isRevoked()) {
                const copy = new RefreshToken(token);
                copy.revoke(now);
                revoked.push(copy);
            }
        }

        for (const token of revoked) {
            this.tokens.set(token.tokenHash, token);
        }
    }
}
