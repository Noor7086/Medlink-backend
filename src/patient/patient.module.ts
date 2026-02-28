import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PatientController } from './patient.controller';
import { PatientService } from './patient.service';
import { PrismaService } from 'prisma/prisma.service';

@Module({
  imports: [AuthModule],
  controllers: [PatientController],
  providers: [PatientService, PrismaService],
  exports: [PatientService],
})
export class PatientModule {}
