import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { readBody } from '@/server/http';

const schema = z.strictObject({ name: z.string() });
const json = { 'content-type': 'application/json', host: 'game.example' };
const ask = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  readBody(new Request('http://game.example/api/game', { method: 'POST', headers: { ...json, ...headers }, body, duplex: 'half' } as RequestInit), schema);
const status = (answer: unknown) => (answer instanceof Response ? answer.status : 'accepted');

describe('the door', () => {
  it('lets in the page itself and tools without an origin, and nobody else', async () => {
    const body = '{"name":"x"}';
    expect(status(await ask(body))).toBe('accepted');
    expect(status(await ask(body, { origin: 'http://game.example' }))).toBe('accepted');
    expect(status(await ask(body, { origin: 'https://evil.example' }))).toBe(403);
    // Sandboxed frames and redirected forms send the word "null".
    expect(status(await ask(body, { origin: 'null' }))).toBe(403);
    expect(status(await ask(body, { origin: 'not an address' }))).toBe(403);
  });

  it('stops reading a body that is too large instead of storing all of it', async () => {
    let handed = 0;
    const flood = new ReadableStream({
      pull(controller) {
        handed++;
        if (handed > 1000) controller.close();
        else controller.enqueue(new Uint8Array(16_000).fill(97));
      },
    });
    expect(status(await ask(flood))).toBe(413);
    expect(handed).toBeLessThan(10);
  });

  it('puts letters back together that were cut in half on the way', async () => {
    const bytes = new TextEncoder().encode('{"name":"Žluťoučký"}');
    const drip = new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(new Uint8Array([byte]));
        controller.close();
      },
    });
    expect(await ask(drip)).toEqual({ name: 'Žluťoučký' });
  });
});
