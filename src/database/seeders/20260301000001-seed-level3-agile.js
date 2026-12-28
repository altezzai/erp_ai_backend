'use strict';

const { v4: uuidv4 } = require('uuid');
const { ensureRows } = require('../seed-helpers');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const orgId = '11111111-1111-4111-8111-111111111111';
    const adminUserId = '22222222-2222-4222-8222-222222222222';
    const projectId = '55555555-5555-4555-8555-555555555551';

    // Look up seeded Level 2 task statuses for default Kanban/Scrum columns
    const [statuses] = await queryInterface.sequelize.query(
      `SELECT id, slug FROM task_statuses WHERE organization_id = '${orgId}'`,
    );
    const statusBySlug = Object.fromEntries(statuses.map((s) => [s.slug, s.id]));

    const kanbanBoardId = '88888888-8888-4888-8888-888888888881';
    const scrumBoardId = '88888888-8888-4888-8888-888888888882';

    await ensureRows(
      queryInterface,
      'boards',
      [
        {
          id: kanbanBoardId,
          organization_id: orgId,
          project_id: projectId,
          name: 'ALT Delivery Kanban',
          description: 'Continuous flow Kanban board for Altezza ERP Core Platform',
          board_type: 'kanban',
          owner_user_id: adminUserId,
          visibility: 'project',
          allow_multiple_active_sprints: false,
          filter_config: JSON.stringify({}),
          card_config: JSON.stringify({ showStoryPoints: true, showDueDate: true, showLabels: true, showEpic: true }),
          status: 'active',
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
        {
          id: scrumBoardId,
          organization_id: orgId,
          project_id: projectId,
          name: 'ALT Scrum Board',
          description: 'Two-week sprint execution board for Altezza Core Engineering',
          board_type: 'scrum',
          owner_user_id: adminUserId,
          visibility: 'project',
          allow_multiple_active_sprints: false,
          filter_config: JSON.stringify({}),
          card_config: JSON.stringify({ showStoryPoints: true, showDueDate: true, showLabels: true, showEpic: true }),
          status: 'active',
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['id'],
    );

    const makeDefaultCols = (boardId) => [
      {
        id: uuidv4(),
        organization_id: orgId,
        board_id: boardId,
        name: 'To Do',
        color: '#64748B',
        sort_order: 0,
        mapped_status_ids: JSON.stringify([statusBySlug.todo, statusBySlug.reopened].filter(Boolean)),
        wip_limit: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        organization_id: orgId,
        board_id: boardId,
        name: 'In Progress',
        color: '#3985E8',
        sort_order: 1,
        mapped_status_ids: JSON.stringify([statusBySlug.in_progress, statusBySlug.blocked].filter(Boolean)),
        wip_limit: 5,
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        organization_id: orgId,
        board_id: boardId,
        name: 'In Review',
        color: '#635BDB',
        sort_order: 2,
        mapped_status_ids: JSON.stringify([statusBySlug.in_review].filter(Boolean)),
        wip_limit: 4,
        created_at: now,
        updated_at: now,
      },
      {
        id: uuidv4(),
        organization_id: orgId,
        board_id: boardId,
        name: 'Completed',
        color: '#16A34A',
        sort_order: 3,
        mapped_status_ids: JSON.stringify([statusBySlug.completed].filter(Boolean)),
        wip_limit: null,
        created_at: now,
        updated_at: now,
      },
    ];

    await ensureRows(
      queryInterface,
      'board_columns',
      [...makeDefaultCols(kanbanBoardId), ...makeDefaultCols(scrumBoardId)],
      ['board_id', 'name'],
    );

    // Seed starter active Sprint on Scrum Board
    const sprintId = '99999999-9999-4999-8999-999999999991';
    await ensureRows(
      queryInterface,
      'sprints',
      [
        {
          id: sprintId,
          organization_id: orgId,
          project_id: projectId,
          board_id: scrumBoardId,
          name: 'Sprint 1 – Core Agile Engine',
          goal: 'Deliver Kanban drag-and-drop, sprint planning, and worklog tracking.',
          start_date: '2026-03-01',
          end_date: '2026-03-14',
          status: 'active',
          committed_points: 13,
          completed_points: 5,
          started_at: now,
          started_by: adminUserId,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['id'],
    );

    // Seed default Agile Workflow
    const workflowId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    await ensureRows(
      queryInterface,
      'workflows',
      [
        {
          id: workflowId,
          organization_id: orgId,
          name: 'Standard Agile Workflow',
          description: 'To Do -> In Progress -> In Review -> Completed (with Blocked & Reopened support)',
          version: 1,
          status: 'active',
          is_default: true,
          created_by: adminUserId,
          updated_by: adminUserId,
          created_at: now,
          updated_at: now,
        },
      ],
      ['id'],
    );

    const pairs = [
      ['Start Work', 'todo', 'in_progress'],
      ['Submit for Review', 'in_progress', 'in_review'],
      ['Mark Blocked', 'in_progress', 'blocked'],
      ['Resume Work', 'blocked', 'in_progress'],
      ['Approve & Complete', 'in_review', 'completed'],
      ['Request Changes', 'in_review', 'in_progress'],
      ['Complete Directly', 'in_progress', 'completed'],
      ['Reopen Task', 'completed', 'reopened'],
      ['Restart Reopened', 'reopened', 'in_progress'],
    ];

    const transitions = pairs
      .filter(([, from, to]) => statusBySlug[from] && statusBySlug[to])
      .map(([name, from, to]) => ({
        id: uuidv4(),
        organization_id: orgId,
        workflow_id: workflowId,
        name,
        from_status_id: statusBySlug[from],
        to_status_id: statusBySlug[to],
        allowed_role_slugs: JSON.stringify([]),
        required_permission: 'task.change_status',
        require_comment: false,
        require_approval: false,
        created_at: now,
        updated_at: now,
      }));

    if (transitions.length > 0) {
      await ensureRows(queryInterface, 'workflow_transitions', transitions, [
        'workflow_id',
        'from_status_id',
        'to_status_id',
      ]);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('workflow_transitions', null, {});
    await queryInterface.bulkDelete('workflows', null, {});
    await queryInterface.bulkDelete('sprints', null, {});
    await queryInterface.bulkDelete('board_columns', null, {});
    await queryInterface.bulkDelete('boards', null, {});
  },
};
