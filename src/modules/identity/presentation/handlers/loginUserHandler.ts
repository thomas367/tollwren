import type { RequestHandler } from 'express';

import type { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import { InvalidCredentialsError } from '#modules/identity/domain/errors/invalidCredentialsError.ts';
import { LoginRateLimitExceededError } from '#modules/identity/domain/errors/loginRateLimitExceededError.ts';
import {
    type LoginUserRequestDto,
    parseLoginUserRequest,
    toLoginUserResponse,
} from '#modules/identity/presentation/dtos/loginUserDto.ts';

export function createLoginUserHandler(loginUser: Pick<LoginUser, 'execute'>): RequestHandler {
    return async (req, res, next) => {
        let input: LoginUserRequestDto;

        try {
            input = parseLoginUserRequest(req.body);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request body' });
            return;
        }

        try {
            const loginRes = await loginUser.execute(input);
            res.set('Cache-Control', 'no-store');

            res.status(200).json(toLoginUserResponse(loginRes));
        } catch (error) {
            if (error instanceof InvalidCredentialsError) {
                res.status(401).json({ error: error.message });
                return;
            }

            if (error instanceof LoginRateLimitExceededError) {
                res.set('Retry-After', String(error.retryAfterSeconds));
                res.set('Cache-Control', 'no-store');
                res.status(429).json({ error: error.message });
                return;
            }

            next(error);
        }
    };
}
