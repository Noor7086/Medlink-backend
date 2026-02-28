import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { multerPatientProfileConfig } from '../auth/multer.config';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BookAppointmentDto } from './dto/book-appointment.dto';
import { CancelAppointmentDto } from './dto/cancel-appointment.dto';
import { UpdatePatientProfileBody } from './dto/update-profile.dto';
import { PatientService } from './patient.service';

@Controller('patient')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PATIENT')
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Get('profile')
  getProfile(@Request() req: { user: { id: number } }) {
    return this.patientService.getProfile(req.user.id);
  }

  @Patch('profile')
  @UseInterceptors(FileInterceptor('profilePic', multerPatientProfileConfig))
  updateProfile(
    @Request() req: { user: { id: number } },
    @Body() body: UpdatePatientProfileBody,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const profilePhotoUrl = file ? `/uploads/${file.filename}` : undefined;
    return this.patientService.updateProfile(req.user.id, body, profilePhotoUrl);
  }

  @Get('doctors/categories')
  getDoctorCategories() {
    return this.patientService.getDoctorCategories();
  }

  @Get('doctors/available')
  getAvailableDoctors(@Query('specialtyId') specialtyId?: string) {
    return this.patientService.getAvailableDoctors(specialtyId || undefined);
  }

  @Get('health-articles')
  getHealthArticles() {
    return this.patientService.getHealthArticles();
  }

  @Post('appointments')
  bookAppointment(
    @Request() req: { user: { id: number } },
    @Body() dto: BookAppointmentDto,
  ) {
    return this.patientService.bookAppointment(req.user.id, dto);
  }

  @Get('appointments/upcoming')
  getUpcomingAppointments(@Request() req: { user: { id: number } }) {
    return this.patientService.getUpcomingAppointments(req.user.id);
  }

  @Get('appointments/past')
  getPastAppointments(@Request() req: { user: { id: number } }) {
    return this.patientService.getPastAppointments(req.user.id);
  }

  @Get('appointments/cancelled')
  getCancelledAppointments(@Request() req: { user: { id: number } }) {
    return this.patientService.getCancelledAppointments(req.user.id);
  }

  @Patch('appointments/:id/cancel')
  cancelAppointment(
    @Request() req: { user: { id: number } },
    @Param('id') appointmentId: string,
    @Body() dto: CancelAppointmentDto,
  ) {
    const id = parseInt(appointmentId, 10);
    if (Number.isNaN(id)) {
      throw new BadRequestException('Invalid appointment id');
    }
    return this.patientService.cancelAppointment(req.user.id, id, dto);
  }
}
