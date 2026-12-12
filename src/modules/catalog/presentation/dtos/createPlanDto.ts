import { MAX_PLAN_NAME_LENGTH, type Plan } from '#modules/catalog/domain/entities/plan.ts';
import { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';

export interface CreatePlanRequestDto {
    code: PlanCode;
    name: string;
}

export interface CreatePlanResponseDto {
    id: string;
    code: PlanCode;
    name: string;
    isActive: boolean;
}

export function parseCreatePlanRequest(body: unknown): CreatePlanRequestDto {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new Error('Request body must be an object');
    }

    if (!('name' in body) || typeof body.name !== 'string') {
        throw new Error('Plan name must be a string');
    }

    if (body.name.trim().length === 0) {
        throw new Error('Plan name cannot be blank');
    }

    if (Array.from(body.name).length > MAX_PLAN_NAME_LENGTH) {
        throw new Error(`Plan name cannot exceed ${MAX_PLAN_NAME_LENGTH} characters`);
    }

    if (body.name.includes('\u0000')) {
        throw new Error('Plan name cannot contain null characters');
    }

    const code = Object.values(PlanCode).find((value) => 'code' in body && value === body.code);
    if (code === undefined) {
        throw new Error('Invalid plan code');
    }

    return { code, name: body.name };
}

export function toCreatePlanResponse(plan: Plan): CreatePlanResponseDto {
    const { id, code, name, isActive } = plan;
    return {
        id,
        code,
        name,
        isActive,
    };
}
