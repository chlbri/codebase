import { createTests } from '@bemedev/dev-utils/vitest-extended';
import { Project } from 'ts-morph';
import { describe, expect, test } from 'vite-plus/test';

import { analyzeImports, buildImportStrings } from '../../../codebase/src/imports';
import type { ImportInfo } from '../../../codebase/src/schemas';

describe('resolveModuleSpecifier inside paths', () => {
  const { acceptation, success } = createTests(analyzeImports);
  describe('#00 => acceptation', acceptation);
  const project = new Project({
    compilerOptions: { baseUrl: '.', paths: { '#/*': ['./src/*'] } },
  });

  // Create a virtual file to analyze its imports
  const sourceFile1 = project.createSourceFile(
    'src/dummy.ts',
    `
    import { a } from '#/functions/add.ts';
    import { b } from '#/functions/add.tsx';
    import { c } from './local-file.ts';
    `,
  );

  describe(
    '#01 => success',
    success({
      invite: 'Case 1',
      parameters: sourceFile1,
      expected: [
        {
          moduleSpecifier: './functions/add',
          kind: 'named',
          namedImports: ['a'],
          isTypeOnly: false,
        },
        {
          moduleSpecifier: './functions/add',
          kind: 'named',
          namedImports: ['b'],
          isTypeOnly: false,
        },
        {
          moduleSpecifier: './local-file',
          kind: 'named',
          namedImports: ['c'],
          isTypeOnly: false,
        },
      ],
    }),
  );
});

describe('analyzeImports kinds', () => {
  test('#01 => analyzes default, namespace, type-only, side-effect and dynamic imports', () => {
    const project = new Project({ compilerOptions: { baseUrl: '.' } });
    const sourceFile = project.createSourceFile(
      'src/kinds.ts',
      `
import defaultImport from './default';
import * as namespaceImport from './namespace';
import type { Named } from './type-only';
import './side-effect';
const one = import('./dynamic');
const two = import(variable);
`,
      { overwrite: true },
    );

    const imports = analyzeImports(sourceFile);

    expect(imports).toEqual([
      {
        moduleSpecifier: './default',
        kind: 'default',
        default: 'defaultImport',
        isTypeOnly: false,
      },
      {
        moduleSpecifier: './namespace',
        kind: 'namespace',
        default: 'namespaceImport',
        isTypeOnly: false,
      },
      {
        moduleSpecifier: './type-only',
        kind: 'named',
        namedImports: ['Named'],
        isTypeOnly: true,
      },
      { moduleSpecifier: './side-effect', kind: 'side-effect', isTypeOnly: false },
      { moduleSpecifier: './dynamic', kind: 'side-effect', isDynamic: true },
    ]);
  });
});

describe('buildImportStrings', () => {
  const cases: [ImportInfo[], string[]][] = [
    [
      [{ moduleSpecifier: './a', kind: 'named', namedImports: ['a', 'b'] }],
      ["import { a, b } from './a';"],
    ],
    [
      [{ moduleSpecifier: './a', kind: 'named', isTypeOnly: true }],
      ["import type {  } from './a';"],
    ],
    [
      [
        {
          moduleSpecifier: './a',
          kind: 'namespace',
          default: 'ns',
          isTypeOnly: true,
        },
      ],
      ["import type * as ns from './a';"],
    ],
    [[{ moduleSpecifier: './a', kind: 'side-effect' }], ["import './a';"]],
    [
      [{ moduleSpecifier: './a', kind: 'side-effect', isDynamic: true }],
      ["// Dynamic import: import('./a')"],
    ],
    [
      [
        {
          moduleSpecifier: './a',
          kind: 'default',
          default: 'value',
          isTypeOnly: true,
        },
      ],
      ["import type value from './a';"],
    ],
  ];

  test.each(cases)('#0%# => builds import strings', (imports, expected) => {
    expect(buildImportStrings(imports)).toEqual(expected);
  });

  test('#01 => ignores an unknown kind', () => {
    const unknown = [{ moduleSpecifier: './a', kind: 'unknown' }] as never;
    expect(buildImportStrings(unknown)).toEqual(['']);
  });
});
