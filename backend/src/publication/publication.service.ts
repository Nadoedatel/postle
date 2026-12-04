import { PrismaService } from '../prisma.service.js';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type CreatePublicationDto } from './dto/create.publication.dto.js';
import { type GetPublicationsQueryDto } from './dto/get-publications-query.dto.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class PublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublications(materialId: number, query: GetPublicationsQueryDto) {
    const material = await this.prisma.material.findUnique({
      where: {
        id: materialId,
      },
    });

    if (!material) {
      throw new NotFoundException(`Материал с id ${materialId} не найден`);
    }

    const publishedAtFilter: Prisma.DateTimeFilter = {};

    if (query.from) {
      publishedAtFilter.gte = new Date(`${query.from}T00:00:00.000Z`);
    }

    if (query.to) {
      const endExclusive = new Date(`${query.to}T00:00:00.000Z`);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      publishedAtFilter.lt = endExclusive;
    }

    const where: Prisma.PublicationWhereInput = { materialId };

    if (query.from || query.to) {
      where.publishedAt = publishedAtFilter;
    }

    const recordsToSkip = (query.page - 1) * query.limit;

    return this.prisma.publication.findMany({
      where,
      include: {
        platform: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        id: 'asc',
      },
      skip: recordsToSkip,
      take: query.limit,
    });
  }

  async createPublication(
    materialId: number,
    publicationDto: CreatePublicationDto,
  ) {
    const material = await this.prisma.material.findUnique({
      where: { id: materialId },
      select: { id: true },
    });

    if (!material) {
      throw new NotFoundException(`Материал с id ${materialId} не найден`);
    }

    await this.ensurePlatformExists(publicationDto.platformId);

    return this.prisma.publication.create({
      data: {
        platformId: publicationDto.platformId,
        publishedAt: publicationDto.publishedAt,
        finalText: publicationDto.finalText,
        materialId,
      },
      include: {
        platform: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  async getPublication(materialId: number, id: number) {
    const publication = await this.prisma.publication.findUnique({
      where: {
        id,
        materialId,
      },
      include: {
        platform: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!publication) {
      throw new NotFoundException(`Публикация с id ${id} не найдена`);
    }

    return publication;
  }

  async updatePublication(
    materialId: number,
    id: number,
    dto: CreatePublicationDto,
  ) {
    await this.ensurePlatformExists(dto.platformId);

    try {
      return await this.prisma.publication.update({
        where: {
          id,
          materialId,
        },
        data: {
          ...dto,
          finalText: dto.finalText ?? null,
        },
        include: {
          platform: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`Публикация с id ${id} не найдена`);
      }
      throw error;
    }
  }

  async deletePublication(materialId: number, id: number) {
    try {
      return await this.prisma.publication.delete({
        where: {
          id,
          materialId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`Публикация с id ${id} не найдена`);
        }

        if (error.code === 'P2003') {
          throw new ConflictException('Сначала удалите замеры публикации');
        }
      }

      throw error;
    }
  }

  async assignPublicationMaterial(publicationId: number, materialId: number) {
    const material = await this.prisma.material.findUnique({
      where: { id: materialId },
      select: { id: true },
    });

    if (!material) {
      throw new NotFoundException(`Материал с id ${materialId} не найден`);
    }

    try {
      return await this.prisma.publication.update({
        where: { id: publicationId },
        data: { materialId: material.id },
        include: {
          platform: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          `Публикация с id ${publicationId} не найдена`,
        );
      }

      throw error;
    }
  }

  private async ensurePlatformExists(platformId: number) {
    const platform = await this.prisma.platform.findUnique({
      where: { id: platformId },
      select: { id: true },
    });

    if (!platform) {
      throw new NotFoundException(`Площадка с id ${platformId} не найдена`);
    }
  }
}
