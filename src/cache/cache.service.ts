import { Injectable } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class CacheService {
  constructor(private readonly redis: Redis) {}

  async clear(prefix: string) {
    const keys = await this.redis.smembers(`${prefix}:keys`);

    if (keys.length) {
      const chunkSize = 100;

      for (let i = 0; i < keys.length; i += chunkSize) {
        const chunk = keys.slice(i, i + chunkSize);
        await this.redis.del(...chunk);
      }
    }

    await this.redis.del(`${prefix}:keys`);
  }
}
