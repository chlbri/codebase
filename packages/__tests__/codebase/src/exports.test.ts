import { Project } from 'ts-morph';
import { describe, expect, test } from 'vite-plus/test';

import { analyzeExports } from '../../../codebase/src/exports';

describe('analyzeExports', () => {
  const project = new Project({
    compilerOptions: { baseUrl: '.', paths: { '#/*': ['./src/*'] } },
  });

  test('resolves tsconfig paths and parses export aliases correctly', () => {
    const sourceFile = project.createSourceFile(
      'src/dummy-export.ts',
      `
      export * from '#/functions/add.ts';
      export * as ns from '#/functions/add.tsx';
      export { a } from '#/functions/add.ts';
      export { b as c } from '#/functions/add.tsx';
      export { d } from './local-file.ts';
      const localVal = 123;
      export { localVal };
      export default localVal;
      `,
      { overwrite: true },
    );

    const exports = analyzeExports(sourceFile);

    expect(exports).toEqual(
      expect.arrayContaining([
        {
          name: '*',
          kind: 'namespace',
          text: "export * from '#/functions/add.ts';",
          moduleSpecifier: './functions/add',
        },
        {
          name: 'ns',
          kind: 'namespace',
          text: "export * as ns from '#/functions/add.tsx';",
          moduleSpecifier: './functions/add',
        },
        {
          name: 'a',
          kind: 'named',
          text: "export { a } from '#/functions/add.ts';",
          moduleSpecifier: './functions/add',
        },
        {
          name: 'c',
          kind: 'named',
          text: "export { b as c } from '#/functions/add.tsx';",
          moduleSpecifier: './functions/add',
        },
        {
          name: 'd',
          kind: 'named',
          text: "export { d } from './local-file.ts';",
          moduleSpecifier: './local-file',
        },
        {
          name: 'localVal',
          kind: 'named',
          text: 'export { localVal };',
          moduleSpecifier: undefined,
        },
      ]),
    );
  });
});

describe('analyzeExports declarations', () => {
  const project = new Project({ useInMemoryFileSystem: true });

  test('#01 => collects every exported declaration kind', () => {
    const sourceFile = project.createSourceFile(
      'src/declarations.ts',
      `
export function a() {}
export class B {}
export interface C {}
export type D = string;
export const e = 1;
export enum F { A }
export default class G {}
`,
      { overwrite: true },
    );

    const exports = analyzeExports(sourceFile);
    const byName = new Map(exports.map(item => [item.name, item]));

    expect(byName.get('a')?.declarationKind).toBe('function');
    expect(byName.get('B')?.declarationKind).toBe('class');
    expect(byName.get('C')?.declarationKind).toBe('interface');
    expect(byName.get('D')?.declarationKind).toBe('type');
    expect(byName.get('e')?.declarationKind).toBe('variable');
    expect(byName.get('F')?.declarationKind).toBe('enum');
    expect(byName.get('default')?.kind).toBe('default');
    expect(byName.get('default')?.declarationKind).toBe('class');
  });

  test('#02 => collects export assignments', () => {
    const sourceFile = project.createSourceFile(
      'src/assignment.ts',
      `
const value = 1;
export = value;
`,
      { overwrite: true },
    );

    const exports = analyzeExports(sourceFile);

    expect(exports).toContainEqual({
      name: 'default',
      kind: 'default',
      text: 'export = value;',
    });
  });

  test('#03 => collects namespace exports', () => {
    const sourceFile = project.createSourceFile(
      'src/namespace.ts',
      `
export * as namespace from './a';
export * from './b';
`,
      { overwrite: true },
    );

    const exports = analyzeExports(sourceFile);

    expect(exports).toEqual(
      expect.arrayContaining([
        {
          name: 'namespace',
          kind: 'namespace',
          text: "export * as namespace from './a';",
          moduleSpecifier: './a',
        },
        {
          name: '*',
          kind: 'namespace',
          text: "export * from './b';",
          moduleSpecifier: './b',
        },
      ]),
    );
  });
});
