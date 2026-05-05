import { Module } from '@nestjs/common';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { CacheModule } from '../cache/cache.module';

@Module({
  imports: [CacheModule],
  controllers: [ProfilesController],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor,
    },
    ProfilesService,
  ],
})
export class ProfilesModule {}
