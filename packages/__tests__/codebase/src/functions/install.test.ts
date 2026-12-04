import { execSync, spawnSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

import { describe, expect, test, vi } from 'vite-plus/test';

import {
  getPackageManager,
  installDependencies,
  runScripts,
} from '../../../../codebase/src/functions/install';

vi.mock('child_process', () => ({
  execSync: vi.fn(),
  spawnSync: vi.fn(() => ({ status: 0 })),
}));

vi.mock('fs', () => ({
  existsSync: vi.fn(() => false),
  readFileSync: vi.fn(() => '{}'),
}));

const cwd = '/project';
const packageJsonPath = join(cwd, 'package.json');

const mockPackageJson = (value: unknown) => {
  vi.mocked(existsSync).mockImplementation(path => path === packageJsonPath);
  vi.mocked(readFileSync).mockImplementation(() => JSON.stringify(value) as never);
};

const resetMocks = () => {
  vi.mocked(existsSync).mockReset().mockReturnValue(false);
  vi.mocked(readFileSync).mockReset().mockReturnValue('{}');
  vi.mocked(execSync).mockReset();
  vi.mocked(spawnSync)
    .mockReset()
    .mockReturnValue({ status: 0 } as never);
};

describe('getPackageManager', () => {
  test('#01 => reads the packageManager field', () => {
    resetMocks();
    mockPackageJson({ packageManager: 'pnpm@9.0.0' });

    expect(getPackageManager(cwd)).toBe('pnpm');
  });

  test('#02 => ignores an unsupported packageManager field', () => {
    resetMocks();
    mockPackageJson({ packageManager: 'unknown@1.0.0' });

    expect(getPackageManager(cwd)).toBe('npm');
  });

  test('#03 => falls back to the lockfile', () => {
    resetMocks();
    const lockfile = join(cwd, 'yarn.lock');
    vi.mocked(existsSync).mockImplementation(path => path === lockfile);

    expect(getPackageManager(cwd)).toBe('yarn');
  });

  test('#04 => defaults to npm', () => {
    resetMocks();

    expect(getPackageManager(cwd)).toBe('npm');
  });

  test('#05 => ignores an invalid package.json', () => {
    resetMocks();
    vi.mocked(existsSync).mockImplementation(path => path === packageJsonPath);
    vi.mocked(readFileSync).mockImplementation(() => '{ invalid' as never);

    expect(getPackageManager(cwd)).toBe('npm');
  });
});

describe('installDependencies', () => {
  test('#01 => does nothing without dependencies', () => {
    resetMocks();

    expect(installDependencies([], cwd)).toBe(true);
    expect(spawnSync).not.toHaveBeenCalled();
  });

  test('#02 => adds unique dependencies with the detected manager', () => {
    resetMocks();
    mockPackageJson({ packageManager: 'bun@1.0.0' });

    expect(installDependencies(['a', 'a', 'b'], cwd)).toBe(true);
    expect(spawnSync).toHaveBeenCalledWith('bun', ['add', 'a', 'b'], {
      cwd,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  });

  test('#03 => returns false when the installation fails', () => {
    resetMocks();
    vi.mocked(spawnSync).mockReturnValue({ status: 1 } as never);

    expect(installDependencies(['a'], cwd)).toBe(false);
  });
});

describe('runScripts', () => {
  test('#01 => does nothing without scripts', () => {
    resetMocks();

    expect(runScripts([], cwd)).toBe(true);
    expect(execSync).not.toHaveBeenCalled();
    expect(spawnSync).not.toHaveBeenCalled();
  });

  test('#02 => runs package.json scripts with the package manager', () => {
    resetMocks();
    mockPackageJson({
      packageManager: 'pnpm@9.0.0',
      scripts: { prepare: 'echo prepare' },
    });

    expect(runScripts(['prepare'], cwd)).toBe(true);
    expect(spawnSync).toHaveBeenCalledWith('pnpm', ['run', 'prepare'], {
      cwd,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  });

  test('#03 => runs unknown scripts as shell commands', () => {
    resetMocks();

    expect(runScripts(['echo ok'], cwd)).toBe(true);
    expect(execSync).toHaveBeenCalledWith('echo ok', { cwd, stdio: 'inherit' });
  });

  test('#04 => returns false when a package script fails', () => {
    resetMocks();
    mockPackageJson({ scripts: { prepare: 'echo prepare' } });
    vi.mocked(spawnSync).mockReturnValue({ status: 1 } as never);

    expect(runScripts(['prepare'], cwd)).toBe(false);
  });

  test('#05 => returns false when a shell script fails', () => {
    resetMocks();
    vi.mocked(execSync).mockImplementation(() => {
      throw new Error('failed');
    });

    expect(runScripts(['echo fail'], cwd)).toBe(false);
  });
});
