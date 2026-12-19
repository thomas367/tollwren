export class RefreshTokenReuseError extends Error {
    constructor() {
        super('Refresh token has already been used');

        this.name = 'RefreshTokenReuseError';
    }
}
