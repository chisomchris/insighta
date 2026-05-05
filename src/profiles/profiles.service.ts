import {
  Injectable,
  BadGatewayException,
  BadRequestException,
} from '@nestjs/common';
import { parse } from 'csv-parse';
import { PrismaService } from '../prisma/prisma.service';
import { uuidv7 } from 'uuidv7'; //
import { getAgeGroup } from '../utils/getAgeGroup'; //[cite: 9]
import { getCountryName } from '../utils/getCountryName'; //[cite: 10]
import { OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class ProfilesService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private cacheService: CacheService,
  ) {}
  private readonly uploadPath = './uploads';

  onModuleInit() {
    this.ensureUploadFolderExists();
  }

  private ensureUploadFolderExists() {
    const fullPath = path.resolve(this.uploadPath);

    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true });
      console.log(`Successfully created upload directory: ${fullPath}`);
    }
  }

  getPrisma() {
    return this.prisma;
  }

  async getAll(
    where: any,
    orderBy: any,
    options?: { page: number; limit: number },
  ) {
    const skip = options ? (options.page - 1) * options.limit : undefined;
    const take = options?.limit;

    const [profiles, total] = await Promise.all([
      this.prisma.profile.findMany({ where, orderBy, skip, take }),
      this.prisma.profile.count({ where }),
    ]);
    const result = { profiles, total };

    return result;
  }

  async createProfile(name: string) {
    if (!name || typeof name !== 'string' || name.trim() === '') {
      throw new BadRequestException('name is required and must be a string');
    }
    const sanitizedName = name.trim().toLowerCase();
    const existing = await this.prisma.profile.findUnique({
      where: { name: sanitizedName },
    });
    if (existing) return { isNew: false, data: existing };
    const [genderRes, ageRes, nationRes] = await Promise.all([
      fetch(
        `https://api.genderize.io/?name=${encodeURIComponent(sanitizedName)}`,
      ),
      fetch(`https://api.agify.io/?name=${encodeURIComponent(sanitizedName)}`),
      fetch(
        `https://api.nationalize.io/?name=${encodeURIComponent(sanitizedName)}`,
      ),
    ]);

    const [genderData, ageData, nationData] = await Promise.all([
      genderRes.json(),
      ageRes.json(),
      nationRes.json(),
    ]);

    if (
      !genderData.gender ||
      ageData.age === null ||
      !nationData.country?.length
    ) {
      throw new BadGatewayException('External prediction data unavailable');
    }

    const topCountry = nationData.country.reduce((prev, curr) =>
      prev.probability > curr.probability ? prev : curr,
    );
    await this.cacheService.clear('profiles');

    return {
      isNew: true,
      data: await this.prisma.profile.create({
        data: {
          id: uuidv7(),
          name: sanitizedName,
          gender: genderData.gender,
          genderProbability: genderData.probability,
          countryName: getCountryName(topCountry.country_id),
          age: ageData.age,
          ageGroup: getAgeGroup(ageData.age),
          countryId: topCountry.country_id,
          countryProbability: topCountry.probability,
        },
      }),
    };
  }

  async ingestCsv(filePath: string) {
    const stats = {
      total_rows: 0,
      inserted: 0,
      skipped: 0,
      reasons: { duplicate_name: 0, invalid_age: 0, missing_fields: 0 },
    };
    const chunk: any[] = [];
    const CHUNK_SIZE = 1000;

    const parser = fs
      .createReadStream(filePath)
      .pipe(parse({ columns: true, skip_empty_lines: true }));

    for await (const row of parser) {
      stats.total_rows++;

      // Validation Logic
      if (!row.name || !row.age || !row.gender || !row.gender_probability) {
        stats.skipped++;
        stats.reasons.missing_fields++;
        continue;
      }
      chunk.push({
        id: row.id,
        name: row.name.toLowerCase(),
        gender: row.gender,
        genderProbability: parseFloat(row.gender_probability),
        age: parseInt(row.age, 10),
        ageGroup: row.age_group,
        countryId: row.country_id,
        countryName: row.country_name,
        countryProbability: parseFloat(row.country_probability),
        createdAt: new Date(row.created_at),
      });

      if (chunk.length >= CHUNK_SIZE) {
        await this.prisma.profile.createMany({
          data: chunk,
          skipDuplicates: true,
        });
        stats.inserted += chunk.length;
        chunk.length = 0;
      }
    }

    // Handle remaining records in the last chunk
    if (chunk.length > 0) {
      await this.prisma.profile.createMany({
        data: chunk,
        skipDuplicates: true,
      });
      stats.inserted += chunk.length;
    }

    await this.cacheService.clear('profiles');
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    return stats;
  }

  async delete(id: string) {
    await this.cacheService.clear('profiles');
    return await this.prisma.profile.delete({ where: { id } });
  }

  async getProfile(id: string) {
    return await this.prisma.profile.findUnique({ where: { id } });
  }
}
