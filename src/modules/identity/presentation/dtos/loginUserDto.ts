import type { LoginUserResult } from '#modules/identity/application/useCases/loginUser.ts';

export interface LoginUserRequestDto {
    email: string;
    password: string;
}

export interface LoginUserResponseDto {
    accessToken: string;
    tokenType: 'Bearer';
    expiresInSeconds: number;
    refreshToken: string;
}

export function parseLoginUserRequest(body: unknown): LoginUserRequestDto {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new Error('Request body must be an object');
    }

    if (!('email' in body) || typeof body.email !== 'string') {
        throw new Error('Email must be a string');
    }

    if (body.email.trim().length === 0) {
        throw new Error('Email cannot be blank');
    }

    if (!('password' in body) || typeof body.password !== 'string') {
        throw new Error('Password must be a string');
    }

    if (body.password.trim().length === 0) {
        throw new Error('Password cannot be blank');
    }

    if (body.password.includes('\u0000')) {
        throw new Error('Password cannot contain null characters');
    }

    return { email: body.email, password: body.password };
}

export function toLoginUserResponse(result: LoginUserResult): LoginUserResponseDto {
    const { accessToken, expiresInSeconds, refreshToken } = result;

    return { accessToken, tokenType: 'Bearer', expiresInSeconds, refreshToken };
}
