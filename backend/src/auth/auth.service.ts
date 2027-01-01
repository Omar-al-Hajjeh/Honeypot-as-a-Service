import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(input: { name: string; email: string; password: string }) {
    if (Buffer.byteLength(input.password, 'utf8') > 72) {
      throw new BadRequestException('Password must be no more than 72 UTF-8 bytes');
    }
    const email = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('An account with this email already exists');

    const passwordHash = await hash(input.password, 12);
    try {
      const user = await this.prisma.user.create({
        data: {
          name: input.name.trim(),
          email,
          passwordHash,
          createdAt: new Date(),
        },
        select: { userId: true, name: true, email: true, createdAt: true },
      });
      return this.issueToken(user);
    } catch (error) {
      if (this.isUniqueViolation(error))
        throw new ConflictException('An account with this email already exists');
      throw error;
    }
  }

  async login(input: { email: string; password: string }) {
    if (Buffer.byteLength(input.password, 'utf8') > 72) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const email = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await compare(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issueToken({
      userId: user.userId,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { userId },
      select: { userId: true, name: true, email: true, createdAt: true },
    });
    if (!user) throw new UnauthorizedException('Account is no longer available');
    return user;
  }

  private async issueToken(user: { userId: string; name: string; email: string; createdAt: Date }) {
    const accessToken = await this.jwt.signAsync({ sub: user.userId });
    return { accessToken, tokenType: 'Bearer', expiresIn: '15m', user };
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
