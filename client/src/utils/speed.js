/** Delivery speeds, as saved on an order by the server. `rank`: lower is served first. */
export const SPEEDS = {
  LIGHTNING: { label: 'Lightning', tone: 'danger', rank: 0 },
  PRIORITY: { label: 'Priority', tone: 'warning', rank: 1 },
  STANDARD: { label: 'Standard', tone: 'neutral', rank: 2 },
};

/** Unknown or missing (older orders) counts as Standard. */
export const speedMeta = (speed) => SPEEDS[speed] || SPEEDS.STANDARD;

/** Queue order for active work: Lightning, Priority, Standard; the longest-waiting first within each. */
export const byUrgency = (a, b) =>
  speedMeta(a.deliverySpeed).rank - speedMeta(b.deliverySpeed).rank || new Date(a.createdAt) - new Date(b.createdAt);
