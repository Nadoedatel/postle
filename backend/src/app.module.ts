import { MeasurementController } from './measurement/measurement.controller.js';
import { MeasurementService } from './measurement/measurement.service.js';
import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { MaterialController } from './material/material.controller.js';
import { MaterialService } from './material/material.service.js';
import { PublicationController } from './publication/publication.controller.js';
import { PublicationService } from './publication/publication.service.js';
import { PublicationAssociationController } from './publication/publication-association.controller.js';
import { PlatformController } from './platform/platform.controller.js';
import { PlatformService } from './platform/platform.service.js';
import { ThreadsController } from './integration/threads/threads.controller.js';
import { ThreadsConnectionService } from './integration/threads/threads-connection.service.js';
import { ThreadsApiService } from './integration/threads/threads-api.service.js';
import { ThreadsSyncService } from './integration/threads/threads-sync.service.js';

@Module({
  imports: [],
  controllers: [
    MeasurementController,
    MaterialController,
    PublicationController,
    PublicationAssociationController,
    PlatformController,
    ThreadsController,
  ],
  providers: [
    MeasurementService,
    MaterialService,
    PublicationService,
    PlatformService,
    ThreadsConnectionService,
    ThreadsSyncService,
    ThreadsApiService,
    PrismaService,
  ],
})
export class AppModule {}
