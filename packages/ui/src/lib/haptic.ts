/** Android'da muhim harakatda qisqa tebranish (docs/05 §2.10). iOS Safari qo'llamaydi — jim o'tadi. */
export function haptic(durationMs = 10): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // ba'zi brauzerlar foydalanuvchi harakatisiz rad etadi — e'tiborsiz qoldiramiz
    }
  }
}
