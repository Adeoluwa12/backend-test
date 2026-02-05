import { Router } from 'express';
import InterestController from '../controllers/InterestController';

const router = Router();

// This calculates daily interest for a specific wallet
router.post('/interest/calculate/:walletId', InterestController.calculateDailyInterest);

// This calculates interest for a date range
router.post('/interest/calculate-range/:walletId', InterestController.calculateInterestRange);

// This handles Batch calculations for multiple wallets
router.post('/interest/batch-calculate', InterestController.batchCalculate);

// To get interest records for a wallet
router.get('/interest/:walletId', InterestController.getInterestRecords);

// To get total interest earned
router.get('/interest/:walletId/total', InterestController.getTotalInterest);

export default router;
