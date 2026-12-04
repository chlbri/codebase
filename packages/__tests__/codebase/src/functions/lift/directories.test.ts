import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { Project } from 'ts-morph';
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { cleanEmptyDirectories } from '../../../../../codebase/src/functions/lift/directories';

describe('cleanEmptyDirectories', () => {
  let original: string;
  let tmp: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-dirs-'));
    process.chdir(tmp);
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => returns 0 when the directory does not exist', () => {
    const project = new Project({ useInMemoryFileSystem: true });
    const counter = { directories: [] as string[] };

    expect(
      cleanEmptyDirectories(join(tmp, 'missing'), project, [], tmp, counter),
    ).toBe(0);
  });

  test('#02 => returns 0 when the path is a file', () => {
    writeFileSync(join(tmp, 'file.ts'), '');
    const project = new Project({ useInMemoryFileSystem: true });
    const counter = { directories: [] as string[] };

    expect(
      cleanEmptyDirectories(join(tmp, 'file.ts'), project, [], tmp, counter),
    ).toBe(0);
  });

  test('#03 => deletes an empty directory and its re-exports', () => {
    const source = join(tmp, 'index.ts');
    const dir = join(tmp, '.bemedev/empty');
    mkdirSync(dir, { recursive: true });

    const project = new Project({ useInMemoryFileSystem: true });
    const exporting = project.createSourceFile(
      source,
      `export * from './.bemedev/empty';\nexport { local };`,
      { overwrite: true },
    );

    const counter = { directories: [] as string[] };
    const entries = [['entry', { relativePath: 'index.ts' }]] as [string, any][];

    expect(cleanEmptyDirectories(dir, project, entries, tmp, counter)).toBe(1);

    expect(existsSync(dir)).toBe(false);
    expect(exporting.getFullText()).not.toContain('.bemedev/empty');
    expect(exporting.getFullText()).toContain('export { local };');
    expect(counter.directories).toEqual(['.bemedev/empty']);
  });

  test('#04 => keeps a non empty directory', () => {
    const dir = join(tmp, '.bemedev');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'file.ts'), '');

    const project = new Project({ useInMemoryFileSystem: true });
    const counter = { directories: [] as string[] };

    expect(cleanEmptyDirectories(dir, project, [], tmp, counter)).toBe(0);
    expect(existsSync(dir)).toBe(true);
  });

  test('#05 => recursively deletes nested empty directories', () => {
    const parent = join(tmp, '.bemedev');
    const child = join(parent, 'nested');
    mkdirSync(child, { recursive: true });

    const project = new Project({ useInMemoryFileSystem: true });
    const counter = { directories: [] as string[] };

    expect(cleanEmptyDirectories(parent, project, [], tmp, counter)).toBe(2);
    expect(existsSync(parent)).toBe(false);
    expect(counter.directories.sort()).toEqual(['.bemedev', '.bemedev/nested']);
  });
});
