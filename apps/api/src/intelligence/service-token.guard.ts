import { createHash, timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

export const SANGGA_SERVICE_TOKEN_HEADER = 'x-sangga-service-token';

interface HeaderRequest {
  headers: Record<string, string | string[] | undefined>;
}

function sha256Digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function verifyServiceTokenValue(
  providedHeader: string | string[] | undefined,
  environment: NodeJS.ProcessEnv = process.env,
): void {
  const configuredToken = environment.SANGGA_N8N_SERVICE_TOKEN?.trim() ?? '';
  if (!configuredToken) {
    throw new ServiceUnavailableException(
      'Machine integration token is not configured',
    );
  }

  if (typeof providedHeader !== 'string') {
    throw new UnauthorizedException('Valid machine service token is required');
  }

  const providedToken = providedHeader.trim();
  if (!providedToken) {
    throw new UnauthorizedException('Valid machine service token is required');
  }

  const expectedDigest = sha256Digest(configuredToken);
  const providedDigest = sha256Digest(providedToken);
  if (
    configuredToken.length !== providedToken.length ||
    !timingSafeEqual(expectedDigest, providedDigest)
  ) {
    throw new UnauthorizedException('Valid machine service token is required');
  }
}

@Injectable()
export class ServiceTokenGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<HeaderRequest>();
    verifyServiceTokenValue(request.headers[SANGGA_SERVICE_TOKEN_HEADER]);
    return true;
  }
}
