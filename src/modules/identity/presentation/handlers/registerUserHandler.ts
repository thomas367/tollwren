import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { EmailAlreadyExistsError } from '#modules/identity/domain/errors/emailAlreadyExistsError.ts';
import { InvalidEmailError } from '#modules/identity/domain/errors/invalidEmailError.ts';
import { InvalidPasswordError } from '#modules/identity/domain/errors/invalidPasswordError.ts';
import {
    parseRegisterUserRequest,
    toRegisterUserResponse,
} from '#modules/identity/presentation/dtos/registerUserDto.ts';

export function registerUserHandler(registerUser: Pick<RegisterUser, 'execute'>): RequestHandler {
    return async (req, res, next) => {
        let input: ReturnType<typeof parseRegisterUserRequest>;

        try {
            input = parseRegisterUserRequest(req.body);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request body' });
            return;
        }

        try {
            const user = await registerUser.execute({ id: randomUUID(), ...input });

            return res.status(201).json(toRegisterUserResponse(user));
        } catch (error) {
            if (error instanceof InvalidEmailError || error instanceof InvalidPasswordError) {
                res.status(400).json({ error: error.message });
                return;
            }

            if (error instanceof EmailAlreadyExistsError) {
                res.status(409).json({ error: error.message });
                return;
            }

            next(error);
        }
    };
}
