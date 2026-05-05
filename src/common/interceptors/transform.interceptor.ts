import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map } from 'rxjs/operators';
import { PAGINATED_KEY } from '../decorators/paginated.decorator';

@Injectable()
export class TransformInterceptor implements NestInterceptor {
  constructor(private reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const isPaginated = this.reflector.get<boolean>(
      PAGINATED_KEY,
      context.getHandler(),
    );
    const req = context.switchToHttp().getRequest();

    return next.handle().pipe(
      map((data) => {
        if (isPaginated && data.meta) {
          const { page, limit, total } = data.meta;
          const total_pages = Math.ceil(total / limit);

          const buildUrl = (p: number) => {
            const url = new URL(
              `${req.protocol}://${req.get('host')}${req.baseUrl}${req.path}`,
            );
            const params = {
              ...req.query,
              page: p.toString(),
              limit: limit.toString(),
            };
            Object.keys(params).forEach((key) =>
              url.searchParams.append(key, params[key]),
            );
            return url.pathname + url.search;
          };

          return {
            status: 'success',
            page,
            limit,
            total,
            total_pages,
            links: {
              self: buildUrl(page),
              next: page < total_pages ? buildUrl(page + 1) : null,
              prev: page > 1 ? buildUrl(page - 1) : null,
            },
            data: data.profiles,
          };
        }

        return {
          status: 'success',
          ...(data.message && { message: data.message }),
          data: data.result || data,
        };
      }),
    );
  }
}
