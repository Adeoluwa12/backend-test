import { Transaction as DBTransaction } from 'sequelize';
import Decimal from 'decimal.js';
import sequelize from '../config/database';
import { Wallet, Transaction } from '../models';
import { TransactionStatus } from '../models/Transaction';
import {
  InsufficientFundsError,
  WalletNotFoundError,
  DuplicateTransactionError,
} from '../utils/errors';

interface TransferRequest {
  fromUserId: string;
  toUserId: string;
  amount: string;
  idempotencyKey: string;
  description?: string;
}

interface TransferResponse {
  transactionId: string;
  status: TransactionStatus;
  amount: string;
  fromWalletId: string;
  toWalletId: string;
  createdAt: Date;
}

class TransferService {
  async processTransfer(request: TransferRequest): Promise<TransferResponse> {
    const { fromUserId, toUserId, amount, idempotencyKey, description } = request;

    // Validate amount
    const transferAmount = new Decimal(amount);
    if (transferAmount.lte(0)) {
      throw new Error('Transfer amount must be greater than zero');
    }

    // Fast idempotency check
    const existing = await Transaction.findOne({
      where: { idempotency_key: idempotencyKey },
    });

    if (existing) {
      if (existing.status === TransactionStatus.COMPLETED) {
        return {
          transactionId: existing.id,
          status: existing.status,
          amount: existing.amount,
          fromWalletId: existing.from_wallet_id,
          toWalletId: existing.to_wallet_id,
          createdAt: existing.createdAt,
        };
      }

      throw new DuplicateTransactionError(
        'A transaction with this idempotency key is already being processed'
      );
    }

    // DB transaction
    return await sequelize.transaction(
      { isolationLevel: DBTransaction.ISOLATION_LEVELS.READ_COMMITTED },
      async (t) => {
        // Lock wallets in deterministic order
        const userIds = [fromUserId, toUserId].sort();

        const wallets = await Wallet.findAll({
          where: { user_id: userIds },
          lock: t.LOCK.UPDATE,
          transaction: t,
        });

        const fromWallet = wallets.find((w) => w.user_id === fromUserId);
        const toWallet = wallets.find((w) => w.user_id === toUserId);

        if (!fromWallet) {
          throw new WalletNotFoundError(`Sender wallet not found for user: ${fromUserId}`);
        }

        if (!toWallet) {
          throw new WalletNotFoundError(`Receiver wallet not found for user: ${toUserId}`);
        }

        const fromBalance = new Decimal(fromWallet.balance);

        if (fromBalance.lt(transferAmount)) {
          throw new InsufficientFundsError(
            `Insufficient funds. Available: ${fromBalance.toString()}, Required: ${transferAmount.toString()}`
          );
        }

/**
 * Create PENDING transaction record first.
 * If two concurrent requests with the same idempotency key reach this point,
 * the unique constraint on idempotency_key will cause one to fail with
 * SequelizeUniqueConstraintError, which we catch below.
 */

        let transaction: Transaction;

        try {
          transaction = await Transaction.create(
            {
              idempotency_key: idempotencyKey,
              from_wallet_id: fromWallet.id,
              to_wallet_id: toWallet.id,
              amount: transferAmount.toString(),
              status: TransactionStatus.PENDING,
              description: description || `Transfer from ${fromUserId} to ${toUserId}`,
            },
            { transaction: t }
          );
        } catch (err: any) {
            // handle unique constraint / concurrency
          if (err.name === 'SequelizeUniqueConstraintError') {
            const existingTx = await Transaction.findOne({
              where: { idempotency_key: idempotencyKey },
              transaction: t,
            });

            if (existingTx) {
              return {
                transactionId: existingTx.id,
                status: existingTx.status,
                amount: existingTx.amount,
                fromWalletId: existingTx.from_wallet_id,
                toWalletId: existingTx.to_wallet_id,
                createdAt: existingTx.createdAt,
              };
            }
          }
          throw err;
        }

        // Update balances
        await fromWallet.update(
          { balance: fromBalance.minus(transferAmount).toString() },
          { transaction: t }
        );

        await toWallet.update(
          {
            balance: new Decimal(toWallet.balance)
              .plus(transferAmount)
              .toString(),
          },
          { transaction: t }
        );

        // Complete transaction
        await transaction.update(
          { status: TransactionStatus.COMPLETED },
          { transaction: t }
        );

        return {
          transactionId: transaction.id,
          status: transaction.status,
          amount: transaction.amount,
          fromWalletId: transaction.from_wallet_id,
          toWalletId: transaction.to_wallet_id,
          createdAt: transaction.createdAt,
        };
      }
    );
  }

  async getTransactionByIdempotencyKey(
    idempotencyKey: string
  ): Promise<Transaction | null> {
    return await Transaction.findOne({
      where: { idempotency_key: idempotencyKey },
    });
  }

  async getTransactionById(transactionId: string): Promise<Transaction | null> {
    return await Transaction.findByPk(transactionId);
  }
}

export default new TransferService();
