import type { PasswordHasher } from '#modules/identity/application/ports/passwordHasher.ts';

export class FakePasswordHasher implements PasswordHasher {
    async hash(password: string): Promise<string> {
        return `hashed:${password}`;
    }

    async verify(password: string, passwordHash: string): Promise<boolean> {
        const hash = await this.hash(password);
        return hash === passwordHash;
    }
}
