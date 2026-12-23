/**
 * Chek oynasi (docs/14) — og'ir qism (QR, ESC/POS, canvas): ilovalar faqat lazy import qiladi
 * (`@smy/core/receipt`), asosiy bundle'ga tushmaydi (docs/15 §C).
 */
export { ReceiptSheet } from './ReceiptSheet';
export { createReceipt, markPrinted, publicReceiptUrl } from './api';
export { InvoiceSheet } from './InvoiceSheet';
export { shareOrDownload } from './share';
