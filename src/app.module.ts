import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { SequelizeModule } from '@nestjs/sequelize';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
// Level 1 Models
import { Organization } from './modules/organizations/models/organization.model';
import { User } from './modules/users/models/user.model';
import { Role } from './modules/roles/models/role.model';
import { UserRole } from './modules/roles/models/user-role.model';
import { Permission } from './modules/permissions/models/permission.model';
import { RolePermission } from './modules/permissions/models/role-permission.model';
import { Designation } from './modules/designations/models/designation.model';
import { Department } from './modules/departments/models/department.model';
import { Employee } from './modules/employees/models/employee.model';
import { EmployeeDocument } from './modules/employees/models/employee-document.model';
import { Team } from './modules/teams/models/team.model';
import { TeamMember } from './modules/teams/models/team-member.model';
import { UserSession } from './modules/auth/models/user-session.model';
import { LoginHistory } from './modules/auth/models/login-history.model';
import { UserInvitation } from './modules/auth/models/user-invitation.model';
import { PasswordReset } from './modules/auth/models/password-reset.model';
import { ActivityLog } from './modules/activity-logs/models/activity-log.model';
import { Notification } from './modules/notifications/models/notification.model';
// Level 2 Models
import { ProjectCategory } from './modules/project-categories/models/project-category.model';
import { Project } from './modules/projects/models/project.model';
import { ProjectMember } from './modules/project-members/models/project-member.model';
import { ProjectMilestone } from './modules/project-milestones/models/project-milestone.model';
import { TaskType } from './modules/task-types/models/task-type.model';
import { TaskStatus } from './modules/task-types/models/task-status.model';
import { TaskLabel } from './modules/task-labels/models/task-label.model';
import { TaskLabelAssignment } from './modules/task-labels/models/task-label-assignment.model';
import { Task } from './modules/tasks/models/task.model';
import { TaskAssignee } from './modules/task-assignees/models/task-assignee.model';
import { TaskChecklist } from './modules/tasks/models/task-checklist.model';
import { TaskChecklistItem } from './modules/tasks/models/task-checklist-item.model';
import { TaskReminder } from './modules/tasks/models/task-reminder.model';
import { TaskDependency } from './modules/task-dependencies/models/task-dependency.model';
import { TaskWatcher } from './modules/task-watchers/models/task-watcher.model';
import { TaskComment } from './modules/task-comments/models/task-comment.model';
import { CommentReaction } from './modules/task-comments/models/comment-reaction.model';
import { TaskAttachment } from './modules/task-attachments/models/task-attachment.model';
import { TaskHistory } from './modules/task-history/models/task-history.model';
import { ProjectActivity } from './modules/project-activity/models/project-activity.model';
// Level 3 Models
import { Board } from './modules/boards/models/board.model';
import { BoardColumn } from './modules/boards/models/board-column.model';
import { BoardMember } from './modules/boards/models/board-member.model';
import { BacklogItem } from './modules/backlogs/models/backlog-item.model';
import { Sprint } from './modules/sprints/models/sprint.model';
import { SprintTask } from './modules/sprints/models/sprint-task.model';
import { Workflow } from './modules/workflows/models/workflow.model';
import { WorkflowTransition } from './modules/workflows/models/workflow-transition.model';
import { WorkflowAssignment } from './modules/workflows/models/workflow-assignment.model';
import { Worklog } from './modules/worklogs/models/worklog.model';
import { ActiveTimer } from './modules/worklogs/models/active-timer.model';
import { Timesheet } from './modules/timesheets/models/timesheet.model';
// Level 4 Models
import { AttendanceRecord } from './modules/attendance/models/attendance-record.model';
import { AttendanceCorrectionRequest } from './modules/attendance/models/attendance-correction.model';
import { WeeklyHourTarget } from './modules/attendance/models/weekly-hour-target.model';
import { WfhRequest } from './modules/attendance/models/wfh-request.model';
import { LeaveType } from './modules/leave-management/models/leave-type.model';
import { EmployeeLeaveBalance } from './modules/leave-management/models/employee-leave-balance.model';
import { LeaveRequest } from './modules/leave-management/models/leave-request.model';
import { EmployeeGoal } from './modules/employee-goals/models/employee-goal.model';
import { EmployeeSkill, Skill } from './modules/skill-management/models/skill.model';
import { EmployeeFeedback, OneToOneMeeting } from './modules/feedback/models/feedback.model';
import { EmployeeReport } from './modules/employee-reports/models/employee-report.model';
import { ManagementAlert } from './modules/management-alerts/models/management-alert.model';
import { AutomationExecution, AutomationRule } from './modules/automation-engine/models/automation.model';
// Level 5 Models
import { Branch, BranchMember } from './modules/branches/models/branch.model';
import { CustomFieldDefinition, EnterpriseTemplate } from './modules/enterprise-settings/models/enterprise-config.model';
import { AuditEvent, DataRetentionPolicy, SupportAccessSession } from './modules/audit-governance/models/audit-governance.model';
import { CrmLead, CrmOpportunity, Customer } from './modules/crm/models/crm.model';
import { ClientDeliverableApproval, ClientProjectAccess, ClientSupportRequest } from './modules/client-portal/models/client-portal.model';
import { Contract, DocumentFolder, DocumentVersion, EnterpriseDocument } from './modules/document-management/models/document-contract.model';
import { EmployeeCostRate, ExpenseCategory, ExpenseRequest } from './modules/expense-management/models/expense.model';
import { CreditNote, Invoice, InvoiceItem, InvoicePayment } from './modules/billing/models/billing.model';
import { ResourceAllocation } from './modules/resource-planning/models/resource-allocation.model';
import { PortfolioProject, PortfolioRisk, ProjectPortfolio, StrategicObjective } from './modules/portfolio-management/models/portfolio.model';
import { ReportTemplate } from './modules/advanced-reporting/models/report-template.model';
import { AiConversation, AiMessage, AiProviderConfig, AiUsageLog } from './modules/ai-assistant/models/ai.model';
import { DevTaskLink, IntegrationSyncLog, IntegrationWebhookEvent, OrganizationIntegration } from './modules/integrations/models/integration.model';
import { OrganizationSubscription, SubscriptionPlan } from './modules/platform-admin/models/saas.model';
// Level 1 Modules
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { RolesModule } from './modules/roles/roles.module';
import { PermissionsModule } from './modules/permissions/permissions.module';
import { DesignationsModule } from './modules/designations/designations.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { EmployeesModule } from './modules/employees/employees.module';
import { TeamsModule } from './modules/teams/teams.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { ActivityLogsModule } from './modules/activity-logs/activity-logs.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { MailModule } from './modules/mail/mail.module';
import { SettingsModule } from './modules/settings/settings.module';
// Level 2 Modules
import { ProjectActivityModule } from './modules/project-activity/project-activity.module';
import { TaskHistoryModule } from './modules/task-history/task-history.module';
import { ProjectCategoriesModule } from './modules/project-categories/project-categories.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { ProjectMembersModule } from './modules/project-members/project-members.module';
import { ProjectMilestonesModule } from './modules/project-milestones/project-milestones.module';
import { TaskTypesModule } from './modules/task-types/task-types.module';
import { TaskLabelsModule } from './modules/task-labels/task-labels.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { TaskCommentsModule } from './modules/task-comments/task-comments.module';
import { TaskAttachmentsModule } from './modules/task-attachments/task-attachments.module';
import { TaskWatchersModule } from './modules/task-watchers/task-watchers.module';
import { ProjectDashboardModule } from './modules/project-dashboard/project-dashboard.module';
import { MyWorkModule } from './modules/my-work/my-work.module';
// Level 3 Modules
import { BoardsModule } from './modules/boards/boards.module';
import { BacklogsModule } from './modules/backlogs/backlogs.module';
import { SprintsModule } from './modules/sprints/sprints.module';
import { WorkflowsModule } from './modules/workflows/workflows.module';
import { AgileModule } from './modules/agile/agile.module';
import { WorklogsModule } from './modules/worklogs/worklogs.module';
import { TimesheetsModule } from './modules/timesheets/timesheets.module';
import { CalendarsModule } from './modules/calendars/calendars.module';
import { TimelinesModule } from './modules/timelines/timelines.module';
import { AgileReportsModule } from './modules/agile-reports/agile-reports.module';
// Level 4 Modules
import { AttendanceModule } from './modules/attendance/attendance.module';
import { LeaveManagementModule } from './modules/leave-management/leave-management.module';
import { WorkloadModule } from './modules/workload/workload.module';
import { PerformanceAnalyticsModule } from './modules/performance-analytics/performance-analytics.module';
import { EmployeeGoalsModule } from './modules/employee-goals/employee-goals.module';
import { SkillManagementModule } from './modules/skill-management/skill-management.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { EmployeeReportsModule } from './modules/employee-reports/employee-reports.module';
import { ManagementAlertsModule } from './modules/management-alerts/management-alerts.module';
import { AutomationEngineModule } from './modules/automation-engine/automation-engine.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { ManagementDashboardModule } from './modules/management-dashboard/management-dashboard.module';
// Level 5 Modules
import { BranchesModule } from './modules/branches/branches.module';
import { EnterpriseSettingsModule } from './modules/enterprise-settings/enterprise-settings.module';
import { AuditGovernanceModule } from './modules/audit-governance/audit-governance.module';
import { CrmModule } from './modules/crm/crm.module';
import { ClientPortalModule } from './modules/client-portal/client-portal.module';
import { DocumentManagementModule } from './modules/document-management/document-management.module';
import { ExpenseManagementModule } from './modules/expense-management/expense-management.module';
import { BillingModule } from './modules/billing/billing.module';
import { ResourcePlanningModule } from './modules/resource-planning/resource-planning.module';
import { PortfolioManagementModule } from './modules/portfolio-management/portfolio-management.module';
import { AdvancedReportingModule } from './modules/advanced-reporting/advanced-reporting.module';
import { AiAssistantModule } from './modules/ai-assistant/ai-assistant.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { PlatformAdminModule } from './modules/platform-admin/platform-admin.module';

export const ALL_MODELS = [
  // Level 1
  Organization,
  User,
  Role,
  UserRole,
  Permission,
  RolePermission,
  Designation,
  Department,
  Employee,
  EmployeeDocument,
  Team,
  TeamMember,
  UserSession,
  LoginHistory,
  UserInvitation,
  PasswordReset,
  ActivityLog,
  Notification,
  // Level 2
  ProjectCategory,
  Project,
  ProjectMember,
  ProjectMilestone,
  TaskType,
  TaskStatus,
  TaskLabel,
  TaskLabelAssignment,
  Task,
  TaskAssignee,
  TaskChecklist,
  TaskChecklistItem,
  TaskReminder,
  TaskDependency,
  TaskWatcher,
  TaskComment,
  CommentReaction,
  TaskAttachment,
  TaskHistory,
  ProjectActivity,
  // Level 3
  Board,
  BoardColumn,
  BoardMember,
  BacklogItem,
  Sprint,
  SprintTask,
  Workflow,
  WorkflowTransition,
  WorkflowAssignment,
  Worklog,
  ActiveTimer,
  Timesheet,
  // Level 4
  AttendanceRecord,
  AttendanceCorrectionRequest,
  WeeklyHourTarget,
  WfhRequest,
  LeaveType,
  EmployeeLeaveBalance,
  LeaveRequest,
  EmployeeGoal,
  Skill,
  EmployeeSkill,
  OneToOneMeeting,
  EmployeeFeedback,
  EmployeeReport,
  ManagementAlert,
  AutomationRule,
  AutomationExecution,
  // Level 5
  Branch,
  BranchMember,
  CustomFieldDefinition,
  EnterpriseTemplate,
  AuditEvent,
  DataRetentionPolicy,
  SupportAccessSession,
  Customer,
  CrmLead,
  CrmOpportunity,
  ClientProjectAccess,
  ClientDeliverableApproval,
  ClientSupportRequest,
  DocumentFolder,
  EnterpriseDocument,
  DocumentVersion,
  Contract,
  ExpenseCategory,
  ExpenseRequest,
  EmployeeCostRate,
  Invoice,
  InvoiceItem,
  InvoicePayment,
  CreditNote,
  ResourceAllocation,
  ProjectPortfolio,
  PortfolioProject,
  StrategicObjective,
  PortfolioRisk,
  ReportTemplate,
  AiProviderConfig,
  AiConversation,
  AiMessage,
  AiUsageLog,
  OrganizationIntegration,
  IntegrationSyncLog,
  IntegrationWebhookEvent,
  DevTaskLink,
  SubscriptionPlan,
  OrganizationSubscription,
];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../.env'],
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          ttl: Number(configService.get<string>('THROTTLE_TTL_MS', '60000')),
          limit: Number(configService.get<string>('THROTTLE_LIMIT', '100')),
        },
      ],
    }),
    SequelizeModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const isTest = configService.get<string>('NODE_ENV') === 'test';
        if (isTest) {
          return {
            dialect: 'sqlite',
            storage: ':memory:',
            models: ALL_MODELS,
            autoLoadModels: false,
            synchronize: true,
            logging: false,
          };
        }
        const isProduction = configService.get<string>('NODE_ENV') === 'production';
        const allowPublicKeyRetrievalEnv = configService.get<string>('DB_ALLOW_PUBLIC_KEY_RETRIEVAL');
        const allowPublicKeyRetrieval =
          allowPublicKeyRetrievalEnv === 'true' ||
          (!isProduction && allowPublicKeyRetrievalEnv !== 'false');

        return {
          dialect: 'mysql',
          host: configService.get<string>('DB_HOST', '127.0.0.1'),
          port: Number(configService.get<string>('DB_PORT', '3306')),
          username: configService.get<string>('DB_USERNAME', 'erp_user'),
          password: configService.get<string>('DB_PASSWORD') ?? 'change_me_in_production',
          database: configService.get<string>('DB_NAME', 'erp_level1'),
          dialectOptions: {
            allowPublicKeyRetrieval,
          },
          models: ALL_MODELS,
          autoLoadModels: false,
          synchronize: false,
          logging: configService.get<string>('DB_LOGGING') === 'true' ? console.log : false,
        };
      },
    }),
    // Level 1
    CommonModule,
    ActivityLogsModule,
    NotificationsModule,
    MailModule,
    UploadsModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    RolesModule,
    PermissionsModule,
    DesignationsModule,
    DepartmentsModule,
    EmployeesModule,
    TeamsModule,
    DashboardModule,
    SettingsModule,
    // Level 2
    ProjectActivityModule,
    TaskHistoryModule,
    ProjectCategoriesModule,
    ProjectsModule,
    ProjectMembersModule,
    ProjectMilestonesModule,
    TaskTypesModule,
    TaskLabelsModule,
    TasksModule,
    TaskCommentsModule,
    TaskAttachmentsModule,
    TaskWatchersModule,
    ProjectDashboardModule,
    MyWorkModule,
    // Level 3
    WorkflowsModule,
    BoardsModule,
    BacklogsModule,
    SprintsModule,
    AgileModule,
    WorklogsModule,
    TimesheetsModule,
    CalendarsModule,
    TimelinesModule,
    AgileReportsModule,
    // Level 4
    AttendanceModule,
    LeaveManagementModule,
    WorkloadModule,
    EmployeeGoalsModule,
    PerformanceAnalyticsModule,
    SkillManagementModule,
    FeedbackModule,
    EmployeeReportsModule,
    ManagementAlertsModule,
    AutomationEngineModule,
    ApprovalsModule,
    ManagementDashboardModule,
    // Level 5
    BranchesModule,
    EnterpriseSettingsModule,
    AuditGovernanceModule,
    CrmModule,
    ClientPortalModule,
    DocumentManagementModule,
    ExpenseManagementModule,
    BillingModule,
    ResourcePlanningModule,
    PortfolioManagementModule,
    AdvancedReportingModule,
    AiAssistantModule,
    IntegrationsModule,
    PlatformAdminModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
