import { InvalidPasswordError } from '#modules/identity/domain/errors/invalidPasswordError.ts';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 32;

export function validatePassword(password: string): void {
    if (password.length < MIN_PASSWORD_LENGTH) {
        throw new InvalidPasswordError('Password must contain at least 8 characters');
    }

    if (password.length > MAX_PASSWORD_LENGTH) {
        throw new InvalidPasswordError('Password cannot exceed 32 characters');
    }

    if (/[^\x21-\x7E]/.test(password)) {
        throw new InvalidPasswordError('Password must contain only printable ASCII characters without spaces');
    }

    if (!/[a-z]/.test(password)) {
        throw new InvalidPasswordError('Password must contain at least one lowercase letter');
    }

    if (!/[A-Z]/.test(password)) {
        throw new InvalidPasswordError('Password must contain at least one uppercase letter');
    }

    if (!/[0-9]/.test(password)) {
        throw new InvalidPasswordError('Password must contain at least one digit');
    }

    if (!/[^A-Za-z0-9]/.test(password)) {
        throw new InvalidPasswordError('Password must contain at least one special character');
    }
}
