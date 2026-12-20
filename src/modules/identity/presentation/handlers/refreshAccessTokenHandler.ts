import type { RequestHandler } from 'express';

import type { RefreshAccessToken } from '#modules/identity/application/useCases/refreshAccessToken.ts';
import { InvalidRefreshTokenError } from '#modules/identity/domain/errors/invalidRefreshTokenError.ts';
import {
    parseRefreshAccessTokenRequest,
    type RefreshAccessTokenRequestDto,
    toRefreshAccessTokenResponse,
} from '#modules/identity/presentation/dtos/refreshAccessTokenDto.ts';

export function createRefreshAccessTokenHandler(
    refreshAccessToken: Pick<RefreshAccessToken, 'execute'>,
): RequestHandler {
    return async (req, res, next) => {
        let input: RefreshAccessTokenRequestDto;

        try {
            input = parseRefreshAccessTokenRequest(req.body);
        } catch (error) {
            res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request body' });
            return;
        }

        try {
            const result = await refreshAccessToken.execute(input);
            res.set('Cache-Control', 'no-store');

            res.status(200).json(toRefreshAccessTokenResponse(result));
        } catch (error) {
            if (error instanceof InvalidRefreshTokenError) {
                res.status(401).json({ error: error.message });
                return;
            }

            next(error);
        }
    };
}
