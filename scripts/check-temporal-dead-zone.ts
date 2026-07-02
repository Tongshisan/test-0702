/**
 * Temporal Dead Zone (TDZ) Smoke Test for React Hooks
 *
 * Scans all .tsx files in src/ and flags cases where a hook call
 * (useSomething(...)) receives an argument that is a variable
 * declared by a LATER hook (const X = useMemo/useState/etc).
 *
 * This catches the most common ordering bug that breaks React's
 * Rules of Hooks and causes runtime ReferenceError.
 *
 * Run:  npx tsx scripts/check-temporal-dead-zone.ts
 *       (or add to CI / pre-commit)
 */

import * as fs from "fs";
import * as path from "path";

// ── Config ──
const SRC_DIR = path.resolve(process.cwd(), "src");
const HOOK_DECL_PATTERN =
  /const\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*=\s*use(Memo|State|Callback|Effect|Ref|Reducer|Context|Id|LayoutEffect|ImperativeHandle|InsertionEffect|Transition|DeferredValue|SyncExternalStore|DebugValue)/g;

const HOOK_CALL_PATTERN = /use([A-Z][a-zA-Z0-9_$]*)\(/g;

const IDENTIFIER_PATTERN = /[a-zA-Z_$][a-zA-Z0-9_$]*/g;

interface FileResult {
  file: string;
  line: number;
  column: number;
  hookCall: string;
  identifier: string;
  declaredAt: number;
  message: string;
}

function walk(dir: string, out: string[]) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      walk(full, out);
    } else if (stat.isFile() && entry.endsWith(".tsx")) {
      out.push(full);
    }
  }
}

function analyzeFile(filePath: string): FileResult[] {
  const text = fs.readFileSync(filePath, "utf-8");
  const lines = text.split("\n");
  const results: FileResult[] = [];

  // Record line numbers of hook-result declarations
  //   const foo = useMemo(...)
  const hookDecls = new Map<string, number>(); // name -> line

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Reset at component boundaries (naïve heuristic)
    if (
      line.trim().startsWith("export default function") ||
      line.trim().startsWith("function ")
    ) {
      hookDecls.clear();
    }

    HOOK_DECL_PATTERN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = HOOK_DECL_PATTERN.exec(line)) !== null) {
      const name = m[1];
      hookDecls.set(name, i + 1);
    }

    // Now scan for hook calls on this same line
    HOOK_CALL_PATTERN.lastIndex = 0;
    let hm: RegExpExecArray | null;
    while ((hm = HOOK_CALL_PATTERN.exec(line)) !== null) {
      const hookName = "use" + hm[1];
      const callStart = hm.index;

      // Skip if this line is itself the declaration (LHS)
      const beforeCall = line.slice(0, callStart).trim();
      if (/const\s+\w+\s*=$/.test(beforeCall) || /:\s*\w+\s*=$/.test(beforeCall)) {
        continue; // This is the hook result being assigned, not a consumer
      }

      // Extract the argument block (naïve: from ( to matching ) on same line,
      // or just grab the rest of the line)
      let depth = 1;
      let j = callStart + hookName.length + 1; // after "useXxx("
      const argBuffer: string[] = [];
      for (; j < line.length; j++) {
        const ch = line[j];
        if (ch === "(") depth++;
        if (ch === ")") {
          depth--;
          if (depth === 0) break;
        }
        argBuffer.push(ch);
      }
      const args = argBuffer.join("");

      // Find all identifiers in the args
      IDENTIFIER_PATTERN.lastIndex = 0;
      let idm: RegExpExecArray | null;
      while ((idm = IDENTIFIER_PATTERN.exec(args)) !== null) {
        const id = idm[0];
        const declaredLine = hookDecls.get(id);
        if (declaredLine !== undefined && declaredLine > i + 1) {
          // TDZ! This identifier is declared by a later hook.
          results.push({
            file: path.relative(SRC_DIR, filePath),
            line: i + 1,
            column: idm.index + callStart + hookName.length + 1,
            hookCall: hookName,
            identifier: id,
            declaredAt: declaredLine,
            message: `${hookName}(…) on line ${i + 1} references "${id}" which is declared later on line ${declaredLine} (temporal dead zone)`,
          });
        }
      }
    }
  }

  return results;
}

// ── Main ──
const files: string[] = [];
walk(SRC_DIR, files);

let totalIssues = 0;

console.log(`\n🔍  Scanning ${files.length} .tsx files for temporal dead zone issues…\n`);

for (const file of files.sort()) {
  const issues = analyzeFile(file);
  if (issues.length > 0) {
    totalIssues += issues.length;
    console.log(`\n❌  ${path.relative(SRC_DIR, file)}`);
    for (const issue of issues) {
      console.log(`   Line ${issue.line}:${issue.column}  ${issue.message}`);
    }
  }
}

if (totalIssues === 0) {
  console.log("✅  No temporal dead zone issues found.\n");
  process.exit(0);
} else {
  console.log(`\n💥  ${totalIssues} temporal dead zone issue(s) found. Fix before committing.\n`);
  process.exit(1);
}