'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('weekly_hour_targets', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      week_start_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      employee_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      target_hours: {
        type: Sequelize.FLOAT,
        allowNull: false,
      },
      reason: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      created_by: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex(
      'weekly_hour_targets',
      ['organization_id', 'week_start_date', 'employee_id'],
      { unique: true, name: 'uq_weekly_hour_targets_org_week_emp' },
    );
    await queryInterface.addIndex('weekly_hour_targets', ['organization_id', 'week_start_date']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('weekly_hour_targets');
  },
};
