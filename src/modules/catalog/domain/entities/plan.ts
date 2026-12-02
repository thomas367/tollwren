export const PLAN_CODES = ['FREE', 'PRO', 'ENTERPRISE'] as const;

export type PlanCode = (typeof PLAN_CODES)[number];

export interface PlanProps {
    id: string;
    code: PlanCode;
    name: string;
    isActive: boolean;
}

export class Plan {
    private readonly _id: string;
    private readonly _code: PlanCode;
    private readonly _name: string;
    private _isActive: boolean;

    constructor(props: PlanProps) {
        if (!props.id.trim()) {
            throw new Error('Plan id cannot be empty');
        }

        const name = props.name.trim();

        if (!name) {
            throw new Error('Plan name cannot be empty');
        }

        if (!PLAN_CODES.includes(props.code)) {
            throw new Error('Invalid plan code');
        }

        this._id = props.id;
        this._code = props.code;
        this._name = name;
        this._isActive = props.isActive;
    }

    get id(): string {
        return this._id;
    }

    get code(): PlanCode {
        return this._code;
    }

    get name(): string {
        return this._name;
    }

    get isActive(): boolean {
        return this._isActive;
    }

    deactivate(): void {
        this._isActive = false;
    }

    activate(): void {
        this._isActive = true;
    }
}
