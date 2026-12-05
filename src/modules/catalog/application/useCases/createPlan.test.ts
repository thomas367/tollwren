import { describe, expect, it } from '@jest/globals';
import type { Plan } from '#modules/catalog/domain/entities/plan.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';
import { CreatePlan } from '#modules/catalog/application/useCases/createPlan.ts';

class InMemoryPlanRepository implements PlanRepository {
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

describe('CreatePlan', () => {
    it('should create a valid new plan successfully', async () => {
        const planRepository = new InMemoryPlanRepository();
        const createPlanUseCase = new CreatePlan(planRepository);

        const input = {
            id: 'plan-1',
            code: PlanCode.PRO,
            name: 'Pro Plan',
        };

        const createdPlan = await createPlanUseCase.execute(input);

        expect(createdPlan.id).toBe(input.id);
        expect(createdPlan.code).toBe(input.code);
        expect(createdPlan.name).toBe(input.name);
        expect(createdPlan.isActive).toBe(true);
    });

    it('should save the new plan in the repository', async () => {
        const planRepository = new InMemoryPlanRepository();
        const createPlanUseCase = new CreatePlan(planRepository);

        const input = {
            id: 'plan-2',
            code: PlanCode.FREE,
            name: 'Free Plan',
        };

        await createPlanUseCase.execute(input);

        const savedPlan = await planRepository.findById(input.id);
        expect(savedPlan).not.toBeNull();
        expect(savedPlan?.id).toBe(input.id);
        expect(savedPlan?.code).toBe(input.code);
        expect(savedPlan?.name).toBe(input.name);
    });

    it('should throw an error if a plan with the same code already exists', async () => {
        const planRepository = new InMemoryPlanRepository();
        const createPlanUseCase = new CreatePlan(planRepository);

        const input1 = {
            id: 'plan-3',
            code: PlanCode.PRO,
            name: 'Pro Plan',
        };

        await createPlanUseCase.execute(input1);

        const input2 = {
            id: 'plan-4',
            code: PlanCode.PRO,
            name: 'Another Pro Plan',
        };

        await expect(createPlanUseCase.execute(input2)).rejects.toThrow();
    });

    it('should attempt duplicate plan creation and handle the error', async () => {
        const planRepository = new InMemoryPlanRepository();
        const createPlanUseCase = new CreatePlan(planRepository);

        const input = {
            id: 'plan-5',
            code: PlanCode.ENTERPRISE,
            name: 'Enterprise Plan',
        };

        await createPlanUseCase.execute(input);

        const duplicateInput = {
            id: 'plan-6',
            code: PlanCode.ENTERPRISE,
            name: 'Duplicate Enterprise Plan',
        };

        await expect(createPlanUseCase.execute(duplicateInput)).rejects.toThrow(
            `A plan with code ${duplicateInput.code} already exists`,
        );

        const existingPlan = await planRepository.findById(input.id);

        expect(existingPlan?.id).toBe(input.id);
        expect(existingPlan?.code).toBe(input.code);
        expect(existingPlan?.name).toBe(input.name);
        expect(existingPlan?.isActive).toBe(true);

        expect(await planRepository.findById(duplicateInput.id)).toBeNull();
    });

    it('should not save a plan with invalid name (empty string) and throw an error', async () => {
        const planRepository = new InMemoryPlanRepository();
        const createPlanUseCase = new CreatePlan(planRepository);

        const input = {
            id: 'plan-7',
            code: PlanCode.PRO,
            name: '',
        };

        await expect(createPlanUseCase.execute(input)).rejects.toThrow('Plan name cannot be empty');

        expect(await planRepository.findById(input.id)).toBeNull();
    });
});
