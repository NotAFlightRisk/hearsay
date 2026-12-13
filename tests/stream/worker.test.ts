import { afterEach, expect, it, vi } from 'vitest';
import { OUT_OF_BUDGET, SESSION_EXPIRED } from '../../src/lib/stream/protocol.ts';

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: unknown[] = [];
  onopen?: () => void;
  onclose?: (event: { code: number }) => void;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  close() {}
}

const world = { countries: [], regions: [], dots: [], cities: {}, centres: {} };
type Handler = (event: { data: object }) => Promise<void>;
const tellWorker = (data: object) => (globalThis.onmessage as Handler)({ data });
const relays = () => FakeSocket.all.filter((socket) => new URL(socket.url).pathname === '/feed');
const relay = () => relays().at(-1)!;
const direct = () => FakeSocket.all.find((socket) => socket.url.startsWith('wss://ris-live'))!;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function start() {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', Object.assign(FakeSocket, { OPEN: 1 }));
  vi.stubGlobal('postMessage', vi.fn());
  vi.stubGlobal('onmessage', null);
  vi.stubGlobal('fetch', async () => new Response('US\n1,0,100000'));
  vi.resetModules();
  FakeSocket.all = [];
  await import('../../src/lib/stream/stream.worker.ts');
  tellWorker({
    type: 'start',
    base: 'http://hearsay.test',
    world,
    level: 'standard',
    token: 'test-token'
  });
  await vi.waitFor(() => expect(relay()).toBeDefined());
}

it('asks the relay about a network picked before it opened, once it does', async () => {
  await start();
  expect(new URL(relay().url).searchParams.get('token')).toBe('test-token');

  await tellWorker({ type: 'inspect', asn: 13335 });
  expect(relay().sent).toEqual([]);
  relay().open();
  expect(relay().sent).toEqual([
    { type: 'level', level: 'standard' },
    { type: 'inspect', asn: 13335 }
  ]);
});

it('says so when the relay is out of budget, and goes to RIS direct', async () => {
  await start();
  relay().open();
  relay().onclose?.({ code: OUT_OF_BUDGET });
  expect(postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: 'status', source: 'direct', relayDown: 'budget' })
  );
});

it('says so when the relay never answers, and goes to RIS direct', async () => {
  await start();
  relay().onclose?.({ code: 1006 });
  expect(postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: 'status', source: 'direct', relayDown: 'unreachable' })
  );
});

it('gets a new token to go back to the relay, as each one only works once', async () => {
  await start();
  relay().open();
  relay().onclose?.({ code: 1006 });
  await vi.advanceTimersByTimeAsync(2000);
  expect(postMessage).toHaveBeenCalledWith({ type: 'token' });
  expect(relays()).toHaveLength(1);

  await tellWorker({ type: 'token', token: 'next-token' });
  expect(new URL(relay().url).searchParams.get('token')).toBe('next-token');
});

it("says the relay isn't answering when there's no new token for it", async () => {
  await start();
  relay().open();
  relay().onclose?.({ code: 1006 });
  direct().open();
  await vi.advanceTimersByTimeAsync(2000);
  await tellWorker({ type: 'token' });
  expect(postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: 'status', source: 'direct', relayDown: 'unreachable' })
  );
});

it('stays off the relay after a session times out, till someone comes back to the tab', async () => {
  await start();
  relay().open();
  relay().onclose?.({ code: SESSION_EXPIRED });
  expect(postMessage).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: 'status', source: 'direct', relayDown: 'expired' })
  );
  await vi.advanceTimersByTimeAsync(15 * 60_000);
  expect(postMessage).not.toHaveBeenCalledWith({ type: 'token' });

  await tellWorker({ type: 'pause' });
  await tellWorker({ type: 'resume' });
  expect(postMessage).toHaveBeenLastCalledWith({ type: 'token' });
});
