import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { CreateMeasurementDto } from './dto/create.measurement.dto.js';

const manuallyEnteredMetrics = ['views', 'likes', 'comments', 'reposts'];

@Injectable()
export class MeasurementService {
  constructor(private readonly prisma: PrismaService) {}

  async getMeasurements(publicationId: number) {
    const publication = await this.prisma.publication.findUnique({
      where: {
        id: publicationId
      }
    });

    if (!publication) {
      throw new NotFoundException(`Публикация с id ${publicationId} не найдена`);
    }

    return this.prisma.statisticalMeasurement.findMany({
      where: {
        publicationId
      },
      orderBy: [
        {
          measuredAt: 'asc'
        },
        {
          id: 'asc'
        },
      ],
    });
  }

  async getMeasurement(publicationId: number, id: number) {
    const measurement = await this.prisma.statisticalMeasurement.findUnique({
      where: {
        id,
        publicationId
      }
    });

    if (!measurement) {
      throw new NotFoundException(`Замер с id ${id} не найден`);
    }

    return measurement;
  }

  async createMeasurement(publicationId: number, dto: CreateMeasurementDto) {
    try {
      return await this.prisma.statisticalMeasurement.create({
        data: {
          ...dto,
          source: 'MANUAL',
          availableMetrics: manuallyEnteredMetrics,
          publicationId
        }
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError
        && error.code === 'P2003'
      ) {
        throw new NotFoundException(`Публикация с id ${publicationId} не найдена`);
      }
      throw error;
    }
  }

  async updateMeasurement(publicationId: number, id: number, dto: CreateMeasurementDto) {
    try {
      return await this.prisma.statisticalMeasurement.update({
        where: {
          id,
          publicationId
        },
        data: {
          ...dto,
          quotes: 0,
          shares: 0,
          source: 'MANUAL',
          availableMetrics: manuallyEnteredMetrics
        }
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError
        && error.code === 'P2025'
      ) {
        throw new NotFoundException(`Замер с id ${id} не найден`);
      }
      throw error;
    }
  }

  async deleteMeasurement(publicationId: number, id: number) {
    try {
      return await this.prisma.statisticalMeasurement.delete({
        where: {
          id,
          publicationId
        }
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError
        && error.code === 'P2025'
      ) {
        throw new NotFoundException(`Замер с id ${id} не найден`);
      }
      throw error;
    }
  }
}
