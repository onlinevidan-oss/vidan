import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Зэрэгцээ сессийн git worktree-ууд. Тус бүр өөрийн эх кодтой, өөрөө
    // lint хийгддэг; тэдний .next бүтээц нь энд 79 мянган хуурамч алдаа
    // өгч `npm run lint`-ийг хэрэглэх боломжгүй болгож байв.
    ".claude/**",
  ]),
]);

export default eslintConfig;
