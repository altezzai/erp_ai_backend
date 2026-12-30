'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('leave_types');

    if (!table.description) {
      await queryInterface.addColumn('leave_types', 'description', {
        type: Sequelize.TEXT,
        allowNull: true,
      });
    }
    if (!table.requires_approval) {
      await queryInterface.addColumn('leave_types', 'requires_approval', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      });
    }
    if (!table.carry_forward_enabled) {
      await queryInterface.addColumn('leave_types', 'carry_forward_enabled', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      });
    }
    if (!table.max_carry_forward_days) {
      await queryInterface.addColumn('leave_types', 'max_carry_forward_days', {
        type: Sequelize.FLOAT,
        allowNull: false,
        defaultValue: 0,
      });
    }
    if (!table.is_active) {
      await queryInterface.addColumn('leave_types', 'is_active', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('leave_types');
    if (table.is_active) await queryInterface.removeColumn('leave_types', 'is_active');
    if (table.max_carry_forward_days) {
      await queryInterface.removeColumn('leave_types', 'max_carry_forward_days');
    }
    if (table.carry_forward_enabled) {
      await queryInterface.removeColumn('leave_types', 'carry_forward_enabled');
    }
    if (table.requires_approval) {
      await queryInterface.removeColumn('leave_types', 'requires_approval');
    }
    if (table.description) await queryInterface.removeColumn('leave_types', 'description');
  },
};
