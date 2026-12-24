import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Contract, DocumentFolder, DocumentVersion, EnterpriseDocument } from './models/document-contract.model';
import { Customer } from '../crm/models/crm.model';
import { Employee } from '../employees/models/employee.model';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class DocumentManagementService {
  constructor(
    @InjectModel(DocumentFolder) private readonly folderModel: typeof DocumentFolder,
    @InjectModel(EnterpriseDocument) private readonly docModel: typeof EnterpriseDocument,
    @InjectModel(DocumentVersion) private readonly versionModel: typeof DocumentVersion,
    @InjectModel(Contract) private readonly contractModel: typeof Contract,
    private readonly auditService: AuditGovernanceService,
  ) {}

  canAccessDocument(user: RequestUser, doc: EnterpriseDocument): boolean {
    if (doc.organizationId !== user.organizationId) return false;
    if (user.isSuperAdmin) return true;
    if (doc.visibility === 'private') return doc.createdBy === user.userId;
    if (doc.visibility === 'restricted_hr') {
      return user.permissions.includes('documents.manage') || user.permissions.includes('employees:edit');
    }
    return true;
  }

  listFolders(user: RequestUser) {
    return this.folderModel.findAll({
      where: { organizationId: user.organizationId },
      order: [['name', 'ASC']],
    });
  }

  createFolder(user: RequestUser, dto: { name: string; category?: string; parentFolderId?: string }) {
    if (!dto.name) throw new BadRequestException('Folder name is required');
    return this.folderModel.create({
      organizationId: user.organizationId,
      name: dto.name.trim(),
      category: dto.category || 'general',
      parentFolderId: dto.parentFolderId || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as DocumentFolder);
  }

  async listDocuments(user: RequestUser, query: { category?: string; search?: string; folderId?: string }) {
    const where: Record<string, any> = { organizationId: user.organizationId };
    if (query.category) where.category = query.category;
    if (query.folderId) where.folderId = query.folderId;
    if (query.search) {
      where.title = { [Op.like]: `%${query.search}%` };
    }
    const docs = await this.docModel.findAll({ where, order: [['updatedAt', 'DESC']] });
    return docs.filter((d) => this.canAccessDocument(user, d));
  }

  async createDocument(user: RequestUser, dto: Record<string, any>) {
    if (!dto.title) throw new BadRequestException('Document title is required');
    const doc = await this.docModel.create({
      organizationId: user.organizationId,
      folderId: dto.folderId || null,
      title: String(dto.title).trim(),
      category: dto.category || 'project_documents',
      tags: Array.isArray(dto.tags) ? dto.tags : [],
      fileUrl: dto.fileUrl || null,
      mimeType: dto.mimeType || 'text/plain',
      fileSize: Number(dto.fileSize || 0),
      contentText: dto.contentText || null,
      currentVersion: 1,
      visibility: dto.visibility || 'organization',
      projectId: dto.projectId || null,
      customerId: dto.customerId || null,
      expiryDate: dto.expiryDate || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as EnterpriseDocument);

    await this.versionModel.create({
      organizationId: user.organizationId,
      documentId: doc.id,
      versionNumber: 1,
      fileUrl: doc.fileUrl,
      changeNote: 'Initial upload',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as DocumentVersion);

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'document.created',
      entityType: 'enterprise_document',
      entityId: doc.id,
      summary: `Uploaded document "${doc.title}" (v1)`,
    });
    return doc;
  }

  async addVersion(user: RequestUser, documentId: string, dto: { fileUrl?: string; contentText?: string; changeNote?: string }) {
    const doc = await this.docModel.findOne({ where: { id: documentId, organizationId: user.organizationId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (!this.canAccessDocument(user, doc)) throw new ForbiddenException('Access denied');

    const nextVersion = doc.currentVersion + 1;
    await doc.update({
      currentVersion: nextVersion,
      fileUrl: dto.fileUrl ?? doc.fileUrl,
      contentText: dto.contentText ?? doc.contentText,
      updatedBy: user.userId,
    });
    const version = await this.versionModel.create({
      organizationId: user.organizationId,
      documentId: doc.id,
      versionNumber: nextVersion,
      fileUrl: dto.fileUrl ?? doc.fileUrl,
      changeNote: dto.changeNote || `Version ${nextVersion}`,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as DocumentVersion);
    return { document: doc, version };
  }

  async getDocumentWithVersions(user: RequestUser, id: string) {
    const doc = await this.docModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (!this.canAccessDocument(user, doc)) throw new ForbiddenException('Access denied to this document');
    const versions = await this.versionModel.findAll({
      where: { organizationId: user.organizationId, documentId: doc.id },
      order: [['versionNumber', 'DESC']],
    });
    return { ...doc.toJSON(), versions };
  }

  // Contracts
  listContracts(user: RequestUser) {
    return this.contractModel.findAll({
      where: { organizationId: user.organizationId },
      include: [
        { model: Customer, attributes: ['id', 'name', 'code'] },
        { model: Employee, as: 'owner', attributes: ['id', 'firstName', 'lastName'] },
      ],
      order: [['endDate', 'ASC']],
    });
  }

  async createContract(user: RequestUser, dto: Record<string, any>) {
    if (!dto.customerId || !dto.title || !dto.startDate || !dto.endDate) {
      throw new BadRequestException('customerId, title, startDate, and endDate are required');
    }
    const contractNumber =
      dto.contractNumber || `CTR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const contract = await this.contractModel.create({
      organizationId: user.organizationId,
      customerId: dto.customerId,
      projectId: dto.projectId || null,
      documentId: dto.documentId || null,
      contractNumber,
      title: String(dto.title).trim(),
      startDate: dto.startDate,
      endDate: dto.endDate,
      renewalDate: dto.renewalDate || null,
      contractValue: Number(dto.contractValue || 0),
      currency: dto.currency || 'USD',
      ownerEmployeeId: dto.ownerEmployeeId || user.employeeId || null,
      status: dto.status || 'draft',
      termsSummary: dto.termsSummary || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as Contract);
    return contract;
  }

  async updateContract(user: RequestUser, id: string, dto: Record<string, any>) {
    const contract = await this.contractModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!contract) throw new NotFoundException('Contract not found');
    await contract.update({
      title: dto.title ?? contract.title,
      startDate: dto.startDate ?? contract.startDate,
      endDate: dto.endDate ?? contract.endDate,
      renewalDate: dto.renewalDate !== undefined ? dto.renewalDate : contract.renewalDate,
      contractValue: dto.contractValue !== undefined ? Number(dto.contractValue) : contract.contractValue,
      status: dto.status ?? contract.status,
      termsSummary: dto.termsSummary !== undefined ? dto.termsSummary : contract.termsSummary,
      updatedBy: user.userId,
    });
    return contract;
  }

  async getExpiringContracts(user: RequestUser, days = 45) {
    const today = new Date();
    const horizon = new Date(today.getTime() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return this.contractModel.findAll({
      where: {
        organizationId: user.organizationId,
        status: ['active', 'approved'],
        endDate: { [Op.lte]: horizon },
      },
      include: [{ model: Customer, attributes: ['id', 'name', 'code'] }],
      order: [['endDate', 'ASC']],
    });
  }
}
