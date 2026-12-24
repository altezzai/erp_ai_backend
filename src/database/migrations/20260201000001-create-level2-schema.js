'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. project_categories
    await queryInterface.createTable('project_categories', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(120), allowNull: false },
      code: { type: Sequelize.STRING(50), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      color: { type: Sequelize.STRING(20), allowNull: false, defaultValue: '#635BDB' },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('project_categories', ['organization_id', 'code'], { unique: true });

    // 2. projects
    await queryInterface.createTable('projects', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      project_key: { type: Sequelize.STRING(16), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      logo_url: { type: Sequelize.STRING(500), allowNull: true },
      category_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'project_categories', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      project_type: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'Software Development' },
      priority: {
        type: Sequelize.ENUM('lowest', 'low', 'medium', 'high', 'highest'),
        allowNull: false,
        defaultValue: 'medium',
      },
      status: {
        type: Sequelize.ENUM(
          'planning',
          'not_started',
          'in_progress',
          'on_hold',
          'under_review',
          'completed',
          'cancelled',
          'archived',
        ),
        allowNull: false,
        defaultValue: 'planning',
      },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      end_date: { type: Sequelize.DATEONLY, allowNull: true },
      project_manager_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      project_lead_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      department_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      team_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'teams', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      visibility: {
        type: Sequelize.ENUM('organization', 'private', 'team'),
        allowNull: false,
        defaultValue: 'organization',
      },
      budget: { type: Sequelize.DECIMAL(14, 2), allowNull: true },
      goals: { type: Sequelize.TEXT, allowNull: true },
      next_task_sequence: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 100 },
      archived_at: { type: Sequelize.DATE, allowNull: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('projects', ['organization_id', 'project_key'], { unique: true });
    await queryInterface.addIndex('projects', ['organization_id', 'status']);
    await queryInterface.addIndex('projects', ['category_id']);

    // 3. project_members
    await queryInterface.createTable('project_members', {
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
      employee_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_role: {
        type: Sequelize.ENUM(
          'project_manager',
          'project_lead',
          'developer',
          'designer',
          'tester',
          'contributor',
          'viewer',
        ),
        allowNull: false,
        defaultValue: 'contributor',
      },
      joined_at: { type: Sequelize.DATE, allowNull: false },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('project_members', ['project_id', 'employee_id'], { unique: true });
    await queryInterface.addIndex('project_members', ['organization_id', 'employee_id']);

    // 4. project_milestones
    await queryInterface.createTable('project_milestones', {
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
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('upcoming', 'in_progress', 'completed', 'delayed'),
        allowNull: false,
        defaultValue: 'upcoming',
      },
      owner_employee_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('project_milestones', ['organization_id', 'project_id']);

    // 5. task_types
    await queryInterface.createTable('task_types', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(80), allowNull: false },
      slug: { type: Sequelize.STRING(80), allowNull: false },
      icon: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'check-square' },
      color: { type: Sequelize.STRING(20), allowNull: false, defaultValue: '#3985E8' },
      is_subtask_type: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      is_system: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_types', ['organization_id', 'slug'], { unique: true });

    // 6. task_statuses (configurable for Level 3 workflow engine)
    await queryInterface.createTable('task_statuses', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(80), allowNull: false },
      slug: { type: Sequelize.STRING(80), allowNull: false },
      category: {
        type: Sequelize.ENUM('todo', 'in_progress', 'review', 'done', 'blocked', 'cancelled'),
        allowNull: false,
        defaultValue: 'todo',
      },
      color: { type: Sequelize.STRING(20), allowNull: false, defaultValue: '#788096' },
      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      is_default: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      is_closed: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_statuses', ['organization_id', 'slug'], { unique: true });

    // 7. task_labels
    await queryInterface.createTable('task_labels', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(60), allowNull: false },
      color: { type: Sequelize.STRING(20), allowNull: false, defaultValue: '#635BDB' },
      created_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_labels', ['organization_id', 'name'], { unique: true });

    // 8. tasks (single source of truth for tasks & subtasks via parent_task_id)
    await queryInterface.createTable('tasks', {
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
      task_number: { type: Sequelize.INTEGER, allowNull: false },
      task_key: { type: Sequelize.STRING(32), allowNull: false },
      title: { type: Sequelize.STRING(255), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      task_type_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_types', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      status_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_statuses', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      priority: {
        type: Sequelize.ENUM('lowest', 'low', 'medium', 'high', 'highest'),
        allowNull: false,
        defaultValue: 'medium',
      },
      reporter_employee_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      primary_assignee_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      parent_task_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      milestone_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'project_milestones', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      estimated_hours: { type: Sequelize.FLOAT, allowNull: true },
      completed_at: { type: Sequelize.DATE, allowNull: true },
      created_by: { type: Sequelize.UUID, allowNull: true },
      updated_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('tasks', ['project_id', 'task_number'], { unique: true });
    await queryInterface.addIndex('tasks', ['organization_id', 'task_key'], { unique: true });
    await queryInterface.addIndex('tasks', ['organization_id', 'project_id', 'status_id']);
    await queryInterface.addIndex('tasks', ['organization_id', 'primary_assignee_id']);
    await queryInterface.addIndex('tasks', ['parent_task_id']);
    await queryInterface.addIndex('tasks', ['milestone_id']);
    await queryInterface.addIndex('tasks', ['due_date']);

    // 9. task_assignees
    await queryInterface.createTable('task_assignees', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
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
      is_primary: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      assigned_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_assignees', ['task_id', 'employee_id'], { unique: true });
    await queryInterface.addIndex('task_assignees', ['organization_id', 'employee_id']);

    // 10. task_label_assignments
    await queryInterface.createTable('task_label_assignments', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      label_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_labels', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_label_assignments', ['task_id', 'label_id'], { unique: true });

    // 11. task_checklists & task_checklist_items
    await queryInterface.createTable('task_checklists', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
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
      title: { type: Sequelize.STRING(150), allowNull: false, defaultValue: 'Checklist' },
      created_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_checklists', ['task_id']);

    await queryInterface.createTable('task_checklist_items', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      checklist_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_checklists', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(255), allowNull: false },
      is_completed: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      completed_by: { type: Sequelize.UUID, allowNull: true },
      completed_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_checklist_items', ['checklist_id', 'sort_order']);

    // 12. task_dependencies (blocks / blocked_by / relates_to / duplicates)
    await queryInterface.createTable('task_dependencies', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      source_task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      target_task_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      link_type: {
        type: Sequelize.ENUM('blocks', 'blocked_by', 'relates_to', 'duplicates'),
        allowNull: false,
        defaultValue: 'relates_to',
      },
      created_by: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_dependencies', ['source_task_id', 'target_task_id', 'link_type'], {
      unique: true,
    });

    // 13. task_watchers
    await queryInterface.createTable('task_watchers', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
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
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_watchers', ['task_id', 'user_id'], { unique: true });

    // 14. task_comments & comment_reactions
    await queryInterface.createTable('task_comments', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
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
      parent_comment_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'task_comments', key: 'id' },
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
      body: { type: Sequelize.TEXT, allowNull: false },
      mentioned_user_ids: { type: Sequelize.JSON, allowNull: false },
      is_edited: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('task_comments', ['task_id', 'created_at']);

    await queryInterface.createTable('comment_reactions', {
      id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
      comment_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'task_comments', key: 'id' },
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
      emoji: { type: Sequelize.STRING(20), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('comment_reactions', ['comment_id', 'user_id', 'emoji'], { unique: true });

    // 15. task_attachments (private storage metadata for tasks, comments, and projects)
    await queryInterface.createTable('task_attachments', {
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
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      task_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      comment_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'task_comments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      original_name: { type: Sequelize.STRING(255), allowNull: false },
      storage_key: { type: Sequelize.STRING(500), allowNull: false },
      storage_provider: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'local' },
      mime_type: { type: Sequelize.STRING(120), allowNull: false },
      file_size: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      uploaded_by: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('task_attachments', ['organization_id', 'task_id']);
    await queryInterface.addIndex('task_attachments', ['organization_id', 'project_id']);

    // 16. task_histories
    await queryInterface.createTable('task_histories', {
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
      user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      action_type: { type: Sequelize.STRING(60), allowNull: false },
      field_changed: { type: Sequelize.STRING(80), allowNull: true },
      previous_value: { type: Sequelize.TEXT, allowNull: true },
      new_value: { type: Sequelize.TEXT, allowNull: true },
      summary: { type: Sequelize.STRING(500), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('task_histories', ['task_id', 'created_at']);
    await queryInterface.addIndex('task_histories', ['organization_id', 'project_id']);

    // 17. project_activities
    await queryInterface.createTable('project_activities', {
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
        allowNull: true,
        references: { model: 'tasks', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      activity_type: { type: Sequelize.STRING(60), allowNull: false },
      summary: { type: Sequelize.STRING(500), allowNull: false },
      metadata: { type: Sequelize.JSON, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('project_activities', ['project_id', 'created_at']);
    await queryInterface.addIndex('project_activities', ['organization_id', 'activity_type']);
  },

  async down(queryInterface) {
    const tables = [
      'project_activities',
      'task_histories',
      'task_attachments',
      'comment_reactions',
      'task_comments',
      'task_watchers',
      'task_dependencies',
      'task_checklist_items',
      'task_checklists',
      'task_label_assignments',
      'task_assignees',
      'tasks',
      'task_labels',
      'task_statuses',
      'task_types',
      'project_milestones',
      'project_members',
      'projects',
      'project_categories',
    ];
    for (const table of tables) {
      await queryInterface.dropTable(table);
    }
  },
};
