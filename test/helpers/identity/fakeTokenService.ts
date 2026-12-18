import type {
    AccessTokenPayload,
    AccessTokenResult,
    TokenService,
} from '#modules/identity/application/ports/tokenService.ts';
import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';

export class FakeTokenService implements TokenService {
    private readonly tokens = new Map<string, AccessTokenPayload>();

    async generateAccessToken(payload: AccessTokenPayload): Promise<AccessTokenResult> {
        const accessToken = `fake-token-${this.tokens.size + 1}`;

        this.tokens.set(accessToken, payload);

        return {
            accessToken,
            expiresInSeconds: 900,
        };
    }

    async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
        const payload = this.tokens.get(token);

        if (!payload) {
            throw new InvalidAccessTokenError();
        }

        return payload;
    }
}
