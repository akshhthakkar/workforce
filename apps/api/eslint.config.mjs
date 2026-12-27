import { defineEslintConfig } from "@workforce/config/eslint";

export default [
  ...defineEslintConfig({ ignores: ["dist/**"] }),
  {
    // Nest resolves constructor dependencies from decorator metadata, so a
    // class used as a parameter type must stay a value import. Telling the
    // parser that stops consistent-type-imports from rewriting it.
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: { emitDecoratorMetadata: true, experimentalDecorators: true },
    },
  },
];
