import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { DoctorCancelAppointmentDto } from './dto/cancel-appointment.dto';

@Injectable()
export class DoctorService {
  constructor(private prisma: PrismaService) {}

  private async ensureDoctor(doctorId: number) {
    const doctor = await this.prisma.user.findFirst({
      where: { id: doctorId, role: 'DOCTOR' },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return doctor;
  }

  private toNumber(dec: unknown): number {
    if (dec == null) return 0;
    if (typeof dec === 'number' && !Number.isNaN(dec)) return dec;
    const n = Number(dec);
    return Number.isNaN(n) ? 0 : n;
  }

  async getEarningsByMonth(doctorId: number, year: number, month: number) {
    await this.ensureDoctor(doctorId);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const [earnings, total] = await Promise.all([
      this.prisma.doctorEarning.findMany({
        where: {
          doctorId,
          createdAt: { gte: start, lte: end },
        },
        orderBy: { createdAt: 'desc' },
        include: {
          appointment: {
            select: {
              id: true,
              scheduledStart: true,
              patient: {
                select: { id: true, fullName: true },
              },
            },
          },
        },
      }),
      this.prisma.doctorEarning.aggregate({
        where: {
          doctorId,
          createdAt: { gte: start, lte: end },
        },
        _sum: { amount: true },
      }),
    ]);

    return {
      year,
      month,
      totalAmount: this.toNumber(total._sum?.amount),
      currency: 'PKR',
      earnings,
    };
  }

  async getUpcomingAppointments(doctorId: number) {
    await this.ensureDoctor(doctorId);
    const now = new Date();
    return this.prisma.appointment.findMany({
      where: {
        doctorId,
        scheduledStart: { gte: now },
        status: { not: AppointmentStatus.CANCELLED },
      },
      orderBy: { scheduledStart: 'asc' },
      include: {
        patient: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            profilePhotoUrl: true,
          },
        },
      },
    });
  }

  async getPastAppointments(doctorId: number) {
    await this.ensureDoctor(doctorId);
    const now = new Date();
    return this.prisma.appointment.findMany({
      where: {
        doctorId,
        scheduledStart: { lt: now },
        status: { not: AppointmentStatus.CANCELLED },
      },
      orderBy: { scheduledStart: 'desc' },
      include: {
        patient: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            profilePhotoUrl: true,
          },
        },
      },
    });
  }

  async getCancelledAppointments(doctorId: number) {
    await this.ensureDoctor(doctorId);
    return this.prisma.appointment.findMany({
      where: {
        doctorId,
        status: AppointmentStatus.CANCELLED,
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        patient: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
  }

  async approveAppointment(doctorId: number, appointmentId: number) {
    await this.ensureDoctor(doctorId);
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            profilePhotoUrl: true,
          },
        },
      },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    if (appointment.doctorId !== doctorId) {
      throw new ForbiddenException(
        'You can only manage your own appointments',
      );
    }
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new BadRequestException('Appointment is cancelled');
    }
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new BadRequestException(
        'Only pending appointments can be approved',
      );
    }

    return this.prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: AppointmentStatus.CONFIRMED,
      },
      include: {
        patient: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            profilePhotoUrl: true,
          },
        },
      },
    });
  }

  async cancelAppointment(
    doctorId: number,
    appointmentId: number,
    dto: DoctorCancelAppointmentDto,
  ) {
    await this.ensureDoctor(doctorId);
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    if (appointment.doctorId !== doctorId) {
      throw new ForbiddenException(
        'You can only cancel your own appointments',
      );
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
        cancelledById: doctorId,
        cancelReason: dto.cancelReason?.trim() || null,
      },
      include: {
        patient: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
  }

  async getMyPatients(doctorId: number) {
    await this.ensureDoctor(doctorId);
    const appointments = await this.prisma.appointment.findMany({
      where: { doctorId },
      select: { patientId: true },
      distinct: ['patientId'],
    });
    const patientIds = appointments.map((a) => a.patientId);
    if (patientIds.length === 0) {
      return [];
    }
    const patients = await this.prisma.user.findMany({
      where: {
        id: { in: patientIds },
        role: 'PATIENT',
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        profilePhotoUrl: true,
        patientProfile: {
          select: {
            gender: true,
            dob: true,
            bloodGroup: true,
          },
        },
      },
    });
    return patients;
  }

  async getTotalBalance(doctorId: number) {
    await this.ensureDoctor(doctorId);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const [
      totalEarningsAgg,
      totalPayoutsPaidAgg,
      todayEarningsAgg,
      weekEarningsAgg,
      recentEarnings,
      recentPayouts,
    ] = await Promise.all([
      this.prisma.doctorEarning.aggregate({
        where: { doctorId },
        _sum: { amount: true },
      }),
      this.prisma.payout.aggregate({
        where: { doctorId, status: 'PAID' },
        _sum: { amount: true },
      }),
      this.prisma.doctorEarning.aggregate({
        where: {
          doctorId,
          createdAt: { gte: startOfToday },
        },
        _sum: { amount: true },
      }),
      this.prisma.doctorEarning.aggregate({
        where: {
          doctorId,
          createdAt: { gte: startOfWeek },
        },
        _sum: { amount: true },
      }),
      this.prisma.doctorEarning.findMany({
        where: { doctorId },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          appointment: {
            select: {
              id: true,
              scheduledStart: true,
              patient: { select: { fullName: true } },
            },
          },
        },
      }),
      this.prisma.payout.findMany({
        where: { doctorId },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    const totalEarnings = this.toNumber(totalEarningsAgg._sum?.amount);
    const totalPayoutsPaid = this.toNumber(totalPayoutsPaidAgg._sum?.amount);
    const totalBalance = totalEarnings - totalPayoutsPaid;
    const todayEarning = this.toNumber(todayEarningsAgg._sum?.amount);
    const thisWeekEarning = this.toNumber(weekEarningsAgg._sum?.amount);

    const recentTransactions = [
      ...recentEarnings.map((e) => ({
        id: e.id,
        type: 'EARNING' as const,
        amount: this.toNumber(e.amount),
        currency: e.currency,
        createdAt: e.createdAt,
        appointmentId: e.appointmentId,
        appointment: e.appointment,
      })),
      ...recentPayouts.map((p) => ({
        id: p.id,
        type: 'PAYOUT' as const,
        amount: -this.toNumber(p.amount),
        currency: p.currency,
        status: p.status,
        createdAt: p.createdAt,
        paidAt: p.paidAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 20);

    return {
      totalBalance,
      totalEarnings,
      totalPayoutsPaid,
      todayEarning,
      thisWeekEarning,
      currency: 'PKR',
      recentTransactions,
    };
  }
}
