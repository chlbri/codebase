import { Project } from 'ts-morph';
import { describe, expect, test } from 'vite-plus/test';

import {
  getOutsideImportsAndExports,
  removeUnusedDeclarations,
} from '../../../../../codebase/src/functions/lift/declarations';

describe('getOutsideImportsAndExports', () => {
  test('#01 => handles StringLiteral named import correctly when inside folder', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    // Module containing the export (inside folder)
    project.createSourceFile(
      'src/folder/local-module.ts',
      `
      export const foo = 1;
    `,
    );

    // Consumer of the export (outside folder)
    project.createSourceFile(
      'src/consumer.ts',
      `
      import { "foo" as bar } from "./folder/local-module";
      console.log(bar);
    `,
    );

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');

    const { outsideImports } = getOutsideImportsAndExports(project, isInsideFolder);

    expect(outsideImports.length).toBe(1);
    const defNode = outsideImports[0];
    expect(defNode.getText()).toBe('foo = 1');
  });

  test('#02 => handles StringLiteral named import gracefully when unresolved or external', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    // Consumer of unresolved/external import (outside folder)
    project.createSourceFile(
      'src/consumer.ts',
      `
      import { "foo" as bar } from "./non-existent";
      import { readFileSync } from "fs";
      console.log(bar, readFileSync);
    `,
    );

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');

    const { outsideImports } = getOutsideImportsAndExports(project, isInsideFolder);

    expect(outsideImports.length).toBe(0);
  });

  test('#03 => collects every kind of outside import and export', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile(
      'src/folder/a.ts',
      `
export const foo = 1;
export default class Bar {}
`,
    );
    project.createSourceFile('src/folder/b.ts', `export const baz = 2;`);
    project.createSourceFile(
      'src/folder/c.ts',
      `
export const qux = 3;
export default function () {}
`,
    );
    project.createSourceFile('src/folder/d.ts', `export const nsTarget = 4;`);
    project.createSourceFile(
      'src/outside.ts',
      `
import Fs from 'fs';
import * as PathNS from 'path';
import DefaultImport from './folder/a';
import * as NSImport from './folder/c';
import { baz as alias } from './folder/b';
import { "foo" as fooString } from './folder/a';
import { "foo" as missingString } from './missing';

export { foo } from './folder/a';
export * as ns from './folder/d';
export * from './folder/b';
export * from './missing';
export const local = 1;
export default class Outside {}

console.log(Fs, PathNS.join, DefaultImport, NSImport.qux, alias, fooString, missingString);
`,
    );

    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');
    const { outsideExports, outsideImports } = getOutsideImportsAndExports(
      project,
      isInsideFolder,
    );

    expect(outsideExports.length).toBeGreaterThan(0);
    expect(outsideImports.length).toBeGreaterThan(0);

    const exportPaths = outsideExports.map(node =>
      node.getSourceFile().getFilePath(),
    );
    expect(exportPaths.every(path => path.includes('/folder/'))).toBe(true);

    const importPaths = outsideImports.map(node =>
      node.getSourceFile().getFilePath(),
    );
    expect(importPaths.every(path => path.includes('/folder/'))).toBe(true);
  });

  test('#04 => ignores string literal imports declared outside the folder', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile('src/outside-lib.ts', 'export const external = 1;');
    project.createSourceFile(
      'src/consumer.ts',
      `
      import { "external" as alias } from './outside-lib';
      console.log(alias);
    `,
    );
    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');

    const { outsideImports } = getOutsideImportsAndExports(project, isInsideFolder);

    expect(outsideImports).toEqual([]);
  });

  test('#05 => ignores namespace properties declared outside the folder', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile('src/outside-lib.ts', 'export const external = 1;');
    project.createSourceFile(
      'src/consumer.ts',
      `
      import * as outside from './outside-lib';
      console.log(outside.external);
    `,
    );
    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');

    const { outsideImports } = getOutsideImportsAndExports(project, isInsideFolder);

    expect(outsideImports).toEqual([]);
  });

  test('#06 => treats an export assignment as an outside export', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile('src/folder/a.ts', 'const foo = 1; export { foo };');
    project.createSourceFile(
      'src/outside.ts',
      `
      import a = require('./folder/a');
      export = a;
    `,
    );
    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');

    const { outsideExports } = getOutsideImportsAndExports(project, isInsideFolder);

    expect(outsideExports).toHaveLength(1);
  });
});

describe('removeUnusedDeclarations', () => {
  test('#01 => keeps reachable, excepted and anonymous declarations', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile(
      'src/folder/keep.ts',
      `
export const foo = 1;
const dep = 2;
export const usesDep = dep + 1;
export function overloaded(a: string): string;
export function overloaded(a: number): string;
export function overloaded(a: any) { return a; }
export const excepted = 4;
export const unused = 5;
export default function () {}
`,
    );
    project.createSourceFile(
      'src/outside.ts',
      `
import { foo, usesDep, overloaded } from './folder/keep';
console.log(foo, usesDep, overloaded('a'));
`,
    );

    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');
    const { outsideExports, outsideImports } = getOutsideImportsAndExports(
      project,
      isInsideFolder,
    );
    const counter = { tokens: [] as string[] };

    const removed = removeUnusedDeclarations(
      project,
      isInsideFolder,
      ['excepted'],
      outsideExports,
      outsideImports,
      counter,
    );

    const text = project.getSourceFileOrThrow('src/folder/keep.ts').getFullText();

    expect(removed).toBe(true);
    expect(text).toContain('foo');
    expect(text).toContain('usesDep');
    expect(text).toContain('dep');
    expect(text).toContain('excepted');
    expect(text).not.toContain('unused');
    expect(counter.tokens).toContain('unused');
  });

  test('#02 => returns false when every declaration is kept', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile(
      'src/folder/keep.ts',
      `
export const foo = 1;
export const bar = 2;
`,
    );
    project.createSourceFile(
      'src/outside.ts',
      `
import { foo, bar } from './folder/keep';
console.log(foo, bar);
`,
    );

    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');
    const { outsideExports, outsideImports } = getOutsideImportsAndExports(
      project,
      isInsideFolder,
    );
    const counter = { tokens: [] as string[] };

    expect(
      removeUnusedDeclarations(
        project,
        isInsideFolder,
        [],
        outsideExports,
        outsideImports,
        counter,
      ),
    ).toBe(false);
    expect(counter.tokens).toEqual([]);
  });

  test('#03 => keeps a dependency shared by two kept declarations', () => {
    const project = new Project({ useInMemoryFileSystem: true });

    project.createSourceFile(
      'src/folder/keep.ts',
      `
      const shared = 1;
      export const foo = shared + 1;
      export const bar = shared + 2;
    `,
    );
    project.createSourceFile(
      'src/outside.ts',
      `
      import { foo, bar } from './folder/keep';
      console.log(foo, bar);
    `,
    );

    project.resolveSourceFileDependencies();

    const isInsideFolder = (filePath: string) => filePath.includes('/folder/');
    const { outsideExports, outsideImports } = getOutsideImportsAndExports(
      project,
      isInsideFolder,
    );
    const counter = { tokens: [] as string[] };

    const removed = removeUnusedDeclarations(
      project,
      isInsideFolder,
      [],
      outsideExports,
      outsideImports,
      counter,
    );

    expect(removed).toBe(false);
  });
});
