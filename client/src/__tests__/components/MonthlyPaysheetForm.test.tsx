/**
 * Component: MonthlyPaysheetForm.tsx
 * Create/edit form, validation, submit, cancel
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../services/paysheetService', () => ({
  paysheetService: { createPaysheet: vi.fn(), updatePaysheet: vi.fn(), calculatePaysheet: vi.fn() },
}));
vi.mock('../../services/userService', () => ({
  userService: { listUsers: vi.fn() },
}));
vi.mock('../../components/Toast', () => ({ showToast: vi.fn() }));

import { paysheetService } from '../../services/paysheetService';
import { userService } from '../../services/userService';
import { showToast } from '../../components/Toast';
import { MonthlyPaysheetForm } from '../../components/MonthlyPaysheetForm';

const mockCreatePaysheet = paysheetService.createPaysheet as ReturnType<typeof vi.fn>;
const mockUpdatePaysheet = paysheetService.updatePaysheet as ReturnType<typeof vi.fn>;
const mockListUsers = userService.listUsers as ReturnType<typeof vi.fn>;
const mockCalculatePaysheet = paysheetService.calculatePaysheet as ReturnType<typeof vi.fn>;
const mockShowToast = showToast as ReturnType<typeof vi.fn>;

const fakeUser = {
  codeNo: 'E001',
  firstName: 'Alice',
  lastName: 'Smith',
  branch: 'Colombo',
  role: 'MANAGER',
  designation: 'Manager',
  status: 'active',
  basicSalary: 50000,
};

const fakePaysheet = {
  id: 'ps1',
  _id: 'ps1',
  codeNo: 'E001',
  payMonth: '2026-04',
  role: 'PGM',
  monthsOfService: 12,
  achieve: 0,
  allowance: 0,
  nopay: 0,
  late: 0,
  lateHours: 0,
  lateMinutes: 0,
  epfAvailability: true,
  etfAvailability: true,
  welfare: 0,
  otherOffer: 0,
  customEarningName: '',
  customEarningAmount: 0,
  customDeductionName: '',
  customDeductionAmount: 0,
  branch: 'Colombo',
  basicSalary: 50000,
  netSalary: 45000,
  grossSalary: 55000,
  epfEmployee: 4000,
  epfEmployer: 5000,
  etf: 2000,
  totalEarnings: 55000,
  totalDeductions: 10000,
  allowances: 5000,
  deductions: 0,
  status: 'active',
};

beforeEach(() => {
  vi.clearAllMocks();
  mockListUsers.mockResolvedValue({ users: [fakeUser] });
  mockCreatePaysheet.mockResolvedValue({ id: 'new1' });
  mockUpdatePaysheet.mockResolvedValue({});
});

describe('MonthlyPaysheetForm — create mode', () => {
  it('renders Code No. label', () => {
    render(<MonthlyPaysheetForm />);
    expect(screen.getByText(/code no/i)).toBeInTheDocument();
  });

  it('renders pay month input', () => {
    render(<MonthlyPaysheetForm />);
    const monthInputs = document.querySelectorAll('input[type="month"]');
    expect(monthInputs.length).toBeGreaterThan(0);
  });

  it('renders Create Paysheet submit button', () => {
    render(<MonthlyPaysheetForm />);
    expect(screen.getByRole('button', { name: /create paysheet/i })).toBeInTheDocument();
  });

  it('renders Cancel button', () => {
    render(<MonthlyPaysheetForm />);
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
  });

  it('calls onCancel when Cancel button clicked', async () => {
    const onCancel = vi.fn();
    render(<MonthlyPaysheetForm onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows codeNo validation error when submitting empty form', async () => {
    render(<MonthlyPaysheetForm />);
    // Use fireEvent.submit which properly triggers React form submit handler
    const form = document.querySelector('form')!;
    fireEvent.submit(form);
    await waitFor(() => {
      expect(screen.getByText('Code No is required')).toBeInTheDocument();
    });
  });

  it('does not call createPaysheet when form is invalid', async () => {
    render(<MonthlyPaysheetForm />);
    const form = document.querySelector('form')!;
    fireEvent.submit(form);
    await waitFor(() => {
      expect(mockCreatePaysheet).not.toHaveBeenCalled();
    });
  });
});

describe('MonthlyPaysheetForm — edit mode', () => {
  it('renders Update Paysheet button in edit mode', () => {
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode />);
    expect(screen.getByRole('button', { name: /update paysheet/i })).toBeInTheDocument();
  });

  it('disables Code No. input in edit mode', () => {
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode />);
    const codeInput = document.querySelector('input[name="codeNo"]') as HTMLInputElement;
    expect(codeInput).not.toBeNull();
    expect(codeInput.disabled).toBe(true);
  });

  it('pre-fills codeNo value in edit mode', () => {
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode />);
    const codeInput = document.querySelector('input[name="codeNo"]') as HTMLInputElement;
    expect(codeInput.value).toBe('E001');
  });

  it('calls updatePaysheet on submit in edit mode', async () => {
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode />);
    // Wait for listUsers to resolve so validation can find E001
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(mockUpdatePaysheet).toHaveBeenCalledWith('ps1', expect.objectContaining({ codeNo: 'E001' }));
    });
  });

  it('shows success toast on successful update', async () => {
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith('Paysheet updated successfully', 'success');
    });
  });

  it('calls onSuccess after successful update', async () => {
    const onSuccess = vi.fn();
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode onSuccess={onSuccess} />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it('shows error toast when updatePaysheet fails', async () => {
    mockUpdatePaysheet.mockRejectedValue(new Error('Update failed'));
    render(<MonthlyPaysheetForm initialData={fakePaysheet} isEditMode />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());

    fireEvent.submit(document.querySelector('form')!);

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith('Update failed', 'error');
    });
  });
});

describe('MonthlyPaysheetForm — remaining annual amounts', () => {
  const salesUser = { ...fakeUser, codeNo: 'S001', role: 'Project Manager', designation: 'Project Manager' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockListUsers.mockResolvedValue({ users: [fakeUser, salesUser] });
    mockCalculatePaysheet.mockResolvedValue({
      message: 'ok',
      calculation: { remainingTarget: 16_500_000, remainingSalary: 1_650_000 },
    });
  });

  it('shows the values for a sales employee as read-only fields, and does not submit them', async () => {
    render(<MonthlyPaysheetForm />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    await screen.findByText(/Project Manager/, { selector: 'option[value="PM"]' });

    fireEvent.change(screen.getByPlaceholderText('Enter employee code'), { target: { value: 'S001' } });

    await waitFor(() => expect(mockCalculatePaysheet).toHaveBeenCalledWith(
      expect.objectContaining({ codeNo: 'S001', role: 'PM', achieve: 0 })
    ));

    const target = screen.getByText('Remaining Target Annual Amount').parentElement!.querySelector('input')!;
    const salary = screen.getByText('Remaining Annual Salary').parentElement!.querySelector('input')!;
    await waitFor(() => expect(target.value).toMatch(/16,500,000\.00/));
    expect(salary.value).toMatch(/1,650,000\.00/);
    expect(target).toBeDisabled();
    expect(salary).toBeDisabled();
  });

  it('does not show the values for a non-target employee', async () => {
    render(<MonthlyPaysheetForm initialData={{ ...fakePaysheet, role: 'COORD' } as never} isEditMode />);
    await waitFor(() => expect(mockListUsers).toHaveBeenCalled());
    expect(screen.queryByText('Remaining Annual Salary')).not.toBeInTheDocument();
    expect(mockCalculatePaysheet).not.toHaveBeenCalled();
  });

  it('falls back to a dash when the preview fails', async () => {
    mockCalculatePaysheet.mockRejectedValue(new Error('nope'));
    render(<MonthlyPaysheetForm />);
    await screen.findByText(/Project Manager/, { selector: 'option[value="PM"]' });
    fireEvent.change(screen.getByPlaceholderText('Enter employee code'), { target: { value: 'S001' } });
    await waitFor(() => expect(mockCalculatePaysheet).toHaveBeenCalled());
    const target = screen.getByText('Remaining Target Annual Amount').parentElement!.querySelector('input')!;
    expect(target.value).toBe('—');
  });
});

describe('MonthlyPaysheetForm — extra above monthly target (Option A / B)', () => {
  const salesUser = { ...fakeUser, codeNo: 'S001', role: 'Project Manager', designation: 'Project Manager' };

  beforeEach(() => {
    vi.clearAllMocks();
    mockListUsers.mockResolvedValue({ users: [fakeUser, salesUser] });
    mockCreatePaysheet.mockResolvedValue({ id: 'new1' });
  });

  async function openForSales(extra: number) {
    mockCalculatePaysheet.mockResolvedValue({
      message: 'ok',
      calculation: { remainingTarget: 16_000_000, remainingSalary: 1_650_000, extraAchievement: extra },
    });
    render(<MonthlyPaysheetForm />);
    await screen.findByText(/Project Manager/, { selector: 'option[value="PM"]' });
    fireEvent.change(screen.getByPlaceholderText('Enter employee code'), { target: { value: 'S001' } });
    const extraInput = screen.getByText('Extra Achievement Amount').parentElement!.querySelector('input')!;
    await waitFor(() => expect(extraInput.value).toMatch(extra > 0 ? /500,000\.00/ : /0\.00/));
    return extraInput;
  }

  it('shows the extra amount separately as a read-only field', async () => {
    const extraInput = await openForSales(500_000);
    expect(extraInput).toBeDisabled();
  });

  it('hides the A/B choice when nothing is above target, and submits Option A', async () => {
    await openForSales(0);
    expect(screen.queryByLabelText('Extra Amount Handling')).not.toBeInTheDocument();
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(mockCreatePaysheet).toHaveBeenCalledWith(
      expect.objectContaining({ extraAchievementOption: 'carry_forward', extraCommission: 0 })
    ));
  });

  it('defaults to Option A (carry forward) with no commission field', async () => {
    await openForSales(500_000);
    expect(screen.getByLabelText('Extra Amount Handling')).toHaveValue('carry_forward');
    expect(screen.queryByLabelText(/Extra Commission Amount/)).not.toBeInTheDocument();
  });

  it('Option B shows the commission field, requires it, and submits it', async () => {
    await openForSales(500_000);
    fireEvent.change(screen.getByLabelText('Extra Amount Handling'), { target: { value: 'commission' } });
    const commission = screen.getByLabelText(/Extra Commission Amount/);
    expect(screen.getByText(/deducted from the remaining annual salary/)).toBeInTheDocument();

    fireEvent.submit(document.querySelector('form')!);
    expect(await screen.findByText('Enter the extra commission amount')).toBeInTheDocument();
    expect(mockCreatePaysheet).not.toHaveBeenCalled();

    fireEvent.change(commission, { target: { value: '25000' } });
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(mockCreatePaysheet).toHaveBeenCalledWith(
      expect.objectContaining({ extraAchievementOption: 'commission', extraCommission: 25_000 })
    ));
  });

  it('sends the chosen option to the preview so the remaining salary reflects it', async () => {
    await openForSales(500_000);
    fireEvent.change(screen.getByLabelText('Extra Amount Handling'), { target: { value: 'commission' } });
    fireEvent.change(screen.getByLabelText(/Extra Commission Amount/), { target: { value: '25000' } });
    await waitFor(() => expect(mockCalculatePaysheet).toHaveBeenLastCalledWith(
      expect.objectContaining({ extraAchievementOption: 'commission', extraCommission: 25_000 })
    ));
  });
});
