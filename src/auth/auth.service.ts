import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes, createHash } from 'crypto';
import { RedisService } from '../redis/redis.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import axios from 'axios';
import { env } from '../config/env';

@Injectable()
export class AuthService {
  constructor(
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // 1. Generate PKCE Pair
  generatePKCE() {
    const verifier = randomBytes(32)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');

    const challenge = createHash('sha256')
      .update(verifier)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');

    return { verifier, challenge };
  }

  // 2. Exchange Code for Token (The Stage 4B way)
  async exchangeCode(code: string, verifier: string) {
    try {
      const response = await axios.post(
        'https://github.com/login/oauth/access_token',
        {
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code,
          code_verifier: verifier, // CRITICAL: This must match the challenge sent in Step 1
        },
        { headers: { Accept: 'application/json' } },
      );

      if (response.data.error) {
        throw new UnauthorizedException(response.data.error_description);
      }

      return response.data; // contains access_token
    } catch (error) {
      throw new UnauthorizedException('GitHub Exchange Failed');
    }
  }

  // Add these methods to your existing AuthService
  async validateUser(githubProfile: any) {
    // Upsert ensures we don't get duplicate errors if they login twice
    return await this.prisma.user.upsert({
      where: { githubId: githubProfile.id.toString() },
      update: { lastLoginAt: new Date() },
      create: {
        githubId: githubProfile.id.toString(),
        username: githubProfile.login,
        email: githubProfile.email,
        avatarUrl: githubProfile.avatar_url,
        role: 'ANALYST',
      },
    });
  }

  async generateTokens(user: any) {
    const payload = { sub: user.id, email: user.email, role: user.role };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: '10m',
      secret: env.JWT_ACCESS_SECRET,
    });

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id },
      {
        expiresIn: '15m',
        secret: env.JWT_REFRESH_SECRET,
      },
    );

    const redisKey = `user:${user.id}:refresh_tokens`; // Singular key name

    await this.redis.sadd(redisKey, refreshToken);

    return { accessToken, refreshToken, user };
  }

  async refreshRotation(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: env.JWT_REFRESH_SECRET,
      });
      const userId = payload.sub;
      const redisKey = `user:${userId}:refresh_tokens`;
      const wasRemoved = await this.redis.srem(redisKey, token);

      if (wasRemoved === 0) {
        await this.redis.del(redisKey);
        throw new UnauthorizedException(
          'Token reuse detected. All sessions invalidated.',
        );
      }

      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new UnauthorizedException();

      return this.generateTokens(user);
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        throw new UnauthorizedException(
          'Refresh session expired. Please login again.',
        );
      }

      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(userId: string, refreshToken: string) {
    const redisKey = `user:${userId}:refresh_tokens`;
    await this.redis.srem(redisKey, refreshToken);
    await this.prisma.refreshToken.deleteMany({
      where: {
        token: refreshToken,
      },
    });
  }

  async logoutAll(userId: string) {
    const redisKey = `user:${userId}:refresh_tokens`;
    await this.redis.del(redisKey);
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
  }
}
