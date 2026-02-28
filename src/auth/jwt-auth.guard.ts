import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: unknown, user: any, info: any, context: ExecutionContext) {
    if (err || !user) {
      // info.message usually contains JWT library error (e.g. jwt malformed, expired)
      const message =
        (info && (info.message || info.toString())) ||
        'Authorization token is missing or invalid';
      throw new UnauthorizedException(message);
    }
    return user;
  }
}