'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Extend existing Level 2 `tasks` table with Agile & ranking fields (no duplicate task table)
    await queryInterface.addColumn('tasks', 'story_points', {
      type: Sequelize.FLOAT,
      allowNull: true,
    });
    await queryInterface.addColumn('tasks', 'acceptance_criteria', {
      type: Sequelize.TEXT,
      allowNull: true,
    });
    await queryInterface.addColumn('tasks', 'board_rank', {
      type: Sequelize.DOUBLE,
      allowNull: false,
      defaultValue: 1000,
    });
    await queryInterface.addColumn('tasks', 'epic_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'tasks', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('tasks', 'started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addIndex('tasks', ['epic_id']);
    await queryInterface.addIndex('tasks', ['project_id', 'board_rank']);

    // Extend task_dependencies link_type to cover all Level 3 relationship types
    await queryInterface.changeColumn('task_dependencies', 'link_type', {
      type: Sequelize.ENUM(
        'blocks',
        'blocked_by',
        'relates_to',
        'duplicates',
        'is_duplicated_by',
        'depends_on',
        'parent_of',
        'child_of',
      ),
      allowNull: false,
      defaultValue: 'relates_to',
    });

    // 2. boards (Kanban & Scrum)
    await queryInterface.createTable('boards', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      team_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'teams', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      board_type: { type: Sequelize.ENUM('kanban', 'scrum'), allowNull: false, defaultValue: 'kanban' },
      owner_user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      visibility: {
        type: Sequelize.ENUM('project', 'team', 'private'),
        allowNull: false,
        defaultValue: 'project',
      },
      allow_multiple_active_sprints: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      filter_config: { type: Sequelize.JSON, allowNull: false },
      card_config: { type: Sequelize.JSON, allowNull: false },
      status: { type: Sequelize.ENUM('active', 'archived'), allowNull: false, defaultValue: 'active' },
      archived_at: { type: Sequelize.DATE, allowNull: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('boards', ['organization_id', 'project_id']);

    // 3. board_columns
    await queryInterface.createTable('board_columns', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      board_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'boards', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(100), allowNull: false },
      color: { type: Sequelize.STRING(20), allowNull: false, defaultValue: '#635BDB' },
      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      mapped_status_ids: { type: Sequelize.JSON, allowNull: false },
      wip_limit: { type: Sequelize.INTEGER, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('board_columns', ['board_id', 'sort_order']);

    // 4. board_members
    await queryInterface.createTable('board_members', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      board_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'boards', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      role: { type: Sequelize.ENUM('admin', 'editor', 'viewer'), allowNull: false, defaultValue: 'editor' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('board_members', ['board_id', 'user_id'], { unique: true });

    // 5. backlog_items (stable fractional ranking linked to existing tasks)
    await queryInterface.createTable('backlog_items', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      board_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'boards', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      rank_order: { type: Sequelize.DOUBLE, allowNull: false, defaultValue: 1000 },
      created_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('backlog_items', ['board_id', 'task_id'], { unique: true });
    await queryInterface.addIndex('backlog_items', ['board_id', 'rank_order']);

    // 6. sprints
    await queryInterface.createTable('sprints', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      board_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'boards', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      goal: { type: Sequelize.TEXT, allowNull: true },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      end_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('future', 'active', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'future',
      },
      committed_points: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 0 },
      completed_points: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 0 },
      started_at: { type: Sequelize.DATE, allowNull: true },
      completed_at: { type: Sequelize.DATE, allowNull: true },
      started_by: { type: Sequelize.UUID, allowNull: true },
      completed_by: { type: Sequelize.UUID, allowNull: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('sprints', ['board_id', 'status']);

    // 7. sprint_tasks
    await queryInterface.createTable('sprint_tasks', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      sprint_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'sprints', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      rank_order: { type: Sequelize.DOUBLE, allowNull: false, defaultValue: 1000 },
      added_at: { type: Sequelize.DATE, allowNull: false },
      completed_in_sprint: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      story_points_snapshot: { type: Sequelize.FLOAT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('sprint_tasks', ['sprint_id', 'task_id'], { unique: true });

    // 8. workflows & transitions
    await queryInterface.createTable('workflows', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      is_default: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.createTable('workflow_transitions', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      workflow_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'workflows', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(100), allowNull: false },
      from_status_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_statuses', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      to_status_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_statuses', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      allowed_role_slugs: { type: Sequelize.JSON, allowNull: false },
      required_permission: { type: Sequelize.STRING(80), allowNull: true },
      require_comment: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      require_approval: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('workflow_transitions', ['workflow_id', 'from_status_id', 'to_status_id'], {
      unique: true,
    });

    await queryInterface.createTable('workflow_assignments', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      workflow_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'workflows', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      task_type_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'task_types', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('workflow_assignments', ['project_id', 'task_type_id'], { unique: true });

    // 9. worklogs & active_timers
    await queryInterface.createTable('worklogs', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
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
      work_date: { type: Sequelize.DATEONLY, allowNull: false },
      start_time: { type: Sequelize.DATE, allowNull: true },
      end_time: { type: Sequelize.DATE, allowNull: true },
      duration_minutes: { type: Sequelize.INTEGER, allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      is_billable: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('worklogs', ['organization_id', 'employee_id', 'work_date']);
    await queryInterface.addIndex('worklogs', ['task_id']);

    await queryInterface.createTable('active_timers', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      employee_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      started_at: { type: Sequelize.DATE, allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      is_billable: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    // 10. timesheets
    await queryInterface.createTable('timesheets', {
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
      period_start: { type: Sequelize.DATEONLY, allowNull: false },
      period_end: { type: Sequelize.DATEONLY, allowNull: false },
      total_minutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      billable_minutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      status: {
        type: Sequelize.ENUM('draft', 'submitted', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'draft',
      },
      submitted_at: { type: Sequelize.DATE, allowNull: true },
      reviewed_by: { type: Sequelize.UUID, allowNull: true },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      review_note: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('timesheets', ['organization_id', 'employee_id', 'period_start'], {
      unique: true,
    });
  },

  async down(queryInterface) {
    const tables = [
      'timesheets',
      'active_timers',
      'worklogs',
      'workflow_assignments',
      'workflow_transitions',
      'workflows',
      'sprint_tasks',
      'sprints',
      'backlog_items',
      'board_members',
      'board_columns',
      'boards',
    ];
    for (const table of tables) {
      await queryInterface.dropTable(table);
    }
    await queryInterface.removeColumn('tasks', 'started_at');
    await queryInterface.removeColumn('tasks', 'epic_id');
    await queryInterface.removeColumn('tasks', 'board_rank');
    await queryInterface.removeColumn('tasks', 'acceptance_criteria');
    await queryInterface.removeColumn('tasks', 'story_points');
  },
};
