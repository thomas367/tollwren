import { describe, expect, it } from '@jest/globals';

import { MAX_PLAN_NAME_LENGTH, Plan } from '#modules/catalog/domain/entities/plan.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';

describe('Plan', () => {
    it('should create a valid plan', () => {
        const plan = new Plan({
            id: 'plan-1',
            code: PlanCode.PRO,
            name: 'Pro',
            isActive: true,
        });

        expect(plan.id).toBe('plan-1');
        expect(plan.code).toBe(PlanCode.PRO);
        expect(plan.name).toBe('Pro');
        expect(plan.isActive).toBe(true);
    });

    it('should throw an error for empty plan id', () => {
        expect(() => {
            new Plan({
                id: '',
                code: PlanCode.PRO,
                name: 'Pro',
                isActive: true,
            });
        }).toThrow('Plan id cannot be empty');
    });

    it('should throw an error with whitespace-only plan id', () => {
        expect(() => {
            new Plan({
                id: '   ',
                code: PlanCode.PRO,
                name: 'Pro',
                isActive: true,
            });
        }).toThrow('Plan id cannot be empty');
    });

    it('should throw an error for empty plan name', () => {
        expect(() => {
            new Plan({
                id: 'plan-1',
                code: PlanCode.PRO,
                name: '',
                isActive: true,
            });
        }).toThrow('Plan name cannot be empty');
    });

    it('should throw an error with whitespace-only plan name', () => {
        expect(() => {
            new Plan({
                id: 'plan-1',
                code: PlanCode.PRO,
                name: '   ',
                isActive: true,
            });
        }).toThrow('Plan name cannot be empty');
    });

    it('should throw an error for invalid plan code', () => {
        expect(() => {
            new Plan({
                id: 'plan-1',
                code: 'INVALID' as PlanCode,
                name: 'Pro',
                isActive: true,
            });
        }).toThrow('Invalid plan code');
    });

    it('should deactivate a plan', () => {
        const plan = new Plan({
            id: 'plan-1',
            code: PlanCode.PRO,
            name: 'Pro',
            isActive: true,
        });

        plan.deactivate();
        expect(plan.isActive).toBe(false);
    });

    it('should activate a plan', () => {
        const plan = new Plan({
            id: 'plan-1',
            code: PlanCode.PRO,
            name: 'Pro',
            isActive: false,
        });

        plan.activate();
        expect(plan.isActive).toBe(true);
    });

    it('same the same when deactivating an already inactive plan', () => {
        const plan = new Plan({
            id: 'plan-1',
            code: PlanCode.PRO,
            name: 'Pro',
            isActive: false,
        });

        plan.deactivate();
        expect(plan.isActive).toBe(false);
    });

    it('same the same when activating an already active plan', () => {
        const plan = new Plan({
            id: 'plan-1',
            code: PlanCode.PRO,
            name: 'Pro',
            isActive: true,
        });

        plan.activate();
        expect(plan.isActive).toBe(true);
    });

    it('should accept a plan name with the maximum allowed length', () => {
        const name = 'a'.repeat(MAX_PLAN_NAME_LENGTH);

        const plan = new Plan({
            id: 'plan-1',
            code: PlanCode.PRO,
            name,
            isActive: true,
        });

        expect(plan.name).toBe(name);
    });

    it('should reject a plan name exceeding the maximum allowed length', () => {
        expect(
            () =>
                new Plan({
                    id: 'plan-1',
                    code: PlanCode.PRO,
                    name: 'a'.repeat(MAX_PLAN_NAME_LENGTH + 1),
                    isActive: true,
                }),
        ).toThrow(`Plan name cannot exceed ${MAX_PLAN_NAME_LENGTH} characters`);
    });

    it('should reject a plan name containing null characters', () => {
        expect(
            () =>
                new Plan({
                    id: 'plan-1',
                    code: PlanCode.PRO,
                    name: 'Pro\u0000Plan',
                    isActive: true,
                }),
        ).toThrow('Plan name cannot contain null characters');
    });
});
