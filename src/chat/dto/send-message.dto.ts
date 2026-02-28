export type MessageTypeDto = 'TEXT' | 'IMAGE' | 'FILE';

export class SendMessageDto {
  messageType?: MessageTypeDto;
  body?: string;
  mediaUrl?: string; // optional when uploading file via multipart
}
