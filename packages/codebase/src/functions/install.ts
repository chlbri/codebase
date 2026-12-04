import { execSync, spawnSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

/**
 * Supported package managers used to add external dependencies.
 */
export type PackageManager = 'pnpm' | 'npm' | 'yarn' | 'bun';

const PACKAGE_MANAGERS: PackageManager[] = ['pnpm', 'npm', 'yarn', 'bun'];

const LOCKFILES: [string, PackageManager][] = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lockb', 'bun'],
  ['bun.lock', 'bun'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
];

const INSTALL_COMMANDS: Record<PackageManager, string[]> = {
  pnpm: ['add'],
  npm: ['install'],
  yarn: ['add'],
  bun: ['add'],
};

const isPackageManager = (value: string): value is PackageManager => {
  return PACKAGE_MANAGERS.includes(value as PackageManager);
};

const readPackageJson = (cwd: string) => {
  const packageJsonPath = join(cwd, 'package.json');
  if (!existsSync(packageJsonPath)) return undefined;

  try {
    return JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  } catch {
    return undefined;
  }
};

/**
 * Detects the package manager used by the current project.
 * It first reads the `packageManager` field of `package.json`, then falls back
 * to the presence of a lockfile, and finally defaults to `npm`.
 *
 * @param cwd - The directory of the project to inspect.
 * @returns The detected package manager.
 */
export const getPackageManager = (cwd = process.cwd()): PackageManager => {
  const packageJson = readPackageJson(cwd);
  const declared = packageJson?.packageManager;

  if (typeof declared === 'string') {
    const name = declared.split('@')[0];
    if (isPackageManager(name)) return name;
  }

  const entry = LOCKFILES.find(([lockfile]) => existsSync(join(cwd, lockfile)));
  return entry ? entry[1] : 'npm';
};

/**
 * Adds the given external dependencies to the current project using its
 * package manager. Duplicates are ignored and nothing is executed when the
 * list is empty.
 *
 * @param dependencies - The external dependencies to add (name or name@version).
 * @param cwd - The directory of the project to update.
 * @returns `true` when all dependencies were added; `false` otherwise.
 */
export const installDependencies = (
  dependencies: string[],
  cwd = process.cwd(),
): boolean => {
  const unique = Array.from(new Set(dependencies));
  if (unique.length === 0) return true;

  const packageManager = getPackageManager(cwd);
  const args = INSTALL_COMMANDS[packageManager];

  console.log(`📦 Adding external dependencies (${packageManager}):`);
  unique.forEach(dependency => console.log(`  - ${dependency}`));

  const result = spawnSync(packageManager, [...args, ...unique], {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    console.error('❌ Failed to add external dependencies.');
    return false;
  }

  console.log('✅ External dependencies added!');
  return true;
};

/**
 * Runs the given scripts in the current project. When a script matches a key
 * of the `scripts` field in `package.json` it is run through the project's
 * package manager (`<pm> run <script>`); otherwise it is executed as a raw
 * shell command.
 *
 * @param scripts - The scripts to run.
 * @param cwd - The directory of the project.
 * @returns `true` when every script succeeded; `false` otherwise.
 */
export const runScripts = (scripts: string[], cwd = process.cwd()): boolean => {
  const unique = Array.from(new Set(scripts));
  if (unique.length === 0) return true;

  const packageManager = getPackageManager(cwd);
  const packageScripts = readPackageJson(cwd)?.scripts ?? {};
  const known = new Set(Object.keys(packageScripts));

  for (const script of unique) {
    console.log(`⚙️ Running script: ${script}`);

    if (known.has(script)) {
      const result = spawnSync(packageManager, ['run', script], {
        cwd,
        stdio: 'inherit',
        shell: process.platform === 'win32',
      });

      if (result.status !== 0) {
        console.error(`❌ Script failed: ${script}`);
        return false;
      }
    } else {
      try {
        execSync(script, { cwd, stdio: 'inherit' });
      } catch {
        console.error(`❌ Script failed: ${script}`);
        return false;
      }
    }
  }

  console.log('✅ Scripts executed!');
  return true;
};
