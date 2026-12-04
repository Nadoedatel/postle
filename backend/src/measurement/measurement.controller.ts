import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { MeasurementService } from './measurement.service.js';
import { createMeasurementSchema, type CreateMeasurementDto } from './dto/create.measurement.dto.js';

@Controller('publications/:publicationId/measurements')
export class MeasurementController {
  constructor(private readonly service: MeasurementService) {}

  @Get()
  getMeasurements(@Param('publicationId', ParseIntPipe) publicationId: number) {
    return this.service.getMeasurements(publicationId);
  }

  @Get(':id')
  getMeasurement(
    @Param('publicationId', ParseIntPipe) publicationId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.getMeasurement(publicationId, id);
  }

  @Post()
  createMeasurement(
    @Param('publicationId', ParseIntPipe) publicationId: number,
    @Body({ schema: createMeasurementSchema }) dto: CreateMeasurementDto
  ) {
    return this.service.createMeasurement(publicationId, dto);
  }

  @Put(':id')
  updateMeasurement(
    @Param('publicationId', ParseIntPipe) publicationId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body({ schema: createMeasurementSchema }) dto: CreateMeasurementDto
  ) {
    return this.service.updateMeasurement(publicationId, id, dto);
  }

  @Delete(':id')
  deleteMeasurement(
    @Param('publicationId', ParseIntPipe) publicationId: number,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.service.deleteMeasurement(publicationId, id);
  }
}
