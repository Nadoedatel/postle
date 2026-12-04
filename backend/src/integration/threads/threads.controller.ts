import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { type Response } from 'express';
import {
  type ThreadsCallbackDto,
  threadsCallbackSchema,
} from './dto/threads-callback.dto.js';
import { ThreadsConnectionService } from './threads-connection.service.js';
import { ThreadsSyncService } from './threads-sync.service.js';

@Controller('integrations/threads')
export class ThreadsController {
  constructor(
    private readonly connectionService: ThreadsConnectionService,
    private readonly syncService: ThreadsSyncService,
  ) {}

  @Get('connect')
  async connect(@Res() response: Response) {
    const authorizationUrl = await this.connectionService.getAuthorizationUrl();
    return response.redirect(authorizationUrl);
  }

  @Get('callback')
  completeAuthorization(
    @Query({ schema: threadsCallbackSchema }) query: ThreadsCallbackDto,
  ) {
    return this.connectionService.completeAuthorization(query);
  }

  @Get('connections')
  getConnections() {
    return this.connectionService.getConnections();
  }

  @Post('connections/:id/sync')
  syncConnection(@Param('id', ParseIntPipe) connectionId: number) {
    return this.syncService.syncConnection(connectionId);
  }

  @Delete('connections/:id')
  disconnect(@Param('id', ParseIntPipe) connectionId: number) {
    return this.connectionService.disconnect(connectionId);
  }
}
