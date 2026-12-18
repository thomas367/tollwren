import jwt from 'jsonwebtoken';

import type {
    AccessTokenPayload,
    AccessTokenResult,
    TokenService,
} from '#modules/identity/application/ports/tokenService.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';
import type { JwtConfig } from '#modules/identity/infrastructure/config/jwtConfig.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class JwtTokenService implements TokenService {
    private readonly config: JwtConfig;

    constructor(config: JwtConfig) {
        this.config = config;
    }

    generateAccessToken(payload: AccessTokenPayload): Promise<AccessTokenResult> {
        return Promise.resolve().then(() => {
            const accessToken = jwt.sign(
                {
                    role: payload.role,
                    tokenUse: 'access',
                },
                this.config.secret,
                {
                    algorithm: 'HS256',
                    subject: payload.userId,
                    expiresIn: this.config.expiresInSeconds,
                    issuer: this.config.issuer,
                    audience: this.config.audience,
                },
            );

            return {
                accessToken,
                expiresInSeconds: this.config.expiresInSeconds,
            };
        });
    }

    verifyAccessToken(token: string): Promise<AccessTokenPayload> {
        return Promise.resolve().then(() => {
            try {
                const decoded = jwt.verify(token, this.config.secret, {
                    algorithms: ['HS256'],
                    issuer: this.config.issuer,
                    audience: this.config.audience,
                });

                return this.toAccessTokenPayload(decoded);
            } catch (error) {
                if (error instanceof jwt.JsonWebTokenError) {
                    throw new InvalidAccessTokenError();
                }

                throw error;
            }
        });
    }

    private toAccessTokenPayload(decoded: unknown): AccessTokenPayload {
        if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) {
            throw new InvalidAccessTokenError();
        }

        if (!('sub' in decoded) || typeof decoded.sub !== 'string' || !UUID_REGEX.test(decoded.sub)) {
            throw new InvalidAccessTokenError();
        }

        const role = Object.values(UserRole).find((value) => 'role' in decoded && value === decoded.role);

        if (role === undefined) {
            throw new InvalidAccessTokenError();
        }

        if (!('tokenUse' in decoded) || decoded.tokenUse !== 'access') {
            throw new InvalidAccessTokenError();
        }

        if (
            !('iat' in decoded) ||
            typeof decoded.iat !== 'number' ||
            !Number.isSafeInteger(decoded.iat) ||
            decoded.iat <= 0
        ) {
            throw new InvalidAccessTokenError();
        }

        if (
            !('exp' in decoded) ||
            typeof decoded.exp !== 'number' ||
            !Number.isSafeInteger(decoded.exp) ||
            decoded.exp <= decoded.iat
        ) {
            throw new InvalidAccessTokenError();
        }

        return {
            userId: decoded.sub,
            role,
        };
    }
}
