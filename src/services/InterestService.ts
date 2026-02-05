import Decimal from 'decimal.js';
import { Op } from 'sequelize';
import { Wallet, InterestRecord } from '../models';
import { WalletNotFoundError } from '../utils/errors';

// High precision for financial calculations
Decimal.config({ precision: 50, rounding: Decimal.ROUND_HALF_UP });

const ANNUAL_RATE = new Decimal('27.5'); // 27.5% per annum

class InterestService {
/**
 * Helper Methods
 */

  private isLeapYear(year: number): boolean {
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  private computeDailyInterest(
    principal: Decimal,
    annualRate: Decimal,
    isLeapYear: boolean
  ): Decimal {
    const daysInYear = isLeapYear ? 366 : 365;
    const dailyRate = annualRate.dividedBy(100).dividedBy(daysInYear);
    return principal.times(dailyRate);
  }

  private normalizeDate(date: Date): Date {
    return new Date(date.toISOString().split('T')[0]);
  }

 /**
 * Interest Calculation Methods
 */

  async calculateDailyInterest(
    walletId: string,
    calculationDate: Date = new Date()
  ): Promise<InterestRecord> {

    // implementation
    const wallet = await Wallet.findByPk(walletId);
    if (!wallet) {
      throw new WalletNotFoundError(`Wallet not found: ${walletId}`);
    }

    const normalizedDate = this.normalizeDate(calculationDate);

    // Prevent double calculation
    const existing = await InterestRecord.findOne({
      where: {
        wallet_id: walletId,
        calculation_date: normalizedDate,
      },
    });

    if (existing) {
      return existing;
    }

    const principal = new Decimal(wallet.balance);
    const isLeap = this.isLeapYear(normalizedDate.getFullYear());
    const interest = this.computeDailyInterest(principal, ANNUAL_RATE, isLeap);

    const record = await InterestRecord.create({
      wallet_id: walletId,
      calculation_date: normalizedDate,
      principal_amount: principal.toString(),
      interest_earned: interest.toString(),
      annual_rate: ANNUAL_RATE.toString(),
      is_leap_year: isLeap,
    });

    const newBalance = principal.plus(interest);
    await wallet.update({ balance: newBalance.toFixed(2) });

    return record;
  }

  async calculateInterestForRange(
    walletId: string,
    startDate: Date,
    endDate: Date
  ): Promise<InterestRecord[]> {
    const wallet = await Wallet.findByPk(walletId);
    if (!wallet) {
      throw new WalletNotFoundError(`Wallet not found: ${walletId}`);
    }

    const records: InterestRecord[] = [];
    const currentDate = this.normalizeDate(startDate);
    const lastDate = this.normalizeDate(endDate);

    while (currentDate <= lastDate) {
      const record = await this.calculateDailyInterest(
        walletId,
        new Date(currentDate)
      );
      records.push(record);
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return records;
  }

/**
 * Record Retrieval Methods
 */

  async getInterestRecords(
    walletId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<InterestRecord[]> {
    const where: any = { wallet_id: walletId };

    if (startDate || endDate) {
      where.calculation_date = {};

      if (startDate) {
        where.calculation_date[Op.gte] = this.normalizeDate(startDate);
      }

      if (endDate) {
        where.calculation_date[Op.lte] = this.normalizeDate(endDate);
      }
    }

    return InterestRecord.findAll({
      where,
      order: [['calculation_date', 'ASC']], // important for tests
    });
  }

  async getTotalInterestEarned(walletId: string): Promise<string> {
    const records = await InterestRecord.findAll({
      where: { wallet_id: walletId },
    });

    let total = new Decimal(0);
    for (const record of records) {
      total = total.plus(record.interest_earned);
    }

    return total.toString();
  }

/**
 * Simulation Methods
 */

  async simulateInterest(
    principal: string,
    days: number,
    year: number = new Date().getFullYear()
  ): Promise<
    { day: number; principal: string; interest: string; total: string }[]
  > {
    // implementation
    const isLeap = this.isLeapYear(year);
    let currentPrincipal = new Decimal(principal);
    const results = [];

    for (let day = 1; day <= days; day++) {
      const interest = this.computeDailyInterest(
        currentPrincipal,
        ANNUAL_RATE,
        isLeap
      );
      const total = currentPrincipal.plus(interest);

      results.push({
        day,
        principal: currentPrincipal.toString(),
        interest: interest.toString(),
        total: total.toString(),
      });

      currentPrincipal = total;
    }

    return results;
  }
}

export default new InterestService();
