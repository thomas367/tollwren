import express from 'express';
import { createCatalogRouter } from '#modules/catalog/presentation/routes/catalogRouter.ts';
import { createCatalogModule } from '#modules/catalog/createCatalogModule.ts';
import { pool } from '#shared/infrastructure/database/pool.ts';

export const app = express();
const catalog = createCatalogModule(pool);

app.use(express.json());
app.use(createCatalogRouter(catalog.createPlan));

app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});
