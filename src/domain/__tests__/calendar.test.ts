import { dayToOpen, monthGrid, monthOf, monthRange, shiftMonth } from '../calendar';

describe('calendar (1.6.4)', () => {
  it('lays a month out in weeks from Monday', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const weeks = monthGrid('2026-12');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('a month that starts on a Monday has no gap, one that starts on a Sunday has six', () => {
    // June 2026 starts on a Monday; November 2026, on a Sunday.
    expect(monthGrid('2026-06')[0][0]).toBe('2026-06-01');
    const november = monthGrid('2026-11');
    expect(november[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(november).toHaveLength(6);
    expect(november[5]).toEqual(['2026-11-30', null, null, null, null, null, null]);
  });

  it('February has 28 days, or 29 in a leap year', () => {
    expect(monthGrid('2026-02').flat().filter(Boolean)).toHaveLength(28);
    expect(monthGrid('2028-02').flat().filter(Boolean)).toHaveLength(29);
    // February 2027 starts on a Monday: four whole weeks.
    expect(monthGrid('2027-02')).toHaveLength(4);
  });

  it('moves between months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-03', -14)).toBe('2025-01');
    expect(shiftMonth('2026-05', 0)).toBe('2026-05');
  });

  it('goes from the first record to this month', () => {
    expect(monthRange(['2026-11-03', '2024-03-04', '2026-12-01'], '2026-12-05')).toEqual({ first: '2024-03', last: '2026-12' });
    expect(monthRange([], '2026-12-05')).toEqual({ first: '2026-12', last: '2026-12' });
    // Something dated after today (a phone with the wrong date) does not open months to come.
    expect(monthRange(['2027-01-02'], '2026-12-05')).toEqual({ first: '2026-12', last: '2026-12' });
  });

  it('opens this month on today and another on its last day with something', () => {
    const recorded = ['2026-12-03', '2026-11-28', '2026-11-30', '2026-11-02'];
    expect(monthOf('2026-12-05')).toBe('2026-12');
    expect(dayToOpen('2026-12', '2026-12-05', recorded)).toBe('2026-12-05');
    expect(dayToOpen('2026-11', '2026-12-05', recorded)).toBe('2026-11-30');
    expect(dayToOpen('2026-10', '2026-12-05', recorded)).toBeNull();
  });
});
