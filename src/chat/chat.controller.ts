import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Request,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { multerChatMessageFileConfig } from '../auth/multer.config';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('chat')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('PATIENT', 'DOCTOR')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('appointments/:appointmentId/messages')
  getMessages(
    @Request() req: { user: { id: number } },
    @Param('appointmentId') appointmentId: string,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ) {
    const id = parseInt(appointmentId, 10);
    if (Number.isNaN(id)) {
      throw new BadRequestException('Invalid appointment id');
    }
    const limitNum = limit ? Math.min(100, parseInt(limit, 10) || 50) : 50;
    return this.chatService.getMessages(id, req.user.id, limitNum, before);
  }

  @Post('appointments/:appointmentId/messages')
  @UseInterceptors(FileInterceptor('file', multerChatMessageFileConfig))
  sendMessage(
    @Request() req: { user: { id: number } },
    @Param('appointmentId') appointmentId: string,
    @Body() dto: SendMessageDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const id = parseInt(appointmentId, 10);
    if (Number.isNaN(id)) {
      throw new BadRequestException('Invalid appointment id');
    }
    const mediaUrl = file ? `/uploads/${file.filename}` : undefined;
    return this.chatService.sendMessage(id, req.user.id, dto, mediaUrl);
  }
}
