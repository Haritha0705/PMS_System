/**
 * Component: SalaryBreakdown.tsx — sales (annual cycle) rows
 */

import { describe, it, expect } from 'vitest';
import { buildBreakdownRows } from '../../components/SalaryBreakdown';
import type { MonthlyPaysheet } from '../../types';

const base: MonthlyPaysheet = {
  codeNo: 'E001', payMonth: '2026-05', role: 'PGM',
  achieve: 550_000_000, allowance: 0, nopay: 0, late: 0, lateHours: 0, lateMinutes: 0,
  epfAvailability: true, etfAvailability: true, welfare: 0, otherOffer: 0,
  customEarningName: '', customEarningAmount: 0, customDeductionName: '', customDeductionAmount: 0,
  basicSalary: 700_000, achievedSalary: 700_000, assignedTarget: 550_000_000, achievementPct: 1,
  grossSalary: 700_000, generalAllowance: 0, netSalary: 644_000, epfEmployee: 56_000,
  cycle: 2, cycleMonth: 3, prevCarryForward: 125_000_000, carryForward: 0,
  totalAchieved: 1_822_500_000, totalSalaryPaid: 1_890_000,
  remainingTarget: 6_277_500_000, remainingSalary: 6_510_000, annualTargetCompleted: false,
};

const row = (rows: ReturnType<typeof buildBreakdownRows>, step: string) => rows.find((r) => r.step === step);

describe('buildBreakdownRows — sales EPF', () => {
  const epfRow = (ps: MonthlyPaysheet) => row(buildBreakdownRows(ps), 'EPF — Employee (8%)');

  it('names the fixed value when it was used', () => {
    const r = epfRow({ ...base, epfEmployee: 14_000 });
    expect(r?.formula).toContain((175_000).toLocaleString('en-IN', { minimumFractionDigits: 2 }));
    expect(r?.formula).toContain('fixed value');
  });

  it('names the salary earned below 25% and on paysheets saved before the fixed values', () => {
    expect(epfRow({ ...base, achievedSalary: 70_000, epfEmployee: 5_600 })?.formula).toContain('salary earned');
    expect(epfRow(base)?.formula).toContain('salary earned');
  });
});

describe('buildBreakdownRows — sales role', () => {
  const rows = buildBreakdownRows(base);

  it('shows the cycle position', () => expect(row(rows, 'Annual Cycle')?.result).toBe('3 / 12'));
  it("shows this month's target reduced by the carry", () => {
    expect(row(rows, 'Previous Carry Forward')?.result).toBe((125_000_000).toLocaleString('en-IN', { minimumFractionDigits: 2 }));
    expect(row(rows, "This Month's Target")?.formula).toContain('carry');
  });
  it('shows salary earned at full monthly salary', () =>
    expect(row(rows, 'Salary Earned')?.formula).toContain('full monthly salary'));
  it('has no old vehicle / fuel / ORC / months-of-service rows', () => {
    const steps = rows.map((r) => r.step);
    expect(steps).not.toContain('Vehicle Allowance');
    expect(steps).not.toContain('Fuel Allowance');
    expect(steps).not.toContain('Months of Service');
    expect(steps.some((s) => s.startsWith('ORC'))).toBe(false);
  });
  it('EPF is described as on salary earned', () =>
    expect(rows.find((r) => r.step.startsWith('EPF — Employee'))?.formula).toContain('salary earned'));
});

describe('buildBreakdownRows — annual target completed', () => {
  const rows = buildBreakdownRows({ ...base, annualTargetCompleted: true, achievedSalary: 6_510_000 });
  it('explains the remaining annual salary payout', () =>
    expect(row(rows, 'Salary Earned')?.formula).toBe('Annual target completed — remaining annual salary paid'));
  it('notes the new cycle', () => expect(row(rows, 'Annual Cycle')?.formula).toContain('new cycle starts next month'));
});

describe('buildBreakdownRows — change request Nov 2026', () => {
  it('Watcher no-pay formula uses 30 days; other roles 25', () => {
    const watcher = { ...base, role: 'WATCHER_LAND', basicSalary: 45_000, nopay: 3.5, nopayDeduction: 4_500 };
    expect(row(buildBreakdownRows(watcher), 'No-pay Deduction')?.formula).toContain('÷ 30 days');
    const coord = { ...base, role: 'COORD', basicSalary: 35_000, nopay: 3.5, nopayDeduction: 4_200 };
    expect(row(buildBreakdownRows(coord), 'No-pay Deduction')?.formula).toContain('÷ 25 days');
  });

  it('Option A explains the extra is carried forward', () => {
    const r = row(buildBreakdownRows({ ...base, extraAchievement: 50_000_000, extraAchievementOption: 'carry_forward' }), 'Extra Above Target');
    expect(r?.formula).toContain('Option A');
    expect(row(buildBreakdownRows(base), 'Extra Commission')).toBeUndefined();
  });

  it('Option B shows the extra commission and that it comes from the annual salary', () => {
    const rows = buildBreakdownRows({ ...base, extraAchievement: 50_000_000, extraAchievementOption: 'commission', extraCommission: 25_000 });
    expect(row(rows, 'Extra Above Target')?.formula).toContain('Option B');
    expect(row(rows, 'Extra Commission')?.result).toContain('25,000.00');
    expect(row(rows, 'Salary Paid (Cycle)')?.formula).toContain('extra commission');
  });
});
