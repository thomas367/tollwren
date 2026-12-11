import { Plan } from '#modules/catalog/domain/entities/plan.ts';
import type { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { PlanCodeAlreadyExistsError } from '#modules/catalog/domain/errors/planCodeAlreadyExistsError.ts';
import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';

export interface CreatePlanInput {
    id: string;
    code: PlanCode;
    name: string;
}

export class CreatePlan {
    private readonly planRepository: PlanRepository;

    constructor(planRepository: PlanRepository) {
        this.planRepository = planRepository;
    }

    async execute(input: CreatePlanInput): Promise<Plan> {
        const existingPlan = await this.planRepository.findByCode(input.code);
        if (existingPlan) {
            throw new PlanCodeAlreadyExistsError(input.code);
        }

        const newPlan = new Plan({
            id: input.id,
            code: input.code,
            name: input.name,
            isActive: true,
        });

        await this.planRepository.save(newPlan);

        return newPlan;
    }
}
