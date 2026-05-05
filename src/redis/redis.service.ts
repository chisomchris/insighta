import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client!: Redis;

  onModuleInit() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: 6379,
      // Ensure the connection doesn't block the event loop
      lazyConnect: true,
    });
    this.client.on('error', (err) => {
      console.error('Redis Connection Error:', err.message);
    });
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  async get(key: string): Promise<string | null> {
    return await this.client.get(key);
  }

  async sadd(key: string, value: string): Promise<number> {
    return await this.client.sadd(key, value);
  }

  async srem(key: string, value: string): Promise<number> {
    return await this.client.srem(key, value);
  }

  async expire(key: string, seconds: number): Promise<number> {
    return await this.client.expire(key, seconds);
  }

  async del(key: string): Promise<number> {
    return await this.client.del(key);
  }

  async smembers(key: string): Promise<string[]> {
    return await this.client.smembers(key);
  }

  // Existing helper for general caching
  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }
}
