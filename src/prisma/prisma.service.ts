import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { env } from '../config/env';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    // Setup the adapter logic exactly as you had it
    const connectionString = `${env.DATABASE_URL}`;
    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    // Pass the adapter to the super (PrismaClient) constructor
    super({ adapter });
  }

  async onModuleInit() {
    // This ensures the connection is established on startup
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
