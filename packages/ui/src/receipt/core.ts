// React'siz qism (portal /c/:code sahifasi uchun ham): matn, QR, ESC/POS, rasm, chop etish.
export {
  RECEIPT_COLS,
  RECEIPT_PAYMENT_LABEL,
  receiptFooter,
  receiptLines,
  receiptPlainText,
  spread,
  wrap,
  type ReceiptLine,
} from './format';
export { encodeEscPos, toCp866, type EscPosOptions } from './escpos';
export { bluetoothPrintSupported, forgetPrinter, isIOS, printViaBluetooth } from './bluetooth';
export { receiptCanvas, receiptPng } from './image';
export { printReceiptHtml } from './print';
export { qrMatrix, qrPath } from './qr';
