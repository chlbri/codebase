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

import { remove } from '../../../../codebase/src/functions/remove';

const entry = (
  key: string,
  imports: string[] = [],
  extra: Record<string, unknown> = {},
) => [
  key,
  {
    relativePath: `${key}.ts`,
    imports: imports.map(moduleSpecifier => ({
      moduleSpecifier,
      kind: 'named',
      namedImports: ['value'],
    })),
    text: '',
    ...extra,
  },
];

const analysis = Object.fromEntries([
  entry('a', ['./b']),
  entry('b'),
  entry('c', ['./b']),
  entry('d'),
  entry('e', ['./d']),
]) as any;

const KEYS = ['a', 'b', 'c', 'd', 'e'];

describe('remove', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-remove-'));
    process.chdir(tmp);
    writeFileSync(
      join(tmp, '.project.json'),
      JSON.stringify({ version: '1.0.0', path: 'generated', files: KEYS }),
    );
    mkdirSync(join(tmp, 'generated'));
    for (const key of KEYS) {
      writeFileSync(join(tmp, `generated/${key}.ts`), '');
    }
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => warns when no path is provided', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(remove(analysis, '.project.json')).toBeUndefined();
    expect(warn).toHaveBeenCalledWith('No files specified for removal.');

    warn.mockRestore();
  });

  test('#02 => deletes a file that is not imported', () => {
    expect(remove(analysis, '.project.json', 'a')).toBe(true);

    expect(existsSync(join(tmp, 'generated/a.ts'))).toBe(false);

    const config = JSON.parse(readFileSync(join(tmp, '.project.json'), 'utf8'));
    expect(config.files).not.toContain('a');
  });

  test('#03 => keeps a single file imported by other files', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(remove(analysis, '.project.json', 'b')).toBeUndefined();

    expect(existsSync(join(tmp, 'generated/b.ts'))).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('1 file cannot'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('imported by'));

    warn.mockRestore();
  });

  test('#04 => reports many files that cannot be deleted', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(remove(analysis, '.project.json', 'b', 'd')).toBeUndefined();

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('2 files cannot'));

    warn.mockRestore();
  });

  test('#05 => warns when no file can be deleted', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(remove(analysis, '.project.json', 'unknown')).toBeUndefined();
    expect(warn).toHaveBeenCalledWith('❌ No files can be deleted.');

    warn.mockRestore();
  });

  test('#06 => continues when a file is already missing on disk', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    rmSync(join(tmp, 'generated/a.ts'));

    expect(remove(analysis, '.project.json', 'a')).toBe(true);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });

  test('#07 => returns false when the configuration is invalid', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(remove(analysis, 'missing.json', 'a')).toBe(false);
    expect(error).toHaveBeenCalled();

    error.mockRestore();
  });
});
