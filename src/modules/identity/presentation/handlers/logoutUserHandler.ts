import type { RequestHandler } from 'express';

import type { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import {
    type LogoutUserRequestDto,
    parseLogoutUserRequest,
} from '#modules/identity/presentation/dtos/logoutUserDto.ts';

export function createLogoutUserHandler(logoutUser: Pick<LogoutUser, 'execute'>): RequestHandler {
    return async (req, res, next) => {
        let input: LogoutUserRequestDto;

        try {
            input = parseLogoutUserRequest(req.body);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request body' });
            return;
        }

        try {
            await logoutUser.execute(input);
            res.set('Cache-Control', 'no-store');

            res.status(204).end();
        } catch (error) {
            next(error);
        }
    };
}
