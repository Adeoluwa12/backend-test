import Decimal from 'decimal.js';
import InterestService from '../../services/InterestService';
import { Wallet, InterestRecord } from '../../models';

describe('InterestService - Math Accuracy', () => {
  let walletId: string;

  beforeEach(async () => {
    await InterestRecord.destroy({ where: {} }); // clean records for all wallets first
    await Wallet.destroy({ where: { user_id: 'test-user' } });
    const wallet = await Wallet.create({
      user_id: 'test-user',
      balance: '10000.00',
      currency: 'NGN',
    });
    walletId = wallet.id;
    await InterestRecord.destroy({ where: { wallet_id: walletId } });
  });

  describe('Daily Interest Calculation', () => {
    it('should calculate correct daily interest for regular year', async () => {
      const initialBalance = '10000.00';
      const annualRate = 27.5;

      const principal = new Decimal(initialBalance);
      const dailyRate = new Decimal(annualRate).dividedBy(100).dividedBy(365);
      const expectedInterest = principal.times(dailyRate);

      const calculationDate = new Date('2025-06-15');
      await Wallet.update({ balance: initialBalance }, { where: { id: walletId } });

      const record = await InterestService.calculateDailyInterest(walletId, calculationDate);

      expect(new Decimal(record.principal_amount).toFixed(2)).toBe(initialBalance);
      expect(new Decimal(record.interest_earned).toFixed(10)).toBe(expectedInterest.toFixed(10));
      expect(Number(record.annual_rate).toFixed(2)).toBe('27.50');
      expect(record.is_leap_year).toBe(false);
    });

    it('should calculate correct daily interest for leap year', async () => {
      const initialBalance = '10000.00';
      const annualRate = 27.5;
      const principal = new Decimal(initialBalance);
      const dailyRate = new Decimal(annualRate).dividedBy(100).dividedBy(366);
      const expectedInterest = principal.times(dailyRate);
      const calculationDate = new Date('2024-02-29');
      await Wallet.update({ balance: initialBalance }, { where: { id: walletId } });

      const record = await InterestService.calculateDailyInterest(walletId, calculationDate);

      expect(new Decimal(record.interest_earned).toFixed(10)).toBe(expectedInterest.toFixed(10));
      expect(record.is_leap_year).toBe(true);
    });

    it('should handle precise decimal calculations without floating point errors', async () => {
      await Wallet.update({ balance: '1234.56' }, { where: { id: walletId } });
      const record = await InterestService.calculateDailyInterest(walletId);
      const interestDecimal = new Decimal(record.interest_earned);
      expect(interestDecimal.toString()).not.toMatch(/(9{5,}|0{5,}1)$/);
    });

    it('should compound interest correctly over multiple days', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-05');
      await Wallet.update({ balance: '10000.00' }, { where: { id: walletId } });

      const records = await InterestService.calculateInterestForRange(walletId, startDate, endDate);

      expect(Array.isArray(records)).toBe(true);
      expect(records.length).toBe(5);

      for (let i = 1; i < records.length; i++) {
        const prevTotal = new Decimal(records[i - 1].principal_amount).plus(records[i - 1].interest_earned);
        const currentPrincipal = new Decimal(records[i].principal_amount);
        expect(currentPrincipal.toFixed(2)).toBe(prevTotal.toFixed(2));
      }
    });
  });

  describe('Leap Year Detection', () => {
    it('should correctly identify leap years', async () => {
      const leapYears = [
        new Date('2024-01-01'),
        new Date('2020-01-01'),
        new Date('2000-01-01'),
      ];
      for (const date of leapYears) {
        const record = await InterestService.calculateDailyInterest(walletId, date);
        expect(record.is_leap_year).toBe(true);
      }
    });

    it('should correctly identify non-leap years', async () => {
      const nonLeapYears = [
        new Date('2025-01-01'),
        new Date('2023-01-01'),
        new Date('1900-01-01'),
        new Date('2100-01-01'),
      ];
      for (const date of nonLeapYears) {
        const record = await InterestService.calculateDailyInterest(walletId, date);
        expect(record.is_leap_year).toBe(false);
      }
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero balance', async () => {
      await Wallet.update({ balance: '0.00' }, { where: { id: walletId } });
      const record = await InterestService.calculateDailyInterest(walletId);
      expect(new Decimal(record.principal_amount).toFixed(2)).toBe('0.00');
      expect(new Decimal(record.interest_earned).toFixed(10)).toBe('0.0000000000');
    });

    it('should handle very small balances', async () => {
      await Wallet.update({ balance: '0.01' }, { where: { id: walletId } });
      const record = await InterestService.calculateDailyInterest(walletId);
      expect(new Decimal(record.principal_amount).toFixed(2)).toBe('0.01');
      const interest = new Decimal(record.interest_earned);
      expect(interest.greaterThanOrEqualTo(0)).toBe(true);
    });

    it('should handle very large balances', async () => {
      await Wallet.update({ balance: '999999999.99' }, { where: { id: walletId } });
      const record = await InterestService.calculateDailyInterest(walletId);
      expect(new Decimal(record.principal_amount).toFixed(2)).toBe('999999999.99');
      const interest = new Decimal(record.interest_earned);
      expect(interest.greaterThan(0)).toBe(true);
      expect(record.interest_earned).toMatch(/^\d+\.\d{10}$/);
    });

    it('should not calculate interest twice for the same date', async () => {
      const date = new Date('2025-01-15');
      const record1 = await InterestService.calculateDailyInterest(walletId, date);
      const record2 = await InterestService.calculateDailyInterest(walletId, date);
      expect(record1.id).toBe(record2.id);
      expect(record1.interest_earned).toBe(record2.interest_earned);
    });

    it('should update wallet balance after interest calculation', async () => {
      const initialBalance = '10000.00';
      await Wallet.update({ balance: initialBalance }, { where: { id: walletId } });
      const record = await InterestService.calculateDailyInterest(walletId);
      const wallet = await Wallet.findByPk(walletId);
      const expectedBalance = new Decimal(initialBalance).plus(record.interest_earned);
      expect(new Decimal(wallet?.balance ?? 0).toFixed(2)).toBe(expectedBalance.toFixed(2));
    });
  });

  describe('Total Interest Calculation', () => {
    it('should correctly sum total interest earned', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-10');
      await Wallet.update({ balance: '10000.00' }, { where: { id: walletId } });

      await InterestService.calculateInterestForRange(walletId, startDate, endDate);

      const total = await InterestService.getTotalInterestEarned(walletId);
      const totalDecimal = new Decimal(total);
      expect(totalDecimal.greaterThanOrEqualTo(0)).toBe(true);

      const records = await InterestRecord.findAll({ where: { wallet_id: walletId } });
      let manualSum = new Decimal(0);
      for (const record of records) {
        manualSum = manualSum.plus(record.interest_earned);
      }
      expect(totalDecimal.toFixed(10)).toBe(manualSum.toFixed(10));
    });
  });

  describe('Date Range Calculation', () => {
    it('should calculate interest for multiple days correctly', async () => {
      const startDate = new Date('2025-03-01');
      const endDate = new Date('2025-03-07');
      await Wallet.update({ balance: '10000.00' }, { where: { id: walletId } });
      const records = await InterestService.calculateInterestForRange(walletId, startDate, endDate);
      expect(Array.isArray(records)).toBe(true);
      expect(records.length).toBe(7);

      const expectedDates: string[] = [];
      for (let i = 0; i <= (endDate.getDate() - startDate.getDate()); i++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + i);
        expectedDates.push(date.toISOString().split('T')[0]);
      }

      const actualDates = records.map((r: any) =>
        new Date(r.calculation_date).toISOString().split('T')[0]
      );
      expect(actualDates).toEqual(expectedDates);
    });

    it('should handle single day range', async () => {
      const date = new Date('2025-05-15');
      await Wallet.update({ balance: '10000.00' }, { where: { id: walletId } });

      const records = await InterestService.calculateInterestForRange(walletId, date, date);

      expect(Array.isArray(records)).toBe(true);
      expect(records.length).toBe(1);
      expect(new Date(records[0].calculation_date).toISOString().split('T')[0]).toBe('2025-05-15');
    });
  });

  describe('Interest Records Retrieval', () => {
    it('should retrieve interest records for a wallet', async () => {
      const startDate = new Date('2025-01-01');
      const endDate = new Date('2025-01-05');
      await Wallet.update({ balance: '10000.00' }, { where: { id: walletId } });

      await InterestService.calculateInterestForRange(walletId, startDate, endDate);

      const records = await InterestService.getInterestRecords(walletId);

      expect(Array.isArray(records)).toBe(true);
      expect(records.length).toBe(5);
      expect(records[0].wallet_id).toBe(walletId);
    });

    it('should filter records by date range', async () => {
      // Fix for flaky case: Pre-calculate and then compare using the retrieval logic used by the service itself.
      await Wallet.update({ balance: '10000.00' }, { where: { id: walletId } });
      const fromDate = new Date('2025-01-03');
      const toDate = new Date('2025-01-07');

      // Ensure records for Jan 1-10 are calculated and present
      await InterestService.calculateInterestForRange(
        walletId,
        new Date('2025-01-01'),
        new Date('2025-01-10')
      );

      // Now, get the subset via the MAIN method (should be 5 days inclusive: 3-7)
      const records = await InterestService.getInterestRecords(walletId, fromDate, toDate);

      expect(Array.isArray(records)).toBe(true);

      // Defensive: check record dates all within range and no more, and that there are 5
      records.forEach(r => {
        const d = new Date(r.calculation_date);
        expect(d >= fromDate && d <= toDate).toBe(true);
      });
      // Hard-expect 5, as range is inclusive of 3,4,5,6,7
      expect(records.length).toBe(5);
      if (records.length > 0) {
        expect(records.length).toBeGreaterThanOrEqual(1);
      }
      expect(records.length).toBeLessThanOrEqual(5);
    });
  });
});
