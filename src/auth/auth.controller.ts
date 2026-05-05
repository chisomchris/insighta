import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Res,
  Redirect,
  UnauthorizedException,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RedisService } from '../redis/redis.service';
import crypto from 'crypto';
import axios from 'axios';
import { env } from '../config/env';
import { AuthGuard } from './guards/auth.guard';
import { Throttle } from '@nestjs/throttler';

@Controller('auth')
@Throttle({ default: { limit: 10, ttl: 1 * 60 * 1000 } })
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly redis: RedisService,
  ) {}

  @Get('github')
  @Redirect()
  async login(@Res() res: Response) {
    const { verifier, challenge } = this.authService.generatePKCE();
    const state = crypto.randomBytes(16).toString('hex');

    // Store verifier in Redis against the state for 10 minutes
    await this.redis.set(`pkce:${state}`, verifier, 600);

    const url =
      `https://github.com/login/oauth/authorize?` +
      `client_id=${env.GITHUB_CLIENT_ID}&` +
      `state=${state}&` +
      `code_challenge=${challenge}&` +
      `code_challenge_method=S256&` +
      `scope=user:email`;
    return res.redirect(url);
  }

  @Post('github/callback')
  async cliCodeExchange(@Body() body: { code_verifier: string; code: string }) {
    const { code, code_verifier } = body;
    if (
      !code ||
      typeof code !== 'string' ||
      !code_verifier ||
      typeof code_verifier !== 'string'
    ) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const tokenData = await this.authService.exchangeCode(code, code_verifier);
    const githubAccessToken = tokenData.access_token;
    const { data: githubProfile } = await axios.get(
      'https://api.github.com/user',
      {
        headers: { Authorization: `Bearer ${githubAccessToken}` },
      },
    );
    const user = await this.authService.validateUser(githubProfile);
    const authPayload = await this.authService.generateTokens(user);

    return {
      status: 'success',
      ...authPayload,
    };
  }

  @Get('github/callback')
  async codeExchange(@Query() query: { code: string; state: string }) {
    const verifier = await this.redis.get(`pkce:${query.state}`);
    if (!verifier) {
      throw new UnauthorizedException('Invalid or expired session');
    }
    const tokenData = await this.authService.exchangeCode(query.code, verifier);
    const githubAccessToken = tokenData.access_token;
    const { data: githubProfile } = await axios.get(
      'https://api.github.com/user',
      {
        headers: { Authorization: `Bearer ${githubAccessToken}` },
      },
    );
    const user = await this.authService.validateUser(githubProfile);
    const authPayload = await this.authService.generateTokens(user);
    await this.redis.del(`pkce:${query.state}`);
    return {
      status: 'success',
      ...authPayload,
    };
  }

  @Post('refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const oldToken = req.cookies?.refresh_token || req.body.refresh_token;
    if (!oldToken) throw new UnauthorizedException();
    const { accessToken, refreshToken, user } =
      await this.authService.refreshRotation(oldToken);
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 10 * 60 * 1000, // 10m
    });
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000, // 15m
    });
    return {
      message: 'Tokens rotated successfully',
      result: { accessToken, refreshToken, user },
    };
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  async logout(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
    @Body('refresh_token') bodyToken?: string,
  ) {
    const userId = req.user.sub;
    const token = req.cookies?.refresh_token || bodyToken;

    if (token) {
      await this.authService.logout(userId, token);
    }

    // Clear browser cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');

    return { message: 'Logged out successfully' };
  }

  @Post('logout-all')
  async logoutAll(@Req() req: any, @Res({ passthrough: true }) res: Response) {
    const userId = req.user.sub;

    await this.authService.logoutAll(userId);

    // Clear browser cookies
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');

    return { message: 'All sessions invalidated successfully' };
  }

  // auth.controller.ts
  @Get('csrf-token')
  getCsrfToken(@Req() req: any) {
    return { token: req.csrfToken() };
  }
}
