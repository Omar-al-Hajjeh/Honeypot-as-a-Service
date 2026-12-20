import { IsIP, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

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
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  severity?: string;
}
