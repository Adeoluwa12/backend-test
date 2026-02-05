import sequelize from './config/database';
import { Wallet, Transaction, InterestRecord } from './models';

async function testConnection() {
  try {
    await sequelize.authenticate();
    console.log('Database connection established successfully.');

    // Test creating a wallet
    const wallet = await Wallet.create({
      user_id: 'test-user-123',
      balance: '1000.00',
      currency: 'NGN',
    });

    console.log('Wallet created:', wallet.toJSON());

    // Clean up
    await wallet.destroy();
    console.log('Test wallet deleted.');

    await sequelize.close();
  } catch (error) {
    console.error('Unable to connect to the database:', error);
  }
}

testConnection();
