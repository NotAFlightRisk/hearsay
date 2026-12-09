import { afterEach, describe, expect, it, vi } from 'vitest';
import { verified } from '../../src/relay/turnstile.ts';

const request = () =>
  new Request('https://hearsay.peng.ly/feed', {
    headers: { 'CF-Connecting-IP': '192.0.2.1' }
  });

afterEach(() => vi.unstubAllGlobals());

describe('Turnstile verification', () => {
  it('rejects a failed Turnstile check', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ success: false })))
    );
    expect(await verified(request(), 'bad', 'secret')).toBe(false);
  });

  it('accepts a matching hostname and action', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          Response.json({ success: true, hostname: 'hearsay.peng.ly', action: 'feed' })
        )
      )
    );
    expect(await verified(request(), 'good', 'secret')).toBe(true);
    const call = vi.mocked(fetch).mock.calls[0];
    const body = call[1]?.body as URLSearchParams;
    expect(body.get('remoteip')).toBe('192.0.2.1');
  });
});
