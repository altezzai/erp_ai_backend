'use strict';

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { ensureRows } = require('../seed-helpers');

const PERMISSION_MODULES = {
  organization: ['view', 'edit', 'manage'],
  departments: ['create', 'view', 'edit', 'delete', 'assign', 'manage'],
  designations: ['create', 'view', 'edit', 'delete', 'manage'],
  employees: ['create', 'view', 'edit', 'delete', 'assign', 'export', 'manage'],
  teams: ['create', 'view', 'edit', 'delete', 'assign', 'manage'],
  roles: ['create', 'view', 'edit', 'delete', 'assign', 'manage'],
  permissions: ['view', 'assign', 'manage'],
  users: ['create', 'view', 'edit', 'delete', 'assign', 'approve', 'manage'],
  dashboard: ['view'],
  settings: ['view', 'edit', 'manage'],
  activity_logs: ['view', 'export'],
};

const DEFAULT_ROLES = [
  { name: 'Super Admin', slug: 'super_admin', description: 'Unrestricted platform and organization administrator', is_system: true, is_super_admin: true },
  { name: 'Organization Admin', slug: 'org_admin', description: 'Full organization management access', is_system: true, is_super_admin: false },
  { name: 'HR Admin', slug: 'hr_admin', description: 'Manage employees, departments, invitations, and onboarding', is_system: true, is_super_admin: false },
  { name: 'Project Manager', slug: 'project_manager', description: 'Manage teams and cross-functional initiatives', is_system: true, is_super_admin: false },
  { name: 'Project Lead', slug: 'project_lead', description: 'Lead project delivery and team assignments', is_system: true, is_super_admin: false },
  { name: 'Team Leader', slug: 'team_leader', description: 'Manage assigned team members and activities', is_system: true, is_super_admin: false },
  { name: 'Employee', slug: 'employee', description: 'Standard employee workspace access', is_system: true, is_super_admin: false },
  { name: 'Client', slug: 'client', description: 'External client portal access (prepared for Level 5)', is_system: true, is_super_admin: false },
  { name: 'Viewer', slug: 'viewer', description: 'Read-only directory and organization access', is_system: true, is_super_admin: false },
];

const OPTIONAL_DEFAULT_DEPARTMENTS = [
  { name: 'Software Development', code: 'ENG', description: 'Core product engineering and platform development' },
  { name: 'UI/UX Design', code: 'DES', description: 'Product design, user research, and design systems' },
  { name: 'Quality Assurance', code: 'QA', description: 'Quality engineering, test automation, and release validation' },
  { name: 'Marketing', code: 'MKT', description: 'Brand, demand generation, and product marketing' },
  { name: 'Sales', code: 'SLS', description: 'Enterprise and mid-market revenue operations' },
  { name: 'Human Resources', code: 'HR', description: 'People operations, recruiting, and culture' },
  { name: 'Finance', code: 'FIN', description: 'Accounting, financial planning, and payroll' },
  { name: 'Administration', code: 'ADM', description: 'Workplace operations, compliance, and administration' },
];

const DEFAULT_DESIGNATIONS = [
  { name: 'Chief Executive Officer', code: 'CEO', level: 10 },
  { name: 'VP of Engineering', code: 'VPE', level: 8 },
  { name: 'Engineering Manager', code: 'EM', level: 7 },
  { name: 'Senior Software Engineer', code: 'SSE', level: 5 },
  { name: 'Software Engineer', code: 'SE', level: 4 },
  { name: 'HR Manager', code: 'HRM', level: 7 },
  { name: 'Product Designer', code: 'PD', level: 5 },
  { name: 'QA Engineer', code: 'QAE', level: 4 },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const orgId = '11111111-1111-4111-8111-111111111111';
    const adminUserId = '22222222-2222-4222-8222-222222222222';
    const hrUserId = '22222222-2222-4222-8222-222222222223';
    const empUserId = '22222222-2222-4222-8222-222222222224';

    // 1. Seed default organization
    const [org] = await ensureRows(
      queryInterface,
      'organizations',
      [
        {
          id: orgId,
          name: 'Altezza Workspace',
          code: 'ALTZ',
          email: 'hello@altezza.example.com',
          phone: '+1-555-0100',
          website: 'https://altezza.example.com',
          address: '100 Innovation Way, Suite 400',
          city: 'San Francisco',
          state: 'CA',
          country: 'United States',
          postal_code: '94105',
          timezone: 'America/Los_Angeles',
          currency: 'USD',
          financial_year_start_month: 1,
          financial_year_label: 'Jan - Dec',
          working_days: JSON.stringify(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
          working_hours: JSON.stringify({ start: '09:00', end: '18:00' }),
          holiday_calendar: JSON.stringify([
            { date: '2026-01-01', name: "New Year's Day" },
            { date: '2026-07-04', name: 'Independence Day' },
            { date: '2026-12-25', name: 'Christmas Day' },
          ]),
          settings: JSON.stringify({ allowMultiTeamMembership: true, enforceStrongPasswords: true }),
          status: 'active',
          created_at: now,
          updated_at: now,
        },
      ],
      ['code'],
    );
    const resolvedOrgId = org.id;

    // 2. Seed permissions
    const permissionRows = [];
    for (const [moduleName, actions] of Object.entries(PERMISSION_MODULES)) {
      for (const action of actions) {
        permissionRows.push({
          id: uuidv4(),
          module: moduleName,
          action,
          key: `${moduleName}:${action}`,
          description: `Allow ${action} on ${moduleName}`,
          created_at: now,
          updated_at: now,
        });
      }
    }
    const permissions = await ensureRows(queryInterface, 'permissions', permissionRows, ['key']);

    // 3. Seed roles
    const roleRows = DEFAULT_ROLES.map((r) => ({
      id: uuidv4(),
      organization_id: resolvedOrgId,
      name: r.name,
      slug: r.slug,
      description: r.description,
      is_system: r.is_system,
      is_super_admin: r.is_super_admin,
      status: 'active',
      created_at: now,
      updated_at: now,
    }));
    const roles = await ensureRows(queryInterface, 'roles', roleRows, ['organization_id', 'slug']);

    const roleBySlug = Object.fromEntries(roles.map((r) => [r.slug, r]));
    const rolePermissions = [];
    const grant = (slug, predicate) => {
      const role = roleBySlug[slug];
      if (!role) return;
      permissions.filter(predicate).forEach((p) => {
        rolePermissions.push({
          id: uuidv4(),
          role_id: role.id,
          permission_id: p.id,
          created_at: now,
          updated_at: now,
        });
      });
    };

    grant('super_admin', () => true);
    grant('org_admin', () => true);
    grant('hr_admin', (p) =>
      ['dashboard', 'employees', 'departments', 'designations', 'teams', 'users', 'activity_logs'].includes(p.module) ||
      (p.module === 'organization' && p.action === 'view') ||
      (p.module === 'roles' && p.action === 'view'),
    );
    grant('project_manager', (p) =>
      ['dashboard', 'teams'].includes(p.module) ||
      (['employees', 'departments', 'organization'].includes(p.module) && p.action === 'view'),
    );
    grant('project_lead', (p) =>
      p.module === 'dashboard' ||
      (p.module === 'teams' && ['view', 'edit', 'assign'].includes(p.action)) ||
      (['employees', 'departments'].includes(p.module) && p.action === 'view'),
    );
    grant('team_leader', (p) =>
      p.module === 'dashboard' ||
      (p.module === 'teams' && ['view', 'assign'].includes(p.action)) ||
      (['employees', 'departments'].includes(p.module) && p.action === 'view'),
    );
    grant('employee', (p) => p.module === 'dashboard' || (['employees', 'departments', 'teams'].includes(p.module) && p.action === 'view'));
    grant('viewer', (p) => p.action === 'view');

    await ensureRows(queryInterface, 'role_permissions', rolePermissions, ['role_id', 'permission_id']);

    // 4. Seed initial users (admin, HR, employee) - default password from env or dev-only default
    const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'Admin@12345';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    const [adminUser, hrUser, empUser] = await ensureRows(
      queryInterface,
      'users',
      [
        {
          id: adminUserId,
          organization_id: resolvedOrgId,
          email: 'admin@altezza.example.com',
          password_hash: passwordHash,
          first_name: 'Maya',
          last_name: 'Patel',
          status: 'active',
          is_email_verified: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: hrUserId,
          organization_id: resolvedOrgId,
          email: 'hr@altezza.example.com',
          password_hash: passwordHash,
          first_name: 'Liam',
          last_name: 'Chen',
          status: 'active',
          is_email_verified: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: empUserId,
          organization_id: resolvedOrgId,
          email: 'alex@altezza.example.com',
          password_hash: passwordHash,
          first_name: 'Alex',
          last_name: 'Rivera',
          status: 'active',
          is_email_verified: true,
          created_at: now,
          updated_at: now,
        },
      ],
      ['email'],
    );

    await ensureRows(
      queryInterface,
      'user_roles',
      [
        { id: uuidv4(), organization_id: resolvedOrgId, user_id: adminUser.id, role_id: roleBySlug.super_admin.id, created_at: now, updated_at: now },
        { id: uuidv4(), organization_id: resolvedOrgId, user_id: hrUser.id, role_id: roleBySlug.hr_admin.id, created_at: now, updated_at: now },
        { id: uuidv4(), organization_id: resolvedOrgId, user_id: empUser.id, role_id: roleBySlug.employee.id, created_at: now, updated_at: now },
      ],
      ['user_id', 'role_id'],
    );

    // 5. Seed optional default departments
    const departmentRows = OPTIONAL_DEFAULT_DEPARTMENTS.map((d) => ({
      id: uuidv4(),
      organization_id: resolvedOrgId,
      name: d.name,
      code: d.code,
      description: d.description,
      status: 'active',
      created_by: adminUser.id,
      updated_by: adminUser.id,
      created_at: now,
      updated_at: now,
    }));
    const departments = await ensureRows(queryInterface, 'departments', departmentRows, ['organization_id', 'code']);

    // 6. Seed designations
    const designationRows = DEFAULT_DESIGNATIONS.map((d) => ({
      id: uuidv4(),
      organization_id: resolvedOrgId,
      name: d.name,
      code: d.code,
      level: d.level,
      status: 'active',
      created_by: adminUser.id,
      updated_by: adminUser.id,
      created_at: now,
      updated_at: now,
    }));
    const designations = await ensureRows(queryInterface, 'designations', designationRows, ['organization_id', 'code']);

    const engDept = departments.find((d) => d.code === 'ENG');
    const hrDept = departments.find((d) => d.code === 'HR');
    const vpeDes = designations.find((d) => d.code === 'VPE');
    const hrmDes = designations.find((d) => d.code === 'HRM');
    const sseDes = designations.find((d) => d.code === 'SSE');

    // 7. Seed initial employees linked to seeded users
    const adminEmpId = '33333333-3333-4333-8333-333333333331';
    const hrEmpId = '33333333-3333-4333-8333-333333333332';
    const devEmpId = '33333333-3333-4333-8333-333333333333';

    const [adminEmp, , devEmp] = await ensureRows(
      queryInterface,
      'employees',
      [
        {
          id: adminEmpId,
          organization_id: resolvedOrgId,
          employee_code: 'EMP-0001',
          user_id: adminUser.id,
          first_name: 'Maya',
          last_name: 'Patel',
          email: 'admin@altezza.example.com',
          phone: '+1-555-0101',
          designation_id: vpeDes.id,
          department_id: engDept.id,
          joining_date: '2024-01-15',
          employment_type: 'full_time',
          employment_status: 'active',
          work_location: 'San Francisco HQ',
          skills: JSON.stringify(['Architecture', 'Leadership', 'NestJS', 'React']),
          experience_years: 11,
          created_by: adminUser.id,
          updated_by: adminUser.id,
          created_at: now,
          updated_at: now,
        },
        {
          id: hrEmpId,
          organization_id: resolvedOrgId,
          employee_code: 'EMP-0002',
          user_id: hrUser.id,
          first_name: 'Liam',
          last_name: 'Chen',
          email: 'hr@altezza.example.com',
          phone: '+1-555-0102',
          designation_id: hrmDes.id,
          department_id: hrDept.id,
          reporting_manager_id: adminEmpId,
          joining_date: '2024-03-01',
          employment_type: 'full_time',
          employment_status: 'active',
          work_location: 'San Francisco HQ',
          skills: JSON.stringify(['People Operations', 'Recruiting', 'HRIS']),
          experience_years: 7,
          created_by: adminUser.id,
          updated_by: adminUser.id,
          created_at: now,
          updated_at: now,
        },
        {
          id: devEmpId,
          organization_id: resolvedOrgId,
          employee_code: 'EMP-0003',
          user_id: empUser.id,
          first_name: 'Alex',
          last_name: 'Rivera',
          email: 'alex@altezza.example.com',
          phone: '+1-555-0103',
          designation_id: sseDes.id,
          department_id: engDept.id,
          reporting_manager_id: adminEmpId,
          joining_date: '2025-02-10',
          employment_type: 'full_time',
          employment_status: 'active',
          work_location: 'Remote (US)',
          skills: JSON.stringify(['TypeScript', 'React', 'Node.js', 'MySQL']),
          experience_years: 5,
          created_by: adminUser.id,
          updated_by: adminUser.id,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'employee_code'],
    );

    // 8. Seed initial team
    const coreTeamId = '44444444-4444-4444-8444-444444444441';
    const [coreTeam] = await ensureRows(
      queryInterface,
      'teams',
      [
        {
          id: coreTeamId,
          organization_id: resolvedOrgId,
          name: 'Core Platform',
          code: 'CORE',
          description: 'Builds foundational ERP platform services and UI architecture',
          department_id: engDept.id,
          leader_employee_id: adminEmp.id,
          status: 'active',
          created_by: adminUser.id,
          updated_by: adminUser.id,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'code'],
    );

    await ensureRows(
      queryInterface,
      'team_members',
      [
        { id: uuidv4(), organization_id: resolvedOrgId, team_id: coreTeam.id, employee_id: adminEmp.id, role_in_team: 'leader', joined_at: now, created_by: adminUser.id, created_at: now, updated_at: now },
        { id: uuidv4(), organization_id: resolvedOrgId, team_id: coreTeam.id, employee_id: devEmp.id, role_in_team: 'member', joined_at: now, created_by: adminUser.id, created_at: now, updated_at: now },
      ],
      ['team_id', 'employee_id'],
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('team_members', null, {});
    await queryInterface.bulkDelete('teams', null, {});
    await queryInterface.bulkDelete('employees', null, {});
    await queryInterface.bulkDelete('designations', null, {});
    await queryInterface.bulkDelete('departments', null, {});
    await queryInterface.bulkDelete('user_roles', null, {});
    await queryInterface.bulkDelete('users', null, {});
    await queryInterface.bulkDelete('role_permissions', null, {});
    await queryInterface.bulkDelete('roles', null, {});
    await queryInterface.bulkDelete('permissions', null, {});
    await queryInterface.bulkDelete('organizations', null, {});
  },
};
