import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { Project } from 'ts-morph';
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { cleanEmptySourceFiles } from '../../../../../codebase/src/functions/lift/files';

const inside = (filePath: string) => filePath.includes('/.bemedev/');

describe('cleanEmptySourceFiles', () => {
  let original: string;
  let tmp: string;
  let jsonPath: string;

  beforeEach(() => {
    original = process.cwd();
    tmp = mkdtempSync(join(tmpdir(), 'codebase-files-'));
    process.chdir(tmp);
    jsonPath = '.project.json';
  });

  afterEach(() => {
    process.chdir(original);
    rmSync(tmp, { recursive: true, force: true });
  });

  test('#01 => returns 0 when there is no empty file', () => {
    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('src/.bemedev/keep.ts', 'export const a = 1;', {
      overwrite: true,
    });

    const counter = { files: [] as string[] };

    expect(
      cleanEmptySourceFiles(project, inside, '/src/.bemedev', jsonPath, counter),
    ).toBe(0);
    expect(counter.files).toEqual([]);
  });

  test('#02 => deletes empty files, removes their re-exports and updates the config', () => {
    writeFileSync(
      join(tmp, jsonPath),
      JSON.stringify({ path: '.bemedev', files: ['empty', 'keep'] }),
    );

    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('src/.bemedev/empty.ts', '', { overwrite: true });
    const exporter = project.createSourceFile(
      'src/index.ts',
      `export * from './.bemedev/empty';\nexport { local };`,
      { overwrite: true },
    );

    const counter = { files: [] as string[] };

    expect(
      cleanEmptySourceFiles(project, inside, '/src/.bemedev', jsonPath, counter),
    ).toBe(1);

    expect(counter.files).toEqual(['empty']);
    expect(
      project.getSourceFiles().some(sf => sf.getFilePath().endsWith('empty.ts')),
    ).toBe(false);
    expect(exporter.getFullText()).not.toContain('.bemedev/empty');

    const config = JSON.parse(readFileSync(join(tmp, jsonPath), 'utf8'));
    expect(config.files).toEqual(['keep']);
  });

  test('#03 => does not fail when the config has no files field', () => {
    writeFileSync(join(tmp, jsonPath), JSON.stringify({ path: '.bemedev' }));

    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('src/.bemedev/empty.ts', '', { overwrite: true });

    const counter = { files: [] as string[] };

    expect(
      cleanEmptySourceFiles(project, inside, '/src/.bemedev', jsonPath, counter),
    ).toBe(1);
    expect(existsSync(join(tmp, jsonPath))).toBe(true);
  });

  test('#04 => behaves when the config file does not exist', () => {
    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('src/.bemedev/empty.ts', '', { overwrite: true });

    const counter = { files: [] as string[] };

    expect(
      cleanEmptySourceFiles(project, inside, '/src/.bemedev', jsonPath, counter),
    ).toBe(1);
    expect(existsSync(join(tmp, jsonPath))).toBe(false);
    expect(counter.files).toEqual(['empty']);
  });
});
