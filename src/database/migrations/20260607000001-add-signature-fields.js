'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const orgTable = await queryInterface.describeTable('organizations');
    if (!orgTable.signature_url) {
      await queryInterface.addColumn('organizations', 'signature_url', {
        type: Sequelize.STRING(500),
        allowNull: true,
      });
    }

    const invTable = await queryInterface.describeTable('invoices');
    if (!invTable.include_signature) {
      await queryInterface.addColumn('invoices', 'include_signature', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      });
    }
  },

  async down(queryInterface) {
    const invTable = await queryInterface.describeTable('invoices');
    if (invTable.include_signature) {
      await queryInterface.removeColumn('invoices', 'include_signature');
    }

    const orgTable = await queryInterface.describeTable('organizations');
    if (orgTable.signature_url) {
      await queryInterface.removeColumn('organizations', 'signature_url');
    }
  },
};
