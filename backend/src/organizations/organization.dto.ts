import { IsEmail, IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { OrganizationRole } from '../generated/prisma-client/client';

export class CreateOrganizationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
}

export class InviteMemberDto {
  @IsEmail()
  @MaxLength(150)
  email!: string;

  @IsEnum(OrganizationRole)
  role!: OrganizationRole;
}

export class UpdateMemberDto {
  @IsEnum(OrganizationRole)
  role!: OrganizationRole;
}

export class AcceptInvitationDto {
  @IsString()
  @MinLength(64)
  @MaxLength(64)
  token!: string;
}
