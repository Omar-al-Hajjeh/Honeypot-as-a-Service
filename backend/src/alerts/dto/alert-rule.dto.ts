import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { EVENT_SEVERITIES } from '../../events/dto/create-event.dto';

export class CreateAlertRuleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  eventType?: string | null;

  @IsOptional()
  @IsIn(EVENT_SEVERITIES)
  severity?: (typeof EVENT_SEVERITIES)[number] | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  enabled?: boolean;
}

export class UpdateAlertRuleDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  eventType?: string | null;

  @IsOptional()
  @IsIn(EVENT_SEVERITIES)
  severity?: (typeof EVENT_SEVERITIES)[number] | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  enabled?: boolean;
}
