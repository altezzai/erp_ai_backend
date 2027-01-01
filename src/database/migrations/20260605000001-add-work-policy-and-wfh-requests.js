'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const empTable = await queryInterface.describeTable('employees');
    if (!empTable.work_policy) {
      await queryInterface.addColumn('employees', 'work_policy', {
        type: Sequelize.ENUM('office_only', 'hybrid', 'remote'),
        allowNull: false,
        defaultValue: 'office_only',
      });
    }

    await queryInterface.createTable('wfh_requests', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      employee_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      start_date: { type: Sequelize.DATEONLY, allowNull: false },
      end_date: { type: Sequelize.DATEONLY, allowNull: false },
      total_days: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 1 },
      reason: { type: Sequelize.TEXT, allowNull: false },
      status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
      },
      reviewed_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      review_note: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('wfh_requests', ['organization_id', 'status']);
    await queryInterface.addIndex('wfh_requests', [
      'organization_id',
      'employee_id',
      'start_date',
      'end_date',
    ]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('wfh_requests');
    const empTable = await queryInterface.describeTable('employees');
    if (empTable.work_policy) {
      await queryInterface.removeColumn('employees', 'work_policy');
    }
  },
};
