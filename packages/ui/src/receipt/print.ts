/**
 * PDF / chop etish (docs/14 §3.4): tizim oynasi (iOS AirPrint, Android Print, "PDF sifatida
 * saqlash"). Alohida oyna emas — PWA standalone'da ham ishlaydi: vaqtincha print-blok qo'shiladi.
 */
export function printReceiptHtml(html: string, widthMm: number): void {
  const root = document.createElement('div');
  root.id = 'barff-receipt-print';
  root.innerHTML = html;
  const style = document.createElement('style');
  style.textContent = `
@media screen { #barff-receipt-print { display: none; } }
@media print {
  @page { size: ${String(widthMm)}mm auto; margin: 4mm; }
  body > *:not(#barff-receipt-print) { display: none !important; }
  #barff-receipt-print { display: block; color: #000; background: #fff; }
  #barff-receipt-print pre { font: 10pt/1.35 "JetBrains Mono", ui-monospace, monospace; margin: 0; white-space: pre-wrap; }
  #barff-receipt-print svg { display: block; width: 32mm; height: 32mm; margin: 2mm auto; }
}`;
  document.head.append(style);
  document.body.append(root);
  const cleanup = () => {
    root.remove();
    style.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  // Ba'zi brauzerlarda afterprint kelmaydi.
  window.setTimeout(cleanup, 60_000);
}
