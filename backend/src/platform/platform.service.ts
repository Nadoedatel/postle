import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { type PlatformDto } from './dto/platform.dto.js';

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  getPlatforms() {
    return this.prisma.platform.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    });
  }

  async createPlatform(platformDto: PlatformDto) {
    const name = platformDto.name.trim();

    try {
      return await this.prisma.platform.create({
        data: {
          name,
          normalizedName: this.normalizeName(name),
        },
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Площадка с таким названием уже существует',
        );
      }

      throw error;
    }
  }

  async updatePlatform(id: number, platformDto: PlatformDto) {
    const name = platformDto.name.trim();

    try {
      return await this.prisma.platform.update({
        where: { id },
        data: {
          name,
          normalizedName: this.normalizeName(name),
        },
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`Площадка с id ${id} не найдена`);
        }

        if (error.code === 'P2002') {
          throw new ConflictException(
            'Площадка с таким названием уже существует',
          );
        }
      }

      throw error;
    }
  }

  async deletePlatform(id: number) {
    try {
      return await this.prisma.platform.delete({
        where: { id },
        select: {
          id: true,
          name: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException(`Площадка с id ${id} не найдена`);
        }

        if (error.code === 'P2003') {
          throw new ConflictException(
            'Нельзя удалить площадку, пока к ней привязаны публикации',
          );
        }
      }

      throw error;
    }
  }

  private normalizeName(name: string) {
    return name.trim().replace(/\s+/gu, ' ').toLowerCase();
  }
}
