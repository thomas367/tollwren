import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    if (error instanceof Error && 'type' in error) {
        if (error.type === 'entity.parse.failed') {
            res.status(400).json({ error: 'Invalid JSON body' });
            return;
        }

        if (error.type === 'entity.too.large') {
            res.status(413).json({ error: 'Request body too large' });
            return;
        }
    }

    console.error(error instanceof Error ? error.message : 'Unexpected error');

    res.status(500).json({
        error: 'Internal server error',
    });
};
