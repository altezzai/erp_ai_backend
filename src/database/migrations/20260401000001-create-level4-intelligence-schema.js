'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. attendance_records
    await queryInterface.createTable('attendance_records', {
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
      attendance_date: { type: Sequelize.DATEONLY, allowNull: false },
      check_in_at: { type: Sequelize.DATE, allowNull: true },
      check_out_at: { type: Sequelize.DATE, allowNull: true },
      break_minutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      worked_minutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      status: {
        type: Sequelize.ENUM(
          'present',
          'absent',
          'half_day',
          'late',
          'on_leave',
          'holiday',
          'week_off',
          'wfh',
        ),
        allowNull: false,
        defaultValue: 'present',
      },
      is_late: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      is_early_departure: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      work_mode: { type: Sequelize.ENUM('office', 'wfh', 'remote'), allowNull: false, defaultValue: 'office' },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('attendance_records', ['organization_id', 'employee_id', 'attendance_date'], {
      unique: true,
    });

    // 2. attendance_correction_requests
    await queryInterface.createTable('attendance_correction_requests', {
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
      attendance_date: { type: Sequelize.DATEONLY, allowNull: false },
      requested_check_in: { type: Sequelize.DATE, allowNull: true },
      requested_check_out: { type: Sequelize.DATE, allowNull: true },
      reason: { type: Sequelize.TEXT, allowNull: false },
      status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
      },
      reviewed_by: { type: Sequelize.UUID, allowNull: true },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      review_note: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // 3. leave_types
    await queryInterface.createTable('leave_types', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(100), allowNull: false },
      code: { type: Sequelize.STRING(30), allowNull: false },
      default_days_per_year: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 12 },
      is_paid: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      color: { type: Sequelize.STRING(20), allowNull: false, defaultValue: '#635BDB' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('leave_types', ['organization_id', 'code'], { unique: true });

    // 4. employee_leave_balances
    await queryInterface.createTable('employee_leave_balances', {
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
      leave_type_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'leave_types', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      year: { type: Sequelize.INTEGER, allowNull: false },
      allocated_days: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 0 },
      used_days: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('employee_leave_balances', ['employee_id', 'leave_type_id', 'year'], {
      unique: true,
    });

    // 5. leave_requests
    await queryInterface.createTable('leave_requests', {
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
      leave_type_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'leave_types', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      start_date: { type: Sequelize.DATEONLY, allowNull: false },
      end_date: { type: Sequelize.DATEONLY, allowNull: false },
      is_half_day: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      total_days: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 1 },
      reason: { type: Sequelize.TEXT, allowNull: false },
      status: {
        type: Sequelize.ENUM('pending', 'approved', 'rejected', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
      reviewed_by: { type: Sequelize.UUID, allowNull: true },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      review_note: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('leave_requests', ['organization_id', 'status']);

    // 6. employee_goals
    await queryInterface.createTable('employee_goals', {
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
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      department_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      project_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      goal_type: {
        type: Sequelize.ENUM('individual', 'team', 'department', 'project', 'development'),
        allowNull: false,
        defaultValue: 'individual',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      priority: {
        type: Sequelize.ENUM('low', 'medium', 'high', 'critical'),
        allowNull: false,
        defaultValue: 'medium',
      },
      measurement_method: {
        type: Sequelize.ENUM('numeric', 'percentage', 'qualitative'),
        allowNull: false,
        defaultValue: 'numeric',
      },
      target_value: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 100 },
      current_value: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 0 },
      progress_percent: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('not_started', 'in_progress', 'at_risk', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'not_started',
      },
      owner_user_id: { type: Sequelize.UUID, allowNull: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    // 7. skills & employee_skills
    await queryInterface.createTable('skills', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(100), allowNull: false },
      category: { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'Technical' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('skills', ['organization_id', 'name'], { unique: true });

    await queryInterface.createTable('employee_skills', {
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
      skill_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'skills', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      level: {
        type: Sequelize.ENUM('beginner', 'intermediate', 'advanced', 'expert'),
        allowNull: false,
        defaultValue: 'intermediate',
      },
      is_verified: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      verified_by: { type: Sequelize.UUID, allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('employee_skills', ['employee_id', 'skill_id'], { unique: true });

    // 8. one_to_one_meetings & employee_feedback
    await queryInterface.createTable('one_to_one_meetings', {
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
      manager_employee_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      scheduled_at: { type: Sequelize.DATE, allowNull: false },
      agenda: { type: Sequelize.TEXT, allowNull: true },
      discussion_notes: { type: Sequelize.TEXT, allowNull: true },
      private_manager_notes: { type: Sequelize.TEXT, allowNull: true },
      action_items: { type: Sequelize.JSON, allowNull: false },
      follow_up_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('scheduled', 'completed', 'follow_up_required', 'cancelled'),
        allowNull: false,
        defaultValue: 'scheduled',
      },
      created_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.createTable('employee_feedback', {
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
      author_user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      category: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'Work Quality' },
      content: { type: Sequelize.TEXT, allowNull: false },
      is_private: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // 9. employee_reports (Daily & Weekly)
    await queryInterface.createTable('employee_reports', {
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
      report_type: { type: Sequelize.ENUM('daily', 'weekly'), allowNull: false, defaultValue: 'daily' },
      report_date: { type: Sequelize.DATEONLY, allowNull: false },
      completed_summary: { type: Sequelize.TEXT, allowNull: true },
      in_progress_summary: { type: Sequelize.TEXT, allowNull: true },
      pending_summary: { type: Sequelize.TEXT, allowNull: true },
      blockers_summary: { type: Sequelize.TEXT, allowNull: true },
      next_plan_summary: { type: Sequelize.TEXT, allowNull: true },
      linked_task_ids: { type: Sequelize.JSON, allowNull: false },
      status: {
        type: Sequelize.ENUM('draft', 'submitted', 'reviewed', 'changes_requested'),
        allowNull: false,
        defaultValue: 'submitted',
      },
      reviewed_by: { type: Sequelize.UUID, allowNull: true },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      manager_feedback: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // 10. management_alerts
    await queryInterface.createTable('management_alerts', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: false },
      category: {
        type: Sequelize.ENUM('employee', 'project', 'management'),
        allowNull: false,
        defaultValue: 'management',
      },
      severity: {
        type: Sequelize.ENUM('low', 'medium', 'high', 'critical'),
        allowNull: false,
        defaultValue: 'medium',
      },
      employee_id: { type: Sequelize.UUID, allowNull: true },
      project_id: { type: Sequelize.UUID, allowNull: true },
      trigger_rule: { type: Sequelize.STRING(150), allowNull: false },
      evidence: { type: Sequelize.JSON, allowNull: true },
      status: {
        type: Sequelize.ENUM('new', 'acknowledged', 'in_progress', 'resolved', 'dismissed'),
        allowNull: false,
        defaultValue: 'new',
      },
      resolution_notes: { type: Sequelize.TEXT, allowNull: true },
      resolved_by: { type: Sequelize.UUID, allowNull: true },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // 11. automation_rules & automation_executions
    await queryInterface.createTable('automation_rules', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(160), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      trigger_event: { type: Sequelize.STRING(80), allowNull: false },
      conditions: { type: Sequelize.JSON, allowNull: false },
      actions: { type: Sequelize.JSON, allowNull: false },
      is_enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      execution_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      last_executed_at: { type: Sequelize.DATE, allowNull: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.createTable('automation_executions', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      rule_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'automation_rules', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      trigger_payload: { type: Sequelize.JSON, allowNull: true },
      status: { type: Sequelize.ENUM('success', 'skipped', 'failed', 'dry_run'), allowNull: false },
      result_summary: { type: Sequelize.TEXT, allowNull: true },
      executed_at: { type: Sequelize.DATE, allowNull: false },
    });
  },

  async down(queryInterface) {
    const tables = [
      'automation_executions',
      'automation_rules',
      'management_alerts',
      'employee_reports',
      'employee_feedback',
      'one_to_one_meetings',
      'employee_skills',
      'skills',
      'employee_goals',
      'leave_requests',
      'employee_leave_balances',
      'leave_types',
      'attendance_correction_requests',
      'attendance_records',
    ];
    for (const table of tables) {
      await queryInterface.dropTable(table);
    }
  },
};
