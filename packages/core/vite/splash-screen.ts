/**
 * B60: ilova yuklanish ekrani (splash) — ikonka o'rniga har bir ilovaning o'z rangi va
 * animatsiyali SVG rasmi. HTML'ga build paytida yoziladi (JS bundle'ga kirmaydi), JS yuklangach
 * `@smy/core` `hideSplash()` uni silliq yashiradi; login'dan keyin `showSplash()` qayta ko'rsatadi.
 *
 * Ranglar faqat design/tokens.css'dan: `--splash-<ilova>-from/-to/-glow` va `--splash-fg/...`.
 * Shu fayl iOS splash rasmlari generatori (scripts/gen-splash.mjs) uchun ham yagona manba.
 */

export type SplashAppId = 'admin' | 'diler' | 'ombor' | 'kuryer' | 'smy';

const SVG_ATTRS =
  'viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

/** Har bir ilovaning rasmi: Agent — do'kon, Kuryer — mashina, Ombor — qutilar, Admin — grafik, SMY — S belgisi. */
const ART: Record<SplashAppId, string> = {
  diler:
    '<g class="bs-store"><path d="M16 40v38h44V40"/><path d="M12 26l6-12h40l6 12z"/>' +
    '<path d="M12 26c0 5 4 8 8.7 8s8.6-3 8.6-8c0 5 4 8 8.7 8s8.7-3 8.7-8c0 5 4 8 8.6 8S64 31 64 26"/>' +
    '<path d="M30 78V58h16v20"/></g>' +
    '<g class="bs-bottle"><path d="M72 46h8M73 46v5c-3 2-4 4-4 7v18a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V58c0-3-1-5-4-7v-5"/><path d="M69 62h14"/></g>' +
    '<g class="bs-check"><circle cx="80" cy="20" r="9" fill="currentColor" stroke="none"/><path d="M76 20l3 3 5-6" style="stroke:var(--sf)"/></g>',
  kuryer:
    '<g class="bs-truck"><path d="M12 30h38v32H12z"/><path d="M50 40h16l10 12v10H50z"/><path d="M56 44h8l6 8H56z"/>' +
    '<g class="bs-wheel"><circle cx="26" cy="66" r="7" style="fill:var(--sf)"/><path d="M26 61v10M21 66h10"/></g>' +
    '<g class="bs-wheel"><circle cx="64" cy="66" r="7" style="fill:var(--sf)"/><path d="M64 61v10M59 66h10"/></g></g>' +
    '<g class="bs-road"><path d="M-20 84h12M4 84h12M28 84h12M52 84h12M76 84h12M100 84h12"/></g>' +
    '<g class="bs-speed"><path d="M2 38h6M0 46h8M2 54h6"/></g>',
  ombor:
    '<path d="M8 86h80"/>' +
    '<g class="bs-box b1"><rect x="14" y="58" width="26" height="26" rx="3"/><path d="M22 58v8h10v-8"/></g>' +
    '<g class="bs-box b2"><rect x="44" y="58" width="26" height="26" rx="3"/><path d="M52 58v8h10v-8"/></g>' +
    '<g class="bs-box b3"><rect x="29" y="30" width="26" height="26" rx="3"/><path d="M37 30v8h10v-8"/></g>',
  admin:
    '<path d="M12 10v74h74"/>' +
    '<rect class="bs-col c1" x="22" y="58" width="10" height="26" rx="2"/>' +
    '<rect class="bs-col c2" x="38" y="46" width="10" height="38" rx="2"/>' +
    '<rect class="bs-col c3" x="54" y="52" width="10" height="32" rx="2"/>' +
    '<rect class="bs-col c4" x="70" y="34" width="10" height="50" rx="2"/>' +
    '<path class="bs-trend" pathLength="100" d="M20 44l16-12 16 8 22-22M66 18h8v8"/>',
  // B108: SMY CONTROL belgisi — olti burchak ichida "S".
  smy:
    '<path class="bs-shield" stroke-width="4" d="M48 4l38 22v44L48 92 10 70V26z"/>' +
    '<path class="bs-tick" pathLength="100" stroke-width="7.5" stroke-linecap="butt" stroke-linejoin="bevel" d="M69 30H39l-13 7.5 44 21-13 7.5H27"/>',
};

/** Rasm ichidagi animatsiyalar (inline SVG va `<img>` SVG uchun bir xil). */
const ART_CSS = [
  // Agent: shisha tebranadi, belgi "tasdiq" bo'lib chiqadi.
  '.bs-bottle{animation:bs-bob 1.8s ease-in-out infinite}',
  '.bs-check{transform-box:fill-box;transform-origin:center;animation:bs-tick-pop 2.4s ease-in-out infinite}',
  // Kuryer: g'ildiraklar aylanadi, yo'l oqadi, mashina silkinadi.
  '.bs-truck{animation:bs-bump .5s ease-in-out infinite alternate}',
  '.bs-wheel{transform-box:fill-box;transform-origin:center;animation:bs-spin .6s linear infinite}',
  '.bs-road{animation:bs-road .6s linear infinite}',
  '.bs-speed{animation:bs-fade 1.2s ease-in-out infinite}',
  // Ombor: qutilar navbat bilan tushib taxlanadi.
  '.bs-box{animation:bs-drop 3s cubic-bezier(.3,1.3,.5,1) infinite both}',
  '.bs-box.b2{animation-delay:.25s}.bs-box.b3{animation-delay:.5s}',
  // Admin: ustunlar o'sadi, trend chizig'i chiziladi.
  '.bs-col{transform-box:fill-box;transform-origin:bottom;animation:bs-grow 2.8s ease-in-out infinite both}',
  '.bs-col.c2{animation-delay:.12s}.bs-col.c3{animation-delay:.24s}.bs-col.c4{animation-delay:.36s}',
  '.bs-trend{stroke-dasharray:100;animation:bs-draw 2.8s ease-in-out infinite both}',
  // SMY: olti burchak "nafas oladi", S chiziladi.
  '.bs-shield{transform-box:fill-box;transform-origin:center;animation:bs-breathe 2.4s ease-in-out infinite}',
  '.bs-tick{stroke-dasharray:100;animation:bs-draw 2.4s ease-in-out infinite both}',
  '@keyframes bs-bob{50%{transform:translateY(-5px) rotate(4deg)}}',
  '@keyframes bs-tick-pop{0%,20%{transform:scale(0);opacity:0}35%{transform:scale(1.2);opacity:1}45%,85%{transform:scale(1);opacity:1}100%{transform:scale(0);opacity:0}}',
  '@keyframes bs-bump{to{transform:translateY(-1.5px)}}',
  '@keyframes bs-spin{to{transform:rotate(1turn)}}',
  '@keyframes bs-road{to{transform:translateX(-24px)}}',
  '@keyframes bs-fade{50%{opacity:.25}}',
  '@keyframes bs-drop{0%{opacity:0;transform:translateY(-46px)}18%{opacity:1;transform:none}80%{opacity:1;transform:none}100%{opacity:0;transform:none}}',
  '@keyframes bs-grow{0%{transform:scaleY(.15)}45%,80%{transform:scaleY(1)}100%{transform:scaleY(.15)}}',
  '@keyframes bs-draw{0%{stroke-dashoffset:100}45%,80%{stroke-dashoffset:0}100%{stroke-dashoffset:-100}}',
  '@keyframes bs-breathe{50%{transform:scale(1.06)}}',
].join('');

/** Splash'dagi katta so'z: BARFF ilovalarida — "BARFF", SMY'da — o'z brendi (B108). */
const WORD: Record<SplashAppId, string> = {
  diler: 'BARFF',
  kuryer: 'BARFF',
  ombor: 'BARFF',
  admin: 'BARFF',
  smy: 'SMY',
};

/** Ilova nomi (splash ostida): katta so'zdan keyin. */
const LABEL: Record<SplashAppId, string> = {
  diler: 'Agent',
  kuryer: 'Kuryer',
  ombor: 'Ombor',
  admin: 'Admin',
  smy: 'CONTROL',
};

/**
 * Splash HTML'i (`#barff-splash`). `still` — iOS rasm generatori uchun (animatsiyasiz, inline SVG).
 * `art` — B61: rasm `<img>` (data URI) bo'lib chiziladi: brauzer uni sahifaning birinchi katta
 * elementi (LCP) deb hisoblaydi — JS kutilmaydi (Lighthouse tezligi).
 */
/** SVG rasmi — `<img>` uchun: ranglar tayyor qiymat (CSS o'zgaruvchilari rasm ichiga o'tmaydi). */
export function splashArtDataUri(id: SplashAppId, colors: { fg: string; sf: string }): string {
  // Nishon 150px, rasm 98px markazda: viewBox chetiga (150/98·96 − 96)/2 ≈ 25.5 qo'shiladi.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" ${SVG_ATTRS.replace('viewBox="0 0 96 96"', 'viewBox="-25.5 -25.5 147 147"')}>` +
    `<style>${ART_CSS}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>` +
    `${ART[id]}</svg>`;
  const resolved = svg.replaceAll('currentColor', colors.fg).replaceAll('var(--sf)', colors.sf);
  return `data:image/svg+xml,${encodeURIComponent(resolved)}`;
}

/** design/tokens.css'dan splash rasmining ranglari. */
export function splashArtColors(tokensCss: string, id: SplashAppId): { fg: string; sf: string } {
  const fg = /--splash-fg:\s*(#[0-9A-Fa-f]{6})/.exec(tokensCss)?.[1];
  if (!fg) throw new Error('design/tokens.css: --splash-fg topilmadi');
  return { fg, sf: splashColorFromTokens(tokensCss, id) };
}

export function splashMarkup(
  id: SplashAppId,
  opts: { still?: boolean; art?: { fg: string; sf: string } } = {},
): string {
  return (
    `<div id="barff-splash" data-app="${id}"${opts.still ? ' data-still=""' : ''} role="status" aria-live="polite" aria-label="${WORD[id]} ${LABEL[id]}">` +
    '<i class="bs-orb a"></i><i class="bs-orb b"></i>' +
    (opts.art && !opts.still
      ? `<div class="bs-badge"><img alt="" width="150" height="150" decoding="sync" src="${splashArtDataUri(id, opts.art)}"></div>`
      : `<div class="bs-badge"><svg ${SVG_ATTRS}>${ART[id]}</svg></div>`) +
    `<div class="bs-word">${WORD[id]}</div>` +
    `<div class="bs-app">${LABEL[id]}</div>` +
    '<div class="bs-bar"></div>' +
    '</div>'
  );
}

/** Splash CSS'i — faqat CSS o'zgaruvchilar (design/tokens.css). */
export function splashCss(id: SplashAppId): string {
  return [
    `#barff-splash{--sf:var(--splash-${id}-from);--st:var(--splash-${id}-to);--sg:var(--splash-${id}-glow);` +
      'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;' +
      'color:var(--splash-fg);background:radial-gradient(120% 70% at 50% 0%,color-mix(in srgb,var(--sg) 45%,transparent),transparent 65%),linear-gradient(165deg,var(--sf),var(--st));' +
      'overflow:hidden;transition:opacity .5s ease,visibility .5s;padding:env(safe-area-inset-top) 24px env(safe-area-inset-bottom)}',
    '#barff-splash.is-done{opacity:0;visibility:hidden;pointer-events:none}',
    '.bs-orb{position:absolute;border-radius:50%;filter:blur(48px);opacity:.5;animation:bs-drift 9s ease-in-out infinite alternate}',
    '.bs-orb.a{width:280px;height:280px;background:var(--sg);top:-90px;left:-90px}',
    '.bs-orb.b{width:320px;height:320px;background:var(--sf);bottom:-110px;right:-110px;animation-delay:-4.5s}',
    '.bs-badge{position:relative;width:150px;height:150px;border-radius:46px;display:grid;place-items:center;background:var(--splash-veil);box-shadow:inset 0 0 0 1px var(--splash-line),var(--splash-shadow);animation:bs-pop .8s cubic-bezier(.2,1.35,.4,1) both}',
    '.bs-badge::after{content:"";position:absolute;inset:-14px;border-radius:58px;border:1.5px solid var(--splash-line);animation:bs-ring 2.4s ease-out infinite}',
    '.bs-badge svg{width:98px;height:98px;overflow:visible}',
    // B61: rasm `<img>` bo'lib, nishon (150px) to'liq — sahifaning birinchi katta elementi (LCP).
    '.bs-badge img{position:absolute;inset:0;width:100%;height:100%}',
    ART_CSS,
    '.bs-word{margin-top:10px;font:800 36px/1 var(--font-display);letter-spacing:.2em;padding-left:.2em;animation:bs-up .7s .15s both}',
    '.bs-app{font:600 16px/1.2 var(--font-body);letter-spacing:.06em;opacity:.86;margin-top:-10px;animation:bs-up .7s .28s both}',
    '.bs-bar{position:absolute;bottom:calc(env(safe-area-inset-bottom) + 64px);width:132px;height:4px;border-radius:4px;background:var(--splash-line);overflow:hidden}',
    '.bs-bar::before{content:"";position:absolute;top:0;bottom:0;width:42%;border-radius:4px;background:var(--splash-fg);animation:bs-load 1.25s ease-in-out infinite}',
    '@keyframes bs-pop{from{transform:scale(.9) rotate(-6deg)}to{transform:none}}',
    '@keyframes bs-up{from{opacity:.4;transform:translateY(14px)}to{opacity:1;transform:none}}',
    '@keyframes bs-ring{0%{opacity:.9;transform:scale(.9)}100%{opacity:0;transform:scale(1.25)}}',
    '@keyframes bs-drift{to{transform:translate(40px,30px) scale(1.15)}}',
    '@keyframes bs-load{0%{left:-42%}100%{left:100%}}',
    '@keyframes bs-bob{50%{transform:translateY(-5px) rotate(4deg)}}',
    '@keyframes bs-tick-pop{0%,20%{transform:scale(0);opacity:0}35%{transform:scale(1.2);opacity:1}45%,85%{transform:scale(1);opacity:1}100%{transform:scale(0);opacity:0}}',
    '@keyframes bs-bump{to{transform:translateY(-1.5px)}}',
    '@keyframes bs-spin{to{transform:rotate(1turn)}}',
    '@keyframes bs-road{to{transform:translateX(-24px)}}',
    '@keyframes bs-fade{50%{opacity:.25}}',
    '@keyframes bs-drop{0%{opacity:0;transform:translateY(-46px)}18%{opacity:1;transform:none}80%{opacity:1;transform:none}100%{opacity:0;transform:none}}',
    '@keyframes bs-grow{0%{transform:scaleY(.15)}45%,80%{transform:scaleY(1)}100%{transform:scaleY(.15)}}',
    '@keyframes bs-draw{0%{stroke-dashoffset:100}45%,80%{stroke-dashoffset:0}100%{stroke-dashoffset:-100}}',
    '@keyframes bs-breathe{50%{transform:scale(1.06)}}',
    '@media (prefers-reduced-motion:reduce){#barff-splash *,#barff-splash *::before,#barff-splash *::after{animation:none!important}}',
    // iOS rasmi: animatsiyasiz, tugal holat (chiziqlar to'liq, qutilar joyida).
    '#barff-splash[data-still] *,#barff-splash[data-still] *::before,#barff-splash[data-still] *::after{animation:none!important}',
    '#barff-splash[data-still] .bs-bar{display:none}',
  ].join('');
}

/** Xavfsizlik: JS umuman ishlamasa ham 12 s dan keyin splash yo'qoladi (xato sahifa ko'rinadi). */
export const SPLASH_FAILSAFE_SCRIPT =
  "setTimeout(function(){var s=document.getElementById('barff-splash');if(s)s.classList.add('is-done')},12000)";

/** design/tokens.css'dan ilova splash rangini o'qish (manifest/APK fon rangi uchun). */
export function splashColorFromTokens(tokensCss: string, id: SplashAppId): string {
  const m = new RegExp(`--splash-${id}-from:\\s*(#[0-9A-Fa-f]{6})`).exec(tokensCss);
  if (!m?.[1]) throw new Error(`design/tokens.css: --splash-${id}-from topilmadi`);
  return m[1];
}
