import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { PublicationService } from './publication.service.js';
import {
  type CreatePublicationDto,
  createPublicationSchema,
} from './dto/create.publication.dto.js';
import {
  type GetPublicationsQueryDto,
  getPublicationsQuerySchema,
} from './dto/get-publications-query.dto.js';

@Controller('materials/:materialId/publications')
export class PublicationController {
  constructor(private readonly publicationService: PublicationService) {}

  @Get()
  getPublications(
    @Param('materialId', ParseIntPipe) materialId: number,
    @Query({ schema: getPublicationsQuerySchema })
    query: GetPublicationsQueryDto,
  ) {
    return this.publicationService.getPublications(materialId, query);
  }

  @Post()
  createPublication(
    @Param('materialId', ParseIntPipe) materialId: number,
    @Body({ schema: createPublicationSchema })
    createPublicationDto: CreatePublicationDto,
  ) {
    return this.publicationService.createPublication(
      materialId,
      createPublicationDto,
    );
  }
  @Get(':id')
  getPublication(
    @Param('materialId', ParseIntPipe) materialId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.publicationService.getPublication(materialId, id);
  }

  @Put(':id')
  updatePublication(
    @Param('materialId', ParseIntPipe) materialId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: createPublicationSchema }) dto: CreatePublicationDto,
  ) {
    return this.publicationService.updatePublication(materialId, id, dto);
  }

  @Delete(':id')
  deletePublication(
    @Param('materialId', ParseIntPipe) materialId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.publicationService.deletePublication(materialId, id);
  }
}
