import * as v from 'valibot';

import { PROPERTIES } from './constants';

/**
 * Schema validating the kind of a declaration exported by a source file.
 */
export const DeclarationKindSchema = v.picklist([
  'function',
  'class',
  'interface',
  'type',
  'variable',
  'const',
  'let',
  'enum',
]);

/**
 * Schema validating the analysis of a single import.
 */
export const ImportInfoSchema = v.object({
  moduleSpecifier: v.string(),
  kind: v.picklist(['default', 'named', 'namespace', 'side-effect']),
  namedImports: v.optional(v.array(v.string())),
  default: v.optional(v.string()),
  isDynamic: v.optional(v.boolean()),
  isTypeOnly: v.optional(v.boolean()),
});

/**
 * Schema validating the analysis of a single export.
 */
export const ExportInfoSchema = v.object({
  name: v.string(),
  kind: v.picklist(['default', 'named', 'namespace']),
  text: v.optional(v.string()),
  moduleSpecifier: v.optional(v.string()),
  declarationKind: v.optional(DeclarationKindSchema),
});

/**
 * Schema validating the analysis of a source file, including its imports,
 * exports, rendered text and external dependencies.
 */
export const FileAnalysisSchema = v.object({
  relativePath: v.string(),
  imports: v.array(ImportInfoSchema),
  exports: v.optional(v.array(ExportInfoSchema)),
  text: v.string(),
  externalDependencies: v.optional(v.array(v.string())),
});

/**
 * Schema validating a codebase analysis keyed by relative file paths.
 */
export const CodebaseAnalysisSchema = v.record(v.string(), FileAnalysisSchema);

/**
 * Schema validating aggregated analysis statistics.
 */
export const AnalysisStatsSchema = v.object({
  files: v.number(),
  imports: v.number(),
  exports: v.number(),
});

/**
 * Schema validating a complete codebase analysis file containing both the
 * analysis and its statistics.
 */
export const CodeAnalysisFileSchema = v.object({
  [PROPERTIES.CODEBASE_ANALYSIS]: CodebaseAnalysisSchema,
  [PROPERTIES.STATS]: v.optional(AnalysisStatsSchema),
});

/**
 * Type of declaration kind inferred from {@linkcode DeclarationKindSchema}.
 */
export type DeclarationKind = v.InferOutput<typeof DeclarationKindSchema>;

/**
 * Type of import analysis inferred from {@linkcode ImportInfoSchema}.
 */
export type ImportInfo = v.InferOutput<typeof ImportInfoSchema>;

/**
 * Type of export analysis inferred from {@linkcode ExportInfoSchema}.
 */
export type ExportInfo = v.InferOutput<typeof ExportInfoSchema>;

/**
 * Type of file analysis inferred from {@linkcode FileAnalysisSchema}.
 */
export type FileAnalysis = v.InferOutput<typeof FileAnalysisSchema>;

/**
 * Type of codebase analysis inferred from {@linkcode CodebaseAnalysisSchema}.
 */
export type CodebaseAnalysis = v.InferOutput<typeof CodebaseAnalysisSchema>;

/**
 * Type of analysis statistics inferred from {@linkcode AnalysisStatsSchema}.
 */
export type AnalysisStats = v.InferOutput<typeof AnalysisStatsSchema>;

/**
 * Type of a complete analysis file inferred from {@linkcode CodeAnalysisFileSchema}.
 */
export type CodeAnalysisFile = v.InferOutput<typeof CodeAnalysisFileSchema>;
