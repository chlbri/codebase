import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { softInit } from '../../../../codebase/src/functions/softInit';

vi.mock('edit-json-file', () => ({
  default: vi.fn(() => ({
    get: () => [],
    set: vi.fn(),
    save: () => {
      throw new Error('boom');
    },
  })),
}));

const analysis = {
  types: { relativePath: 'types.ts', imports: [], text: 'export type A = string;' },
} as any;

const options = {
  root: '.bemedev',
  json: '.bemedev.json',
  path: '#bemedev/*',
  bin: 'test-bin',
};

describe('softInit save failure', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-soft-init-save-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => returns false when the configuration cannot be saved', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeFileSync(join(tmp, '.bemedev.json'), '{}');
    mkdirSync(join(tmp, '.bemedev'));
    writeFileSync(
      join(tmp, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: { paths: { '#bemedev/*': ['./.bemedev/*'] } },
      }),
    );

    expect(softInit(analysis, options)).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });
});
