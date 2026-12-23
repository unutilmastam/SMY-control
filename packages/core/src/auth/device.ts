import {
  deviceStartResponseSchema,
  deviceStatusSchema,
  type AccessCodeApp,
  type DeviceAppealRequest,
  type DeviceStatusInfo,
} from '@smy/shared';
import { http } from '../api/http';

/**
 * B25 — hodim qurilmasi (docs/16 §6). Token faqat shu brauzerda (localStorage, ilova bo'yicha).
 * Token yo'qolsa (ma'lumotlar tozalansa) — yangi qurilma, maxfiy kod qayta so'raladi.
 */
const keyOf = (app: AccessCodeApp) => `barff.device.${app}`;

export function readDeviceToken(app: AccessCodeApp): string | null {
  try {
    return localStorage.getItem(keyOf(app));
  } catch {
    return null;
  }
}

function writeDeviceToken(app: AccessCodeApp, token: string | null) {
  try {
    if (token) localStorage.setItem(keyOf(app), token);
    else localStorage.removeItem(keyOf(app));
  } catch {
    // private rejim — har safar kod so'raladi
  }
}

export interface DeviceState extends DeviceStatusInfo {
  token: string;
}

/** Joriy holat; token yo'q yoki bekor qilingan bo'lsa — yangisi olinadi. */
export async function loadDevice(app: AccessCodeApp): Promise<DeviceState> {
  let token = readDeviceToken(app);
  if (token) {
    const st = await http('/auth/device/status', deviceStatusSchema, {
      method: 'POST',
      body: { deviceToken: token },
    });
    if (st.status !== 'REVOKED') return { ...st, token };
  }
  const started = await http('/auth/device/start', deviceStartResponseSchema, {
    method: 'POST',
    body: { app },
  });
  token = started.deviceToken;
  writeDeviceToken(app, token);
  const st = await http('/auth/device/status', deviceStatusSchema, {
    method: 'POST',
    body: { deviceToken: token },
  });
  return { ...st, token };
}

/** Boshqa hodim shu telefondan kirmoqchi — yangi qurilma (yana kod so'raladi). */
export function forgetDevice(app: AccessCodeApp) {
  writeDeviceToken(app, null);
}

export async function unlockDevice(token: string, code: string): Promise<DeviceStatusInfo> {
  return http('/auth/device/unlock', deviceStatusSchema, {
    method: 'POST',
    body: { deviceToken: token, code },
  });
}

export async function sendDeviceAppeal(
  body: Omit<DeviceAppealRequest, 'deviceToken'> & { deviceToken: string },
): Promise<DeviceStatusInfo> {
  return http('/auth/device/appeal', deviceStatusSchema, { method: 'POST', body });
}
