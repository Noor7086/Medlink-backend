import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from 'prisma/prisma.service';
import {
  DoctorAvailabilitySlot,
  DoctorRegisterBody,
} from './dto/doctor-register.dto';
import { LoginDto } from './dto/login.dto';
import { PatientRegisterBody } from './dto/patient-register.dto';
import { RegisterDto, ROLES } from './dto/register.dto';
import { DOCTOR_REGISTER_PURPOSE } from './doctor-register.guard';
import { PATIENT_REGISTER_PURPOSE } from './patient-register.guard';

const SALT_ROUNDS = 10;
const OTP_EXPIRY_MINUTES = 10;
const OTP_LENGTH = 6;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  private toSafeUser(user: User) {
    return {
      id: user.id,
      role: user.role,
      fullName: user.fullName,
      email: user.email ?? undefined,
      phone: user.phone ?? undefined,
      isActive: user.isActive,
      isVerified: user.isVerified,
      profilePhotoUrl: user.profilePhotoUrl ?? undefined,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async register(dto: RegisterDto) {
    const { role, fullName, email, phone, password } = dto;

    if (!ROLES.includes(role as (typeof ROLES)[number])) {
      throw new BadRequestException(
        `role must be one of: ${ROLES.join(', ')}`,
      );
    }
    if (!fullName?.trim()) {
      throw new BadRequestException('fullName is required');
    }
    if (!email?.trim() && !phone?.trim()) {
      throw new BadRequestException('At least one of email or phone is required');
    }
    if (!password || password.length < 6) {
      throw new BadRequestException('password must be at least 6 characters');
    }

    if (email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: email.trim() },
      });
      if (existing) {
        throw new ConflictException('Email already registered');
      }
    }
    if (phone) {
      const existing = await this.prisma.user.findUnique({
        where: { phone: phone.trim() },
      });
      if (existing) {
        throw new ConflictException('Phone already registered');
      }
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const prismaRole = role as UserRole;

    const user = await this.prisma.user.create({
      data: {
        role: prismaRole,
        fullName: fullName.trim(),
        email: email?.trim() ?? null,
        phone: phone?.trim() ?? null,
        passwordHash,
        isActive: true,
        isVerified: false,
      },
    });

    if (prismaRole === 'PATIENT') {
      await this.prisma.patientProfile.create({
        data: { userId: user.id },
      });
    } else if (prismaRole === 'DOCTOR') {
      await this.prisma.doctorProfile.create({
        data: { userId: user.id },
      });
    } else if (prismaRole === 'DRIVER') {
      await this.prisma.driverProfile.create({
        data: { userId: user.id },
      });
    }
    // ADMIN has no profile model

    const access_token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });

    return {
      user: this.toSafeUser(user),
      access_token,
    };
  }

  async login(dto: LoginDto) {
    const { email, phone, password } = dto;

    if (!email?.trim() && !phone?.trim()) {
      throw new BadRequestException('At least one of email or phone is required');
    }
    if (!password) {
      throw new BadRequestException('password is required');
    }

    const user = await this.prisma.user.findFirst({
      where: email?.trim()
        ? { email: email.trim() }
        : { phone: phone!.trim() },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }
    if (!user.passwordHash) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      throw new UnauthorizedException('Invalid email/phone or password');
    }
    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    const access_token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });

    return {
      user: this.toSafeUser(user),
      access_token,
    };
  }

  async validateUser(payload: { sub: number }) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || !user.isActive) return null;
    return this.toSafeUser(user);
  }

  /**
   * Returns current user profile based on JWT user id.
   * Includes role-specific profile (patientProfile or doctorProfile).
   */
  async getProfileByUserId(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        patientProfile: true,
        doctorProfile: true,
        addresses: { where: { isDefault: true }, take: 1 },
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found');
    }
    const safeUser = this.toSafeUser(user);
    const profile =
      user.role === 'PATIENT'
        ? user.patientProfile
          ? {
              role: 'PATIENT' as const,
              gender: user.patientProfile.gender,
              dob: user.patientProfile.dob,
              bloodGroup: user.patientProfile.bloodGroup,
              heightCm: user.patientProfile.heightCm,
              weightKg: user.patientProfile.weightKg,
              notes: user.patientProfile.notes,
              defaultAddress: user.addresses?.[0]
                ? {
                    id: user.addresses[0].id,
                    address1: user.addresses[0].address1,
                    city: user.addresses[0].city,
                    label: user.addresses[0].label,
                  }
                : null,
            }
          : null
        : user.role === 'DOCTOR'
          ? user.doctorProfile
            ? {
                role: 'DOCTOR' as const,
                licenseNo: user.doctorProfile.licenseNo,
                licenseDocumentUrl: user.doctorProfile.licenseDocumentUrl,
                yearsExperience: user.doctorProfile.yearsExperience,
                consultationFee: user.doctorProfile.consultationFee,
                bio: user.doctorProfile.bio,
                clinicName: user.doctorProfile.clinicName,
                isApproved: user.doctorProfile.isApproved,
              }
            : null
          : null;
    return { user: safeUser, profile };
  }

  private generateOtp(): string {
    const min = 10 ** (OTP_LENGTH - 1);
    const max = 10 ** OTP_LENGTH - 1;
    return String(Math.floor(min + Math.random() * (max - min + 1)));
  }

  async sendOtpForPatientRegister(phone: string) {
    const normalized = phone?.trim();
    if (!normalized) {
      throw new BadRequestException('Phone number is required');
    }
    const existingUser = await this.prisma.user.findUnique({
      where: { phone: normalized },
    });
    if (existingUser) {
      throw new ConflictException('This phone number is already registered');
    }
    const otp = this.generateOtp();
    const codeHash = await bcrypt.hash(otp, SALT_ROUNDS);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    await this.prisma.authOtp.deleteMany({
      where: { destination: normalized, purpose: 'REGISTER' },
    });
    await this.prisma.authOtp.create({
      data: {
        destination: normalized,
        codeHash,
        purpose: 'REGISTER',
        expiresAt,
      },
    });
    // TODO: send OTP via SMS gateway; in dev we return it for Postman
    const isDev = process.env.NODE_ENV !== 'production';
    return {
      success: true,
      message: 'OTP sent to your phone',
      ...(isDev && { otp }),
    };
  }

  async verifyOtpForPatientRegister(phone: string, otp: string) {
    const normalized = phone?.trim();
    const code = otp?.trim();
    if (!normalized || !code) {
      throw new BadRequestException('Phone and OTP are required');
    }
    const record = await this.prisma.authOtp.findFirst({
      where: {
        destination: normalized,
        purpose: 'REGISTER',
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) {
      throw new UnauthorizedException('Invalid or expired OTP. Request a new one.');
    }
    const valid = await bcrypt.compare(code, record.codeHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid OTP');
    }
    await this.prisma.authOtp.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    const registerToken = this.jwtService.sign(
      { purpose: PATIENT_REGISTER_PURPOSE, phone: normalized },
      { expiresIn: '10m' },
    );
    return {
      success: true,
      message: 'OTP verified. Complete registration within 10 minutes.',
      register_token: registerToken,
      expiresIn: '10m',
    };
  }

  async registerPatientAfterOtp(
    verifiedPhone: string,
    body: PatientRegisterBody,
    profilePhotoUrl: string | null,
  ) {
    const phoneInBody = body.phone?.trim();
    if (phoneInBody !== verifiedPhone) {
      throw new BadRequestException(
        'Phone number must match the number that was verified with OTP',
      );
    }
    return this.registerPatient(body, profilePhotoUrl);
  }

  async registerPatient(
    body: PatientRegisterBody,
    profilePhotoUrl: string | null,
  ) {
    const {
      fullName,
      email,
      phone,
      password,
      gender,
      dob,
      weight,
      bloodGroup,
      emergencyFullName,
      emergencyContactNumber,
    } = body;

    if (!fullName?.trim()) {
      throw new BadRequestException('fullName is required');
    }
    if (!email?.trim() && !phone?.trim()) {
      throw new BadRequestException(
        'At least one of email or phone is required',
      );
    }
    if (!password || password.length < 6) {
      throw new BadRequestException('password must be at least 6 characters');
    }
    if (!emergencyFullName?.trim()) {
      throw new BadRequestException('emergencyFullName is required');
    }
    if (!emergencyContactNumber?.trim()) {
      throw new BadRequestException('emergencyContactNumber is required');
    }

    if (email) {
      const existing = await this.prisma.user.findUnique({
        where: { email: email.trim() },
      });
      if (existing) {
        throw new ConflictException('Email already registered');
      }
    }
    if (phone) {
      const existing = await this.prisma.user.findUnique({
        where: { phone: phone.trim() },
      });
      if (existing) {
        throw new ConflictException('Phone already registered');
      }
    }

    let dobDate: Date | null = null;
    if (dob?.trim()) {
      dobDate = new Date(dob.trim());
      if (Number.isNaN(dobDate.getTime())) {
        throw new BadRequestException('Invalid date of birth');
      }
    }

    let weightKg: number | null = null;
    if (weight !== undefined && weight !== null && weight !== '') {
      weightKg = Number(weight);
      if (Number.isNaN(weightKg) || weightKg < 0) {
        throw new BadRequestException('Invalid weight');
      }
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        role: 'PATIENT',
        fullName: fullName.trim(),
        email: email?.trim() ?? null,
        phone: phone?.trim() ?? null,
        passwordHash,
        isActive: true,
        isVerified: false,
        profilePhotoUrl,
      },
    });

    await this.prisma.patientProfile.create({
      data: {
        userId: user.id,
        gender: gender?.trim() || null,
        dob: dobDate,
        bloodGroup: bloodGroup?.trim() || null,
        weightKg: weightKg != null ? weightKg : undefined,
      },
    });

    await this.prisma.emergencyContact.create({
      data: {
        patientId: user.id,
        fullName: emergencyFullName.trim(),
        phone: emergencyContactNumber.trim(),
        isPrimary: true,
      },
    });

    const access_token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });

    return {
      user: this.toSafeUser({ ...user, profilePhotoUrl: user.profilePhotoUrl }),
      access_token,
    };
  }

  async sendOtpForDoctorRegister(phone: string) {
    const normalized = phone?.trim();
    if (!normalized) {
      throw new BadRequestException('Phone number is required');
    }
    const existingUser = await this.prisma.user.findUnique({
      where: { phone: normalized },
    });
    if (existingUser) {
      throw new ConflictException('This phone number is already registered');
    }
    const otp = this.generateOtp();
    const codeHash = await bcrypt.hash(otp, SALT_ROUNDS);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    await this.prisma.authOtp.deleteMany({
      where: { destination: normalized, purpose: 'DOCTOR_REGISTER' },
    });
    await this.prisma.authOtp.create({
      data: {
        destination: normalized,
        codeHash,
        purpose: 'DOCTOR_REGISTER',
        expiresAt,
      },
    });
    const isDev = process.env.NODE_ENV !== 'production';
    return {
      success: true,
      message: 'OTP sent to your phone',
      ...(isDev && { otp }),
    };
  }

  async verifyOtpForDoctorRegister(phone: string, otp: string) {
    const normalized = phone?.trim();
    const code = otp?.trim();
    if (!normalized || !code) {
      throw new BadRequestException('Phone and OTP are required');
    }
    const record = await this.prisma.authOtp.findFirst({
      where: {
        destination: normalized,
        purpose: 'DOCTOR_REGISTER',
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) {
      throw new UnauthorizedException(
        'Invalid or expired OTP. Request a new one.',
      );
    }
    const valid = await bcrypt.compare(code, record.codeHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid OTP');
    }
    await this.prisma.authOtp.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
    const registerToken = this.jwtService.sign(
      { purpose: DOCTOR_REGISTER_PURPOSE, phone: normalized },
      { expiresIn: '10m' },
    );
    return {
      success: true,
      message: 'OTP verified. Complete registration within 10 minutes.',
      register_token: registerToken,
      expiresIn: '10m',
    };
  }

  async registerDoctorAfterOtp(
    verifiedPhone: string,
    body: DoctorRegisterBody,
    profilePhotoUrl: string | null,
    licenseDocumentUrl: string | null,
  ) {
    if (body.phone?.trim() !== verifiedPhone) {
      throw new BadRequestException(
        'Phone number must match the number that was verified with OTP',
      );
    }
    return this.registerDoctor(body, profilePhotoUrl, licenseDocumentUrl);
  }

  async registerDoctor(
    body: DoctorRegisterBody,
    profilePhotoUrl: string | null,
    licenseDocumentUrl: string | null,
  ) {
    const {
      fullName,
      email,
      password,
      phone,
      bio,
      specialization,
      experienceInYears,
      clinicName,
      clinicAddress,
      perSessionRate,
      availability,
    } = body;

    if (!fullName?.trim()) {
      throw new BadRequestException('fullName is required');
    }
    if (!phone?.trim()) {
      throw new BadRequestException('phone is required');
    }
    if (!password || password.length < 6) {
      throw new BadRequestException('password must be at least 6 characters');
    }

    if (email?.trim()) {
      const existing = await this.prisma.user.findUnique({
        where: { email: email.trim() },
      });
      if (existing) {
        throw new ConflictException('Email already registered');
      }
    }
    const existingPhone = await this.prisma.user.findUnique({
      where: { phone: phone.trim() },
    });
    if (existingPhone) {
      throw new ConflictException('Phone already registered');
    }

    let consultationFee = 0;
    if (perSessionRate !== undefined && perSessionRate !== null && perSessionRate !== '') {
      consultationFee = Number(perSessionRate);
      if (Number.isNaN(consultationFee) || consultationFee < 0) {
        throw new BadRequestException('Invalid per session rate');
      }
    }

    let yearsExp: number | null = null;
    if (
      experienceInYears !== undefined &&
      experienceInYears !== null &&
      experienceInYears !== ''
    ) {
      yearsExp = Number(experienceInYears);
      if (Number.isNaN(yearsExp) || yearsExp < 0) {
        throw new BadRequestException('Invalid experience in years');
      }
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        role: 'DOCTOR',
        fullName: fullName.trim(),
        email: email?.trim() ?? null,
        phone: phone.trim(),
        passwordHash,
        isActive: true,
        isVerified: false,
        profilePhotoUrl,
      },
    });

    await this.prisma.doctorProfile.create({
      data: {
        userId: user.id,
        bio: bio?.trim() || null,
        yearsExperience: yearsExp,
        consultationFee,
        clinicName: clinicName?.trim() || null,
        licenseDocumentUrl,
      },
    });

    if (clinicAddress?.trim()) {
      await this.prisma.userAddress.create({
        data: {
          userId: user.id,
          label: 'clinic',
          address1: clinicAddress.trim(),
        },
      });
    }

    if (specialization?.trim()) {
      const names = specialization
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const name of names) {
        const specialty = await this.prisma.specialty.upsert({
          where: { name },
          create: { name },
          update: {},
        });
        await this.prisma.doctorSpecialty.create({
          data: {
            doctorId: user.id,
            specialtyId: specialty.id,
          },
        });
      }
    }

    if (availability?.trim()) {
      let slots: DoctorAvailabilitySlot[];
      try {
        slots = JSON.parse(availability) as DoctorAvailabilitySlot[];
      } catch {
        throw new BadRequestException(
          'Invalid availability JSON. Use array of { dayOfWeek, startTime, endTime }',
        );
      }
      if (Array.isArray(slots) && slots.length > 0) {
        for (const slot of slots) {
          const d = slot.dayOfWeek;
          const start =
            typeof slot.startTime === 'string'
              ? new Date(`1970-01-01T${slot.startTime}:00`)
              : new Date(0);
          const end =
            typeof slot.endTime === 'string'
              ? new Date(`1970-01-01T${slot.endTime}:00`)
              : new Date(0);
          if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
            continue;
          }
          await this.prisma.doctorAvailability.create({
            data: {
              doctorId: user.id,
              dayOfWeek: d,
              startTime: start,
              endTime: end,
              isActive: true,
            },
          });
        }
      }
    }

    const access_token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });

    return {
      user: this.toSafeUser({ ...user, profilePhotoUrl: user.profilePhotoUrl }),
      access_token,
    };
  }
}
