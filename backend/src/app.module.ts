import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { HoneypotsModule } from './honeypots/honeypots.module';
import { EventsModule } from './events/events.module';
import { AlertsModule } from './alerts/alerts.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { OrganizationsModule } from './organizations/organizations.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    OrganizationsModule,
    HoneypotsModule,
    EventsModule,
    AlertsModule,
    DashboardModule,
  ],
})
export class AppModule {}
