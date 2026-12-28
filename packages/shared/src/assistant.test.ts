import { describe, expect, it } from 'vitest';
import { assistantAskSchema, splitHeard } from './assistant';

describe('S13: ovozli yordamchi sxemasi', () => {
  it('"ESHITDIM:" qatori ajratiladi', () => {
    expect(splitHeard('ESHITDIM: Nur marketga 5 blok cola\nYozib qo‘ydim.')).toEqual({
      heard: 'Nur marketga 5 blok cola',
      reply: 'Yozib qo‘ydim.',
    });
    expect(splitHeard('**ESHITDIM:** «salom»\nSalom!')).toEqual({
      heard: 'salom',
      reply: 'Salom!',
    });
    expect(splitHeard('Qaysi Alisher?')).toEqual({ heard: '', reply: 'Qaysi Alisher?' });
  });
  it('gap yoki ovoz shart; funksiya nomi qat’iy', () => {
    expect(assistantAskSchema.safeParse({ app: 'diler' }).success).toBe(false);
    expect(assistantAskSchema.safeParse({ app: 'diler', text: 'salom' }).success).toBe(true);
    expect(
      assistantAskSchema.safeParse({
        app: 'diler',
        text: 'x',
        tools: [{ name: 'Bad Name', description: 'xxx' }],
      }).success,
    ).toBe(false);
    expect(
      assistantAskSchema.safeParse({ app: 'diler', audio: { mime: 'audio/wav', data: '<script>' } })
        .success,
    ).toBe(false);
  });
});
