import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';

@Injectable()
export class UploadsService {
  private readonly uploadDir: string;
  private readonly maxBytes: number;

  constructor(private readonly configService: ConfigService) {
    this.uploadDir = path.resolve(
      process.cwd(),
      this.configService.get<string>('UPLOAD_DIR', 'uploads'),
    );
    const maxMb = Number(this.configService.get<string>('MAX_FILE_SIZE_MB', '5'));
    this.maxBytes = maxMb * 1024 * 1024;
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  saveFile(
    file: Express.Multer.File,
    organizationId: string,
    subFolder: 'logos' | 'avatars' | 'documents' | 'signatures',
    allowedMimePrefixes: string[] = ['image/', 'application/pdf', 'text/csv'],
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (file.size > this.maxBytes) {
      throw new BadRequestException(
        `File size exceeds limit of ${Math.round(this.maxBytes / (1024 * 1024))}MB`,
      );
    }
    const isAllowed = allowedMimePrefixes.some((prefix) => file.mimetype.startsWith(prefix));
    if (!isAllowed) {
      throw new BadRequestException(`Unsupported file type: ${file.mimetype}`);
    }

    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const fileName = `${randomUUID()}${safeExt}`;
    const targetDir = path.join(this.uploadDir, organizationId, subFolder);
    fs.mkdirSync(targetDir, { recursive: true });

    const fullPath = path.join(targetDir, fileName);
    fs.writeFileSync(fullPath, file.buffer);

    return {
      fileName: file.originalname,
      storedName: fileName,
      mimeType: file.mimetype,
      fileSize: file.size,
      url: `/uploads/${organizationId}/${subFolder}/${fileName}`,
    };
  }
}
