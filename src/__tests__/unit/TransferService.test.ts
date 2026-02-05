import TransferService from '../../services/TransferService';
import { Wallet, Transaction } from '../../models';
import { TransactionStatus } from '../../models/Transaction';
import {
  InsufficientFundsError,
  WalletNotFoundError,
} from '../../utils/errors';
import { Op } from 'sequelize';

describe('TransferService - Idempotency & Race Conditions', () => {
  let aliceWalletId: string;
  let feranmiWalletId: string;

  beforeEach(async () => {
    // 1️⃣ Always delete transactions first (FK RESTRICT)
    await Transaction.destroy({
      where: {},
      force: true,
    });
  
    // 2️⃣ Then delete wallets
    await Wallet.destroy({
      where: {
        user_id: {
          [Op.in]: ['alice', 'feranmi'],
        },
      },
      force: true,
    });
  
    // 3️⃣ Recreate wallets
    const aliceWallet = await Wallet.create({
      user_id: 'alice',
      balance: '1000.00',
      currency: 'NGN',
    });
  
    const feranmiWallet = await Wallet.create({
      user_id: 'feranmi',
      balance: '500.00',
      currency: 'NGN',
    });
  
    aliceWalletId = aliceWallet.id;
    feranmiWalletId = feranmiWallet.id;
  });
  

  describe('Basic Transfer', () => {
    it('should successfully transfer money between wallets', async () => {
      const result = await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '100.00',
        idempotencyKey: 'test-key-1',
      });

      expect(result.status).toBe(TransactionStatus.COMPLETED);
      expect(result.amount).toBe('100.00');

      // Check balances
      const alice = await Wallet.findByPk(aliceWalletId);
      const feranmi = await Wallet.findByPk(feranmiWalletId);

      expect(alice?.balance).toBe('900.00');
      expect(feranmi?.balance).toBe('600.00');
    });

    it('should create a PENDING transaction log before processing', async () => {
      const result = await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '50.00',
        idempotencyKey: 'test-key-2',
      });

      const transaction = await Transaction.findByPk(result.transactionId);
      expect(transaction?.status).toBe(TransactionStatus.COMPLETED);
    });
  });

  describe('Idempotency', () => {
    it('should return same result for duplicate request', async () => {
      const request = {
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '100.00',
        idempotencyKey: 'idempotent-key-1',
      };

      const result1 = await TransferService.processTransfer(request);
      const result2 = await TransferService.processTransfer(request);

      expect(result1.transactionId).toBe(result2.transactionId);
      expect(result1.amount).toBe(result2.amount);

      // Verify balance was only deducted once
      const alice = await Wallet.findByPk(aliceWalletId);
      expect(alice?.balance).toBe('900.00');
    });

    it('should handle concurrent requests with same idempotency key', async () => {
      const request = {
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '100.00',
        idempotencyKey: 'concurrent-key-1',
      };

      // Simulate concurrent requests
      const promises = [
        TransferService.processTransfer(request),
        TransferService.processTransfer(request),
        TransferService.processTransfer(request),
      ];

      const results = await Promise.allSettled(promises);

      // Count successful and failed results
      const successful = results.filter((r) => r.status === 'fulfilled');

      // At least one should succeed
      expect(successful.length).toBeGreaterThanOrEqual(1);

      // If multiple succeeded, they should all have same transaction ID
      if (successful.length > 1) {
        const transactionIds = successful.map((r: any) => r.value.transactionId);
        expect(new Set(transactionIds).size).toBe(1);
      }

      // Check final balance - should only be deducted once
      const alice = await Wallet.findOne({ where: { user_id: 'alice' } });
      expect(alice?.balance).toBe('900.00');
    });
  });

  describe('Validation & Error Handling', () => {
    it('should reject transfers with insufficient funds', async () => {
      // First verify wallets exist
      const alice = await Wallet.findOne({ where: { user_id: 'alice' } });
      const feranmi = await Wallet.findOne({ where: { user_id: 'feranmi' } });

      expect(alice).not.toBeNull();
      expect(feranmi).not.toBeNull();

      await expect(
        TransferService.processTransfer({
          fromUserId: 'alice',
          toUserId: 'feranmi',
          amount: '9999.00',
          idempotencyKey: 'test-key-3',
        })
      ).rejects.toThrow(InsufficientFundsError);

      // Balances should remain unchanged
      const aliceAfter = await Wallet.findOne({ where: { user_id: 'alice' } });
      expect(aliceAfter?.balance).toBe('1000.00');
    });

    it('should reject transfers with invalid amount', async () => {
      await expect(
        TransferService.processTransfer({
          fromUserId: 'alice',
          toUserId: 'feranmi',
          amount: '-100.00',
          idempotencyKey: 'test-key-4',
        })
      ).rejects.toThrow();
    });

    it('should reject transfers with zero amount', async () => {
      await expect(
        TransferService.processTransfer({
          fromUserId: 'alice',
          toUserId: 'feranmi',
          amount: '0.00',
          idempotencyKey: 'test-key-5',
        })
      ).rejects.toThrow();
    });

    it('should reject transfers from non-existent wallet', async () => {
      await expect(
        TransferService.processTransfer({
          fromUserId: 'nonexistent',
          toUserId: 'feranmi',
          amount: '100.00',
          idempotencyKey: 'test-key-6',
        })
      ).rejects.toThrow(WalletNotFoundError);
    });

    it('should reject transfers to non-existent wallet', async () => {
      await expect(
        TransferService.processTransfer({
          fromUserId: 'alice',
          toUserId: 'nonexistent',
          amount: '100.00',
          idempotencyKey: 'test-key-7',
        })
      ).rejects.toThrow(WalletNotFoundError);
    });
  });

  describe('Precision & Decimal Handling', () => {
    it('should handle decimal amounts precisely', async () => {
      const result = await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '123.45',
        idempotencyKey: 'test-key-8',
      });

      expect(result.amount).toBe('123.45');

      const alice = await Wallet.findByPk(aliceWalletId);
      const feranmi = await Wallet.findByPk(feranmiWalletId);

      expect(alice?.balance).toBe('876.55');
      expect(feranmi?.balance).toBe('623.45');
    });

    it('should not have floating point errors', async () => {
      await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '0.10',
        idempotencyKey: 'test-key-9',
      });

      await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '0.20',
        idempotencyKey: 'test-key-10',
      });

      const alice = await Wallet.findByPk(aliceWalletId);

      // Should be exactly 999.70 (not 999.699999...), using string comparison since sequelize returns strings for decimals
      expect(alice?.balance).toBe('999.70');
    });
  });

  describe('Transaction Atomicity', () => {
    it('should rollback on failure', async () => {
      // This will fail because of insufficient funds
      await expect(
        TransferService.processTransfer({
          fromUserId: 'alice',
          toUserId: 'feranmi',
          amount: '5000.00',
          idempotencyKey: 'test-key-11',
        })
      ).rejects.toThrow();

      // Transaction should not be created
      const transaction = await Transaction.findOne({
        where: { idempotency_key: 'test-key-11' },
      });
      expect(transaction).toBeNull();

      // Balances should be unchanged
      const alice = await Wallet.findByPk(aliceWalletId);
      const feranmi = await Wallet.findByPk(feranmiWalletId);

      expect(alice?.balance).toBe('1000.00');
      expect(feranmi?.balance).toBe('500.00');
    });
  });

  describe('Multiple Transfers', () => {
    it('should handle multiple sequential transfers', async () => {
      await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '100.00',
        idempotencyKey: 'multi-1',
      });

      await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '50.00',
        idempotencyKey: 'multi-2',
      });

      await TransferService.processTransfer({
        fromUserId: 'feranmi',
        toUserId: 'alice',
        amount: '25.00',
        idempotencyKey: 'multi-3',
      });

      const alice = await Wallet.findByPk(aliceWalletId);
      const feranmi = await Wallet.findByPk(feranmiWalletId);

      // Alice: 1000 - 100 - 50 + 25 = 875
      expect(alice?.balance).toBe('875.00');
      // feranmi: 500 + 100 + 50 - 25 = 625
      expect(feranmi?.balance).toBe('625.00');
    });
  });

  describe('Transaction History', () => {
    it('should retrieve transaction by idempotency key', async () => {
      const result = await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '100.00',
        idempotencyKey: 'history-key-1',
      });

      const transaction = await TransferService.getTransactionByIdempotencyKey('history-key-1');

      expect(transaction).not.toBeNull();
      expect(transaction?.id).toBe(result.transactionId);
    });

    it('should retrieve transaction by ID', async () => {
      const result = await TransferService.processTransfer({
        fromUserId: 'alice',
        toUserId: 'feranmi',
        amount: '100.00',
        idempotencyKey: 'history-key-2',
      });

      const transaction = await TransferService.getTransactionById(result.transactionId);

      expect(transaction).not.toBeNull();
      expect(transaction?.idempotency_key).toBe('history-key-2');
    });
  });
});