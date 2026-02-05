import { Model, DataTypes, Optional } from 'sequelize';
import sequelize from '../config/database';
import Wallet from './Wallet';

// TypeScript interfaces 
interface InterestRecordAttributes {
  id: string;
  wallet_id: string;
  calculation_date: Date;
  principal_amount: string; 
  interest_earned: string;  
  annual_rate: string;     
  is_leap_year: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

interface InterestRecordCreationAttributes
  extends Optional<
    InterestRecordAttributes,
    'id' | 'annual_rate' | 'is_leap_year'
  > {}

// Model class 
class InterestRecord
  extends Model<InterestRecordAttributes, InterestRecordCreationAttributes>
  implements InterestRecordAttributes
{
  public id!: string;
  public wallet_id!: string;
  public calculation_date!: Date;
  public principal_amount!: string;
  public interest_earned!: string;
  public annual_rate!: string;
  public is_leap_year!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

// Model definition 
InterestRecord.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    wallet_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: Wallet, // references Wallet model
        key: 'id',
      },
      onDelete: 'CASCADE', // Delete interest records if wallet is deleted
      onUpdate: 'CASCADE',
    },
    calculation_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    principal_amount: {
      type: DataTypes.DECIMAL(20, 10),
      allowNull: false,
    },
    interest_earned: {
      type: DataTypes.DECIMAL(20, 10),
      allowNull: false,
    },
    annual_rate: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: '27.50',
    },
    is_leap_year: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: 'interest_records',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['wallet_id', 'calculation_date'], // This prevents duplicate interest for same wallet/date
      },
    ],
  }
);

export default InterestRecord;
