import type { Pool, PoolClient } from 'pg';

import { RefreshToken } from '#modules/identity/domain/entities/refreshToken.ts';
import { RefreshTokenRotationResult } from '#modules/identity/domain/enums/refreshTokenRotationResult.ts';
import type {
    RefreshTokenReplacement,
    RefreshTokenRepository,
} from '#modules/identity/domain/repositories/refreshTokenRepository.ts';

interface RefreshTokenRow {
    id: string;
    user_id: string;
    session_id: string;
    token_hash: string;
    created_at: Date;
    expires_at: Date;
    used_at: Date | null;
    revoked_at: Date | null;
}

export class PostgresRefreshTokenRepository implements RefreshTokenRepository {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async save(refreshToken: RefreshToken): Promise<void> {
        await this.insert(this.pool, refreshToken);
    }

    async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
        const result = await this.pool.query<RefreshTokenRow>('SELECT * FROM refresh_tokens WHERE token_hash = $1', [
            tokenHash,
        ]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async rotate(currentTokenHash: string, replacement: RefreshTokenReplacement): Promise<RefreshTokenRotationResult> {
        const existingToken = await this.findByTokenHash(currentTokenHash);

        if (!existingToken) {
            return RefreshTokenRotationResult.INVALID;
        }

        return this.withSessionLock(existingToken.sessionId, async (client) => {
            const query = `
                            SELECT *, statement_timestamp() AS checked_at
                            FROM refresh_tokens
                            WHERE token_hash = $1 AND session_id = $2
                            FOR UPDATE
                        `;

            const result = await client.query<RefreshTokenRow & { checked_at: Date }>(query, [
                currentTokenHash,
                existingToken.sessionId,
            ]);

            if (result.rows.length === 0) {
                return RefreshTokenRotationResult.INVALID;
            }

            const row = result.rows[0];

            if (row === undefined) {
                return RefreshTokenRotationResult.INVALID;
            }

            const currentToken = this.toDomain(row);
            const now = row.checked_at;

            if (currentToken.isRevoked() || currentToken.isExpired(now) || now < currentToken.createdAt) {
                return RefreshTokenRotationResult.INVALID;
            }

            if (currentToken.isUsed()) {
                await this.revokeSessionTokens(client, currentToken.sessionId);

                return RefreshTokenRotationResult.REUSED;
            }

            const nextToken = new RefreshToken({
                id: replacement.id,
                userId: currentToken.userId,
                sessionId: currentToken.sessionId,
                tokenHash: replacement.tokenHash,
                createdAt: now,
                expiresAt: currentToken.expiresAt,
                usedAt: null,
                revokedAt: null,
            });

            currentToken.consume(now);

            const updateResult = await client.query(
                `
                                    UPDATE refresh_tokens
                                    SET used_at = $1
                                    WHERE id = $2
                                    AND used_at IS NULL
                                    AND revoked_at IS NULL
                                `,
                [currentToken.usedAt, currentToken.id],
            );

            if (updateResult.rowCount !== 1) {
                throw new Error('Failed to consume refresh token');
            }

            await this.insert(client, nextToken);

            return RefreshTokenRotationResult.ROTATED;
        });
    }

    revokeSession(sessionId: string): Promise<void> {
        return this.withSessionLock(sessionId, async (client) => {
            await this.revokeSessionTokens(client, sessionId);
        });
    }

    private async revokeSessionTokens(client: PoolClient, sessionId: string): Promise<void> {
        const query = `
                        UPDATE refresh_tokens
                        SET revoked_at = statement_timestamp()
                        WHERE session_id = $1
                        AND revoked_at IS NULL
                    `;

        await client.query(query, [sessionId]);
    }

    private async withSessionLock<T>(sessionId: string, operation: (client: PoolClient) => Promise<T>): Promise<T> {
        const client = await this.pool.connect();
        let discardClient = false;

        try {
            await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
            await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1::uuid::text, 0))', [sessionId]);
            const result = await operation(client);
            await client.query('COMMIT');

            return result;
        } catch (error) {
            try {
                await client.query('ROLLBACK');
            } catch {
                discardClient = true;
            }

            throw error;
        } finally {
            client.release(discardClient);
        }
    }

    private async insert(db: Pool | PoolClient, refreshToken: RefreshToken): Promise<void> {
        const query = `
                        INSERT INTO refresh_tokens (id, user_id, session_id, token_hash, created_at, expires_at, used_at, revoked_at)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                    `;
        await db.query(query, [
            refreshToken.id,
            refreshToken.userId,
            refreshToken.sessionId,
            refreshToken.tokenHash,
            refreshToken.createdAt,
            refreshToken.expiresAt,
            refreshToken.usedAt,
            refreshToken.revokedAt,
        ]);
    }

    private toDomain(row: RefreshTokenRow): RefreshToken {
        return new RefreshToken({
            id: row.id,
            userId: row.user_id,
            sessionId: row.session_id,
            tokenHash: row.token_hash,
            createdAt: row.created_at,
            expiresAt: row.expires_at,
            usedAt: row.used_at,
            revokedAt: row.revoked_at,
        });
    }
}
