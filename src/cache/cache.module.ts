import { Module, Global } from '@nestjs/common';
import { CacheModule as NestCacheModule } from '@nestjs/cache-manager';
import { CacheService } from './cache.service';
import { redisStore } from 'cache-manager-redis-yet';
import Redis from 'ioredis';
import { env } from '../config/env';

@Global() 
@Module({
  imports: [
    NestCacheModule.registerAsync({
      useFactory: async () => ({
        store: await redisStore({
          socket: { host: env.REDIS_HOST, port: env.REDIS_PORT },
          ttl: 300000,
        }),
      }),
    }),
  ],
  providers: [
    CacheService,
    {
      provide: Redis,
      useFactory: () =>
        new Redis({
          host: env.REDIS_HOST,
          port: env.REDIS_PORT,
        }),
    },
  ],
  exports: [CacheService, Redis, NestCacheModule],
})
export class CacheModule {}
