import type { RegisterUserResult } from '#modules/identity/application/useCases/registerUser.ts';
import type { UserRole } from '#modules/identity/domain/enums/userRole.ts';

export interface RegisterUserRequestDto {
    email: string;
    password: string;
}

export interface RegisterUserResponseDto {
    id: string;
    email: string;
    role: UserRole;
    isActive: boolean;
}

export function parseRegisterUserRequest(body: unknown): RegisterUserRequestDto {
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

export function toRegisterUserResponse(result: RegisterUserResult): RegisterUserResponseDto {
    const { id, email, role, isActive } = result;

    return { id, email, role, isActive };
}
