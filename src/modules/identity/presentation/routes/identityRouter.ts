import { Router } from 'express';

import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { registerUserHandler } from '#modules/identity/presentation/handlers/registerUserHandler.ts';

interface IdentityRouterDependencies {
    registerUser: Pick<RegisterUser, 'execute'>;
}

export function createIdentityRouter({ registerUser }: IdentityRouterDependencies): Router {
    const router = Router();

    router.post('/auth/register', registerUserHandler(registerUser));

    return router;
}
