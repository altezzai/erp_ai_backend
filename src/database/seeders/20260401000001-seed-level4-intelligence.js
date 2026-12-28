'use strict';

const { v4: uuidv4 } = require('uuid');
const { ensureRows } = require('../seed-helpers');

const LEVEL4_PERMISSIONS = [
  { module: 'intelligence', action: 'view', key: 'employee.intelligence.view', description: 'View employee intelligence profiles' },
  { module: 'performance', action: 'view', key: 'employee.performance.view', description: 'View performance analytics' },
  { module: 'performance', action: 'manage', key: 'employee.performance.manage', description: 'Configure performance weights and reviews' },
  { module: 'attendance', action: 'view', key: 'attendance.view', description: 'View attendance dashboards and records' },
  { module: 'attendance', action: 'manage', key: 'attendance.manage', description: 'Approve attendance corrections' },
  { module: 'leave', action: 'apply', key: 'leave.apply', description: 'Apply for leave' },
  { module: 'leave', action: 'approve', key: 'leave.approve', description: 'Approve or reject leave requests' },
  { module: 'workload', action: 'view', key: 'workload.view', description: 'View team and employee workload' },
  { module: 'workload', action: 'manage', key: 'workload.manage', description: 'Preview and execute workload reassignment' },
  { module: 'reports', action: 'submit', key: 'reports.submit', description: 'Submit daily and weekly reports' },
  { module: 'reports', action: 'review', key: 'reports.review', description: 'Review employee daily and weekly reports' },
  { module: 'goals', action: 'manage', key: 'goals.manage', description: 'Create and manage employee and team goals' },
  { module: 'feedback', action: 'manage', key: 'feedback.manage', description: 'Schedule 1:1s and record feedback' },
  { module: 'skills', action: 'manage', key: 'skills.manage', description: 'Manage skills catalog and verify competencies' },
  { module: 'alerts', action: 'view', key: 'alerts.view', description: 'View smart operational alerts' },
  { module: 'alerts', action: 'manage', key: 'alerts.manage', description: 'Run alert detection and resolve alerts' },
  { module: 'automation', action: 'view', key: 'automation.view', description: 'View automation rules and execution logs' },
  { module: 'automation', action: 'manage', key: 'automation.manage', description: 'Create, test, and toggle automation rules' },
  { module: 'analytics', action: 'export', key: 'analytics.export', description: 'Export management analytics reports' },
];

const DEFAULT_LEAVE_TYPES = [
  { name: 'Annual Leave', code: 'ANNUAL', default_days_per_year: 18, is_paid: true, color: '#635BDB' },
  { name: 'Casual Leave', code: 'CASUAL', default_days_per_year: 8, is_paid: true, color: '#3985E8' },
  { name: 'Sick Leave', code: 'SICK', default_days_per_year: 10, is_paid: true, color: '#14B8A6' },
  { name: 'Unpaid Leave', code: 'UNPAID', default_days_per_year: 30, is_paid: false, color: '#F59E0B' },
];

const DEFAULT_SKILLS = [
  { name: 'React & TypeScript', category: 'Frontend Development' },
  { name: 'NestJS & Node.js', category: 'Backend Development' },
  { name: 'MySQL & Database Design', category: 'Database Management' },
  { name: 'UI/UX Design', category: 'UI/UX Design' },
  { name: 'Agile Project Management', category: 'Project Management' },
  { name: 'Technical Communication', category: 'Communication' },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const orgId = '11111111-1111-4111-8111-111111111111';
    const adminUserId = '22222222-2222-4222-8222-222222222222';

    const permRows = await ensureRows(
      queryInterface,
      'permissions',
      LEVEL4_PERMISSIONS.map((p) => ({
        id: uuidv4(),
        ...p,
        created_at: now,
        updated_at: now,
      })),
      ['key'],
    );

    const [roles] = await queryInterface.sequelize.query(
      `SELECT id, slug FROM roles WHERE organization_id = '${orgId}'`,
    );
    const roleMap = Object.fromEntries(roles.map((r) => [r.slug, r.id]));
    const rpRows = [];
    const grant = (slug, keys) => {
      const roleId = roleMap[slug];
      if (!roleId) return;
      permRows
        .filter((p) => keys.includes(p.key))
        .forEach((p) => {
          rpRows.push({ id: uuidv4(), role_id: roleId, permission_id: p.id, created_at: now, updated_at: now });
        });
    };

    const allKeys = permRows.map((p) => p.key);
    grant('super_admin', allKeys);
    grant('org_admin', allKeys);
    grant('hr_admin', allKeys.filter((k) => k !== 'automation.manage'));
    grant('project_manager', [
      'employee.intelligence.view',
      'employee.performance.view',
      'workload.view',
      'workload.manage',
      'reports.submit',
      'reports.review',
      'goals.manage',
      'feedback.manage',
      'alerts.view',
      'alerts.manage',
      'automation.view',
      'leave.apply',
      'leave.approve',
      'attendance.view',
    ]);
    grant('team_leader', [
      'employee.intelligence.view',
      'employee.performance.view',
      'workload.view',
      'reports.submit',
      'reports.review',
      'goals.manage',
      'feedback.manage',
      'alerts.view',
      'leave.apply',
      'attendance.view',
    ]);
    grant('employee', ['leave.apply', 'reports.submit', 'attendance.view']);

    if (rpRows.length > 0) {
      await ensureRows(queryInterface, 'role_permissions', rpRows, ['role_id', 'permission_id']);
    }

    await ensureRows(
      queryInterface,
      'leave_types',
      DEFAULT_LEAVE_TYPES.map((lt) => ({
        id: uuidv4(),
        organization_id: orgId,
        ...lt,
        created_at: now,
        updated_at: now,
      })),
      ['organization_id', 'code'],
    );

    await ensureRows(
      queryInterface,
      'skills',
      DEFAULT_SKILLS.map((s) => ({
        id: uuidv4(),
        organization_id: orgId,
        ...s,
        created_at: now,
        updated_at: now,
      })),
      ['organization_id', 'name'],
    );

    // Seed starter automation rules
    await ensureRows(
      queryInterface,
      'automation_rules',
      [
        {
          id: uuidv4(),
          organization_id: orgId,
          name: 'Overdue Task Escalation',
          description: 'When a task becomes overdue and is still open, notify assignee and create an alert.',
          trigger_event: 'task.overdue',
          conditions: JSON.stringify([{ field: 'statusCategory', operator: 'neq', value: 'done' }]),
          actions: JSON.stringify([
            { type: 'create_alert', severity: 'high', category: 'project' },
            { type: 'notify_assignee' },
          ]),
          is_enabled: true,
          execution_count: 0,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
        {
          id: uuidv4(),
          organization_id: orgId,
          name: 'Employee Overload Warning',
          description: 'Create a management workload alert when active workload exceeds configured threshold.',
          trigger_event: 'workload.threshold_reached',
          conditions: JSON.stringify([{ field: 'activeTasks', operator: 'gte', value: 8 }]),
          actions: JSON.stringify([{ type: 'create_alert', severity: 'high', category: 'employee' }]),
          is_enabled: true,
          execution_count: 0,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'name'],
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('automation_rules', null, {});
    await queryInterface.bulkDelete('skills', null, {});
    await queryInterface.bulkDelete('leave_types', null, {});
    await queryInterface.bulkDelete('permissions', {
      key: LEVEL4_PERMISSIONS.map((p) => p.key),
    });
  },
};
