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

import { softInit } from '../../../../codebase/src/functions/softInit';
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

const options = {
  root: '.bemedev',
  json: '.bemedev.json',
  path: '#bemedev/*',
  bin: 'test-bin',
};

const writeTsconfig = (paths: Record<string, string[]>) => {
  writeFileSync(
    join(process.cwd(), 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { paths } }),
  );
};

describe('softInit', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createTypesStructure).mockImplementation(actualCreateTypesStructure);
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-soft-init-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => returns false when the configuration is missing', () => {
    expect(softInit(analysis, options)).toBe(false);
  });

  test('#02 => recreates the types structure and keeps existing files', () => {
    writeFileSync(
      join(tmp, '.bemedev.json'),
      JSON.stringify({ version: '1.0.0', path: '.bemedev', files: ['existing'] }),
    );
    mkdirSync(join(tmp, '.bemedev'));
    writeTsconfig({ '#bemedev/*': ['./.bemedev/*'] });

    expect(softInit(analysis, options)).toBe(true);

    expect(existsSync(join(tmp, '.bemedev/types.ts'))).toBe(true);
    expect(existsSync(join(tmp, '.bemedev/constants.ts'))).toBe(true);

    const config = JSON.parse(readFileSync(join(tmp, '.bemedev.json'), 'utf8'));
    expect(config.files.sort()).toEqual(['constants', 'existing', 'types']);
  });

  test('#03 => returns false when the tsconfig is missing', () => {
    writeFileSync(join(tmp, '.bemedev.json'), '{}');
    mkdirSync(join(tmp, '.bemedev'));

    expect(softInit(analysis, options)).toBe(false);
  });

  test('#04 => returns false when the tsconfig path is wrong', () => {
    writeFileSync(join(tmp, '.bemedev.json'), '{}');
    mkdirSync(join(tmp, '.bemedev'));
    writeTsconfig({ '#bemedev/*': ['./other/*'] });

    expect(softInit(analysis, options)).toBe(false);
  });

  test('#05 => returns false when the types structure fails', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeFileSync(join(tmp, '.bemedev.json'), '{}');
    mkdirSync(join(tmp, '.bemedev'));
    writeTsconfig({ '#bemedev/*': ['./.bemedev/*'] });
    vi.mocked(createTypesStructure).mockImplementation(() => {
      throw new Error('boom');
    });

    expect(softInit(analysis, options)).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#06 => creates the folder when it is missing', () => {
    writeFileSync(
      join(tmp, '.bemedev.json'),
      JSON.stringify({ version: '1.0.0', path: '.bemedev', files: [] }),
    );
    writeTsconfig({ '#bemedev/*': ['./.bemedev/*'] });

    expect(softInit(analysis, options)).toBe(true);
    expect(existsSync(join(tmp, '.bemedev/types.ts'))).toBe(true);
  });
});
