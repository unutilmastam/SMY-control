import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Brauzer build'idan zod'ning JSON Schema generatori chiqariladi (docs/15 §C, SAVOLLAR 122).
 *
 * `zod/v4/classic/schemas.js` har bir sxemaga `.toJSONSchema()` usulini ulaydi va shu sabab
 * `core/json-schema-processors.js` + `core/to-json-schema.js` (~18 KB xom, ~5 KB gzip) har bir
 * ilovaning boshlang'ich JS'iga tushadi. Frontend JSON Schema yaratmaydi (u faqat API Swagger'ida,
 * server build'i bu plaginni ishlatmaydi). Modullar o'rniga bir xil eksportli "stub" beriladi:
 * chaqirilsa aniq xato tashlaydi, `aggregateChecks` (faqat `.minLength` kabi getterlar) — bo'sh.
 */
const TARGETS = ['json-schema-processors.js', 'to-json-schema.js'] as const;
const PREFIX = '\0barff-zod-slim:';

function zodCoreDir(): string {
  const require = createRequire(import.meta.url);
  const pkg = require.resolve('zod/package.json', {
    paths: [join(dirname(new URL(import.meta.url).pathname), '../../shared')],
  });
  return join(dirname(pkg), 'v4', 'core');
}

/** Haqiqiy moduldagi eksport nomlari (zod yangilansa ham mos qoladi). */
function exportNames(file: string): string[] {
  const src = readFileSync(file, 'utf8');
  const names = new Set<string>();
  for (const m of src.matchAll(/export\s+(?:const|function|let|class)\s+([A-Za-z_$][\w$]*)/g)) {
    if (m[1]) names.add(m[1]);
  }
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of (m[1] ?? '').split(',')) {
      const name = part
        .trim()
        .split(/\s+as\s+/)
        .pop()
        ?.trim();
      if (name) names.add(name);
    }
  }
  return [...names];
}

function stubSource(names: readonly string[]): string {
  const lines = [
    "const off = () => { throw new Error('zod JSON Schema brauzer build’ida o‘chirilgan (zod-slim)'); };",
  ];
  for (const n of names) {
    if (n === 'aggregateChecks') lines.push('export const aggregateChecks = () => ({});');
    else if (n === 'allProcessors') lines.push('export const allProcessors = {};');
    else if (n.startsWith('create')) lines.push(`export const ${n} = () => off;`);
    else lines.push(`export const ${n} = off;`);
  }
  return lines.join('\n');
}

export function zodSlim(): Plugin {
  const dir = zodCoreDir();
  const stubs = new Map<string, string>(
    TARGETS.map((t) => [t, stubSource(exportNames(join(dir, t)))]),
  );
  return {
    name: 'barff-zod-slim',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer?.includes('/zod/')) return null;
      const target = TARGETS.find((t) => source.endsWith(`/${t}`));
      return target ? `${PREFIX}${target}` : null;
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      return stubs.get(id.slice(PREFIX.length)) ?? null;
    },
  };
}
