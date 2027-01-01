// cPanel / Phusion Passenger startup fayli (docs/DEPLOY.md). Tahrirlamang — build.mjs yaratadi.
// B104: Node 22+ — kompilyatsiya keshi (Passenger jarayonni tez-tez qayta yoqadi; keyingi
// yonishlar tezroq). Eski Node — e'tiborsiz.
try {
  const m = require('node:module');
  if (typeof m.enableCompileCache === 'function') m.enableCompileCache();
} catch {
  // kesh ixtiyoriy
}
import('./server.js').catch((error) => {
  console.error(error);
  process.exit(1);
});
