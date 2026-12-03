import type { Plan, PlanCode } from '#/modules/catalog/domain/entities/plan.ts';

export interface PlanRepository {
    findById(id: string): Promise<Plan | null>;
    findByCode(code: PlanCode): Promise<Plan | null>;
    save(plan: Plan): Promise<void>;
}
