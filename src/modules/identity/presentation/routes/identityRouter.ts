import { Router } from 'express';

import type { LoginUser } from '#modules/identity/application/useCases/loginUser.ts';
import type { LogoutUser } from '#modules/identity/application/useCases/logoutUser.ts';
import type { RegisterUser } from '#modules/identity/application/useCases/registerUser.ts';
import { createLoginUserHandler } from '#modules/identity/presentation/handlers/loginUserHandler.ts';
import { createLogoutUserHandler } from '#modules/identity/presentation/handlers/logoutUserHandler.ts';
import { registerUserHandler } from '#modules/identity/presentation/handlers/registerUserHandler.ts';

interface IdentityRouterDependencies {
    registerUser: Pick<RegisterUser, 'execute'>;
    loginUser: Pick<LoginUser, 'execute'>;
    logoutUser: Pick<LogoutUser, 'execute'>;
}

export function createIdentityRouter({ registerUser, loginUser, logoutUser }: IdentityRouterDependencies): Router {
    const router = Router();

    router.post('/auth/register', registerUserHandler(registerUser));
    router.post('/auth/login', createLoginUserHandler(loginUser));
    router.post('/auth/logout', createLogoutUserHandler(logoutUser));

    return router;
}
