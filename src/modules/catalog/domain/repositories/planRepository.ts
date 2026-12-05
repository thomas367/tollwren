import type { Plan } from '#/modules/catalog/domain/entities/plan.ts';
import type { PlanCode } from '#/modules/catalog/domain/enums/planCode.ts';

export interface PlanRepository {
    findById(id: string): Promise<Plan | null>;
    findByCode(code: PlanCode): Promise<Plan | null>;
    save(plan: Plan): Promise<void>;
}
