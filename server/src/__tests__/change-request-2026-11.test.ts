/**
 * Pay Sheet System change request (Nov 2026)
 *   1. Watcher: no-pay daily rate uses 30 working days (other deductions unchanged)
 *   2. Target-based roles: Option A carries the extra above target forward (unchanged);
 *      Option B pays a manually entered extra commission, deducted from the annual
 *      salary, and does NOT carry the extra forward.
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';

vi.mock('../services/dbStore');
vi.mock('../services/cache');
vi.mock('../plugins/prisma');

import {
  calculateMonthlySalary,
  calculateNoPayDeduction,
  calculatePaysheet,
  initialSalesState,
  NON_TARGET_CONFIG,
  SALES_CONFIG,
  WATCHER_WORKING_DAYS_PER_MONTH,
  WORKING_DAYS_PER_MONTH,
} from '../engine/salary-calculator';
import { __resetStore, __seedUser } from '../services/dbStore';
import { __resetTokens } from '../plugins/prisma';
import { buildTestApp } from './helpers/testApp';
import { getAccessToken, authHeader } from './helpers/auth';
import { makeUser, TEST_USER_CODE } from './helpers/fixtures';

const base = { nopayDays: 0, lateHours: 0, lateMinutes: 0, epfAvailability: true };

// ── 1. Watcher 30 working days ──────────────────────────────

describe('Watcher — no-pay uses 30 working days', () => {
  it('Watcher role is configured with 30 working days', () => {
    expect(WATCHER_WORKING_DAYS_PER_MONTH).toBe(30);
    expect(NON_TARGET_CONFIG.WATCHER_LAND.workingDays).toBe(30);
  });

  it('no-pay deduction = basic / 30 × (days − 0.5)', () => {
    const r = calculatePaysheet({ ...base, role: NON_TARGET_CONFIG.WATCHER_LAND, nopayDays: 3.5 });
    expect(r.nopayDeduction).toBeCloseTo((45_000 / 30) * 3, 2); // 4,500
    expect(r.netSalary).toBeCloseTo(45_000 - 4_500 - 3_600, 2);
  });

  it('other roles still use 25 days', () => {
    const r = calculatePaysheet({ ...base, role: NON_TARGET_CONFIG.SUPERVISOR_LAND_2, nopayDays: 3.5 });
    expect(r.nopayDeduction).toBeCloseTo((40_000 / 25) * 3, 2); // 4,800
    expect(calculateNoPayDeduction(1.5, 50_000)).toBeCloseTo((50_000 / WORKING_DAYS_PER_MONTH) * 1, 2);
  });

  it('Watcher late deduction and EPF/ETF are unchanged', () => {
    const r = calculatePaysheet({ ...base, role: NON_TARGET_CONFIG.WATCHER_LAND, lateHours: 1 });
    expect(r.lateDeduction).toBeCloseTo(60 * (45_000 / 12_000), 2); // 225
    expect(r.epfEmployee).toBeCloseTo(45_000 * 0.08, 2);
    expect(r.epfEmployer).toBeCloseTo(45_000 * 0.12, 2);
    expect(r.etf).toBeCloseTo(45_000 * 0.03, 2);
  });

  it('half a day (grace only) still deducts nothing', () => {
    const r = calculatePaysheet({ ...base, role: NON_TARGET_CONFIG.WATCHER_LAND, nopayDays: 0.5 });
    expect(r.nopayDeduction).toBe(0);
  });
});

// ── 2. Extra commission (engine) ────────────────────────────

describe('Target-based roles — extra above target', () => {
  const PM = SALES_CONFIG.PM; // monthly target 1.5M, monthly salary 150k, annual salary 1.8M

  it('Option A (default) carries the extra forward — current behaviour', () => {
    const r = calculateMonthlySalary('PM', 2_000_000, initialSalesState('PM'));
    expect(r.extraAchievement).toBe(500_000);
    expect(r.extraAchievementOption).toBe('carry_forward');
    expect(r.extraCommission).toBe(0);
    expect(r.carryForward).toBe(500_000);
    expect(r.totalSalaryPaid).toBe(150_000);
    expect(r.remainingSalary).toBe(1_650_000);
  });

  it('Option B shows the extra, pays the commission, takes it from the annual salary, carries nothing', () => {
    const r = calculateMonthlySalary('PM', 2_000_000, initialSalesState('PM'), { option: 'commission', commission: 25_000 });
    expect(r.extraAchievement).toBe(500_000);
    expect(r.extraCommission).toBe(25_000);
    expect(r.carryForward).toBe(0);
    expect(r.nextState.carryForward).toBe(0);
    expect(r.salaryEarned).toBe(150_000);
    expect(r.totalSalaryPaid).toBe(175_000);
    expect(r.remainingSalary).toBe(1_625_000);
    // remaining annual TARGET still counts the full achievement
    expect(r.remainingTarget).toBe(PM.annualTarget - 2_000_000);
  });

  it('Option B keeps an older unused carry-forward (only this month\'s extra is paid out)', () => {
    const prev = { ...initialSalesState('PM'), month: 1, cycleMonth: 1, totalAchieved: 4_500_000, totalSalaryPaid: 150_000, carryForward: 3_000_000 };
    const r = calculateMonthlySalary('PM', 2_000_000, prev, { option: 'commission', commission: 10_000 });
    // 1.5M of the 3M carry used this month; the other 1.5M stays
    expect(r.carryForward).toBe(1_500_000);
  });

  it('ignores the commission when Option A is chosen', () => {
    const r = calculateMonthlySalary('PM', 2_000_000, initialSalesState('PM'), { option: 'carry_forward', commission: 25_000 });
    expect(r.extraCommission).toBe(0);
    expect(r.carryForward).toBe(500_000);
  });

  it('rejects a negative commission', () => {
    expect(() => calculateMonthlySalary('PM', 2_000_000, initialSalesState('PM'), { option: 'commission', commission: -1 }))
      .toThrow('Invalid extra commission amount');
  });

  it('paysheet: commission adds to gross and net, EPF is unchanged', () => {
    const a = calculatePaysheet({ ...base, role: PM, achievementAmount: 2_000_000 });
    const b = calculatePaysheet({
      ...base, role: PM, achievementAmount: 2_000_000,
      extraAchievementOption: 'commission', extraCommission: 25_000,
    });
    expect(b.extraAchievement).toBe(500_000);
    expect(b.extraCommission).toBe(25_000);
    expect(b.grossSalary).toBe(a.grossSalary + 25_000);
    expect(b.netSalary).toBeCloseTo(a.netSalary + 25_000, 2);
    expect(b.epfEmployee).toBe(a.epfEmployee);
    expect(b.carryForward).toBe(0);
    expect(a.carryForward).toBe(500_000);
  });
});

// ── 2. Extra commission (API, month to month) ───────────────

describe('API — extra commission option', () => {
  let app: FastifyInstance;
  let token: string;

  beforeAll(async () => {
    app = await buildTestApp();
    token = await getAccessToken(app);
  });
  afterAll(async () => { await app.close(); });
  beforeEach(() => {
    __resetStore();
    __resetTokens();
    __seedUser(makeUser({ role: 'PM' }));
  });

  const create = (body: Record<string, unknown>) => app.inject({
    method: 'POST', url: '/api/paysheets', headers: authHeader(token),
    payload: { codeNo: TEST_USER_CODE, role: 'PM', ...body },
  });

  it('calculate preview returns the extra amount separately', async () => {
    const res = await app.inject({
      method: 'POST', url: '/api/paysheets/calculate', headers: authHeader(token),
      payload: { role: 'PM', achieve: 2_000_000 },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().calculation.extraAchievement).toBe(500_000);
  });

  it('Option B: next month starts with no carry-forward and less annual salary left', async () => {
    const m1 = await create({ payMonth: '2026-01', achieve: 2_000_000, extraAchievementOption: 'commission', extraCommission: 25_000 });
    expect(m1.statusCode).toBe(201);
    const ps1 = m1.json().paysheet;
    expect(ps1.extraAchievementOption).toBe('commission');
    expect(ps1.extraCommission).toBe(25_000);
    expect(ps1.extraAchievement).toBe(500_000);
    expect(ps1.carryForward).toBe(0);
    expect(ps1.remainingSalary).toBe(1_625_000);
    expect(ps1.grossSalary).toBe(175_000);

    const m2 = await create({ payMonth: '2026-02', achieve: 1_500_000 });
    const ps2 = m2.json().paysheet;
    expect(ps2.prevCarryForward).toBe(0);
    expect(ps2.assignedTarget).toBe(1_500_000);
    expect(ps2.remainingSalary).toBe(1_475_000);
  });

  it('Option A (default): next month\'s target is reduced by the carry-forward', async () => {
    await create({ payMonth: '2026-01', achieve: 2_000_000 });
    const ps2 = (await create({ payMonth: '2026-02', achieve: 1_000_000 })).json().paysheet;
    expect(ps2.prevCarryForward).toBe(500_000);
    expect(ps2.assignedTarget).toBe(1_000_000);
  });

  it('switching an earlier month to Option B recalculates the following month', async () => {
    const ps1 = (await create({ payMonth: '2026-01', achieve: 2_000_000 })).json().paysheet;
    await create({ payMonth: '2026-02', achieve: 1_000_000 });

    const upd = await app.inject({
      method: 'PUT', url: `/api/paysheets/${ps1.id}`, headers: authHeader(token),
      payload: { extraAchievementOption: 'commission', extraCommission: 25_000 },
    });
    expect(upd.statusCode).toBe(200);

    const feb = await app.inject({ method: 'GET', url: '/api/paysheets?codeNo=' + TEST_USER_CODE + '&payMonth=2026-02', headers: authHeader(token) });
    const ps2 = feb.json().paysheets[0];
    expect(ps2.prevCarryForward).toBe(0);
    expect(ps2.assignedTarget).toBe(1_500_000);
  });

  it('switching back to Option A drops the commission', async () => {
    const ps1 = (await create({ payMonth: '2026-01', achieve: 2_000_000, extraAchievementOption: 'commission', extraCommission: 25_000 })).json().paysheet;
    const upd = await app.inject({
      method: 'PUT', url: `/api/paysheets/${ps1.id}`, headers: authHeader(token),
      payload: { extraAchievementOption: 'carry_forward' },
    });
    const ps = upd.json().paysheet;
    expect(ps.extraCommission).toBe(0);
    expect(ps.carryForward).toBe(500_000);
  });

  it('rejects a commission without Option B', async () => {
    const res = await create({ payMonth: '2026-01', achieve: 2_000_000, extraCommission: 25_000 });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/extraCommission/);
  });

  it('rejects an unknown option', async () => {
    const res = await create({ payMonth: '2026-01', achieve: 2_000_000, extraAchievementOption: 'bonus' });
    expect(res.statusCode).toBe(400);
  });
});
