export class PlanNotFoundError extends Error {
    constructor(planId: string) {
        super(`Plan with ID ${planId} does not exist`);
        this.name = 'PlanNotFoundError';
    }
}
