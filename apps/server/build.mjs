// API ni bitta dist/server.js fayliga bundle qiladi — serverda `npm install` shart emas (docs/07).
// dist/ tarkibi = cPanel'dagi ilova papkasi: server.js, app.cjs (startup fayli), migrations/, package.json
import { execSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

function gitSha() {
  // BUILD_SHA — deploy.yml (workflow_run'da GITHUB_SHA boshqa commitni ko'rsatishi mumkin).
  const sha = process.env.BUILD_SHA ?? process.env.GITHUB_SHA;
  if (sha) return sha.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

const version = `${pkg.version}+${gitSha()}`;

rmSync('dist', { recursive: true, force: true });

await build({
  entryPoints: ['src/server.ts'],
  outfile: 'dist/server.js',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  sourcemap: true,
  minify: false,
  legalComments: 'none',
  define: { __APP_VERSION__: JSON.stringify(version) },
  // pino-pretty faqat developmentda (transport) — bundle'ga kirmaydi.
  external: ['pino-pretty'],
  // ESM bundle ichidagi CommonJS kutubxonalar uchun `require`, `__dirname`.
  banner: {
    js: [
      "import { createRequire as __createRequire } from 'node:module';",
      "import { fileURLToPath as __fileURLToPath } from 'node:url';",
      "import { dirname as __pathDirname } from 'node:path';",
      'const require = __createRequire(import.meta.url);',
      'const __filename = __fileURLToPath(import.meta.url);',
      'const __dirname = __pathDirname(__filename);',
    ].join('\n'),
  },
  logLevel: 'info',
});

// cPanel "Setup Node.js App" startup fayli. Passenger ilovani `require()` bilan yuklaydi —
// CommonJS o'ram ESM bundle'ni import() qiladi (Node 20 ning barcha versiyalarida ishlaydi).
writeFileSync(
  'dist/app.cjs',
  [
    '// cPanel / Phusion Passenger startup fayli (docs/DEPLOY.md). Tahrirlamang — build.mjs yaratadi.',
    '// B104: Node 22+ — kompilyatsiya keshi (Passenger jarayonni tez-tez qayta yoqadi; keyingi',
    "// yonishlar tezroq). Eski Node — e'tiborsiz.",
    'try {',
    "  const m = require('node:module');",
    "  if (typeof m.enableCompileCache === 'function') m.enableCompileCache();",
    '} catch {',
    '  // kesh ixtiyoriy',
    '}',
    "import('./server.js').catch((error) => {",
    '  console.error(error);',
    '  process.exit(1);',
    '});',
    '',
  ].join('\n'),
);

// Migratsiyalar (node server.js migrate)
cpSync('migrations', 'dist/migrations', { recursive: true });

// cPanel Node.js App uchun minimal package.json (docs/07 §3)
writeFileSync(
  'dist/package.json',
  JSON.stringify(
    {
      name: 'smy-control-server',
      version,
      private: true,
      type: 'module',
      main: 'app.cjs',
      engines: { node: '>=20' },
    },
    null,
    2,
  ) + '\n',
);

console.log(`SMY server ${version} → dist/`);
