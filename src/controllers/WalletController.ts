// import { Request, Response, NextFunction } from 'express';
// import Wallet from '../models/Wallet';

// class WalletController {
//   // This handles the Creation a new wallet
//   async createWallet(req: Request, res: Response, next: NextFunction) {
//     try {
//       const { userId, initialBalance = '0.00', currency = 'NGN' } = req.body;

//       if (!userId) {
//         return res.status(400).json({
//           success: false,
//           error: { message: 'userId is required' },
//         });
//       }

//       const wallet = await Wallet.create({
//         user_id: userId,
//         balance: initialBalance,
//         currency,
//       });

//       return res.status(201).json({
//         success: true,
//         data: wallet,
//       });
//     } catch (error) {
//       next(error);
//     }
//   }

//   // Get wallet by user ID
//   async getWalletByUserId(req: Request, res: Response, next: NextFunction) {
//     try {
//       const { userId } = req.params;

//       const wallet = await Wallet.findOne({
//         where: { user_id: userId },
//       });

//       if (!wallet) {
//         return res.status(404).json({
//           success: false,
//           error: { message: 'Wallet not found' },
//         });
//       }

//       return res.status(200).json({
//         success: true,
//         data: wallet,
//       });
//     } catch (error) {
//       next(error);
//     }
//   }
// }

// export default new WalletController();


import { Request, Response, NextFunction } from 'express';
import Wallet from '../models/Wallet';

class WalletController {
  // Create a new wallet
  async createWallet(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId, initialBalance = '0.00', currency = 'NGN' } = req.body;

      if (!userId) {
        return res.status(400).json({
          success: false,
          error: { message: 'userId is required' },
        });
      }

      if (Number(initialBalance) < 0) {
        return res.status(400).json({
          success: false,
          error: { message: 'Initial balance cannot be negative' },
        });
      }

      const wallet = await Wallet.create({
        user_id: userId,
        balance: initialBalance,
        currency,
      });

      return res.status(201).json({
        success: true,
        data: wallet,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get wallet by user ID
  async getWalletByUserId(req: Request, res: Response, next: NextFunction) {
    try {
      const { userId } = req.params;

      const wallet = await Wallet.findOne({
        where: { user_id: userId },
      });

      if (!wallet) {
        return res.status(404).json({
          success: false,
          error: { message: 'Wallet not found' },
        });
      }

      return res.status(200).json({
        success: true,
        data: wallet,
      });
    } catch (error) {
      next(error);
    }
  }
}

// Export an instance of the class so routes can use it
export default new WalletController();
