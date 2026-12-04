import { Body, Controller, Param, ParseIntPipe, Patch } from '@nestjs/common';
import { PublicationService } from './publication.service.js';
import {
  assignPublicationMaterialSchema,
  type AssignPublicationMaterialDto,
} from './dto/assign-publication-material.dto.js';

@Controller('publications')
export class PublicationAssociationController {
  constructor(private readonly publicationService: PublicationService) {}

  @Patch(':id/material')
  assignMaterial(
    @Param('id', ParseIntPipe) publicationId: number,
    @Body({ schema: assignPublicationMaterialSchema })
    dto: AssignPublicationMaterialDto,
  ) {
    return this.publicationService.assignPublicationMaterial(
      publicationId,
      dto.materialId,
    );
  }
}
