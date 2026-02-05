// import { Request, Response, NextFunction } from 'express';
// import TransferService from '../services/TransferService';

// class TransferController {
//   /**
//    * POST /api/transfer
//    * Process a wallet transfer
//    */
//   async transfer(req: Request, res: Response, next: NextFunction) {
//     try {
//       const { fromUserId, toUserId, amount, idempotencyKey, description } = req.body;

//       const result = await TransferService.processTransfer({
//         fromUserId,
//         toUserId,
//         amount,
//         idempotencyKey,
//         description,
//       });

//       return res.status(200).json({
//         success: true,
//         data: result,
//       });
//     } catch (error) {
//       next(error);
//     }
//   }

//   /**
//    * GET /api/transfer/:transactionId
//    * Get transaction details by ID
//    */
//   async getTransaction(req: Request, res: Response, next: NextFunction) {
//     try {
//       const transactionId = Array.isArray(req.params.transactionId)
//         ? req.params.transactionId[0]
//         : req.params.transactionId;

//       const transaction = await TransferService.getTransactionById(transactionId);

//       if (!transaction) {
//         return res.status(404).json({
//           success: false,
//           error: {
//             message: 'Transaction not found',
//             code: 'TRANSACTION_NOT_FOUND',
//           },
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         data: transaction,
//       });
//     } catch (error) {
//       next(error);
//     }
//   }
// }

// export default new TransferController();


import { Request, Response, NextFunction } from 'express';
import TransferService from '../services/TransferService';
import { TransactionStatus } from '../models/Transaction';


  // API response format
 
interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code: string;
  };
}


//  Request body for a transfer

interface TransferRequestBody {
  fromUserId: string;
  toUserId: string;
  amount: string;
  idempotencyKey: string;
  description?: string;
}

// Helper to normalize params that may be string[] due to Express query/params parsing
 
const parseParam = (param: string | string[]): string => (Array.isArray(param) ? param[0] : param);


//  TransferController handles wallet transfers and transaction lookups
 
class TransferController {
  
 
  //  Process a wallet transfer
   
  async transfer(
    req: Request<{}, {}, TransferRequestBody>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const { fromUserId, toUserId, amount, idempotencyKey, description } = req.body;

      const result = await TransferService.processTransfer({
        fromUserId,
        toUserId,
        amount,
        idempotencyKey,
        description,
      });

      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }


    // Get transaction details by ID
 
  async getTransaction(
    req: Request<{ transactionId: string }>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const transactionId = parseParam(req.params.transactionId);

      const transaction = await TransferService.getTransactionById(transactionId);

      if (!transaction) {
        res.status(404).json({
          success: false,
          error: { message: 'Transaction not found', code: 'TRANSACTION_NOT_FOUND' },
        });
        return;
      }

      res.status(200).json({ success: true, data: transaction });
    } catch (error) {
      next(error);
    }
  }


  //  Optional: Get transaction details by idempotency key
  
    async getTransactionByIdempotencyKey(
    req: Request<{ idempotencyKey: string }>,
    res: Response<ApiResponse>,
    next: NextFunction
  ): Promise<void> {
    try {
      const key = parseParam(req.params.idempotencyKey);

      const transaction = await TransferService.getTransactionByIdempotencyKey(key);

      if (!transaction) {
        res.status(404).json({
          success: false,
          error: { message: 'Transaction not found', code: 'TRANSACTION_NOT_FOUND' },
        });
        return;
      }

      res.status(200).json({ success: true, data: transaction });
    } catch (error) {
      next(error);
    }
  }
}

export default new TransferController();
