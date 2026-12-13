export class EmailAlreadyExistsError extends Error {
    constructor() {
        super('Email address is already registered');
        this.name = 'EmailAlreadyExistsError';
    }
}
