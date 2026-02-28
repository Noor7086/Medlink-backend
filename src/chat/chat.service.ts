import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageType } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  private async ensureParticipant(appointmentId: number, userId: number) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: { id: true, patientId: true, doctorId: true },
    });
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    if (appointment.patientId !== userId && appointment.doctorId !== userId) {
      throw new ForbiddenException(
        'You can only access chat for your own appointments',
      );
    }
    return appointment;
  }

  async getMessages(
    appointmentId: number,
    userId: number,
    limit = 50,
    before?: string,
  ) {
    await this.ensureParticipant(appointmentId, userId);

    const where: { appointmentId: number; sentAt?: { lt: Date } } = {
      appointmentId,
    };
    if (before) {
      const beforeId = parseInt(before, 10);
      if (!Number.isNaN(beforeId)) {
        const ref = await this.prisma.chatMessage.findFirst({
          where: { id: beforeId, appointmentId },
          select: { sentAt: true },
        });
        if (ref) where.sentAt = { lt: ref.sentAt };
      }
    }

    const messages = await this.prisma.chatMessage.findMany({
      where,
      take: limit + 1,
      orderBy: { sentAt: 'desc' },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            profilePhotoUrl: true,
            role: true,
          },
        },
      },
    });

    const hasMore = messages.length > limit;
    const list = hasMore ? messages.slice(0, limit) : messages;
    return {
      messages: list.reverse(),
      hasMore,
      nextCursor: hasMore ? list[0]?.id : null,
    };
  }

  async sendMessage(
    appointmentId: number,
    userId: number,
    dto: SendMessageDto,
    mediaUrl?: string,
  ) {
    await this.ensureParticipant(appointmentId, userId);

    const messageType = (dto.messageType?.toUpperCase() || 'TEXT') as MessageType;
    if (!['TEXT', 'IMAGE', 'FILE'].includes(messageType)) {
      throw new BadRequestException('Invalid messageType. Use TEXT, IMAGE, or FILE');
    }

    const body = dto.body?.trim() || null;
    const finalMediaUrl = mediaUrl || dto.mediaUrl?.trim() || null;

    if (messageType === 'TEXT' && !body) {
      throw new BadRequestException('Body is required for TEXT message');
    }
    if ((messageType === 'IMAGE' || messageType === 'FILE') && !finalMediaUrl) {
      throw new BadRequestException('mediaUrl or file is required for IMAGE/FILE message');
    }

    const message = await this.prisma.chatMessage.create({
      data: {
        appointmentId,
        senderId: userId,
        messageType,
        body: body || null,
        mediaUrl: finalMediaUrl,
      },
      include: {
        sender: {
          select: {
            id: true,
            fullName: true,
            profilePhotoUrl: true,
            role: true,
          },
        },
      },
    });

    return message;
  }
}
