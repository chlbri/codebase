import { chdir } from 'node:process';

// Ensure the package uses its own directory as the working directory, even
// when Vitest runs it as a project from the monorepo root.
chdir(import.meta.dirname);
