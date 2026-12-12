export class PriceVersionConflictError extends Error {
    constructor() {
        super('Price version already exists for this pricing sequence');
        this.name = 'PriceVersionConflictError';
    }
}
