'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('attendance_records');

    if (!table.check_in_latitude) {
      await queryInterface.addColumn('attendance_records', 'check_in_latitude', {
        type: Sequelize.DOUBLE,
        allowNull: true,
      });
    }
    if (!table.check_in_longitude) {
      await queryInterface.addColumn('attendance_records', 'check_in_longitude', {
        type: Sequelize.DOUBLE,
        allowNull: true,
      });
    }
    if (!table.check_in_distance_meters) {
      await queryInterface.addColumn('attendance_records', 'check_in_distance_meters', {
        type: Sequelize.FLOAT,
        allowNull: true,
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('attendance_records');
    if (table.check_in_distance_meters) {
      await queryInterface.removeColumn('attendance_records', 'check_in_distance_meters');
    }
    if (table.check_in_longitude) {
      await queryInterface.removeColumn('attendance_records', 'check_in_longitude');
    }
    if (table.check_in_latitude) {
      await queryInterface.removeColumn('attendance_records', 'check_in_latitude');
    }
  },
};
