import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    // Log full exception for debugging (especially non-HTTP errors)
    // In production you can route this to a proper logger instead.
    // eslint-disable-next-line no-console
    console.error(exception);

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? (exception.getResponse() as string | { message?: string | string[] })
        : 'Internal server error';

    const messageStr = typeof message === 'string'
      ? message
      : Array.isArray((message as { message?: string[] }).message)
        ? (message as { message: string[] }).message.join(', ')
        : (message as { message?: string }).message ?? 'Internal server error';

    this.logger.warn(
      `${req.method} ${req.url} ${status} - ${messageStr}`,
    );

    res.status(status).json({
      success: false,
      message: messageStr,
    });
  }
}
