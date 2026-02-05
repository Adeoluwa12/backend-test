'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('interest_records', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      wallet_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'wallets',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      calculation_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      principal_amount: {
        type: Sequelize.DECIMAL(20, 10),
        allowNull: false,
      },
      interest_earned: {
        type: Sequelize.DECIMAL(20, 10),
        allowNull: false,
      },
      annual_rate: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: false,
        defaultValue: 27.5,
      },
      is_leap_year: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });

    // Add indexes
    await queryInterface.addIndex('interest_records', ['wallet_id']);
    await queryInterface.addIndex('interest_records', ['calculation_date']);
    
    // Unique constraint: one record per wallet per day
    await queryInterface.addIndex('interest_records', ['wallet_id', 'calculation_date'], {
      unique: true,
      name: 'unique_wallet_date',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('interest_records');
  },
};