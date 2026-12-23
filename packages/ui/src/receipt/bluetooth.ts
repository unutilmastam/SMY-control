/**
 * Web Bluetooth orqali termo-printerga yuborish (docs/14 §3.3). Faqat Android Chrome:
 * iPhone/iPad Safari Web Bluetooth'ni qo'llamaydi — usul iOS'da ko'rsatilmaydi.
 */
interface BtCharacteristic {
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
  writeValue: (data: BufferSource) => Promise<void>;
}
interface BtService {
  getCharacteristics: () => Promise<BtCharacteristic[]>;
}
interface BtServer {
  connected: boolean;
  getPrimaryServices: () => Promise<BtService[]>;
  disconnect: () => void;
}
interface BtDevice {
  id: string;
  name?: string;
  gatt?: { connect: () => Promise<BtServer> };
}
interface BtApi {
  requestDevice: (opts: {
    acceptAllDevices?: boolean;
    filters?: { services: (string | number)[] }[];
    optionalServices?: (string | number)[];
  }) => Promise<BtDevice>;
  getDevices?: () => Promise<BtDevice[]>;
}

/** Ko'p tarqalgan arzon ESC/POS printer servislari. */
const PRINTER_SERVICES: (string | number)[] = [
  0x18f0,
  0xff00,
  0xffe0,
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
];
const STORAGE_KEY = 'barff-bt-printer';
const CHUNK = 180;

function api(): BtApi | null {
  if (typeof navigator === 'undefined') return null;
  return (navigator as Navigator & { bluetooth?: BtApi }).bluetooth ?? null;
}

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  );
}

export function bluetoothPrintSupported(): boolean {
  return api() !== null && !isIOS();
}

async function findDevice(bt: BtApi): Promise<BtDevice> {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && bt.getDevices) {
    const known = (await bt.getDevices()).find((d) => d.id === saved);
    if (known) return known;
  }
  const device = await bt.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICES,
  });
  localStorage.setItem(STORAGE_KEY, device.id);
  return device;
}

async function writable(server: BtServer): Promise<BtCharacteristic> {
  for (const service of await server.getPrimaryServices()) {
    for (const ch of await service.getCharacteristics()) {
      if (ch.properties.write || ch.properties.writeWithoutResponse) return ch;
    }
  }
  throw new Error('Printer yozish kanali topilmadi');
}

/** Baytlarni printerga yuborish. Birinchi marta qurilma tanlash oynasi chiqadi, keyin eslab qoladi. */
export async function printViaBluetooth(data: Uint8Array): Promise<void> {
  const bt = api();
  if (!bt) throw new Error('Web Bluetooth yo‘q');
  const device = await findDevice(bt);
  if (!device.gatt) throw new Error('Printer ulanmadi');
  const server = await device.gatt.connect();
  try {
    const ch = await writable(server);
    for (let i = 0; i < data.length; i += CHUNK) {
      const part = data.slice(i, i + CHUNK);
      if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) {
        await ch.writeValueWithoutResponse(part);
      } else {
        await ch.writeValue(part);
      }
    }
  } finally {
    server.disconnect();
  }
}

export function forgetPrinter(): void {
  localStorage.removeItem(STORAGE_KEY);
}
