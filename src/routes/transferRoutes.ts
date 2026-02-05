import { Router } from 'express';
import TransferController from '../controllers/TransferController';
import { validateTransferRequest } from '../middleware/validation';

const router = Router();


// Route for initiating a new transfer between wallets
router.post('/transfer', validateTransferRequest, TransferController.transfer);

// Route for retrieving details of a specific transfer transaction by its ID
router.get('/transfer/:transactionId', TransferController.getTransaction);


export default router;
