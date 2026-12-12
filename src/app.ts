import express from 'express';
import swaggerUi from 'swagger-ui-express';

import { createCatalogModule } from '#modules/catalog/createCatalogModule.ts';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';
import { pool } from '#shared/infrastructure/database/pool.ts';
import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

import { openapi } from './docs/openapi.ts';

export const app = express();
const catalog = createCatalogModule(pool);

app.use(express.json());
app.use(createCatalogRouter(catalog));

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.use(errorHandler);
