import { PrismaService } from '../prisma.service.js';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreatePublicationDto } from './dto/create.publication.dto.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class PublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublications(materialId: number) {
    const material = await this.prisma.material.findUnique({ where: { id: materialId } });
    if (!material) throw new NotFoundException(`Материал с id ${materialId} не найден`);
    return this.prisma.publication.findMany({
      where: {
        materialId,
      },
      orderBy: { id: 'asc' },
    });
  }

  async createPublication(materialId: number, publicationDto: CreatePublicationDto) {
    try {
      return await this.prisma.publication.create({
        data: {
          namePlatform: publicationDto.namePlatform,
          publishedAt: publicationDto.publishedAt,
          finalText: publicationDto.finalText,
          materialId: materialId,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new NotFoundException(`Материал с id ${materialId} не найден`);
      }

      throw error;
    }
  }
  async getPublication(materialId: number, id: number) {
    const publication = await this.prisma.publication.findUnique({
      where: {
        id,
        materialId
      }
    });

    if (!publication) {
      throw new NotFoundException(`Публикация с id ${id} не найдена`);
    }

    return publication;
  }

  async updatePublication(materialId: number, id: number, dto: CreatePublicationDto) {
    try {
      return await this.prisma.publication.update({
        where: {
          id,
          materialId
        },
        data: {
          ...dto,
          finalText: dto.finalText ?? null
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError
        && error.code === 'P2025'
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
          materialId
        }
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
}
