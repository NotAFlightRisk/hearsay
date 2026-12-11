import { describe, expect, it } from 'vitest';
import { limits } from '../../src/relay/limits.ts';

describe('relay limits', () => {
  it.each([{}, { RELAY_COLLECTORS: '', RELAY_BUDGET: '', RELAY_RESET_DAY: '' }])(
    'takes every collector with no budget when nothing is set',
    (settings) => {
      const { subscriptions, budget, period } = limits(settings);
      expect(subscriptions).toEqual([{ type: 'UPDATE' }]);
      expect(budget).toBe(Infinity);
      expect(period(Date.parse('2027-01-01T00:00:00Z'))).toBe('2027-01');
    }
  );

  it('subscribes to just the collectors it is given', () => {
    expect(limits({ RELAY_COLLECTORS: 'rrc00, rrc06' }).subscriptions).toEqual([
      { type: 'UPDATE', host: 'rrc00' },
      { type: 'UPDATE', host: 'rrc06' }
    ]);
  });

  it('starts each budget on the reset day, even after a short month', () => {
    const { period } = limits({ RELAY_RESET_DAY: '6' });
    expect(period(Date.parse('2027-01-05T23:59:59Z'))).toBe('2026-12');
    expect(period(Date.parse('2027-01-06T00:00:00Z'))).toBe('2027-01');
    expect(period(Date.parse('2027-03-05T12:00:00Z'))).toBe('2027-02');
    expect(period(Date.parse('2027-03-06T00:00:00Z'))).toBe('2027-03');
  });
});
