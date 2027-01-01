import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrganizationGuard } from './organization.guard';
import { InvitationsController, OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Global()
@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController, InvitationsController],
  providers: [OrganizationsService, OrganizationGuard],
  exports: [OrganizationGuard],
})
export class OrganizationsModule {}
