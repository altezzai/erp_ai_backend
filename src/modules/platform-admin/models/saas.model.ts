import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';

@Table({ tableName: 'subscription_plans', underscored: true })
export class SubscriptionPlan extends Model<SubscriptionPlan> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column({ type: DataType.STRING(40), allowNull: false, unique: true })
  code: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @Default(0)
  @Column({ type: DataType.DECIMAL(12, 2), allowNull: false })
  monthlyPrice: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(12, 2), allowNull: false })
  yearlyPrice: number;

  @Column({ type: DataType.JSON, allowNull: false })
  limits: {
    maxEmployees: number;
    maxProjects: number;
    maxStorageMb: number;
    aiMonthlyTokens: number;
    maxIntegrations: number;
  };

  @Column({ type: DataType.JSON, allowNull: false })
  features: {
    clientPortal: boolean;
    advancedAnalytics: boolean;
    automation: boolean;
    aiAssistant: boolean;
  };

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isActive: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'organization_subscriptions', underscored: true })
export class OrganizationSubscription extends Model<OrganizationSubscription> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @ForeignKey(() => SubscriptionPlan)
  @Column({ type: DataType.UUID, allowNull: false })
  planId: string;

  @BelongsTo(() => SubscriptionPlan)
  plan: SubscriptionPlan;

  @Default('active')
  @Column({
    type: DataType.ENUM('trial', 'active', 'past_due', 'cancelled', 'suspended'),
    allowNull: false,
  })
  status: 'trial' | 'active' | 'past_due' | 'cancelled' | 'suspended';

  @Default('monthly')
  @Column({ type: DataType.ENUM('monthly', 'yearly'), allowNull: false })
  billingCycle: 'monthly' | 'yearly';

  @Column({ type: DataType.DATEONLY, allowNull: false })
  currentPeriodStart: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  currentPeriodEnd: string;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  trialEndsAt: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
