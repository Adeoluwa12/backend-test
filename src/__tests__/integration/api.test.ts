import request from 'supertest';
import app from '../../app';
import { Transaction, Wallet } from '../../models';
import { Op } from 'sequelize';

// Use CommonJS import for uuid to avoid Jest ESM issues
const { v4: uuidv4 } = require('uuid');

// Utility to safely clean up wallets and associated transactions
export async function cleanupWallets(userIds: string[]) {
  try {
    if (!Array.isArray(userIds) || userIds.length === 0) return;

    // First, find all wallets for the given user IDs
    const wallets = await Wallet.findAll({
      where: { user_id: { [Op.in]: userIds } },
      attributes: ['id'],
    });

    const walletIds = wallets.map((w: any) => w.id);

    // Delete transactions referencing the wallet IDs
    if (walletIds.length > 0) {
      await Transaction.destroy({
        where: {
          [Op.or]: [
            { from_wallet_id: { [Op.in]: walletIds } },
            { to_wallet_id: { [Op.in]: walletIds } },
          ],
        },
      });
    }

    // Delete wallets
    await Wallet.destroy({ where: { user_id: { [Op.in]: userIds } } });

    console.log(`Cleaned up wallets for users: ${userIds.join(', ')}`);
  } catch (err) {
    console.warn('⚠️ Error cleaning up wallets:', err);
  }
}

describe('API Integration Tests', () => {
  describe('POST /api/wallets', () => {
    const testUserId = `test-user-${Date.now()}`;
    const testNegativeId = `test-negative-${Date.now()}`;

    beforeEach(async () => {
      await cleanupWallets([testUserId, testNegativeId]);
    });

    afterEach(async () => {
      await cleanupWallets([testUserId, testNegativeId]);
    });

    it('should create a new wallet', async () => {
      const response = await request(app)
        .post('/api/wallets')
        .send({ userId: testUserId, initialBalance: '1000.00' })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.user_id).toBe(testUserId);
      expect(response.body.data.balance).toBe('1000.00');
    });

    it('should fail with missing fields', async () => {
      const response = await request(app)
        .post('/api/wallets')
        .send({ initialBalance: '500.00' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should fail with negative initial balance', async () => {
      const response = await request(app)
        .post('/api/wallets')
        .send({ userId: testNegativeId, initialBalance: '-100.00' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/transfer', () => {
    let aliceId: string;
    let feranmiId: string;

    beforeEach(async () => {
      aliceId = `alice-${Date.now()}`;
      feranmiId = `feranmi-${Date.now()}`;

      await cleanupWallets([aliceId, feranmiId]);

      await Promise.all([
        Wallet.create({ user_id: aliceId, balance: '1000.00', currency: 'NGN' }),
        Wallet.create({ user_id: feranmiId, balance: '500.00', currency: 'NGN' }),
      ]);
    });

    afterEach(async () => {
      await cleanupWallets([aliceId, feranmiId]);
    });

    it('should transfer money successfully', async () => {
      const response = await request(app)
        .post('/api/transfer')
        .send({
          fromUserId: aliceId,
          toUserId: feranmiId,
          amount: '100.00',
          idempotencyKey: 'api-test-1',
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.amount).toBe('100.00');
      expect(response.body.data.status).toBe('COMPLETED');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/transfer')
        .send({ fromUserId: aliceId, toUserId: undefined, amount: '100.00', idempotencyKey: 'api-test-2' })
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should handle insufficient funds', async () => {
      const response = await request(app)
        .post('/api/transfer')
        .send({
          fromUserId: aliceId,
          toUserId: feranmiId,
          amount: '9999.00',
          idempotencyKey: 'api-test-3',
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INSUFFICIENT_FUNDS');
    });

    it('should enforce idempotency', async () => {
      const reqBody = { fromUserId: aliceId, toUserId: feranmiId, amount: '15.00', idempotencyKey: 'api-idem-1' };
      const resp1 = await request(app).post('/api/transfer').send(reqBody).expect(200);
      const resp2 = await request(app).post('/api/transfer').send(reqBody).expect(200);

      expect(resp1.body.data.transactionId).toBe(resp2.body.data.transactionId);
    });
  });

  describe('POST /api/interest/calculate/:walletId', () => {
    let walletId: string;

    beforeEach(async () => {
      walletId = `interest-user-${Date.now()}`;
      await cleanupWallets([walletId]);

      const wallet = await Wallet.create({ user_id: walletId, balance: '10000.00', currency: 'NGN' });
      walletId = wallet.id;
    });

    afterEach(async () => {
      await cleanupWallets([walletId]);
    });

    it('should calculate interest successfully', async () => {
      const response = await request(app)
        .post(`/api/interest/calculate/${walletId}`)
        .send({ date: new Date().toISOString() })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.wallet_id).toBe(walletId);
      expect(response.body.data.annual_rate).toBe('27.50');
    });

    it('should fail for non-existent wallet ID', async () => {
      const response = await request(app)
        .post('/api/interest/calculate/00000000-0000-0000-0000-000000000000')
        .send()
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });
});
