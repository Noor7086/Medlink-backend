import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { BookAppointmentDto } from './dto/book-appointment.dto';
import { CancelAppointmentDto } from './dto/cancel-appointment.dto';
import { UpdatePatientProfileBody } from './dto/update-profile.dto';

@Injectable()
export class PatientService {
  constructor(private prisma: PrismaService) {}

  async getProfile(patientId: number) {
    const user = await this.prisma.user.findFirst({
      where: { id: patientId, role: 'PATIENT' },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        profilePhotoUrl: true,
        isActive: true,
        isVerified: true,
        createdAt: true,
        updatedAt: true,
        patientProfile: {
          select: {
            gender: true,
            dob: true,
            bloodGroup: true,
            heightCm: true,
            weightKg: true,
            notes: true,
          },
        },
        addresses: {
          where: { isDefault: true },
          take: 1,
          select: { id: true, address1: true, city: true, label: true },
        },
      },
    });
    if (!user) {
      throw new NotFoundException('Patient profile not found');
    }
    const address = user.addresses?.[0];
    return {
      ...user,
      dateOfBirth: user.patientProfile?.dob
        ? user.patientProfile.dob.toISOString().slice(0, 10)
        : null,
      address: address?.address1 ?? null,
      addresses: undefined,
    };
  }

  async updateProfile(
    patientId: number,
    body: UpdatePatientProfileBody,
    profilePhotoUrl?: string,
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id: patientId, role: 'PATIENT' },
      include: { patientProfile: true },
    });
    if (!user) {
      throw new NotFoundException('Patient profile not found');
    }

    if (body.email !== undefined && body.email !== null) {
      const trimmed = body.email.trim();
      if (trimmed) {
        const existing = await this.prisma.user.findFirst({
          where: { email: trimmed, id: { not: patientId } },
        });
        if (existing) {
          throw new BadRequestException('Email already in use');
        }
      }
    }
    if (body.phone !== undefined && body.phone !== null) {
      const trimmed = body.phone.trim();
      if (trimmed) {
        const existing = await this.prisma.user.findFirst({
          where: { phone: trimmed, id: { not: patientId } },
        });
        if (existing) {
          throw new BadRequestException('Phone number already in use');
        }
      }
    }

    let dobDate: Date | null | undefined = undefined;
    if (body.dateOfBirth !== undefined && body.dateOfBirth !== null) {
      if (body.dateOfBirth.trim() === '') {
        dobDate = null;
      } else {
        dobDate = new Date(body.dateOfBirth.trim());
        if (Number.isNaN(dobDate.getTime())) {
          throw new BadRequestException('Invalid date of birth');
        }
      }
    }

    await this.prisma.user.update({
      where: { id: patientId },
      data: {
        ...(body.fullName !== undefined && {
          fullName: body.fullName.trim() || user.fullName,
        }),
        ...(body.email !== undefined && {
          email: body.email.trim() || null,
        }),
        ...(body.phone !== undefined && {
          phone: body.phone.trim() || null,
        }),
        ...(typeof profilePhotoUrl === 'string' && { profilePhotoUrl }),
      },
    });

    if (user.patientProfile) {
      await this.prisma.patientProfile.update({
        where: { userId: patientId },
        data: {
          ...(body.gender !== undefined && { gender: body.gender.trim() || null }),
          ...(body.bloodGroup !== undefined && {
            bloodGroup: body.bloodGroup.trim() || null,
          }),
          ...(dobDate !== undefined && { dob: dobDate }),
        },
      });
    } else {
      await this.prisma.patientProfile.create({
        data: {
          userId: patientId,
          gender: body.gender?.trim() || null,
          bloodGroup: body.bloodGroup?.trim() || null,
          dob: dobDate ?? null,
        },
      });
    }

    if (body.address !== undefined) {
      const defaultAddress = await this.prisma.userAddress.findFirst({
        where: { userId: patientId, isDefault: true },
      });
      const address1 = body.address.trim() || null;
      if (defaultAddress) {
        await this.prisma.userAddress.update({
          where: { id: defaultAddress.id },
          data: { address1 },
        });
      } else if (address1) {
        await this.prisma.userAddress.create({
          data: {
            userId: patientId,
            label: 'Home',
            address1,
            isDefault: true,
          },
        });
      }
    }

    return this.getProfile(patientId);
  }

  async getDoctorCategories() {
    return this.prisma.specialty.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  async getAvailableDoctors(specialtyId?: string) {
    const where: { role: 'DOCTOR'; doctorProfile: { isApproved?: boolean }; doctorSpecialties?: { some: { specialtyId: number } } } = {
      role: 'DOCTOR',
      doctorProfile: { isApproved: true },
    };
    if (specialtyId) {
      const sid = parseInt(specialtyId, 10);
      if (!Number.isNaN(sid)) {
        where.doctorSpecialties = { some: { specialtyId: sid } };
      }
    }
    return this.prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        profilePhotoUrl: true,
        doctorProfile: {
          select: {
            bio: true,
            yearsExperience: true,
            consultationFee: true,
            clinicName: true,
          },
        },
        doctorSpecialties: {
          select: {
            specialty: { select: { id: true, name: true } },
          },
        },
        availability: {
          where: { isActive: true },
          select: { dayOfWeek: true, startTime: true, endTime: true },
        },
      },
    });
  }

  async getHealthArticles() {
    return this.prisma.healthArticle.findMany({
      where: { isPublished: true },
      orderBy: { publishedAt: 'desc' },
      select: {
        id: true,
        title: true,
        category: true,
        coverImageUrl: true,
        contentHtml: true,
        publishedAt: true,
        createdAt: true,
      },
    });
  }

  async bookAppointment(patientId: number, dto: BookAppointmentDto) {
    const { doctorId, date, startTime, endTime, description } = dto;
    const doctorIdNum = typeof doctorId === 'number' ? doctorId : parseInt(String(doctorId), 10);
    if (Number.isNaN(doctorIdNum)) {
      throw new BadRequestException('Invalid doctorId');
    }
    console.log("1 here",doctorIdNum);

    const doctor = await this.prisma.user.findFirst({
      where: { id: doctorIdNum, role: 'DOCTOR' },
      include: { doctorProfile: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    if (!doctor.doctorProfile) {
      throw new BadRequestException('Doctor profile not found');
    }

    const scheduledStart = new Date(`${date}T${startTime}:00`);
    const scheduledEnd = new Date(`${date}T${endTime}:00`);
    if (Number.isNaN(scheduledStart.getTime()) || Number.isNaN(scheduledEnd.getTime())) {
      throw new BadRequestException('Invalid date or time format. Use YYYY-MM-DD and HH:mm');
    }
    if (scheduledEnd <= scheduledStart) {
      throw new BadRequestException('endTime must be after startTime');
    }
    if (scheduledStart < new Date()) {
      throw new BadRequestException('Cannot book appointment in the past');
    }

    const dayOfWeek = scheduledStart.getDay();
    const slots = await this.prisma.doctorAvailability.findMany({
      where: { doctorId: doctorIdNum, dayOfWeek, isActive: true },
    });
    const startMins = scheduledStart.getHours() * 60 + scheduledStart.getMinutes();
    const endMins = scheduledEnd.getHours() * 60 + scheduledEnd.getMinutes();
    const withinSlot = slots.some((s) => {
      const sStart = s.startTime.getHours() * 60 + s.startTime.getMinutes();
      const sEnd = s.endTime.getHours() * 60 + s.endTime.getMinutes();
      return startMins >= sStart && endMins <= sEnd;
    });
    // if (!withinSlot) {
    //   throw new BadRequestException('Doctor is not available at this time slot');
    // }

    const overlapping = await this.prisma.appointment.findFirst({
      where: {
        doctorId: doctorIdNum,
        status: { not: AppointmentStatus.CANCELLED },
        OR: [
          {
            scheduledStart: { lt: scheduledEnd },
            scheduledEnd: { gt: scheduledStart },
          },
        ],
      },
    });
    if (overlapping) {
      throw new BadRequestException('This time slot is already booked');
    }

    const feeAmount = doctor.doctorProfile.consultationFee ?? 0;

    const appointment = await this.prisma.appointment.create({
      data: {
        patientId,
        doctorId: doctorIdNum,
        scheduledStart,
        scheduledEnd,
        reason: description?.trim() || null,
        feeAmount,
        currency: 'PKR',
        status: AppointmentStatus.PENDING,
      },
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            profilePhotoUrl: true,
            doctorProfile: { select: { consultationFee: true, clinicName: true } },
          },
        },
      },
    });

    return appointment;
  }

  async getUpcomingAppointments(patientId: number) {
    const now = new Date();
    return this.prisma.appointment.findMany({
      where: {
        patientId,
        scheduledStart: { gte: now },
        status: { not: AppointmentStatus.CANCELLED },
      },
      orderBy: { scheduledStart: 'asc' },
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            profilePhotoUrl: true,
            doctorProfile: { select: { clinicName: true, consultationFee: true } },
          },
        },
      },
    });
  }

  async getPastAppointments(patientId: number) {
    const now = new Date();
    return this.prisma.appointment.findMany({
      where: {
        patientId,
        scheduledStart: { lt: now },
        status: { not: AppointmentStatus.CANCELLED },
      },
      orderBy: { scheduledStart: 'desc' },
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            profilePhotoUrl: true,
            doctorProfile: { select: { clinicName: true } },
          },
        },
      },
    });
  }

  async getCancelledAppointments(patientId: number) {
    return this.prisma.appointment.findMany({
      where: {
        patientId,
        status: AppointmentStatus.CANCELLED,
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            profilePhotoUrl: true,
            doctorProfile: { select: { clinicName: true } },
          },
        },
      },
    });
  }

  async cancelAppointment(patientId: number, appointmentId: number, dto: CancelAppointmentDto) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    if (appointment.patientId !== patientId) {
      throw new ForbiddenException('You can only cancel your own appointments');
    }
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Appointment is already cancelled');
    }
    if (appointment.scheduledStart < new Date()) {
      throw new BadRequestException('Cannot cancel a past appointment');
    }

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: AppointmentStatus.CANCELLED,
        cancelledById: patientId,
        cancelReason: dto.cancelReason?.trim() || null,
      },
      include: {
        doctor: {
          select: {
            id: true,
            fullName: true,
            doctorProfile: { select: { clinicName: true } },
          },
        },
      },
    });
  }
}
