import { Router } from 'express';
import WalletController from '../controllers/WalletController';

const router = Router();

// Route to create a new wallet
router.post('/wallets', WalletController.createWallet);

// Route to get wallet details by user ID
router.get('/wallets/:userId', WalletController.getWalletByUserId);

export default router;
