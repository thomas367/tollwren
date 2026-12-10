export class FreePlanPriceError extends Error {
    constructor() {
        super('Free plan must have zero price');
        this.name = 'FreePlanPriceError';
    }
}
