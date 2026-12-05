import { migrate } from 'postgres-migrations';

const database = process.env.PGDATABASE;

if (!database) {
    throw new Error('PGDATABASE environment variable is required');
}

await migrate(
    {
        host: process.env.PGHOST,
        port: Number(process.env.PGPORT ?? 5432),
        user: process.env.PGUSER,
        password: process.env.PGPASSWORD,
        database,
        ensureDatabaseExists: true,
        defaultDatabase: 'postgres',
    },
    'database/migrations',
);
