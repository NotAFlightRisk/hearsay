const DAY_MS = 86_400_000;

export interface Settings {
  RELAY_COLLECTORS?: string;
  RELAY_BUDGET?: string;
  RELAY_RESET_DAY?: string;
}

/** How much of RIS Live the relay takes. With nothing set, it's every collector and no budget */
export function limits({ RELAY_COLLECTORS = '', RELAY_BUDGET, RELAY_RESET_DAY }: Settings) {
  const hosts = RELAY_COLLECTORS.split(',')
    .map((host) => host.trim())
    .filter(Boolean);
  const resetDay = Number(RELAY_RESET_DAY) || 1;
  return {
    subscriptions: hosts.length
      ? hosts.map((host) => ({ type: 'UPDATE', host }))
      : [{ type: 'UPDATE' }],
    budget: Number(RELAY_BUDGET) || Infinity,
    // named for the month it starts in, so with a reset on the 6th, 5 Jan is still December's
    period: (now = Date.now()) => new Date(now - (resetDay - 1) * DAY_MS).toISOString().slice(0, 7)
  };
}
