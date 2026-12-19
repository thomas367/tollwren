import { createHash, randomBytes } from 'node:crypto';

import type { RefreshTokenService } from '#modules/identity/application/ports/refreshTokenService.ts';

const REFRESH_TOKEN_BYTES = 32;

export class CryptoRefreshTokenService implements RefreshTokenService {
    generate(): string {
        return randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    }

    hash(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }
}
