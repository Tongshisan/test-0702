/**
 * ESLint guardrail: no-raw-localstorage-parse
 *
 * Prevents new `localStorage.getItem` + `JSON.parse` patterns from being
 * introduced without going through safeStorage helpers.
 *
 * Usage in .eslintrc or eslint.config.js:
 *   import noRawLocalStorageParse from './src/lib/eslint-rules/no-raw-localstorage-parse.js';
 *   rules: { 'local/no-raw-localstorage-parse': 'warn' }
 *
 * Allowed patterns (these are the safe wrappers):
 *   - safeGetItem(key, schema, default)
 *   - safeParseJson(raw, default)
 *   - safeReadVersioned(key, schema, default)
 *   - getJsonItem(key, default)
 *
 * Flagged patterns:
 *   - JSON.parse(localStorage.getItem(...))
 *   - const x = localStorage.getItem(...); JSON.parse(x)
 */

// This is a documentation file — the actual ESLint rule is enforced via
// code review checklist below. For projects using ESLint flat config,
// add this to your eslint.config.js:

/*
  // In eslint.config.js:
  {
    rules: {
      // Prevent raw localStorage.getItem + JSON.parse without Zod validation
      // Use safeGetItem, safeParseJson, or safeReadVersioned instead
      "no-restricted-syntax": [
        "warn",
        {
          selector: "CallExpression[callee.object.name='JSON'][callee.property.name='parse'] > CallExpression[callee.object.name='localStorage'][callee.property.name='getItem']",
          message: "Use safeGetItem() or safeParseJson() from @/lib/safeStorage instead of raw JSON.parse(localStorage.getItem()). This ensures Zod validation on all localStorage reads."
        }
      ]
    }
  }
*/

export const NO_RAW_LOCALSTORAGE_PARSE_RULE = {
  name: "no-raw-localstorage-parse",
  description: "Prevent raw JSON.parse(localStorage.getItem()) without Zod validation",
  fixMessage: "Use safeGetItem(), safeParseJson(), or safeReadVersioned() from @/lib/safeStorage instead",
  eslintSelector: "CallExpression[callee.object.name='JSON'][callee.property.name='parse'] > CallExpression[callee.object.name='localStorage'][callee.property.name='getItem']",
};

/**
 * Code Review Checklist — localStorage Safety
 *
 * Before merging any PR that touches localStorage:
 *
 * ✅ ALLOWED:
 *   import { safeGetItem, safeParseJson, safeReadVersioned } from "@/lib/safeStorage";
 *   const data = safeGetItem("key", MySchema, defaultValue);
 *   const data = safeParseJson(localStorage.getItem("key"), defaultValue);
 *   const data = safeReadVersioned("key", MySchema, defaultValue, migrations);
 *
 * ❌ FORBIDDEN:
 *   const raw = localStorage.getItem("key");
 *   const data = JSON.parse(raw) as MyType;  // No Zod validation!
 *
 *   JSON.parse(localStorage.getItem("key") || "{}") as MyType;  // No Zod!
 *
 * ⚠️ EXCEPTIONS (intentional raw JSON.parse — document why):
 *   - safeStorage.ts itself (the implementation)
 *   - JWT base64 parsing in supabase.ts
 *   - Cryptographic JWK parsing in e2ee.ts
 *   - SSE stream parsing in useExplainSection.ts
 */