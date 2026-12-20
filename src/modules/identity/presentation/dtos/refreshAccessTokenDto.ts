import type { RefreshAccessTokenResult } from '#modules/identity/application/useCases/refreshAccessToken.ts';

export interface RefreshAccessTokenRequestDto {
    refreshToken: string;
}

export interface RefreshAccessTokenResponseDto {
    accessToken: string;
    tokenType: 'Bearer';
    expiresInSeconds: number;
    refreshToken: string;
}

export function parseRefreshAccessTokenRequest(body: unknown): RefreshAccessTokenRequestDto {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new Error('Request body must be an object');
    }

    if (!('refreshToken' in body) || typeof body.refreshToken !== 'string') {
        throw new Error('Refresh token must be a string');
    }

    if (body.refreshToken.trim().length === 0) {
        throw new Error('Refresh token cannot be blank');
    }

    if (body.refreshToken.includes('\u0000')) {
        throw new Error('Refresh token cannot contain null characters');
    }

    return { refreshToken: body.refreshToken };
}

export function toRefreshAccessTokenResponse(result: RefreshAccessTokenResult): RefreshAccessTokenResponseDto {
    const { accessToken, expiresInSeconds, refreshToken } = result;

    return { accessToken, tokenType: 'Bearer', expiresInSeconds, refreshToken };
}
