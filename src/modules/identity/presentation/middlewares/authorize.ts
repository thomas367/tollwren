import type { RequestHandler } from 'express';

import type { UserRole } from '#modules/identity/domain/enums/userRole.ts';

export function authorize(...allowedRoles: UserRole[]): RequestHandler {
    if (allowedRoles.length === 0) {
        throw new Error('At least one role must be specified');
    }

    return (req, res, next) => {
        if (!req.auth) {
            res.set('WWW-Authenticate', 'Bearer realm="tollwren"');
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        if (!allowedRoles.includes(req.auth.role)) {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }

        next();
    };
}
