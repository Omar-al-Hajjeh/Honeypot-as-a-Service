import { IsIn, IsIP, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export const EVENT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

export class CreateEventDto {
  @IsUUID()
  honeypotId!: string;

  @IsIP()
  sourceIp!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  eventType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  description?: string;

  @IsOptional()
  @IsIn(EVENT_SEVERITIES)
  severity?: (typeof EVENT_SEVERITIES)[number];
}
