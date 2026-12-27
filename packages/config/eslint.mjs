import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Shared ESLint (v9 flat) configuration factory for workforce packages.
 * Enforces the repo's hard rules: no `any`, no unused code, type-only imports.
 *
 * @param {{ ignores?: string[] }} [options] Extra ignore paths for this package.
 */
export function defineEslintConfig(options = {}) {
  const { ignores = [] } = options;
  return tseslint.config(
    {
      ignores: [
        "dist/**",
        ".next/**",
        "coverage/**",
        "node_modules/**",
        "public/sw.js",
        "next-env.d.ts",
        ...ignores,
      ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      languageOptions: {
        globals: { ...globals.node },
      },
      rules: {
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
        "no-console": "warn",
      },
    },
    {
      // Plain-JS tooling scripts may print to the console by design.
      files: ["**/*.{mjs,cjs}"],
      rules: { "no-console": "off" },
    },
  );
}
