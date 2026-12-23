export class LoginRateLimitExceededError extends Error {
    readonly retryAfterSeconds: number;

    constructor(retryAfterSeconds: number) {
        super('Too many login attempts');

        this.name = 'LoginRateLimitExceededError';
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
