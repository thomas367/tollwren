import { createApp } from '#app.ts';
import { pool } from '#shared/infrastructure/database/pool.ts';

const PORT = Number(process.env.PORT);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
}

const app = await createApp(pool);

app.listen(PORT, () => {
    console.log(`Tollwren API running on http://localhost:${PORT}`);
});
