import type { UserRole } from '#modules/identity/domain/enums/userRole.ts';

export interface AccessTokenPayload {
    userId: string;
    role: UserRole;
}

export interface AccessTokenResult {
    accessToken: string;
    expiresInSeconds: number;
}

export interface TokenService {
    generateAccessToken(payload: AccessTokenPayload): Promise<AccessTokenResult>;
    verifyAccessToken(token: string): Promise<AccessTokenPayload>;
}
