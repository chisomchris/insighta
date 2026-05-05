// src/common/guards/api-version.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  BadRequestException,
} from '@nestjs/common';
// import { SUPPORTED_VERSIONS } from '../constants';
const SUPPORTED_VERSIONS = [1];

@Injectable()
export class ApiVersionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const versionHeader = request.headers['x-api-version'];

    // 1. Check if header exists
    if (!versionHeader) {
      throw new BadRequestException(
        'API version header (x-api-version) is required',
      );
    }

    // 2. Validate version against supported list
    const version = parseInt(versionHeader, 10);
    if (!SUPPORTED_VERSIONS.includes(version)) {
      throw new BadRequestException(
        `API version ${versionHeader} is not supported`,
      );
    }

    return true;
  }
}
