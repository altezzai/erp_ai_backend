'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const invTable = await queryInterface.describeTable('invoices');
    if (!invTable.deleted_at) {
      await queryInterface.addColumn('invoices', 'deleted_at', {
        type: Sequelize.DATE,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const invTable = await queryInterface.describeTable('invoices');
    if (invTable.deleted_at) {
      await queryInterface.removeColumn('invoices', 'deleted_at');
    }
  },
};
