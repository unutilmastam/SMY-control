// design/icons/*.svg → src/icons/generated/*.tsx (SVGR). Ishga tushirish: pnpm --filter @smy/ui icons
import { readdir, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from '@svgr/core';
import prettier from 'prettier';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(here, '../../../design/icons');
const OUT = resolve(here, '../src/icons/generated');

const pascal = (name) =>
  name
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');

const template = (variables, { tpl }) => tpl`
import { SvgIcon } from '../SvgIcon';
import type { IconProps } from '../types';

export function ${variables.componentName}(props: IconProps) {
  return ${variables.jsx};
}
`;

const files = (await readdir(SRC)).filter((f) => f.endsWith('.svg')).sort();
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const prettierConfig = await prettier.resolveConfig(OUT);

const names = [];
for (const file of files) {
  const slug = basename(file, '.svg');
  const name = pascal(slug);
  names.push([slug, name]);
  const svg = await readFile(join(SRC, file), 'utf8');
  const code = await transform(
    svg,
    {
      plugins: ['@svgr/plugin-svgo', '@svgr/plugin-jsx'],
      typescript: true,
      jsxRuntime: 'automatic',
      expandProps: 'end',
      template,
      svgProps: {
        width: '{size}',
        height: '{size}',
        role: "{title ? 'img' : undefined}",
        'aria-hidden': '{title ? undefined : true}',
        focusable: 'false',
      },
      svgoConfig: {
        plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false } } }],
      },
    },
    { componentName: name },
  );
  // Umumiy qobiq (SvgIcon): atributlar, <title> va props — bir joyda. Faqat ichki shakllar qoladi.
  const opening = code.match(/<svg[^>]*>/)?.[0] ?? '';
  if (!/strokeWidth=\{1\.75\}/.test(opening) || !/viewBox="0 0 24 24"/.test(opening)) {
    throw new Error(`${file}: kutilmagan <svg> atributlari — SvgIcon qobig'iga mos emas`);
  }
  const withTitle = code
    .replace(/<svg[^>]*>/, '<SvgIcon {...props}>')
    .replace('</svg>', '</SvgIcon>');
  const header = `// AVTOMATIK YARATILGAN — tahrirlamang. Manba: design/icons/${file}\n`;
  await writeFile(
    join(OUT, `${name}.tsx`),
    await prettier.format(header + withTitle, { ...prettierConfig, parser: 'typescript' }),
  );
}

const HEAD = '// AVTOMATIK YARATILGAN — tahrirlamang. `pnpm --filter @smy/ui icons`\n';
const index = HEAD + names.map(([, n]) => `export { ${n} } from './${n}';`).join('\n') + '\n';
const list =
  HEAD +
  'export const ICON_NAMES = [\n' +
  names.map(([slug, n]) => `  ['${slug}', '${n}'],`).join('\n') +
  '\n] as const;\n';
for (const [file, code] of [
  ['index.ts', index],
  ['names.ts', list],
]) {
  await writeFile(
    join(OUT, file),
    await prettier.format(code, { ...prettierConfig, parser: 'typescript' }),
  );
}
console.log(`${names.length} ta ikonka yaratildi → ${OUT}`);
