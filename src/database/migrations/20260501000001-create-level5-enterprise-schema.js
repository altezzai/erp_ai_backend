'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const UUID = Sequelize.UUID;
    const timestamps = {
      created_by: { type: UUID, allowNull: true },
      updated_by: { type: UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    };

    // 1. Branches & Enterprise Config
    await queryInterface.createTable('branches', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      code: { type: Sequelize.STRING(40), allowNull: false },
      manager_employee_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onDelete: 'SET NULL',
      },
      email: { type: Sequelize.STRING(150), allowNull: true },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      address: { type: Sequelize.TEXT, allowNull: true },
      city: { type: Sequelize.STRING(100), allowNull: true },
      country: { type: Sequelize.STRING(100), allowNull: true },
      timezone: { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'UTC' },
      working_hours: { type: Sequelize.JSON, allowNull: true },
      holiday_calendar: { type: Sequelize.JSON, allowNull: true },
      settings: { type: Sequelize.JSON, allowNull: true },
      status: { type: Sequelize.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('branches', ['organization_id', 'code'], {
      unique: true,
      name: 'uq_branches_org_code',
    });

    await queryInterface.createTable('branch_members', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      branch_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'branches', key: 'id' },
        onDelete: 'CASCADE',
      },
      employee_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onDelete: 'CASCADE',
      },
      is_primary: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      access_level: {
        type: Sequelize.ENUM('member', 'manager', 'viewer'),
        allowNull: false,
        defaultValue: 'member',
      },
      ...timestamps,
    });
    await queryInterface.addIndex('branch_members', ['branch_id', 'employee_id'], {
      unique: true,
      name: 'uq_branch_member',
    });

    await queryInterface.createTable('custom_field_definitions', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      entity_type: {
        type: Sequelize.ENUM('project', 'task', 'employee', 'customer', 'lead', 'contract'),
        allowNull: false,
      },
      field_key: { type: Sequelize.STRING(80), allowNull: false },
      label: { type: Sequelize.STRING(120), allowNull: false },
      field_type: {
        type: Sequelize.ENUM('text', 'number', 'date', 'dropdown', 'multi_select', 'checkbox', 'url'),
        allowNull: false,
      },
      options: { type: Sequelize.JSON, allowNull: true },
      is_required: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...timestamps,
    });
    await queryInterface.addIndex('custom_field_definitions', ['organization_id', 'entity_type', 'field_key'], {
      unique: true,
      name: 'uq_custom_field_org_entity_key',
    });

    await queryInterface.createTable('enterprise_templates', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      template_type: {
        type: Sequelize.ENUM('project', 'task', 'sprint', 'report', 'automation', 'approval'),
        allowNull: false,
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      payload: { type: Sequelize.JSON, allowNull: false },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...timestamps,
    });

    // 2. CRM & Customers
    await queryInterface.createTable('customers', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      branch_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'branches', key: 'id' },
        onDelete: 'SET NULL',
      },
      name: { type: Sequelize.STRING(180), allowNull: false },
      code: { type: Sequelize.STRING(40), allowNull: false },
      industry: { type: Sequelize.STRING(100), allowNull: true },
      email: { type: Sequelize.STRING(150), allowNull: true },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      website: { type: Sequelize.STRING(255), allowNull: true },
      billing_address: { type: Sequelize.TEXT, allowNull: true },
      tax_id: { type: Sequelize.STRING(80), allowNull: true },
      contacts: { type: Sequelize.JSON, allowNull: true },
      account_manager_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onDelete: 'SET NULL',
      },
      status: { type: Sequelize.ENUM('active', 'inactive', 'prospect'), allowNull: false, defaultValue: 'active' },
      notes: { type: Sequelize.TEXT, allowNull: true },
      custom_fields: { type: Sequelize.JSON, allowNull: true },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('customers', ['organization_id', 'code'], {
      unique: true,
      name: 'uq_customers_org_code',
    });

    await queryInterface.createTable('crm_leads', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      branch_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'branches', key: 'id' },
        onDelete: 'SET NULL',
      },
      lead_name: { type: Sequelize.STRING(150), allowNull: false },
      company_name: { type: Sequelize.STRING(180), allowNull: false },
      email: { type: Sequelize.STRING(150), allowNull: true },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      source: { type: Sequelize.STRING(80), allowNull: true },
      interested_services: { type: Sequelize.STRING(255), allowNull: true },
      estimated_value: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      owner_employee_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onDelete: 'SET NULL',
      },
      follow_up_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('new', 'contacted', 'qualified', 'proposal_sent', 'negotiation', 'won', 'lost'),
        allowNull: false,
        defaultValue: 'new',
      },
      converted_customer_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'customers', key: 'id' },
        onDelete: 'SET NULL',
      },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.createTable('crm_opportunities', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      lead_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'crm_leads', key: 'id' },
        onDelete: 'SET NULL',
      },
      customer_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'customers', key: 'id' },
        onDelete: 'SET NULL',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      expected_value: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      probability: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 25 },
      expected_close_date: { type: Sequelize.DATEONLY, allowNull: true },
      sales_employee_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onDelete: 'SET NULL',
      },
      stage: {
        type: Sequelize.ENUM('discovery', 'proposal', 'negotiation', 'won', 'lost'),
        allowNull: false,
        defaultValue: 'discovery',
      },
      converted_project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    // Additive non-breaking columns on existing Level 1 & 2 tables
    await queryInterface.addColumn('departments', 'branch_id', {
      type: UUID,
      allowNull: true,
      references: { model: 'branches', key: 'id' },
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('employees', 'primary_branch_id', {
      type: UUID,
      allowNull: true,
      references: { model: 'branches', key: 'id' },
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('projects', 'branch_id', {
      type: UUID,
      allowNull: true,
      references: { model: 'branches', key: 'id' },
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('projects', 'customer_id', {
      type: UUID,
      allowNull: true,
      references: { model: 'customers', key: 'id' },
      onDelete: 'SET NULL',
    });

    // 3. Client Portal
    await queryInterface.createTable('client_project_access', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      user_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      permissions: { type: Sequelize.JSON, allowNull: false },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...timestamps,
    });
    await queryInterface.addIndex('client_project_access', ['user_id', 'project_id'], {
      unique: true,
      name: 'uq_client_user_project',
    });

    await queryInterface.createTable('client_deliverable_approvals', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      status: {
        type: Sequelize.ENUM('pending', 'approved', 'changes_requested'),
        allowNull: false,
        defaultValue: 'pending',
      },
      reviewed_by_user_id: { type: UUID, allowNull: true },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      feedback_note: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
    });

    await queryInterface.createTable('client_support_requests', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      submitted_by_user_id: { type: UUID, allowNull: false },
      subject: { type: Sequelize.STRING(200), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: false },
      priority: { type: Sequelize.ENUM('low', 'medium', 'high', 'urgent'), allowNull: false, defaultValue: 'medium' },
      status: {
        type: Sequelize.ENUM('open', 'in_progress', 'resolved', 'closed'),
        allowNull: false,
        defaultValue: 'open',
      },
      ...timestamps,
    });

    // 4. Documents & Contracts
    await queryInterface.createTable('document_folders', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      parent_folder_id: { type: UUID, allowNull: true },
      name: { type: Sequelize.STRING(150), allowNull: false },
      category: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'general' },
      ...timestamps,
    });

    await queryInterface.createTable('enterprise_documents', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      folder_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'document_folders', key: 'id' },
        onDelete: 'SET NULL',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      category: { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'project_documents' },
      tags: { type: Sequelize.JSON, allowNull: true },
      file_url: { type: Sequelize.STRING(500), allowNull: true },
      mime_type: { type: Sequelize.STRING(120), allowNull: true },
      file_size: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      content_text: { type: Sequelize.TEXT('long'), allowNull: true },
      current_version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      visibility: {
        type: Sequelize.ENUM('organization', 'private', 'client_shared', 'restricted_hr'),
        allowNull: false,
        defaultValue: 'organization',
      },
      project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      customer_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'customers', key: 'id' },
        onDelete: 'SET NULL',
      },
      expiry_date: { type: Sequelize.DATEONLY, allowNull: true },
      download_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.createTable('document_versions', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      document_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'enterprise_documents', key: 'id' },
        onDelete: 'CASCADE',
      },
      version_number: { type: Sequelize.INTEGER, allowNull: false },
      file_url: { type: Sequelize.STRING(500), allowNull: true },
      change_note: { type: Sequelize.STRING(255), allowNull: true },
      ...timestamps,
    });

    await queryInterface.createTable('contracts', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      document_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'enterprise_documents', key: 'id' },
        onDelete: 'SET NULL',
      },
      contract_number: { type: Sequelize.STRING(60), allowNull: false },
      title: { type: Sequelize.STRING(200), allowNull: false },
      start_date: { type: Sequelize.DATEONLY, allowNull: false },
      end_date: { type: Sequelize.DATEONLY, allowNull: false },
      renewal_date: { type: Sequelize.DATEONLY, allowNull: true },
      contract_value: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      owner_employee_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onDelete: 'SET NULL',
      },
      status: {
        type: Sequelize.ENUM('draft', 'under_review', 'approved', 'active', 'expired', 'terminated'),
        allowNull: false,
        defaultValue: 'draft',
      },
      terms_summary: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('contracts', ['organization_id', 'contract_number'], {
      unique: true,
      name: 'uq_contracts_org_number',
    });

    // 5. Finance & Expense Management
    await queryInterface.createTable('expense_categories', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(100), allowNull: false },
      code: { type: Sequelize.STRING(40), allowNull: false },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...timestamps,
    });

    await queryInterface.createTable('expense_requests', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      employee_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onDelete: 'CASCADE',
      },
      category_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'expense_categories', key: 'id' },
        onDelete: 'SET NULL',
      },
      category_name: { type: Sequelize.STRING(100), allowNull: false },
      project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      cost_center: { type: Sequelize.STRING(80), allowNull: true },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      expense_date: { type: Sequelize.DATEONLY, allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      receipt_url: { type: Sequelize.STRING(500), allowNull: true },
      status: {
        type: Sequelize.ENUM('draft', 'submitted', 'under_review', 'approved', 'rejected', 'paid'),
        allowNull: false,
        defaultValue: 'submitted',
      },
      reviewed_by: { type: UUID, allowNull: true },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      review_note: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
    });

    await queryInterface.createTable('employee_cost_rates', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      employee_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onDelete: 'CASCADE',
      },
      hourly_cost_rate: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      billable_hourly_rate: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      effective_from: { type: Sequelize.DATEONLY, allowNull: false },
      ...timestamps,
    });

    // 6. Billing, Invoicing & Payments
    await queryInterface.createTable('invoices', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      customer_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'customers', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      invoice_number: { type: Sequelize.STRING(60), allowNull: false },
      issue_date: { type: Sequelize.DATEONLY, allowNull: false },
      due_date: { type: Sequelize.DATEONLY, allowNull: false },
      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      discount_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      paid_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      balance_due: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      status: {
        type: Sequelize.ENUM('draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft',
      },
      is_finalized: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      payment_terms: { type: Sequelize.STRING(120), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('invoices', ['organization_id', 'invoice_number'], {
      unique: true,
      name: 'uq_invoices_org_number',
    });

    await queryInterface.createTable('invoice_items', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      invoice_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      description: { type: Sequelize.STRING(255), allowNull: false },
      quantity: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 1 },
      unit_price: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_rate: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
      line_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      ...timestamps,
    });

    await queryInterface.createTable('invoice_payments', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      invoice_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      payment_date: { type: Sequelize.DATEONLY, allowNull: false },
      payment_method: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'bank_transfer' },
      transaction_ref: { type: Sequelize.STRING(120), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
    });

    await queryInterface.createTable('credit_notes', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      invoice_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'invoices', key: 'id' },
        onDelete: 'CASCADE',
      },
      credit_note_number: { type: Sequelize.STRING(60), allowNull: false },
      amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false },
      reason: { type: Sequelize.TEXT, allowNull: false },
      ...timestamps,
    });

    // 7. Resource & Capacity Planning
    await queryInterface.createTable('resource_allocations', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      employee_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'employees', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      allocation_percent: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 50 },
      planned_hours_per_week: { type: Sequelize.DECIMAL(6, 2), allowNull: false, defaultValue: 20 },
      start_date: { type: Sequelize.DATEONLY, allowNull: false },
      end_date: { type: Sequelize.DATEONLY, allowNull: false },
      role_label: { type: Sequelize.STRING(80), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
    });

    // 8. Portfolio & Strategic Planning
    await queryInterface.createTable('project_portfolios', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(180), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      portfolio_manager_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'employees', key: 'id' },
        onDelete: 'SET NULL',
      },
      budget: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      start_date: { type: Sequelize.DATEONLY, allowNull: true },
      end_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('planning', 'active', 'on_hold', 'completed', 'archived'),
        allowNull: false,
        defaultValue: 'active',
      },
      ...timestamps,
      deleted_at: { type: Sequelize.DATE, allowNull: true },
    });

    await queryInterface.createTable('portfolio_projects', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      portfolio_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'project_portfolios', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      ...timestamps,
    });
    await queryInterface.addIndex('portfolio_projects', ['portfolio_id', 'project_id'], {
      unique: true,
      name: 'uq_portfolio_project',
    });

    await queryInterface.createTable('strategic_objectives', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      portfolio_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'project_portfolios', key: 'id' },
        onDelete: 'SET NULL',
      },
      scope: {
        type: Sequelize.ENUM('company', 'department', 'portfolio', 'project'),
        allowNull: false,
        defaultValue: 'company',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      target_metric: { type: Sequelize.STRING(120), allowNull: true },
      progress_percent: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      due_date: { type: Sequelize.DATEONLY, allowNull: true },
      status: {
        type: Sequelize.ENUM('not_started', 'in_progress', 'at_risk', 'completed'),
        allowNull: false,
        defaultValue: 'in_progress',
      },
      ...timestamps,
    });

    await queryInterface.createTable('portfolio_risks', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      portfolio_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'project_portfolios', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'SET NULL',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      severity: { type: Sequelize.ENUM('low', 'medium', 'high', 'critical'), allowNull: false, defaultValue: 'medium' },
      mitigation_plan: { type: Sequelize.TEXT, allowNull: true },
      status: { type: Sequelize.ENUM('open', 'mitigating', 'closed'), allowNull: false, defaultValue: 'open' },
      ...timestamps,
    });

    // 9. Advanced Reporting Templates
    await queryInterface.createTable('report_templates', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      category: {
        type: Sequelize.ENUM('employee', 'project', 'finance', 'customer', 'organization'),
        allowNull: false,
      },
      config: { type: Sequelize.JSON, allowNull: false },
      schedule_frequency: {
        type: Sequelize.ENUM('none', 'daily', 'weekly', 'monthly', 'quarterly'),
        allowNull: false,
        defaultValue: 'none',
      },
      recipients: { type: Sequelize.JSON, allowNull: true },
      last_run_at: { type: Sequelize.DATE, allowNull: true },
      ...timestamps,
    });

    // 10. AI Foundation & Usage Tracking
    await queryInterface.createTable('ai_provider_configs', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      provider: {
        type: Sequelize.ENUM('deterministic_local', 'openai', 'gemini', 'anthropic'),
        allowNull: false,
        defaultValue: 'deterministic_local',
      },
      model_name: { type: Sequelize.STRING(100), allowNull: false, defaultValue: 'erp-deterministic-v1' },
      encrypted_api_key: { type: Sequelize.TEXT, allowNull: true },
      allow_external_documents: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      monthly_token_limit: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 500000 },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...timestamps,
    });

    await queryInterface.createTable('ai_conversations', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      user_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      ...timestamps,
    });

    await queryInterface.createTable('ai_messages', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      conversation_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'ai_conversations', key: 'id' },
        onDelete: 'CASCADE',
      },
      role: { type: Sequelize.ENUM('user', 'assistant', 'system'), allowNull: false },
      content: { type: Sequelize.TEXT('long'), allowNull: false },
      sources: { type: Sequelize.JSON, allowNull: true },
      suggested_actions: { type: Sequelize.JSON, allowNull: true },
      ...timestamps,
    });

    await queryInterface.createTable('ai_usage_logs', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      user_id: { type: UUID, allowNull: false },
      provider: { type: Sequelize.STRING(60), allowNull: false },
      feature: { type: Sequelize.STRING(80), allowNull: false },
      prompt_tokens: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      completion_tokens: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      estimated_cost_usd: { type: Sequelize.DECIMAL(10, 6), allowNull: false, defaultValue: 0 },
      ...timestamps,
    });

    // 11. Third-Party Integrations & Dev Tool Links
    await queryInterface.createTable('organization_integrations', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      provider: { type: Sequelize.STRING(60), allowNull: false },
      category: { type: Sequelize.STRING(60), allowNull: false },
      display_name: { type: Sequelize.STRING(120), allowNull: false },
      status: {
        type: Sequelize.ENUM('connected', 'disconnected', 'error'),
        allowNull: false,
        defaultValue: 'connected',
      },
      config: { type: Sequelize.JSON, allowNull: true },
      encrypted_credentials: { type: Sequelize.TEXT, allowNull: true },
      webhook_secret_hash: { type: Sequelize.STRING(128), allowNull: true },
      last_synced_at: { type: Sequelize.DATE, allowNull: true },
      last_error: { type: Sequelize.TEXT, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('organization_integrations', ['organization_id', 'provider'], {
      unique: true,
      name: 'uq_org_integration_provider',
    });

    await queryInterface.createTable('integration_sync_logs', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      integration_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organization_integrations', key: 'id' },
        onDelete: 'CASCADE',
      },
      status: { type: Sequelize.ENUM('success', 'failed'), allowNull: false },
      summary: { type: Sequelize.TEXT, allowNull: true },
      items_processed: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      ...timestamps,
    });

    await queryInterface.createTable('integration_webhook_events', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      provider: { type: Sequelize.STRING(60), allowNull: false },
      external_event_id: { type: Sequelize.STRING(150), allowNull: false },
      event_type: { type: Sequelize.STRING(100), allowNull: false },
      payload: { type: Sequelize.JSON, allowNull: true },
      processed_at: { type: Sequelize.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('integration_webhook_events', ['organization_id', 'provider', 'external_event_id'], {
      unique: true,
      name: 'uq_webhook_idempotency',
    });

    await queryInterface.createTable('dev_task_links', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      project_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      task_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'tasks', key: 'id' },
        onDelete: 'CASCADE',
      },
      provider: { type: Sequelize.ENUM('github', 'gitlab', 'bitbucket'), allowNull: false },
      link_type: { type: Sequelize.ENUM('branch', 'commit', 'pull_request', 'deployment'), allowNull: false },
      repository: { type: Sequelize.STRING(200), allowNull: false },
      external_ref: { type: Sequelize.STRING(200), allowNull: false },
      title: { type: Sequelize.STRING(255), allowNull: true },
      url: { type: Sequelize.STRING(500), allowNull: true },
      status: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'open' },
      ...timestamps,
    });

    // 12. SaaS Subscription & Platform Governance
    await queryInterface.createTable('subscription_plans', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      code: { type: Sequelize.STRING(40), allowNull: false, unique: true },
      name: { type: Sequelize.STRING(100), allowNull: false },
      monthly_price: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      yearly_price: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      limits: { type: Sequelize.JSON, allowNull: false },
      features: { type: Sequelize.JSON, allowNull: false },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.createTable('organization_subscriptions', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      plan_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'subscription_plans', key: 'id' },
        onDelete: 'RESTRICT',
      },
      status: {
        type: Sequelize.ENUM('trial', 'active', 'past_due', 'cancelled', 'suspended'),
        allowNull: false,
        defaultValue: 'active',
      },
      billing_cycle: { type: Sequelize.ENUM('monthly', 'yearly'), allowNull: false, defaultValue: 'monthly' },
      current_period_start: { type: Sequelize.DATEONLY, allowNull: false },
      current_period_end: { type: Sequelize.DATEONLY, allowNull: false },
      trial_ends_at: { type: Sequelize.DATEONLY, allowNull: true },
      ...timestamps,
    });

    await queryInterface.createTable('audit_events', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      user_id: { type: UUID, allowNull: true },
      event_type: { type: Sequelize.STRING(100), allowNull: false },
      entity_type: { type: Sequelize.STRING(80), allowNull: false },
      entity_id: { type: UUID, allowNull: true },
      ip_address: { type: Sequelize.STRING(64), allowNull: true },
      correlation_id: { type: Sequelize.STRING(80), allowNull: true },
      summary: { type: Sequelize.TEXT, allowNull: false },
      metadata: { type: Sequelize.JSON, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('audit_events', ['organization_id', 'created_at'], {
      name: 'idx_audit_events_org_date',
    });

    await queryInterface.createTable('data_retention_policies', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      entity_type: { type: Sequelize.STRING(80), allowNull: false },
      retention_days: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 365 },
      auto_archive: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...timestamps,
    });

    await queryInterface.createTable('support_access_sessions', {
      id: { type: UUID, primaryKey: true, allowNull: false },
      organization_id: {
        type: UUID,
        allowNull: false,
        references: { model: 'organizations', key: 'id' },
        onDelete: 'CASCADE',
      },
      platform_admin_user_id: { type: UUID, allowNull: false },
      reason: { type: Sequelize.TEXT, allowNull: false },
      approved_by_org_user_id: { type: UUID, allowNull: true },
      expires_at: { type: Sequelize.DATE, allowNull: false },
      revoked_at: { type: Sequelize.DATE, allowNull: true },
      ...timestamps,
    });
  },

  async down(queryInterface) {
    const tables = [
      'support_access_sessions',
      'data_retention_policies',
      'audit_events',
      'organization_subscriptions',
      'subscription_plans',
      'dev_task_links',
      'integration_webhook_events',
      'integration_sync_logs',
      'organization_integrations',
      'ai_usage_logs',
      'ai_messages',
      'ai_conversations',
      'ai_provider_configs',
      'report_templates',
      'portfolio_risks',
      'strategic_objectives',
      'portfolio_projects',
      'project_portfolios',
      'resource_allocations',
      'credit_notes',
      'invoice_payments',
      'invoice_items',
      'invoices',
      'employee_cost_rates',
      'expense_requests',
      'expense_categories',
      'contracts',
      'document_versions',
      'enterprise_documents',
      'document_folders',
      'client_support_requests',
      'client_deliverable_approvals',
      'client_project_access',
      'crm_opportunities',
      'crm_leads',
    ];
    for (const t of tables) {
      await queryInterface.dropTable(t);
    }
    await queryInterface.removeColumn('projects', 'customer_id');
    await queryInterface.removeColumn('projects', 'branch_id');
    await queryInterface.removeColumn('employees', 'primary_branch_id');
    await queryInterface.removeColumn('departments', 'branch_id');
    await queryInterface.dropTable('customers');
    await queryInterface.dropTable('enterprise_templates');
    await queryInterface.dropTable('custom_field_definitions');
    await queryInterface.dropTable('branch_members');
    await queryInterface.dropTable('branches');
  },
};
