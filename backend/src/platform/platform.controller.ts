import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { type PlatformDto, platformSchema } from './dto/platform.dto.js';
import { PlatformService } from './platform.service.js';

@Controller('platforms')
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get()
  getPlatforms() {
    return this.platformService.getPlatforms();
  }

  @Post()
  createPlatform(@Body({ schema: platformSchema }) platformDto: PlatformDto) {
    return this.platformService.createPlatform(platformDto);
  }

  @Put(':id')
  updatePlatform(
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: platformSchema }) platformDto: PlatformDto,
  ) {
    return this.platformService.updatePlatform(id, platformDto);
  }

  @Delete(':id')
  deletePlatform(@Param('id', ParseIntPipe) id: number) {
    return this.platformService.deletePlatform(id);
  }
}
