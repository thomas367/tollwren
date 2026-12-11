import { afterAll, afterEach, beforeAll, beforeEach, describe, it } from '@jest/globals';

/**
 * TODO: Technical debt: Implement integration tests for PostgresPlanRepository.
 *
 * Find a way for these tests to run in a test database using a .env.test file!!!
 *
 */
describe('PostgresPlanRepository', () => {
    beforeAll(() => {
        // 	Create one Pool, check that SELECT current_database() returns tollwren_test, then inject the pool into PostgresPlanRepository.
    });

    beforeEach(() => {
        // 	Generate a fresh plan ID with randomUUID() from node:crypto.
    });

    afterEach(() => {
        // 	Delete the fixture by its ID using a parameterized query. Only run cleanup once the database check has passed.
    });

    afterAll(() => {
        // 	Close the pool with await pool.end().
    });

    it.skip('findById returns the saved inactive plan', async () => {
        // Save an inactive plan and look it up by ID.
        // Assert that its ID, code, and name match and that isActive is false.
    });

    it.skip('findByCode returns the saved plan', async () => {
        // Save a plan, look it up by code, and assert that the returned ID matches.
    });

    it.skip('findById returns null for an unused UUID', async () => {
        // Look up the fresh fixture ID before saving anything and expect null.
    });

    it.skip('findByCode returns null for an absent plan code', async () => {
        // Look up a valid PlanCode that is absent from the test database and expect null.
    });

    it.skip('saving a deactivated plan updates its status and preserves its code and name', async () => {
        // Save an active plan, call deactivate(), then save it again.
        // Reload it by the same ID and assert isActive is false with the original code and name.
    });

    it.skip('saving a second plan with the same code rejects and preserves the first plan', async () => {
        // Generate and track a second UUID. Give both plans the same code.
        // Save the first plan and expect the second save to reject with PostgreSQL error code '23505'.
        // Look up the code and assert that it still returns the first plan's ID.
    });
});
