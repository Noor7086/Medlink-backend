import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { DoctorService } from './doctor.service';
import { DoctorCancelAppointmentDto } from './dto/cancel-appointment.dto';

@Controller('doctor')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('DOCTOR')
export class DoctorController {
  constructor(private readonly doctorService: DoctorService) {}

  @Get('earnings/by-month')
  getEarningsByMonth(
    @Request() req: { user: { id: number } },
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    const y = parseInt(year, 10);
    const m = parseInt(month, 10);
    if (Number.isNaN(y) || Number.isNaN(m) || m < 1 || m > 12) {
      throw new BadRequestException('Valid year and month (1-12) required');
    }
    return this.doctorService.getEarningsByMonth(req.user.id, y, m);
  }

  @Get('appointments/upcoming')
  getUpcomingAppointments(@Request() req: { user: { id: number } }) {
    return this.doctorService.getUpcomingAppointments(req.user.id);
  }

  @Get('appointments/past')
  getPastAppointments(@Request() req: { user: { id: number } }) {
    return this.doctorService.getPastAppointments(req.user.id);
  }

  @Get('appointments/cancelled')
  getCancelledAppointments(@Request() req: { user: { id: number } }) {
    return this.doctorService.getCancelledAppointments(req.user.id);
  }

  @Get('patients')
  getMyPatients(@Request() req: { user: { id: number } }) {
    return this.doctorService.getMyPatients(req.user.id);
  }

  @Get('balance')
  getTotalBalance(@Request() req: { user: { id: number } }) {
    return this.doctorService.getTotalBalance(req.user.id);
  }

  @Patch('appointments/:id/approve')
  approveAppointment(
    @Request() req: { user: { id: number } },
    @Param('id') appointmentId: string,
  ) {
    const id = parseInt(appointmentId, 10);
    if (Number.isNaN(id)) {
      throw new BadRequestException('Invalid appointment id');
    }
    return this.doctorService.approveAppointment(req.user.id, id);
  }

  @Patch('appointments/:id/cancel')
  cancelAppointment(
    @Request() req: { user: { id: number } },
    @Param('id') appointmentId: string,
    @Body() dto: DoctorCancelAppointmentDto,
  ) {
    const id = parseInt(appointmentId, 10);
    if (Number.isNaN(id)) {
      throw new BadRequestException('Invalid appointment id');
    }
    return this.doctorService.cancelAppointment(req.user.id, id, dto);
  }
}
