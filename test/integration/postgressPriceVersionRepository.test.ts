import { afterAll, afterEach, beforeAll, beforeEach, describe, it } from '@jest/globals';

/**
 * TODO: Technical debt: Implement integration tests for PostgresPriceVersionRepository.
 *
 * Reason same as PostgresPlanRepository!!!
 *
 */
describe('PostgresPriceVersionRepository', () => {
    beforeAll(async () => {
        // Create one Pool, check that SELECT current_database() returns tollwren_test, then inject the pool into PostgresPriceVersionRepository.
    });

    beforeEach(() => {
        // Start fresh lists of plan and price version UUIDs.
    });

    afterEach(async () => {
        // After database verification, delete tracked price versions first, then their plans.
    });

    afterAll(async () => {
        // Close the pool if it was created.
    });

    it.skip('saves a price version and retrieves it by ID', async () => {
        // Save a plan, then save an annual EUR price version with amountMinor 0.
        // Look it up by ID and verify id, planId, version, and interval.
        // Verify the returned Money has amountMinor 0 and currency EUR.
    });

    it.skip('returns null when the price version ID does not exist', async () => {
        // Call findById with an unused valid UUID and expect null.
    });

    it.skip('returns null when the requested pricing sequence has no versions', async () => {
        // Save a plan and a monthly EUR price version.
        // Request the latest annual EUR price for that same plan and expect null.
    });

    it.skip('returns the highest version and preserves earlier prices by ID', async () => {
        // Save a plan. Insert version 2 first, then version 1 for the same interval and currency.
        // Use distinct price version IDs and amounts.
        // Expect findLatestVersion to return the ID of version 2.
        // Reload version 1 by ID and verify its original amount.
    });

    // it.skip.each(['plan', 'interval', 'currency'] as const)(
    //     'ignores higher versions that differ only by %s',
    //     async (dimension) => {
    //         // Save a plan and its version 1 monthly EUR price.
    //         // Save version 2, changing only the dimension named by this case.
    //         // For 'plan', save a second plan with a different UUID and plan code.
    //         // For 'interval', use ANNUAL. For 'currency', use USD.
    //         // Query the original plan's monthly EUR sequence and expect the ID of version 1.
    //     },
    // );

    it.skip('rejects a reused ID and preserves the original price', async () => {
        // Save a plan and version 1. Attempt version 2 with the same price ID and a new amount.
        // Expect the second save to reject with PostgreSQL error code '23505'.
        // Reload the original ID and verify its version and amount.
    });

    it.skip('rejects a duplicate version within the same pricing sequence', async () => {
        // Save a plan. Use two price IDs with identical planId, interval, currency, and version.
        // Save the first price and expect the second save to reject with code '23505'.
        // Look up the second ID and expect null.
    });

    it.skip('rejects a price version that references a missing plan', async () => {
        // Build a price version with an unused plan UUID.
        // Expect save to reject with PostgreSQL error code '23503'.
        // Look up the attempted price version ID and expect null.
    });
});
