// Drizzle queries are lazy thenables. Even void can hide a write that never ran.
export const floatingPromises = {
    checkThenables: true,
    ignoreVoid: false,
};
