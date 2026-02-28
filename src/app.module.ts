import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { DoctorModule } from './doctor/doctor.module';
import { PatientModule } from './patient/patient.module';
import { PrismaService } from 'prisma/prisma.service';

@Module({
  imports: [AuthModule, PatientModule, DoctorModule, ChatModule],
  providers: [PrismaService],
})
export class AppModule {}
