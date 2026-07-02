#!/usr/bin/env bash
# scripts/lint-staged-only.sh
# Standalone script to lint only staged TypeScript files.
# Run manually: bash scripts/lint-staged-only.sh
# Or integrate with CI by passing a file list as arguments.

set -euo pipefail

if [ "$#" -gt 0 ]; then
  # Files passed as arguments (CI mode)
  FILES="$*"
else
  # Auto-detect staged files (pre-commit mode)
  FILES=$(git diff --cached --name-only --diff-filter=ACM 2>/dev/null | grep -E '\.(ts|tsx)$' || true)
fi

if [ -z "$FILES" ]; then
  echo "No TypeScript files to lint."
  exit 0
fi

echo "Linting the following files:"
echo "$FILES" | sed 's/^/  /'
echo ""

# Use project eslint config
npx eslint --max-warnings 0 $FILES

echo ""
echo "All checks passed."