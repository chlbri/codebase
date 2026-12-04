import { Project } from 'ts-morph';
import { describe, expect, test } from 'vite-plus/test';

import { removeUnusedImports } from '../../../../../codebase/src/functions/lift/imports';

const inside = (filePath: string) => filePath.includes('/folder/');

const createProject = (text: string) => {
  const project = new Project({ useInMemoryFileSystem: true });
  const file = project.createSourceFile('src/folder/main.ts', text, {
    overwrite: true,
  });
  return { project, file };
};

describe('removeUnusedImports', () => {
  test('#01 => removes unused named, default, namespace and side-effect imports', () => {
    const { project, file } = createProject(`
import defaultUsed from './default-used';
import defaultUnused from './default-unused';
import keepDefault from './keep-default';
import * as nsUsed from './ns-used';
import * as nsUnused from './ns-unused';
import * as keepNs from './keep-ns';
import { "foo" as stringLiteral } from './string-literal';
import { namedUsed, namedUnused, keepNamed } from './named';
import { onlyUnused } from './only';
import type { typeUnused } from './named-type';
import UnusedDefaultNamed, { namedWithDefault } from './mixed';
import UnusedDefaultNs, * as nsWithDefault from './mixed-ns';
import './side-effect';

console.log(defaultUsed, nsUsed, namedUsed, namedWithDefault, nsWithDefault);
`);

    const counter = { imports: [] as string[] };

    expect(
      removeUnusedImports(
        project,
        inside,
        ['keepDefault', 'keepNs', 'keepNamed'],
        [],
        counter,
      ),
    ).toBe(true);

    const text = file.getFullText();
    expect(text).toContain('defaultUsed');
    expect(text).toContain('keepDefault');
    expect(text).toContain('nsUsed');
    expect(text).toContain('keepNs');
    expect(text).toContain('namedUsed');
    expect(text).toContain('keepNamed');
    expect(text).toContain('namedWithDefault');
    expect(text).toContain('nsWithDefault');

    expect(text).not.toContain('defaultUnused');
    expect(text).not.toContain('nsUnused');
    expect(text).not.toContain('namedUnused');
    expect(text).not.toContain('onlyUnused');
    expect(text).not.toContain('typeUnused');
    expect(text).not.toContain('UnusedDefaultNamed');
    expect(text).not.toContain('UnusedDefaultNs');
    expect(text).not.toContain('./side-effect');

    expect(counter.imports).toContain('namedUnused');
    expect(counter.imports).toContain('typeUnused');
    expect(counter.imports).toContain('onlyUnused');
  });

  test('#02 => keeps a side-effect import when it is the only declaration', () => {
    const { project, file } = createProject(`
import './side-effect';
`);

    const counter = { imports: [] as string[] };

    removeUnusedImports(project, inside, [], [], counter);

    expect(file.getFullText()).not.toContain('./side-effect');
  });

  test('#03 => returns false when nothing is removed', () => {
    const { project } = createProject(`
import { used } from './used';
import { keep } from './keep';

console.log(used);
`);

    const counter = { imports: [] as string[] };

    expect(removeUnusedImports(project, inside, ['keep'], [], counter)).toBe(false);
    expect(counter.imports).toEqual([]);
  });

  test('#04 => ignores files outside the folder', () => {
    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile(
      'src/outside.ts',
      `import { unused } from './unused';`,
      { overwrite: true },
    );

    const counter = { imports: [] as string[] };

    expect(removeUnusedImports(project, inside, [], [], counter)).toBe(false);
  });
});
