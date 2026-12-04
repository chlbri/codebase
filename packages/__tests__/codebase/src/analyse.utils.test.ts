import { Project } from 'ts-morph';
import { describe, expect, test } from 'vite-plus/test';

import {
  addJSDocToSourceText,
  extractDeclarationName,
  extractExportDetails,
  generateJSDoc,
  getDeclarationKind,
  hasDeclaration,
  isExportedLater,
} from '../../../codebase/src/analyse.utils';

describe('generateJSDoc', () => {
  test('#01 => without a declaration kind', () => {
    const jsdoc = generateJSDoc('value');

    expect(jsdoc).toContain(' * value - Auto-generated expression');
    expect(jsdoc).toContain('@generated');
    expect(jsdoc).toContain('@readonly');
  });

  test('#02 => with a declaration kind', () => {
    const jsdoc = generateJSDoc('value', 'variable');

    expect(jsdoc).toContain(' * value variable - Auto-generated expression');
  });
});

describe('extractExportDetails', () => {
  const cases: [string, string, string | undefined][] = [
    ['export default function foo() {}', 'default', 'function'],
    ['export default class Foo {}', 'default', 'class'],
    ['export default 42;', 'default', 'value'],
    ['export const a = 1;', 'a', 'variable'],
    ['export const ', 'const', 'variable'],
    ['export let b = 1;', 'b', 'variable'],
    ['export let ', 'let', 'variable'],
    ['export var c = 1;', 'c', 'variable'],
    ['export var ', 'var', 'variable'],
    ['export function d() {}', 'd', 'function'],
    ['export function ', 'function', 'function'],
    ['export class E {}', 'E', 'class'],
    ['export class ', 'class', 'class'],
    ['export interface F {}', 'F', 'interface'],
    ['export interface ', 'interface', 'interface'],
    ['export type G = string;', 'G', 'type'],
    ['export type ', 'type', 'type'],
    ['export enum H {}', 'H', 'enum'],
    ['export enum ', 'enum', 'enum'],
    ['export { a };', 'export', undefined],
  ];

  test.each(cases)('#0%# => %s', (line, name, kind) => {
    expect(extractExportDetails(line)).toEqual({
      exportName: name,
      declarationKind: kind,
    });
  });
});

describe('hasDeclaration', () => {
  test.each([
    'export { something }',
    'export * from "./a"',
    'export { a, b } from "./a"',
    'export { a, b };',
    'export default value;',
    'const a = 1;',
  ])('#01 => returns false for "%s"', line => {
    expect(hasDeclaration(line)).toBe(false);
  });

  test.each([
    'export const a = 1;',
    'export let b = 1;',
    'export var c = 1;',
    'export function d() {}',
    'export class E {}',
    'export interface F {}',
    'export type G = string;',
    'export enum H {}',
    'export namespace I {}',
    'export default function foo() {}',
    'export default class Foo {}',
    'export default interface Foo {}',
    'export default enum Foo {}',
    'export default const foo = 1;',
    'export default let foo = 1;',
    'export default var foo = 1;',
  ])('#02 => returns true for "%s"', line => {
    expect(hasDeclaration(line)).toBe(true);
  });
});

describe('extractDeclarationName', () => {
  test.each([
    ['const a = 1;', 'a'],
    ['function b() {}', 'b'],
    ['class C {}', 'C'],
    ['interface D {}', 'D'],
    ['type E = string;', 'E'],
    ['enum F {}', 'F'],
  ])('#01 => extracts "%s" => "%s"', (line, expected) => {
    expect(extractDeclarationName(line)).toBe(expected);
  });

  test.each([
    'const {',
    'function {',
    'class {',
    'interface {',
    'type {',
    'enum {',
    'let a = 1;',
    'export const a = 1;',
  ])('#02 => returns null for "%s"', line => {
    expect(extractDeclarationName(line)).toBeNull();
  });
});

describe('isExportedLater', () => {
  test.each([
    ['export default value;', 'value'],
    ['export { value };', 'value'],
    ['export { value as other };', 'value'],
    ['export * as value from "./a";', 'value'],
  ])('#01 => returns true for "%s"', (line, name) => {
    expect(isExportedLater([line], name)).toBe(true);
  });

  test('#02 => returns false when the declaration is not exported', () => {
    expect(isExportedLater(['const other = 1;'], 'value')).toBe(false);
  });
});

describe('getDeclarationKind', () => {
  test.each([
    ['const a = 1;', 'const'],
    ['let a = 1;', 'let'],
    ['var a = 1;', 'var'],
    ['function a() {}', 'function'],
    ['class A {}', 'class'],
    ['interface A {}', 'interface'],
    ['type A = string;', 'type'],
    ['enum A {}', 'enum'],
  ])('#01 => "%s" => "%s"', (line, expected) => {
    expect(getDeclarationKind(line)).toBe(expected);
  });

  test('#02 => defaults to variable', () => {
    expect(getDeclarationKind('somethingElse')).toBe('variable');
  });
});

describe('addJSDocToSourceText', () => {
  const project = new Project({ useInMemoryFileSystem: true });

  test('#01 => adds JSDoc to exported declarations and removes imports', () => {
    const sourceFile = project.createSourceFile(
      'src/exports.ts',
      `
import { join } from 'path';

export const a = 1;
export function b() {}
export class C {}
export interface D {}
export type E = string;
export enum F {}
export default class G {}
`,
      { overwrite: true },
    );

    const result = addJSDocToSourceText(sourceFile);

    expect(result).not.toContain("import { join } from 'path';");
    expect(result).toContain(' * a variable - Auto-generated expression');
    expect(result).toContain(' * b function - Auto-generated expression');
    expect(result).toContain(' * C class - Auto-generated expression');
    expect(result).toContain(' * D interface - Auto-generated expression');
    expect(result).toContain(' * E type - Auto-generated expression');
    expect(result).toContain(' * F enum - Auto-generated expression');
    expect(result).toContain(' * default class - Auto-generated expression');
  });

  test('#02 => adds JSDoc to declarations exported later', () => {
    const sourceFile = project.createSourceFile(
      'src/later.ts',
      `
const a = 1;
function b() {}
class C {}
interface D {}
type E = string;
enum F {}

export { a };
export { b };
export { C };
export { D };
export { E };
export { F };
`,
      { overwrite: true },
    );

    const result = addJSDocToSourceText(sourceFile);

    expect(result).toContain(' * a const - Auto-generated expression');
    expect(result).toContain(' * b function - Auto-generated expression');
    expect(result).toContain(' * C class - Auto-generated expression');
    expect(result).toContain(' * D interface - Auto-generated expression');
    expect(result).toContain(' * E type - Auto-generated expression');
    expect(result).toContain(' * F enum - Auto-generated expression');
  });

  test('#03 => returns the text unchanged when there is nothing to document', () => {
    const sourceFile = project.createSourceFile(
      'src/empty.ts',
      `
const a = 1;
`,
      { overwrite: true },
    );

    expect(addJSDocToSourceText(sourceFile)).toBe('const a = 1;\n');
  });
});
