import type { Plan } from '#modules/catalog/domain/entities/plan.ts';
import type { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';

export class InMemoryPlanRepository implements PlanRepository {
    private readonly plans = new Map<string, Plan>();

    async findById(id: string): Promise<Plan | null> {
        const plan = this.plans.get(id);

        return plan || null;
    }

    async findByCode(code: PlanCode): Promise<Plan | null> {
        const plan = Array.from(this.plans.values()).find((plan) => plan.code === code);

        return plan || null;
    }

    async save(plan: Plan): Promise<void> {
        const existingPlan = await this.findById(plan.id);
        if (existingPlan) {
            throw new Error(`A plan with id ${plan.id} already exists`);
        }

        this.plans.set(plan.id, plan);
    }
}
