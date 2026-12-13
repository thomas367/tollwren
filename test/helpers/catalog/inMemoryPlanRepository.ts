import { Plan } from '#modules/catalog/domain/entities/plan.ts';
import type { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { PlanCodeAlreadyExistsError } from '#modules/catalog/domain/errors/planCodeAlreadyExistsError.ts';
import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';

export class InMemoryPlanRepository implements PlanRepository {
    private readonly plans = new Map<string, Plan>();

    async findById(id: string): Promise<Plan | null> {
        const plan = this.plans.get(id);

        return plan ? this.copy(plan) : null;
    }

    async findByCode(code: PlanCode): Promise<Plan | null> {
        const plan = Array.from(this.plans.values()).find((plan) => plan.code === code);

        return plan ? this.copy(plan) : null;
    }

    async save(plan: Plan): Promise<void> {
        const existing = this.plans.get(plan.id);

        if (existing) {
            this.plans.set(
                plan.id,
                new Plan({
                    id: existing.id,
                    code: existing.code,
                    name: existing.name,
                    isActive: plan.isActive,
                }),
            );

            return;
        }

        const duplicateCode = Array.from(this.plans.values()).some((existing) => existing.code === plan.code);

        if (duplicateCode) {
            throw new PlanCodeAlreadyExistsError(plan.code);
        }

        this.plans.set(plan.id, this.copy(plan));
    }

    private copy(plan: Plan): Plan {
        return new Plan({
            id: plan.id,
            code: plan.code,
            name: plan.name,
            isActive: plan.isActive,
        });
    }
}
