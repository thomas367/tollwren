import type { Express } from 'express';
import express from 'express';
import type { Pool } from 'pg';
import swaggerUi from 'swagger-ui-express';

import { openapi } from '#docs/openapi.ts';
import { createCatalogModule } from '#modules/catalog/createCatalogModule.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';
import { createIdentityModule } from '#modules/identity/createIdentityModule.ts';
import { createIdentityRouter } from '#modules/identity/presentation/routes/identityRouter.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

export async function createApp(pool: Pool): Promise<Express> {
    const app = express();
    const catalog = createCatalogModule(pool);
    const identity = await createIdentityModule(pool);

    app.use(express.json());
    app.use(createCatalogRouter(catalog));
    app.use(createIdentityRouter(identity));

    app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
    app.get('/health', (_req, res) => {
        res.status(200).json({ status: 'ok' });
    });

    app.use(errorHandler);

    return app;
}
