import type { AccessTokenPayload } from '#modules/identity/application/ports/tokenService.ts';

declare module 'express-serve-static-core' {
    interface Request {
        auth?: AccessTokenPayload;
    }
}
