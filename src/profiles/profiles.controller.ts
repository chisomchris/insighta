import { Role } from '@prisma/client';
import {
  Controller,
  Get,
  Post,
  Delete,
  Query,
  Param,
  Body,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  Res,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { buildPrismaQuery } from '../utils/queryBuilder'; //
import { parseNLQ } from '../utils/queryParser'; //
import { formatProfileResponse } from '../utils/mappers'; //[cite: 12]
import { ProfilesService } from './profiles.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { Paginated } from '../common/decorators/paginated.decorator';
import { ApiVersionGuard } from '../common/guards/api-version.guard';
import { FileInterceptor } from '@nestjs/platform-express'; //
import { diskStorage } from 'multer';
import { extname } from 'path';
import { CustomCacheInterceptor } from '../cache/interceptors/cache.interceptor';
import { Cacheable } from '../common/decorators/cacheable.decorator';
import { streamCsv } from '../utils/stream';
import type { Response } from 'express';

@Controller('profiles')
@UseGuards(ApiVersionGuard, AuthGuard)
export class ProfilesController {
  constructor(private readonly profileService: ProfilesService) {}

  @Get()
  @UseInterceptors(CustomCacheInterceptor)
  @Cacheable({ prefix: 'profiles', ttl: 300000 })
  @Paginated()
  @Roles(Role.ADMIN, Role.ANALYST)
  async getProfiles(@Query() query: any, @Req() req: any) {
    const page = parseInt(query.page) || 1;
    const limit = Math.min(parseInt(query.limit) || 10, 50);
    const { where, orderBy } = buildPrismaQuery(query);
    const { profiles, total } = await this.profileService.getAll(
      where,
      orderBy,
      { page, limit },
    );
    return {
      profiles: profiles.map(formatProfileResponse),
      meta: { total, page, limit },
    };
  }

  @Get('search')
  @UseInterceptors(CustomCacheInterceptor)
  @Cacheable({ prefix: 'profiles', ttl: 300000 })
  @Paginated()
  @Roles(Role.ADMIN, Role.ANALYST)
  async search(@Query('q') q: string, @Query() query: any) {
    const filters = parseNLQ(q);
    const page = parseInt(query.page) || 1;
    const limit = Math.min(parseInt(query.limit) || 10, 50);
    const { where, orderBy } = buildPrismaQuery({ ...filters, ...query });
    const { profiles, total } = await this.profileService.getAll(
      where,
      orderBy,
      { page, limit },
    );
    return {
      profiles: profiles.map(formatProfileResponse),
      meta: { total, page, limit },
    };
  }

  @Post()
  @Roles(Role.ADMIN, Role.ANALYST)
  async create(@Body('name') name: string) {
    const result = await this.profileService.createProfile(name);
    return {
      status: 'success',
      message: result.isNew ? 'Profile Created' : 'Profile Already Exists',
      result: formatProfileResponse(result.data),
    };
  }

  @Post('upload')
  @Roles(Role.ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(
            null,
            `${file.fieldname}-${uniqueSuffix}${extname(file.originalname)}`,
          );
        },
      }),
    }),
  )
  async uploadCsv(@UploadedFile() file: Express.Multer.File) {
    return this.profileService.ingestCsv(file.path);
  }

  @Roles(Role.ADMIN, Role.ANALYST)
  @Get('export')
  async exportProfiles(@Query() query: any, @Res() res: Response) {
    const { where, orderBy } = buildPrismaQuery(query);

    const fields = [
      'id',
      'name',
      'gender',
      'gender_probability',
      'age',
      'age_group',
      'country_id',
      'country_name',
      'country_probability',
      'created_at',
    ];

    if (query.format === 'csv') {
      const filename = `profiles_${Date.now()}.csv`;

      // 🔥 Ensure stable ordering for cursor pagination
      const stableOrderBy = Array.isArray(orderBy)
        ? [...orderBy, { id: 'asc' }]
        : [orderBy, { id: 'asc' }];

      return streamCsv(res, filename, fields, async (cursor?: string) => {
        const batch = await this.profileService.getPrisma().profile.findMany({
          where,
          orderBy: stableOrderBy,
          take: 1000,
          ...(cursor && {
            skip: 1,
            cursor: { id: cursor },
          }),
        });

        return batch.map(formatProfileResponse);
      });
    }

    // fallback JSON
    const { profiles, total } = await this.profileService.getAll(
      where,
      orderBy,
    );

    return {
      profiles: profiles.map(formatProfileResponse),
      meta: { total },
    };
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async remove(@Param('id') id: string) {
    await this.profileService.delete(id);
    return { status: 'success', message: 'Profile deleted' };
  }

  @Get(':id')
  @Cacheable({ prefix: 'profiles', ttl: 300000 })
  @Roles(Role.ADMIN, Role.ANALYST)
  async getProfile(@Param('id') id: string) {
    const result = await this.profileService.getProfile(id);
    return { status: 'success', message: 'Profile Retrieved', result };
  }
}
