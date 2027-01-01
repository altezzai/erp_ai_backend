'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const orgTable = await queryInterface.describeTable('organizations');
    if (!orgTable.gstin) {
      await queryInterface.addColumn('organizations', 'gstin', {
        type: Sequelize.STRING(32),
        allowNull: true,
      });
    }
    if (!orgTable.billing_email) {
      await queryInterface.addColumn('organizations', 'billing_email', {
        type: Sequelize.STRING(255),
        allowNull: true,
      });
    }

    const custTable = await queryInterface.describeTable('customers');
    if (!custTable.gstin) {
      await queryInterface.addColumn('customers', 'gstin', {
        type: Sequelize.STRING(32),
        allowNull: true,
      });
    }

    const invTable = await queryInterface.describeTable('invoices');
    if (!invTable.project_name) {
      await queryInterface.addColumn('invoices', 'project_name', {
        type: Sequelize.STRING(200),
        allowNull: true,
      });
    }
    if (!invTable.tax_type) {
      await queryInterface.addColumn('invoices', 'tax_type', {
        type: Sequelize.ENUM('IGST', 'CGST_SGST', 'NONE'),
        allowNull: false,
        defaultValue: 'IGST',
      });
    }
    if (!invTable.tax_rate) {
      await queryInterface.addColumn('invoices', 'tax_rate', {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
        defaultValue: 18,
      });
    }
    if (!invTable.terms_and_conditions) {
      await queryInterface.addColumn('invoices', 'terms_and_conditions', {
        type: Sequelize.TEXT,
        allowNull: true,
      });
    }

    const itemTable = await queryInterface.describeTable('invoice_items');
    if (!itemTable.hsn_code) {
      await queryInterface.addColumn('invoice_items', 'hsn_code', {
        type: Sequelize.STRING(32),
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const itemTable = await queryInterface.describeTable('invoice_items');
    if (itemTable.hsn_code) await queryInterface.removeColumn('invoice_items', 'hsn_code');

    const invTable = await queryInterface.describeTable('invoices');
    if (invTable.terms_and_conditions) {
      await queryInterface.removeColumn('invoices', 'terms_and_conditions');
    }
    if (invTable.tax_rate) await queryInterface.removeColumn('invoices', 'tax_rate');
    if (invTable.tax_type) await queryInterface.removeColumn('invoices', 'tax_type');
    if (invTable.project_name) await queryInterface.removeColumn('invoices', 'project_name');

    const custTable = await queryInterface.describeTable('customers');
    if (custTable.gstin) await queryInterface.removeColumn('customers', 'gstin');

    const orgTable = await queryInterface.describeTable('organizations');
    if (orgTable.billing_email) await queryInterface.removeColumn('organizations', 'billing_email');
    if (orgTable.gstin) await queryInterface.removeColumn('organizations', 'gstin');
  },
};
