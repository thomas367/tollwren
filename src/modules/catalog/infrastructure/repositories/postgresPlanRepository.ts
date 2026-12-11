import type { Pool } from 'pg';

import { Plan } from '#modules/catalog/domain/entities/plan.ts';
import type { PlanCode } from '#modules/catalog/domain/enums/planCode.ts';
import { PlanCodeAlreadyExistsError } from '#modules/catalog/domain/errors/planCodeAlreadyExistsError.ts';
import type { PlanRepository } from '#modules/catalog/domain/repositories/planRepository.ts';

interface PlanRow {
    id: string;
    code: PlanCode;
    name: string;
    is_active: boolean;
}

export class PostgresPlanRepository implements PlanRepository {
    private readonly pool: Pool;

    constructor(pool: Pool) {
        this.pool = pool;
    }

    async findById(id: string): Promise<Plan | null> {
        const result = await this.pool.query<PlanRow>('SELECT * FROM plans WHERE id = $1', [id]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async findByCode(code: PlanCode): Promise<Plan | null> {
        const result = await this.pool.query<PlanRow>('SELECT * FROM plans WHERE code = $1', [code]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];

        return row === undefined ? null : this.toDomain(row);
    }

    async save(plan: Plan): Promise<void> {
        const query = `
                        INSERT INTO plans (id, code, name, is_active)
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT (id) DO UPDATE
                        SET is_active = EXCLUDED.is_active
                    `;

        try {
            await this.pool.query(query, [plan.id, plan.code, plan.name, plan.isActive]);
        } catch (error) {
            if (
                error instanceof Error &&
                'code' in error &&
                error.code === '23505' &&
                'constraint' in error &&
                error.constraint === 'plans_code_key'
            ) {
                throw new PlanCodeAlreadyExistsError(plan.code);
            }

            throw error;
        }
    }

    private toDomain(row: PlanRow): Plan {
        return new Plan({
            id: row.id,
            code: row.code,
            name: row.name,
            isActive: row.is_active,
        });
    }
}
