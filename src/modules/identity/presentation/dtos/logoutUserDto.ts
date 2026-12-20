export interface LogoutUserRequestDto {
    refreshToken: string;
}

export function parseLogoutUserRequest(body: unknown): LogoutUserRequestDto {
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
