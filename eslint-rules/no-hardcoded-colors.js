/**
 * no-hardcoded-colors
 *
 * Enforces the use of CSS custom properties (--color-*) instead of
 * raw hex, rgb/rgba, and named Tailwind color utilities.
 *
 * Allowed exceptions:
 *   – palette.ts, themePalettes.ts (legitimate palette definitions)
 *   – index.css (root token declarations)
 *   – Print @media blocks
 */

export default {
  rules: {
    'no-hardcoded-colors': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow raw hex/rgb colors and named Tailwind color classes. Use CSS custom properties (var(--color-*)) or the statusColors utility instead.',
        },
        schema: [],
        messages: {
          noHex: 'Hardcoded hex color "{{color}}" is not allowed. Use var(--color-*) or the statusColors utility.',
          noRgb: 'Hardcoded rgb/rgba color "{{color}}" is not allowed. Use var(--color-*) or the statusColors utility.',
          noTailwindColor: 'Named Tailwind color class "{{cls}}" is not allowed. Use theme-driven utilities or CSS custom properties.',
        },
      },
      create(context) {
        const filePath = context.filename || context.getFilename();
        const sourceCode = context.sourceCode || context.getSourceCode();

        // Skip palette definition files and the statusColors utility itself
        if (
          filePath.includes('palette.ts') ||
          filePath.includes('themePalettes.ts') ||
          filePath.includes('statusColors.ts')
        ) {
          return {};
        }

        const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{3}){1,2}(?:[0-9a-fA-F]{2})?\b/g;
        const RGB_COLOR_RE = /rgba?\s*\([^)]*\)/gi;
        const TAILWIND_COLOR_RE = /(?:bg|text|border|ring|shadow|fill|stroke|outline|decoration|accent|caret|divide|from|to|via|placeholder|selection)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|black|white|transparent|current)-(?:50|100|200|300|400|500|600|700|800|900|950)\b/g;

        function checkString(node, value) {
          if (!value || typeof value !== 'string') return;

          // Allow CSS var() references entirely
          if (value.includes('var(--color-')) return;

          // Allow pure white / black for contrast
          const lower = value.toLowerCase();
          if (lower === '#fff' || lower === '#ffffff' || lower === '#000' || lower === '#000000') return;

          // Check hex colors
          const hexMatches = value.match(HEX_COLOR_RE);
          if (hexMatches) {
            hexMatches.forEach((color) => {
              const c = color.toLowerCase();
              if (c === '#fff' || c === '#ffffff' || c === '#000' || c === '#000000') return;
              context.report({
                node,
                messageId: 'noHex',
                data: { color },
              });
            });
          }

          // Check rgb/rgba
          const rgbMatches = value.match(RGB_COLOR_RE);
          if (rgbMatches) {
            rgbMatches.forEach((color) => {
              context.report({
                node,
                messageId: 'noRgb',
                data: { color },
              });
            });
          }

          // Check named Tailwind color classes
          const tailwindMatches = value.match(TAILWIND_COLOR_RE);
          if (tailwindMatches) {
            tailwindMatches.forEach((cls) => {
              context.report({
                node,
                messageId: 'noTailwindColor',
                data: { cls },
              });
            });
          }
        }

        return {
          Literal(node) {
            if (typeof node.value === 'string') {
              checkString(node, node.value);
            }
          },
          JSXAttribute(node) {
            if (node.value && node.value.type === 'Literal' && typeof node.value.value === 'string') {
              const attrName = node.name?.name || '';
              if (attrName === 'className' || attrName === 'class' || attrName === 'style') {
                checkString(node.value, node.value.value);
              }
            }
            if (node.value && node.value.type === 'JSXExpressionContainer') {
              const expr = node.value.expression;
              if (expr && expr.type === 'TemplateLiteral') {
                expr.quasis.forEach((q) => {
                  checkString(q, q.value?.raw || '');
                });
              }
            }
          },
          TemplateElement(node) {
            const raw = node.value?.raw || '';
            checkString(node, raw);
          },
          Property(node) {
            if (node.value && node.value.type === 'Literal' && typeof node.value.value === 'string') {
              const keyName = node.key?.name || node.key?.value || '';
              if (['background', 'backgroundColor', 'color', 'borderColor', 'fill', 'stroke', 'outlineColor'].includes(keyName)) {
                checkString(node.value, node.value.value);
              }
            }
          },
        };
      },
    },
  },
};