import { describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

import { errorHandler } from '#shared/presentation/http/middlewares/errorHandler.ts';

const app = express();

app.use(express.json({ limit: '100b' }));

app.post('/test', (_req, res) => {
    res.sendStatus(200);
});

app.get('/failure', () => {
    throw new Error('Database connection failed');
});

app.use(errorHandler);

describe('Error handler', () => {
    it('returns 400 for malformed JSON', async () => {
        const response = await request(app)
            .post('/test')
            .set('Content-Type', 'application/json')
            .send('{invalid-json')
            .expect(400);

        expect(response.body).toEqual({
            error: 'Invalid JSON body',
        });
    });

    it('returns 413 for an oversized request body', async () => {
        const response = await request(app)
            .post('/test')
            .send({ name: 'a'.repeat(200) })
            .expect(413);

        expect(response.body).toEqual({
            error: 'Request body too large',
        });
    });

    it('returns a generic 500 response for unexpected errors', async () => {
        const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        try {
            const response = await request(app).get('/failure').expect(500);

            expect(response.body).toEqual({
                error: 'Internal server error',
            });

            expect(consoleSpy).toHaveBeenCalledWith('Database connection failed');
        } finally {
            consoleSpy.mockRestore();
        }
    });
});
