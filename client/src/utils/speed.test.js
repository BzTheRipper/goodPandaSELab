import { byUrgency, speedMeta } from './speed.js';

describe('delivery speed helpers', () => {
  it('treats older or unknown orders as Standard', () => {
    expect(speedMeta(undefined).label).toBe('Standard');
    expect(speedMeta('???').label).toBe('Standard');
    expect(speedMeta('LIGHTNING').label).toBe('Lightning');
  });

  it('sorts Lightning, then Priority, then Standard, oldest first within each', () => {
    const order = (id, deliverySpeed, minute) => ({ id, deliverySpeed, createdAt: `2026-11-30T10:${minute}:00Z` });
    const sorted = [
      order('standard-new', 'STANDARD', '30'),
      order('priority', 'PRIORITY', '20'),
      order('lightning-new', 'LIGHTNING', '25'),
      order('legacy-old', undefined, '01'),
      order('lightning-old', 'LIGHTNING', '05'),
    ].sort(byUrgency);
    expect(sorted.map((o) => o.id)).toEqual(['lightning-old', 'lightning-new', 'priority', 'legacy-old', 'standard-new']);
  });
});
