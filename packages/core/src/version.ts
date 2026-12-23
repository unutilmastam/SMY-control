declare const __APP_VERSION__: string | undefined;

/** Build paytida Vite `define` orqali (versiya + git sha); dev'da — "dev". */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
