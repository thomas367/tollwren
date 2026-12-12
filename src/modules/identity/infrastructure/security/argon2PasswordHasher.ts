import * as argon2 from 'argon2';

import type { PasswordHasher } from '#modules/identity/application/ports/passwordHasher.ts';

export class Argon2PasswordHasher implements PasswordHasher {
    async hash(password: string): Promise<string> {
        const hash = await argon2.hash(password, {
            type: argon2.argon2id,
        });

        return hash;
    }

    async verify(password: string, passwordHash: string): Promise<boolean> {
        return argon2.verify(passwordHash, password);
    }
}
