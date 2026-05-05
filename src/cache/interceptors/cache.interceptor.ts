import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, of, from } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import Redis from 'ioredis';
import {
  CACHEABLE_KEY,
  CacheableOptions,
} from '../../common/decorators/cacheable.decorator';
import { parseNLQ } from '../../utils/queryParser';
import { buildPrismaQuery, normalizeQuery } from '../../utils/queryBuilder';
import stringify from 'fast-json-stable-stringify';

@Injectable()
export class CustomCacheInterceptor implements NestInterceptor {
  constructor(
    private reflector: Reflector,
    private readonly redis: Redis,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const options = this.reflector.get<CacheableOptions>(
      CACHEABLE_KEY,
      context.getHandler(),
    );

    if (!options) return next.handle();

    const req = context.switchToHttp().getRequest();
    const {
      q,
      page: pageQuery,
      limit: limitQuery,
      ...manualFilters
    } = req.query;

    // 1. Unify Filters
    const nlqFilters = q ? parseNLQ(q) : {};
    const mergedFilters = { ...nlqFilters, ...manualFilters };

    // 2. Build and Normalize Query
    const { where, orderBy } = buildPrismaQuery(mergedFilters);
    const page = parseInt(pageQuery) || 1;
    const limit = Math.min(parseInt(limitQuery) || 10, 50);

    const cacheKey = normalizeQuery({
      where,
      orderBy,
      page,
      limit,
    });

    const key = `${options.prefix}:${cacheKey}`;
    const cached = await this.redis.get(key);

    if (cached) {
      return of(JSON.parse(cached));
    }
    return next.handle().pipe(
      switchMap((response) => {
        if (!response) return of(response);

        return from(
          (async () => {
            try {
              const dataString = stringify(response);
              const ttl = options.ttl ?? 300000;
              if (this.redis.status !== 'ready') {
                console.warn(
                  '[CustomCacheInterceptor] Redis not ready, skipping cache set',
                );
                return response;
              }

              await this.redis.set(key, dataString, 'PX', ttl);
              await this.redis.sadd(`${options.prefix}:keys`, key);
            } catch (error) {
              console.error(
                '[CustomCacheInterceptor] Error setting cache:',
                error,
              );
            }

            return response;
          })(),
        );
      }),
    );
  }
}
