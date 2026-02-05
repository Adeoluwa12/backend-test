import Wallet from './Wallet';
import Transaction from './Transaction';
import InterestRecord from './InterestRecord';

// Let's define associations
Wallet.hasMany(Transaction, {
  foreignKey: 'from_wallet_id',
  as: 'sentTransactions',
});

Wallet.hasMany(Transaction, {
  foreignKey: 'to_wallet_id',
  as: 'receivedTransactions',
});

Transaction.belongsTo(Wallet, {
  foreignKey: 'from_wallet_id',
  as: 'fromWallet',
});

Transaction.belongsTo(Wallet, {
  foreignKey: 'to_wallet_id',
  as: 'toWallet',
});

Wallet.hasMany(InterestRecord, {
  foreignKey: 'wallet_id',
  as: 'interestRecords',
});

InterestRecord.belongsTo(Wallet, {
  foreignKey: 'wallet_id',
  as: 'wallet',
});

export { Wallet, Transaction, InterestRecord };
