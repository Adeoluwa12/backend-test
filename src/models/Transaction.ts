import { Model, DataTypes, Optional } from 'sequelize';
import sequelize from '../config/database';
import Wallet from './Wallet'; 

export enum TransactionStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

interface TransactionAttributes {
  id: string;
  idempotency_key: string;
  from_wallet_id: string;
  to_wallet_id: string;
  amount: string;
  status: TransactionStatus;
  description?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

interface TransactionCreationAttributes extends Optional<TransactionAttributes, 'id' | 'status'> {}

class Transaction
  extends Model<TransactionAttributes, TransactionCreationAttributes>
  implements TransactionAttributes
{
  public id!: string;
  public idempotency_key!: string;
  public from_wallet_id!: string;
  public to_wallet_id!: string;
  public amount!: string;
  public status!: TransactionStatus;
  public description?: string;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Transaction.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    idempotency_key: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true, // This prevents duplicate requests
    },
    from_wallet_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: Wallet,
        key: 'id',
      },
      onDelete: 'RESTRICT', // You cannot delete wallet if transactions exist
      onUpdate: 'CASCADE',
    },
    to_wallet_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: Wallet,
        key: 'id',
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
    amount: {
      type: DataTypes.DECIMAL(20, 2),
      allowNull: false,
      get() {
        const rawValue = this.getDataValue('amount');
        return rawValue ? rawValue.toString() : '0.00'; 
      },
    },
    status: {
      type: DataTypes.ENUM(...Object.values(TransactionStatus)),
      allowNull: false,
      defaultValue: TransactionStatus.PENDING,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'transactions',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['idempotency_key'], // ensures idempotency at DB level
      },
      {
        fields: ['from_wallet_id'],
      },
      {
        fields: ['to_wallet_id'],
      },
    ],
  }
);

export default Transaction;
