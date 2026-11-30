import { money } from '../../utils/format.js';
import styles from './SpeedPicker.module.css';

const OPTIONS = [
  { value: 'STANDARD', title: 'Standard', text: 'Normal queue' },
  { value: 'PRIORITY', title: 'Priority', text: 'Cooked and sent before Standard orders', feeKey: 'priorityFee' },
  { value: 'LIGHTNING', title: 'Lightning', text: 'Cooked and sent first of all', feeKey: 'lightningFee' },
];

/** Extra charge per order for a speed, from the public settings. */
export const speedExtra = (pricing, speed) => {
  const key = OPTIONS.find((o) => o.value === speed)?.feeKey;
  return key ? Number(pricing?.[key] || 0) : 0;
};

/**
 * Three radio cards for how soon the order is cooked and dispatched.
 * `standardOnly` (a scheduled order) disables the faster choices.
 */
export default function SpeedPicker({ value, onChange, pricing, standardOnly = false, perOrder = false }) {
  return (
    <fieldset className={styles.group}>
      <legend className="visually-hidden">Delivery speed</legend>
      {OPTIONS.map((option) => {
        // Without prices from the server, a faster choice can't be offered honestly.
        const disabled = Boolean(option.feeKey) && (standardOnly || pricing?.[option.feeKey] === undefined);
        const extra = speedExtra(pricing, option.value);
        return (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name="deliverySpeed"
              value={option.value}
              checked={value === option.value}
              disabled={disabled}
              onChange={() => onChange(option.value)}
            />
            <span className={styles.card}>
              <span className={styles.title}>{option.title}</span>
              <span className={styles.text}>{option.text}</span>
              <span className={styles.price}>
                {!option.feeKey ? 'No extra' : pricing?.[option.feeKey] === undefined ? '—' : `+${money(extra)}${perOrder ? ' each' : ''}`}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
