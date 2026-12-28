'use strict';

const { v4: uuidv4 } = require('uuid');
const { ensureRows } = require('../seed-helpers');

const LEVEL5_PERMISSIONS = [
  { module: 'branches', action: 'view', key: 'branches.view', description: 'View organization branches and analytics' },
  { module: 'branches', action: 'manage', key: 'branches.manage', description: 'Create and manage branches and branch members' },
  { module: 'crm', action: 'view', key: 'crm.view', description: 'View CRM leads, opportunities, and customers' },
  { module: 'crm', action: 'manage', key: 'crm.manage', description: 'Manage CRM leads, opportunities, and customers' },
  { module: 'client_portal', action: 'access', key: 'client_portal.access', description: 'Access external client portal' },
  { module: 'client_portal', action: 'manage', key: 'client_portal.manage', description: 'Configure client portal project access and permissions' },
  { module: 'documents', action: 'view', key: 'documents.view', description: 'View enterprise documents and contracts' },
  { module: 'documents', action: 'manage', key: 'documents.manage', description: 'Upload documents, versions, and manage contracts' },
  { module: 'finance', action: 'view', key: 'finance.view', description: 'View expenses, invoices, payments, and financial dashboard' },
  { module: 'finance', action: 'manage', key: 'finance.manage', description: 'Approve expenses, create invoices, record payments, and set cost rates' },
  { module: 'resources', action: 'view', key: 'resources.view', description: 'View resource capacity and project allocations' },
  { module: 'resources', action: 'manage', key: 'resources.manage', description: 'Manage employee resource allocations' },
  { module: 'portfolio', action: 'view', key: 'portfolio.view', description: 'View project portfolios and strategic objectives' },
  { module: 'portfolio', action: 'manage', key: 'portfolio.manage', description: 'Manage portfolios, objectives, and risks' },
  { module: 'bi_reports', action: 'view', key: 'bi_reports.view', description: 'Run and export enterprise BI reports' },
  { module: 'bi_reports', action: 'manage', key: 'bi_reports.manage', description: 'Create and schedule custom report templates' },
  { module: 'ai', action: 'use', key: 'ai.use', description: 'Use AI ERP assistant, project insights, and task drafts' },
  { module: 'ai', action: 'manage', key: 'ai.manage', description: 'Configure AI providers and view AI usage logs' },
  { module: 'integrations', action: 'manage', key: 'integrations.manage', description: 'Connect and manage third-party integrations' },
  { module: 'audit', action: 'view', key: 'audit.view', description: 'View enterprise audit logs and retention policies' },
  { module: 'platform', action: 'admin', key: 'platform.admin', description: 'Manage SaaS subscription plans and tenant organizations' },
];

const DEFAULT_PLANS = [
  {
    code: 'free',
    name: 'Free',
    monthly_price: 0,
    yearly_price: 0,
    limits: { maxEmployees: 10, maxProjects: 3, maxStorageMb: 500, aiMonthlyTokens: 25000, maxIntegrations: 1 },
    features: { clientPortal: false, advancedAnalytics: false, automation: false, aiAssistant: true },
  },
  {
    code: 'starter',
    name: 'Starter',
    monthly_price: 49,
    yearly_price: 490,
    limits: { maxEmployees: 30, maxProjects: 15, maxStorageMb: 5000, aiMonthlyTokens: 150000, maxIntegrations: 3 },
    features: { clientPortal: true, advancedAnalytics: false, automation: true, aiAssistant: true },
  },
  {
    code: 'professional',
    name: 'Professional',
    monthly_price: 149,
    yearly_price: 1490,
    limits: { maxEmployees: 150, maxProjects: 75, maxStorageMb: 50000, aiMonthlyTokens: 500000, maxIntegrations: 10 },
    features: { clientPortal: true, advancedAnalytics: true, automation: true, aiAssistant: true },
  },
  {
    code: 'business',
    name: 'Business',
    monthly_price: 349,
    yearly_price: 3490,
    limits: { maxEmployees: 500, maxProjects: 250, maxStorageMb: 200000, aiMonthlyTokens: 2000000, maxIntegrations: 25 },
    features: { clientPortal: true, advancedAnalytics: true, automation: true, aiAssistant: true },
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    monthly_price: 799,
    yearly_price: 7990,
    limits: { maxEmployees: 10000, maxProjects: 5000, maxStorageMb: 2000000, aiMonthlyTokens: 10000000, maxIntegrations: 100 },
    features: { clientPortal: true, advancedAnalytics: true, automation: true, aiAssistant: true },
  },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Travel', code: 'TRAVEL' },
  { name: 'Software Subscriptions', code: 'SOFTWARE' },
  { name: 'Hardware', code: 'HARDWARE' },
  { name: 'Project Expenses', code: 'PROJECT' },
  { name: 'Office Expenses', code: 'OFFICE' },
  { name: 'Training', code: 'TRAINING' },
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
      LEVEL5_PERMISSIONS.map((p) => ({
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
    grant('org_admin', allKeys.filter((k) => k !== 'platform.admin'));
    grant('project_manager', [
      'branches.view',
      'crm.view',
      'crm.manage',
      'client_portal.manage',
      'documents.view',
      'documents.manage',
      'resources.view',
      'resources.manage',
      'portfolio.view',
      'portfolio.manage',
      'bi_reports.view',
      'ai.use',
    ]);
    grant('hr_admin', ['branches.view', 'documents.view', 'bi_reports.view', 'ai.use', 'audit.view']);
    grant('employee', ['branches.view', 'documents.view', 'ai.use']);
    grant('client', ['client_portal.access']);

    if (rpRows.length > 0) {
      await ensureRows(queryInterface, 'role_permissions', rpRows, ['role_id', 'permission_id']);
    }

    // Seed SaaS subscription plans & bind seeded org to Enterprise
    const planRows = await ensureRows(
      queryInterface,
      'subscription_plans',
      DEFAULT_PLANS.map((p) => ({
        id: uuidv4(),
        code: p.code,
        name: p.name,
        monthly_price: p.monthly_price,
        yearly_price: p.yearly_price,
        limits: JSON.stringify(p.limits),
        features: JSON.stringify(p.features),
        is_active: true,
        created_at: now,
        updated_at: now,
      })),
      ['code'],
    );

    const enterprisePlan = planRows.find((p) => p.code === 'enterprise');
    if (enterprisePlan) {
      await ensureRows(
        queryInterface,
        'organization_subscriptions',
        [
          {
            id: uuidv4(),
            organization_id: orgId,
            plan_id: enterprisePlan.id,
            status: 'active',
            billing_cycle: 'yearly',
            current_period_start: '2026-01-01',
            current_period_end: '2026-12-31',
            created_by: adminUserId,
            updated_by: adminUserId,
            created_at: now,
            updated_at: now,
          },
        ],
        ['organization_id', 'plan_id'],
      );
    }

    // Seed HQ Branch
    await ensureRows(
      queryInterface,
      'branches',
      [
        {
          id: uuidv4(),
          organization_id: orgId,
          name: 'Headquarters',
          code: 'HQ',
          city: 'San Francisco',
          country: 'USA',
          timezone: 'America/Los_Angeles',
          working_hours: JSON.stringify({ start: '09:00', end: '18:00' }),
          holiday_calendar: JSON.stringify([]),
          settings: JSON.stringify({ isHeadquarters: true }),
          status: 'active',
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'code'],
    );

    // Seed default expense categories
    await ensureRows(
      queryInterface,
      'expense_categories',
      DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        id: uuidv4(),
        organization_id: orgId,
        name: c.name,
        code: c.code,
        is_active: true,
        created_by: adminUserId,
        updated_by: adminUserId,
        created_at: now,
        updated_at: now,
      })),
      ['organization_id', 'code'],
    );

    // Seed default AI provider config (deterministic local mode by default)
    await ensureRows(
      queryInterface,
      'ai_provider_configs',
      [
        {
          id: uuidv4(),
          organization_id: orgId,
          provider: 'deterministic_local',
          model_name: 'erp-deterministic-v1',
          allow_external_documents: false,
          monthly_token_limit: 1000000,
          is_active: true,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['organization_id', 'provider'],
    );
  },

  async down(queryInterface) {
    const keys = LEVEL5_PERMISSIONS.map((p) => `'${p.key}'`).join(',');
    await queryInterface.sequelize.query(
      `DELETE FROM role_permissions WHERE permission_id IN (SELECT id FROM permissions WHERE \`key\` IN (${keys}))`,
    );
    await queryInterface.sequelize.query(`DELETE FROM permissions WHERE \`key\` IN (${keys})`);
    await queryInterface.bulkDelete('ai_provider_configs', null, {});
    await queryInterface.bulkDelete('expense_categories', null, {});
    await queryInterface.bulkDelete('branches', null, {});
    await queryInterface.bulkDelete('organization_subscriptions', null, {});
    await queryInterface.bulkDelete('subscription_plans', null, {});
  },
};
