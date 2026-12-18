import type { RequestHandler } from 'express';

import type { TokenService } from '#modules/identity/application/ports/tokenService.ts';
import { InvalidAccessTokenError } from '#modules/identity/domain/errors/invalidAccessTokenError.ts';
import { extractBearerToken } from '#modules/identity/presentation/utils/extractBearerToken.ts';

export function createAuthenticateMiddleware(tokenService: Pick<TokenService, 'verifyAccessToken'>): RequestHandler {
    return async (req, res, next) => {
        try {
            const token = extractBearerToken(req.headers.authorization);
            const payload = await tokenService.verifyAccessToken(token);

            req.auth = payload;
        } catch (error) {
            if (error instanceof InvalidAccessTokenError) {
                res.set('WWW-Authenticate', 'Bearer realm="tollwren"');
                res.status(401).json({ error: error.message });
                return;
            }

            next(error);
            return;
        }

        next();
    };
}
