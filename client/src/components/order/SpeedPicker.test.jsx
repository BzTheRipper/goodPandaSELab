import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SpeedPicker, { speedExtra } from './SpeedPicker.jsx';

const pricing = { priorityFee: 30, lightningFee: 60 };
// Match the start of the card's label: other cards mention "Standard" in their description.
const radio = (name) => screen.getByRole('radio', { name: new RegExp(`^${name}`) });

describe('SpeedPicker', () => {
  it('prices each speed from the settings', () => {
    expect(speedExtra(pricing, 'STANDARD')).toBe(0);
    expect(speedExtra(pricing, 'PRIORITY')).toBe(30);
    expect(speedExtra(pricing, 'LIGHTNING')).toBe(60);
    expect(speedExtra(undefined, 'PRIORITY')).toBe(0);
  });

  it('reports the choice the customer clicks', async () => {
    const onChange = vi.fn();
    render(<SpeedPicker value="STANDARD" onChange={onChange} pricing={pricing} />);
    expect(radio('Standard').checked).toBe(true);
    await userEvent.click(radio('Lightning'));
    expect(onChange).toHaveBeenCalledWith('LIGHTNING');
  });

  it('offers only Standard for scheduled orders or when prices are unknown', () => {
    const { unmount } = render(<SpeedPicker value="STANDARD" onChange={() => {}} pricing={pricing} standardOnly />);
    expect(radio('Standard').disabled).toBe(false);
    expect(radio('Priority').disabled).toBe(true);
    expect(radio('Lightning').disabled).toBe(true);
    unmount();

    render(<SpeedPicker value="STANDARD" onChange={() => {}} pricing={undefined} />);
    expect(radio('Priority').disabled).toBe(true);
  });
});
