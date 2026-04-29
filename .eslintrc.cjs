module.exports = {
  root: true,
  ignorePatterns: [
    "**/node_modules/**",
    "**/.next/**",
    "**/dist/**",
    "**/coverage/**",
    "playwright-report/**",
    "test-results/**"
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module"
  },
  env: {
    browser: true,
    node: true,
    es2022: true
  },
  plugins: ["@typescript-eslint", "react", "react-hooks", "@next/next"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "plugin:react/recommended",
    "plugin:react-hooks/recommended",
    "plugin:@next/next/recommended",
    "plugin:@next/next/core-web-vitals",
    "prettier"
  ],
  settings: {
    react: {
      version: "18.0"
    },
    next: {
      rootDir: ["apps/web/"]
    }
  },
  overrides: [
    {
      files: ["apps/api/**/*.ts", "apps/extension/**/*.ts", "packages/**/*.ts"],
      rules: {
        "@next/next/no-html-link-for-pages": "off",
        "@next/next/no-duplicate-head": "off"
      }
    }
  ],
  rules: {
    "react/react-in-jsx-scope": "off",
    "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
    "@typescript-eslint/no-explicit-any": "off",
    "@next/next/no-html-link-for-pages": "off"
  }
};
