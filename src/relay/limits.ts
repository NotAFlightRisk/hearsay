const DAY_MS = 86_400_000;

export interface Settings {
  RELAY_COLLECTORS?: string;
  RELAY_BUDGET?: string;
  RELAY_RESET_DAY?: string;
}

/** What the relay listens to. Unset, it's every collector with no budget */
export function limits({ RELAY_COLLECTORS = '', RELAY_BUDGET, RELAY_RESET_DAY }: Settings) {
  const hosts = RELAY_COLLECTORS.split(',')
    .map((host) => host.trim())
    .filter(Boolean);
  const shift = ((Number(RELAY_RESET_DAY) || 1) - 1) * DAY_MS;
  return {
    subscriptions: hosts.length
      ? hosts.map((host) => ({ type: 'UPDATE', host }))
      : [{ type: 'UPDATE' }],
    budget: Number(RELAY_BUDGET) || Infinity,
    // named for the month it starts in, so 5 Jan is December's on a 6th reset
    period: (now = Date.now()) => new Date(now - shift).toISOString().slice(0, 7)
  };
}
