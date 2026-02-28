import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';

export const PATIENT_REGISTER_PURPOSE = 'patient_register';

@Injectable()
export class PatientRegisterGuard implements CanActivate {
  constructor(private jwtService: JwtService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const auth = request.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Register token required. Complete OTP verify step first.',
      );
    }
    const token = auth.slice(7);
    try {
      const payload = this.jwtService.verify<{
        purpose?: string;
        phone?: string;
      }>(token);
      if (payload.purpose !== PATIENT_REGISTER_PURPOSE || !payload.phone) {
        throw new UnauthorizedException('Invalid register token.');
      }
      (request as Request & { user: { phone: string } }).user = {
        phone: payload.phone,
      };
      return true;
    } catch {
      throw new UnauthorizedException(
        'Register token invalid or expired. Verify OTP again.',
      );
    }
  }
}
