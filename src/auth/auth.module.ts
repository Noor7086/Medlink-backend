import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { DoctorRegisterGuard } from './doctor-register.guard';
import { JwtStrategy } from './jwt.strategy';
import { PatientRegisterGuard } from './patient-register.guard';
import { PrismaService } from 'prisma/prisma.service';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'medlink-dev-secret',
      signOptions: { expiresIn: '7d' },
    }),
  ],
  providers: [
    AuthService,
    JwtStrategy,
    PatientRegisterGuard,
    DoctorRegisterGuard,
    RolesGuard,
    PrismaService,
  ],
  controllers: [AuthController],
  exports: [AuthService, JwtModule, RolesGuard],
})
export class AuthModule {}
