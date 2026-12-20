import { IsIP, IsInt, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateHoneypotDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsInt()
  @Min(1)
  typeId!: number;

  @IsIP()
  ipAddress!: string;
}
