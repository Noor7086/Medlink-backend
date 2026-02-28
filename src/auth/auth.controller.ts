import {
  Body,
  Controller,
  Get,
  Post,
  Request,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { AuthService } from './auth.service';
import { DoctorRegisterBody } from './dto/doctor-register.dto';
import { PatientRegisterBody } from './dto/patient-register.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { DoctorRegisterGuard } from './doctor-register.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PatientRegisterGuard } from './patient-register.guard';
import { multerDoctorFilesConfig, multerPatientProfileConfig } from './multer.config';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('patient/send-otp')
  async patientSendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtpForPatientRegister(dto.phone);
  }

  @Post('patient/verify-otp')
  async patientVerifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtpForPatientRegister(dto.phone, dto.otp);
  }

  @Post('patient/register')
  @UseGuards(PatientRegisterGuard)
  @UseInterceptors(FileInterceptor('profilePic', multerPatientProfileConfig))
  async patientRegister(
    @Request() req: { user: { phone: string } },
    @Body() body: PatientRegisterBody,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const profilePhotoUrl = file ? `/uploads/${file.filename}` : null;
    return this.authService.registerPatientAfterOtp(
      req.user.phone,
      body,
      profilePhotoUrl,
    );
  }

  @Post('doctor/send-otp')
  async doctorSendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtpForDoctorRegister(dto.phone);
  }

  @Post('doctor/verify-otp')
  async doctorVerifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtpForDoctorRegister(dto.phone, dto.otp);
  }

  @Post('doctor/register')
  @UseGuards(DoctorRegisterGuard)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'profilePic', maxCount: 1 },
        { name: 'medicalLicenseDocument', maxCount: 1 },
      ],
      multerDoctorFilesConfig,
    ),
  )
  async doctorRegister(
    @Request() req: { user: { phone: string } },
    @Body() body: DoctorRegisterBody,
    @UploadedFiles()
    files?: { profilePic?: Express.Multer.File[]; medicalLicenseDocument?: Express.Multer.File[] },
  ) {
    const profilePhotoUrl =
      files?.profilePic?.[0] ? `/uploads/${files.profilePic[0].filename}` : null;
    const licenseDocumentUrl =
      files?.medicalLicenseDocument?.[0]
        ? `/uploads/${files.medicalLicenseDocument[0].filename}`
        : null;
    return this.authService.registerDoctorAfterOtp(
      req.user.phone,
      body,
      profilePhotoUrl,
      licenseDocumentUrl,
    );
  }

  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async profile(@Request() req: { user: { id: number } }) {
    return this.authService.getProfileByUserId(req.user.id);
  }
}
