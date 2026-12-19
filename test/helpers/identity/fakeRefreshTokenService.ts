import { createHash } from 'node:crypto';

import type { RefreshTokenService } from '#modules/identity/application/ports/refreshTokenService.ts';

export class FakeRefreshTokenService implements RefreshTokenService {
    private counter = 0;

    generate(): string {
        this.counter++;

        return `fake-refresh-token-${this.counter}`;
    }

    hash(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }
}
