import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { init } from '../../../../codebase/src/functions/init';
import { createTypesStructure } from '../../../../codebase/src/helpers';

vi.mock('../../../../codebase/src/helpers', async importOriginal => {
  const actual =
    await importOriginal<typeof import('../../../../codebase/src/helpers')>();
  return { ...actual, createTypesStructure: vi.fn(actual.createTypesStructure) };
});

const actualCreateTypesStructure = (
  await vi.importActual<typeof import('../../../../codebase/src/helpers')>(
    '../../../../codebase/src/helpers',
  )
).createTypesStructure;

const analysis = {
  types: { relativePath: 'types.ts', imports: [], text: 'export type A = string;' },
  constants: {
    relativePath: 'constants.ts',
    imports: [],
    text: 'export const A = 1;',
  },
} as any;

const options = { root: '.bemedev', json: '.bemedev.json' };

describe('init', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createTypesStructure).mockImplementation(actualCreateTypesStructure);
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-init-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => creates the folder, the types structure, the tsconfig path and the config', () => {
    writeFileSync(
      join(tmp, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: {} }),
    );

    expect(init(analysis, options)).toBe(true);

    expect(existsSync(join(tmp, '.bemedev/types.ts'))).toBe(true);
    expect(existsSync(join(tmp, '.bemedev/constants.ts'))).toBe(true);

    const tsconfig = JSON.parse(readFileSync(join(tmp, 'tsconfig.json'), 'utf8'));
    expect(tsconfig.compilerOptions.paths['#bemedev/*']).toEqual(['./.bemedev/*']);

    const config = JSON.parse(readFileSync(join(tmp, '.bemedev.json'), 'utf8'));
    expect(config.path).toBe('.bemedev');
    expect(config.files.sort()).toEqual(['constants', 'types']);
  });

  test('#02 => returns true when the configuration already exists', () => {
    writeFileSync(join(tmp, '.bemedev.json'), '{}');

    expect(init(analysis, options)).toBe(true);
    expect(existsSync(join(tmp, '.bemedev'))).toBe(false);
  });

  test('#03 => still succeeds without a tsconfig file', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(init(analysis, options)).toBe(true);
    expect(warn).toHaveBeenCalled();

    warn.mockRestore();
  });

  test('#04 => returns false when the folder cannot be created', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeFileSync(join(tmp, '.bemedev'), '');

    expect(init(analysis, options)).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#05 => returns false when the types structure fails', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(createTypesStructure).mockImplementation(() => {
      throw new Error('boom');
    });

    expect(init(analysis, options)).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#06 => returns false when the tsconfig is invalid', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeFileSync(join(tmp, 'tsconfig.json'), '{ invalid');

    expect(init(analysis, options)).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#07 => returns false when the config file cannot be written', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeFileSync(join(tmp, 'blocked'), '');

    expect(init(analysis, { root: '.bemedev', json: 'blocked/out.json' })).toBe(
      false,
    );
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#08 => creates the folder inside src when it exists', () => {
    mkdirSync(join(tmp, 'src'));
    writeFileSync(
      join(tmp, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: {} }),
    );

    expect(init(analysis, options)).toBe(true);
    expect(existsSync(join(tmp, 'src/.bemedev/types.ts'))).toBe(true);

    const tsconfig = JSON.parse(readFileSync(join(tmp, 'tsconfig.json'), 'utf8'));
    expect(tsconfig.compilerOptions.paths['#bemedev/*']).toEqual([
      './src/.bemedev/*',
    ]);
  });

  test('#09 => initializes compilerOptions and paths when they are missing', () => {
    writeFileSync(join(tmp, 'tsconfig.json'), '{}');

    expect(init(analysis, options)).toBe(true);

    const tsconfig = JSON.parse(readFileSync(join(tmp, 'tsconfig.json'), 'utf8'));
    expect(tsconfig.compilerOptions.paths['#bemedev/*']).toEqual(['./.bemedev/*']);
  });

  test('#10 => keeps existing paths', () => {
    writeFileSync(
      join(tmp, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { paths: { '#other/*': ['./other/*'] } } }),
    );

    expect(init(analysis, options)).toBe(true);

    const tsconfig = JSON.parse(readFileSync(join(tmp, 'tsconfig.json'), 'utf8'));
    expect(tsconfig.compilerOptions.paths['#other/*']).toEqual(['./other/*']);
    expect(tsconfig.compilerOptions.paths['#bemedev/*']).toEqual(['./.bemedev/*']);
  });
});
