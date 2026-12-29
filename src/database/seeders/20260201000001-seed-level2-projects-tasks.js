'use strict';

const { v4: uuidv4 } = require('uuid');
const { ensureRows } = require('../seed-helpers');

const LEVEL2_PERMISSIONS = [
  { module: 'projects', action: 'create', key: 'project.create', description: 'Create new projects' },
  { module: 'projects', action: 'view', key: 'project.view', description: 'View projects and dashboards' },
  { module: 'projects', action: 'update', key: 'project.update', description: 'Edit project details and milestones' },
  { module: 'projects', action: 'delete', key: 'project.delete', description: 'Delete projects' },
  { module: 'projects', action: 'archive', key: 'project.archive', description: 'Archive and restore projects' },
  { module: 'projects', action: 'manage_members', key: 'project.manage_members', description: 'Add, edit, and remove project members' },
  { module: 'tasks', action: 'create', key: 'task.create', description: 'Create tasks and subtasks' },
  { module: 'tasks', action: 'view', key: 'task.view', description: 'View tasks and history' },
  { module: 'tasks', action: 'update', key: 'task.update', description: 'Edit task details, checklists, and labels' },
  { module: 'tasks', action: 'delete', key: 'task.delete', description: 'Delete tasks and subtasks' },
  { module: 'tasks', action: 'assign', key: 'task.assign', description: 'Assign and reassign tasks' },
  { module: 'tasks', action: 'change_status', key: 'task.change_status', description: 'Update task status' },
  { module: 'tasks', action: 'manage_comments', key: 'task.manage_comments', description: 'Add, edit, and moderate task comments' },
  { module: 'tasks', action: 'manage_attachments', key: 'task.manage_attachments', description: 'Upload and manage task attachments' },
  { module: 'tasks', action: 'review', key: 'task.review', description: 'Review and approve completed tasks' },
];

const DEFAULT_CATEGORIES = [
  { name: 'Software Development', code: 'SWDEV', color: '#635BDB', description: 'Core software engineering projects' },
  { name: 'Website & Portal', code: 'WEB', color: '#3985E8', description: 'Websites, portals, and landing pages' },
  { name: 'Mobile Applications', code: 'MOB', color: '#14B8A6', description: 'iOS, Android, and cross-platform apps' },
  { name: 'Internal Operations', code: 'INT', color: '#F59E0B', description: 'Internal productivity and operations' },
  { name: 'Marketing & Growth', code: 'MKT', color: '#EC4899', description: 'Campaigns and demand generation' },
];

const DEFAULT_TASK_TYPES = [
  { name: 'Task', slug: 'task', icon: 'check-square', color: '#3985E8', is_subtask_type: false },
  { name: 'Bug', slug: 'bug', icon: 'bug', color: '#EF4444', is_subtask_type: false },
  { name: 'Feature', slug: 'feature', icon: 'sparkles', color: '#635BDB', is_subtask_type: false },
  { name: 'User Story', slug: 'user_story', icon: 'bookmark', color: '#16A34A', is_subtask_type: false },
  { name: 'Epic', slug: 'epic', icon: 'zap', color: '#9333EA', is_subtask_type: false },
  { name: 'Improvement', slug: 'improvement', icon: 'trending-up', color: '#14B8A6', is_subtask_type: false },
  { name: 'Research', slug: 'research', icon: 'flask-conical', color: '#F59E0B', is_subtask_type: false },
  { name: 'Support Request', slug: 'support_request', icon: 'life-buoy', color: '#0EA5E9', is_subtask_type: false },
  { name: 'Subtask', slug: 'subtask', icon: 'git-branch', color: '#64748B', is_subtask_type: true },
];

const DEFAULT_TASK_STATUSES = [
  { name: 'To Do', slug: 'todo', category: 'todo', color: '#64748B', sort_order: 1, is_default: true, is_closed: false },
  { name: 'In Progress', slug: 'in_progress', category: 'in_progress', color: '#3985E8', sort_order: 2, is_default: false, is_closed: false },
  { name: 'In Review', slug: 'in_review', category: 'review', color: '#635BDB', sort_order: 3, is_default: false, is_closed: false },
  { name: 'Completed', slug: 'completed', category: 'done', color: '#16A34A', sort_order: 4, is_default: false, is_closed: true },
  { name: 'Blocked', slug: 'blocked', category: 'blocked', color: '#EF4444', sort_order: 5, is_default: false, is_closed: false },
  { name: 'On Hold', slug: 'on_hold', category: 'blocked', color: '#F59E0B', sort_order: 6, is_default: false, is_closed: false },
  { name: 'Reopened', slug: 'reopened', category: 'todo', color: '#EC4899', sort_order: 7, is_default: false, is_closed: false },
  { name: 'Cancelled', slug: 'cancelled', category: 'cancelled', color: '#94A3B8', sort_order: 8, is_default: false, is_closed: true },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const orgId = '11111111-1111-4111-8111-111111111111';
    const adminUserId = '22222222-2222-4222-8222-222222222222';
    const adminEmpId = '33333333-3333-4333-8333-333333333331';
    const devEmpId = '33333333-3333-4333-8333-333333333333';

    // 1. Seed Level 2 permissions
    const permRows = await ensureRows(
      queryInterface,
      'permissions',
      LEVEL2_PERMISSIONS.map((p) => ({
        id: uuidv4(),
        ...p,
        created_at: now,
        updated_at: now,
      })),
      ['key'],
    );

    // Map Level 2 permissions to existing Level 1 roles
    const [roles] = await queryInterface.sequelize.query(
      `SELECT id, slug FROM roles WHERE organization_id = '${orgId}'`,
    );
    const roleMap = Object.fromEntries(roles.map((r) => [r.slug, r.id]));
    const rpRows = [];
    const grantKeys = (slug, keys) => {
      const roleId = roleMap[slug];
      if (!roleId) return;
      permRows
        .filter((p) => keys.includes(p.key))
        .forEach((p) => {
          rpRows.push({
            id: uuidv4(),
            role_id: roleId,
            permission_id: p.id,
            created_at: now,
            updated_at: now,
          });
        });
    };

    const allKeys = permRows.map((p) => p.key);
    grantKeys('super_admin', allKeys);
    grantKeys('org_admin', allKeys);
    grantKeys('hr_admin', ['project.view', 'task.view', 'task.assign']);
    grantKeys('project_manager', allKeys);
    grantKeys('project_lead', allKeys.filter((k) => k !== 'project.delete'));
    grantKeys('team_leader', [
      'project.view',
      'project.manage_members',
      'task.create',
      'task.view',
      'task.update',
      'task.assign',
      'task.change_status',
      'task.manage_comments',
      'task.manage_attachments',
      'task.review',
    ]);
    grantKeys('employee', [
      'project.view',
      'task.create',
      'task.view',
      'task.update',
      'task.change_status',
      'task.manage_comments',
      'task.manage_attachments',
    ]);
    grantKeys('viewer', ['project.view', 'task.view']);
    if (rpRows.length > 0) {
      await ensureRows(queryInterface, 'role_permissions', rpRows, ['role_id', 'permission_id']);
    }

    // 2. Seed default project categories
    const categories = await ensureRows(
      queryInterface,
      'project_categories',
      DEFAULT_CATEGORIES.map((c) => ({
        id: uuidv4(),
        organization_id: orgId,
        ...c,
        status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
        created_at: now,
        updated_at: now,
      })),
      ['organization_id', 'code'],
    );

    // 3. Seed default task types
    const taskTypes = await ensureRows(
      queryInterface,
      'task_types',
      DEFAULT_TASK_TYPES.map((t) => ({
        id: uuidv4(),
        organization_id: orgId,
        ...t,
        is_system: true,
        created_at: now,
        updated_at: now,
      })),
      ['organization_id', 'slug'],
    );

    // 4. Seed default task statuses
    const taskStatuses = await ensureRows(
      queryInterface,
      'task_statuses',
      DEFAULT_TASK_STATUSES.map((s) => ({
        id: uuidv4(),
        organization_id: orgId,
        ...s,
        created_at: now,
        updated_at: now,
      })),
      ['organization_id', 'slug'],
    );

    // 5. Seed default labels
    const labels = [
      { id: uuidv4(), organization_id: orgId, name: 'Frontend', color: '#3985E8', created_by: adminUserId, created_at: now, updated_at: now },
      { id: uuidv4(), organization_id: orgId, name: 'Backend', color: '#635BDB', created_by: adminUserId, created_at: now, updated_at: now },
      { id: uuidv4(), organization_id: orgId, name: 'Urgent', color: '#EF4444', created_by: adminUserId, created_at: now, updated_at: now },
      { id: uuidv4(), organization_id: orgId, name: 'UX', color: '#14B8A6', created_by: adminUserId, created_at: now, updated_at: now },
    ];
    await ensureRows(queryInterface, 'task_labels', labels, ['organization_id', 'name']);

    // 6. Seed starter project & tasks
    const projectId = '55555555-5555-4555-8555-555555555551';
    const milestoneId = '66666666-6666-4666-8666-666666666661';
    const featureType = taskTypes.find((t) => t.slug === 'feature');
    const taskType = taskTypes.find((t) => t.slug === 'task');
    const todoStatus = taskStatuses.find((s) => s.slug === 'todo');
    const inProgressStatus = taskStatuses.find((s) => s.slug === 'in_progress');
    const completedStatus = taskStatuses.find((s) => s.slug === 'completed');

    const [project] = await ensureRows(
      queryInterface,
      'projects',
      [
        {
          id: projectId,
          organization_id: orgId,
          name: 'Altezza ERP Core Platform',
          project_key: 'ALT',
          description: 'Core enterprise resource planning platform covering organization management, tasks, and workflows.',
          category_id: categories[0].id,
          project_type: 'Software Development',
          priority: 'high',
          status: 'in_progress',
          start_date: '2026-01-15',
          end_date: '2026-06-30',
          project_manager_id: adminEmpId,
          project_lead_id: devEmpId,
          visibility: 'organization',
          goals: 'Launch Level 2 project & task management with seamless employee collaboration.',
          next_task_sequence: 103,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'project_key'],
    );

    await ensureRows(
      queryInterface,
      'project_members',
      [
        {
          id: uuidv4(),
          organization_id: orgId,
          project_id: project.id,
          employee_id: adminEmpId,
          project_role: 'project_manager',
          joined_at: now,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
        {
          id: uuidv4(),
          organization_id: orgId,
          project_id: project.id,
          employee_id: devEmpId,
          project_role: 'project_lead',
          joined_at: now,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['project_id', 'employee_id'],
    );

    const [milestone] = await ensureRows(
      queryInterface,
      'project_milestones',
      [
        {
          id: milestoneId,
          organization_id: orgId,
          project_id: project.id,
          name: 'Level 2 Beta Release',
          description: 'Complete core project management, task tracking, and employee My Work portal.',
          start_date: '2026-02-01',
          due_date: '2026-04-30',
          status: 'in_progress',
          owner_employee_id: adminEmpId,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['id'],
    );

    const task1Id = '77777777-7777-4777-8777-777777777771';
    const task2Id = '77777777-7777-4777-8777-777777777772';
    const task3Id = '77777777-7777-4777-8777-777777777773';

    const [task1, task2, task3] = await ensureRows(
      queryInterface,
      'tasks',
      [
        {
          id: task1Id,
          organization_id: orgId,
          project_id: project.id,
          task_number: 101,
          task_key: 'ALT-101',
          title: 'Design project overview & milestone dashboard',
          description: 'Create responsive project overview cards, progress bar, and milestone timeline.',
          task_type_id: featureType.id,
          status_id: completedStatus.id,
          priority: 'high',
          reporter_employee_id: adminEmpId,
          primary_assignee_id: devEmpId,
          milestone_id: milestone.id,
          start_date: '2026-02-01',
          due_date: '2026-02-20',
          estimated_hours: 16,
          completed_at: now,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
        {
          id: task2Id,
          organization_id: orgId,
          project_id: project.id,
          task_number: 102,
          task_key: 'ALT-102',
          title: 'Implement concurrency-safe task numbering engine',
          description: 'Ensure row-locked transactional task_number generation per project key.',
          task_type_id: taskType.id,
          status_id: inProgressStatus.id,
          priority: 'highest',
          reporter_employee_id: adminEmpId,
          primary_assignee_id: devEmpId,
          milestone_id: milestone.id,
          start_date: '2026-02-15',
          due_date: '2026-03-10',
          estimated_hours: 12,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
        {
          id: task3Id,
          organization_id: orgId,
          project_id: project.id,
          task_number: 103,
          task_key: 'ALT-103',
          title: 'Prepare Level 3 Kanban board extension hooks',
          description: 'Ensure task statuses and ordering fields support drag-and-drop boards in Level 3.',
          task_type_id: taskType.id,
          status_id: todoStatus.id,
          priority: 'medium',
          reporter_employee_id: adminEmpId,
          primary_assignee_id: adminEmpId,
          milestone_id: milestone.id,
          due_date: '2026-04-15',
          estimated_hours: 8,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'task_key'],
    );

    await ensureRows(
      queryInterface,
      'task_assignees',
      [
        { id: uuidv4(), organization_id: orgId, task_id: task1.id, employee_id: devEmpId, is_primary: true, assigned_by: adminUserId, created_at: now, updated_at: now },
        { id: uuidv4(), organization_id: orgId, task_id: task2.id, employee_id: devEmpId, is_primary: true, assigned_by: adminUserId, created_at: now, updated_at: now },
        { id: uuidv4(), organization_id: orgId, task_id: task3.id, employee_id: adminEmpId, is_primary: true, assigned_by: adminUserId, created_at: now, updated_at: now },
      ],
      ['task_id', 'employee_id'],
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('task_assignees', null, {});
    await queryInterface.bulkDelete('tasks', null, {});
    await queryInterface.bulkDelete('project_milestones', null, {});
    await queryInterface.bulkDelete('project_members', null, {});
    await queryInterface.bulkDelete('projects', null, {});
    await queryInterface.bulkDelete('task_labels', null, {});
    await queryInterface.bulkDelete('task_statuses', null, {});
    await queryInterface.bulkDelete('task_types', null, {});
    await queryInterface.bulkDelete('project_categories', null, {});
    await queryInterface.bulkDelete('permissions', {
      key: LEVEL2_PERMISSIONS.map((p) => p.key),
    });
  },
};
