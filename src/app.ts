import type { Express } from 'express';
import express from 'express';
import type { Pool } from 'pg';
import swaggerUi from 'swagger-ui-express';

import { openapi } from '#docs/openapi.ts';
import { createCatalogModule } from '#modules/catalog/createCatalogModule.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';
import { createIdentityModule } from '#modules/identity/createIdentityModule.ts';
import { UserRole } from '#modules/identity/domain/enums/userRole.ts';
import { authorize } from '#modules/identity/presentation/middlewares/authorize.ts';
import { createIdentityRouter } from '#modules/identity/presentation/routes/identityRouter.ts';
import type { RedisClient } from '#shared/infrastructure/redis/redisClient.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

export async function createApp(pool: Pool, redisClient: RedisClient): Promise<Express> {
    const app = express();
    const catalog = createCatalogModule(pool);
    const identity = await createIdentityModule(pool, redisClient);

    app.use(express.json());
    app.use(
        createCatalogRouter({
            ...catalog,
            authenticate: identity.authenticate,
            authorizeAdmin: authorize(UserRole.ADMIN),
        }),
    );
    app.use(createIdentityRouter(identity));

    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
    app.get('/health', (_req, res) => {
        res.status(200).json({ status: 'ok' });
    });

    app.use(errorHandler);

    return app;
}
