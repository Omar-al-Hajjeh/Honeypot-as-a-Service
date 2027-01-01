import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class ListAlertsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 50;
}
