import type { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';

export class PlanCodeAlreadyExistsError extends Error {
    constructor(code: PlanCode) {
        super(`A plan with code ${code} already exists`);
        this.name = 'PlanCodeAlreadyExistsError';
    }
}
