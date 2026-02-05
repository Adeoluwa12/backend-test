import { Model, DataTypes, Optional } from 'sequelize';
import sequelize from '../config/database';

interface WalletAttributes {
  id: string;
  user_id: string;
  balance: string;
  currency: string;
  createdAt?: Date;
  updatedAt?: Date;
}

interface WalletCreationAttributes extends Optional<WalletAttributes, 'id' | 'currency'> {}

class Wallet extends Model<WalletAttributes, WalletCreationAttributes> implements WalletAttributes {
  public id!: string;
  public user_id!: string;
  public balance!: string;
  public currency!: string;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Wallet.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    balance: {
      type: DataTypes.DECIMAL(20, 2),
      allowNull: false,
      defaultValue: '0.00',
      get() {
        const rawValue = this.getDataValue('balance');
        return rawValue ? rawValue.toString() : '0.00';
      },
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'NGN',
      validate: {
        isIn: [['NGN', 'NGN', 'EUR']], // add supported currencies
      },
      // In a case where there'd be multiple wallets per user: unique: 'user_currency_unique',
    },
  },
  {
    sequelize,
    tableName: 'wallets',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        fields: ['user_id'], // This improves query performance
      },
    ],
  }
);

export default Wallet;
