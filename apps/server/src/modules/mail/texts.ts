import { RESET_TOKEN_TTL_MIN } from '@smy/shared';

/** S3: xat matnlari (o'zbek / rus). HTML — oddiy; havola matnda ham bor. */
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${String(c.charCodeAt(0))};`);

function wrap(inner: string): string {
  return (
    '<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111">' +
    '<p style="font-size:18px;font-weight:bold;margin:0 0 16px">SMY Control</p>' +
    inner +
    '<p style="color:#777;font-size:12px;margin-top:24px">SMY Control — loyihalar boshqaruv tizimi</p></div>'
  );
}

export function resetMail(p: { name: string; link: string; locale: string }) {
  const ru = p.locale === 'ru';
  const min = String(RESET_TOKEN_TTL_MIN);
  const subject = ru ? 'SMY Control — восстановление пароля' : 'SMY Control — parolni tiklash';
  const lines = ru
    ? [
        `Здравствуйте, ${p.name}!`,
        'Вы запросили восстановление пароля SMY Control. Чтобы задать новый пароль, откройте ссылку:',
        p.link,
        `Ссылка действует ${min} минут и только один раз.`,
        'Если это были не вы — просто проигнорируйте письмо, пароль не изменится.',
      ]
    : [
        `Assalomu alaykum, ${p.name}!`,
        'SMY Control parolingizni tiklash so‘raldi. Yangi parol qo‘yish uchun havolani oching:',
        p.link,
        `Havola ${min} daqiqa va faqat bir marta amal qiladi.`,
        'Agar buni siz so‘ramagan bo‘lsangiz — xatga e’tibor bermang, parol o‘zgarmaydi.',
      ];
  const button = ru ? 'Задать новый пароль' : 'Yangi parol qo‘yish';
  const html = wrap(
    `<p>${esc(lines[0] ?? '')}</p><p>${esc(lines[1] ?? '')}</p>` +
      `<p><a href="${esc(p.link)}" style="display:inline-block;background:#e11d2e;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none"><strong>${esc(button)}</strong></a></p>` +
      `<p>${esc(lines[3] ?? '')}</p><p>${esc(lines[4] ?? '')}</p>`,
  );
  return { subject, text: lines.join('\n\n'), html };
}

export function testMail() {
  const text =
    'Bu SMY Control tizimidan sinov xati. Pochta to‘g‘ri sozlangan — parolni tiklash xatlari shu manzildan yuboriladi.';
  return { subject: 'SMY Control — sinov xati', text, html: wrap(`<p>${esc(text)}</p>`) };
}

/** Muhim hodisa (loyiha oflayn va h.k.) — pochtaga nusxa. */
export function alertMail(p: { title: string; body: string | null; link: string }) {
  const text = [p.title, p.body ?? '', p.link].filter(Boolean).join('\n\n');
  const html = wrap(
    `<p><strong>${esc(p.title)}</strong></p>` +
      (p.body ? `<p>${esc(p.body)}</p>` : '') +
      `<p><a href="${esc(p.link)}">${esc(p.link)}</a></p>`,
  );
  return { subject: `SMY Control — ${p.title}`, text, html };
}
