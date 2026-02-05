import { Request, Response, NextFunction } from 'express';
import InterestService from '../services/InterestService';


//  API response format

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
  };
}


//  Request body for batchCalculations

interface BatchCalculateRequestBody {
  walletIds: string[];
  date?: string;
}


// Helper function to normalize walletId
//  Also ensures a single string even if Express parses it as an array
 
const parseWalletId = (walletId: string | string[]): string =>
  Array.isArray(walletId) ? walletId[0] : walletId;

class InterestController {
  /**
   * Calculate daily interest for a single wallet
   * @param req - walletId in params, optional date in body
   * @param res - interest record in response
   * @param next - Express error handler
   */

async calculateDailyInterest(
    req: Request<{ walletId: string }, {}, { date?: string }>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const walletId = parseWalletId(req.params.walletId);
      const calculationDate = req.body?.date ? new Date(req.body.date) : new Date();
  
      // Call service
      const record = await InterestService.calculateDailyInterest(walletId, calculationDate);
  
      if (!record) {
        // Wallet not found or no interest record
        res.status(404).json({
          success: false,
          error: { message: 'Wallet not found', code: 'NOT_FOUND' },
        });
        return;
      }
  
      res.status(200).json({ success: true, data: record });
    } catch (error: any) {
      // Optional: handle known service errors
      if (error.code === 'WALLET_NOT_FOUND') {
        res.status(404).json({
          success: false,
          error: { message: 'Wallet not found', code: 'NOT_FOUND' },
        });
        return;
      }
  
      next(error); // fallback for unknown errors
    }
  }
  

  async calculateInterestRange(
    req: Request<{ walletId: string }, {}, { startDate?: string; endDate?: string }>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const walletId = parseWalletId(req.params.walletId);
      const { startDate, endDate } = req.body;

      if (!startDate || !endDate) {
        res.status(400).json({
          success: false,
          error: { message: 'startDate and endDate are required', code: 'VALIDATION_ERROR' },
        });
        return;
      }


      const records = await InterestService.calculateInterestForRange(
        walletId,
        new Date(startDate),
        new Date(endDate)
      );

      res.status(200).json({ success: true, data: records });
    } catch (error) {
      next(error);
    }
  }


//    Get interest records for a wallet (optional date filters)

  async getInterestRecords(
    req: Request<{ walletId: string }, {}, {}, { startDate?: string; endDate?: string }>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const walletId = parseWalletId(req.params.walletId);
      const { startDate, endDate } = req.query;

      const records = await InterestService.getInterestRecords(
        walletId,
        startDate ? new Date(startDate) : undefined,
        endDate ? new Date(endDate) : undefined
      );

      res.status(200).json({ success: true, data: records });
    } catch (error) {
      next(error);
    }
  }


//    Get total interest earned for a wallet

  async getTotalInterest(
    req: Request<{ walletId: string }>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const walletId = parseWalletId(req.params.walletId);

      const total = await InterestService.getTotalInterestEarned(walletId);

      res.status(200).json({
        success: true,
        data: { walletId, totalInterestEarned: total },
      });
    } catch (error) {
      next(error);
    }
  }

  
//    Calculate daily interest for multiple wallets
//    Handles errors per wallet individually without stopping the batch

  async batchCalculate(
    req: Request<{}, {}, BatchCalculateRequestBody>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const { walletIds, date } = req.body;

      if (!Array.isArray(walletIds) || walletIds.length === 0) {
        res.status(400).json({
          success: false,
          error: { message: 'walletIds must be a non-empty array', code: 'VALIDATION_ERROR' },
        });
        return;
      }


      const calculationDate = date ? new Date(date) : new Date();
      const results = [];

      for (const walletIdRaw of walletIds) {
        const walletId = parseWalletId(walletIdRaw);

        try {
          const record = await InterestService.calculateDailyInterest(walletId, calculationDate);
          results.push({ walletId, success: true, record });
        } catch (error: any) {
          results.push({ walletId, success: false, error: error.message });
        }
      }

      res.status(200).json({ success: true, data: results });
    } catch (error) {
      next(error);
    }
  }
}

export default new InterestController();
