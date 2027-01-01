import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

type UserRecord = {
  userId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: string;
  createdAt: Date;
};

type PublicUser = Omit<UserRecord, 'passwordHash'>;

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: jest.Mock<
        (args: { where: { email?: string; userId?: string } }) => Promise<UserRecord | null>
      >;
      create: jest.Mock<
        (args: {
          data: Omit<UserRecord, 'userId'>;
          select: Record<string, boolean>;
        }) => Promise<PublicUser>
      >;
    };
  };
  let jwt: { signAsync: jest.Mock<(payload: { sub: string; role: string }) => Promise<string>> };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique:
          jest.fn<
            (args: { where: { email?: string; userId?: string } }) => Promise<UserRecord | null>
          >(),
        create:
          jest.fn<
            (args: {
              data: Omit<UserRecord, 'userId'>;
              select: Record<string, boolean>;
            }) => Promise<PublicUser>
          >(),
      },
    };
    jwt = {
      signAsync: jest
        .fn<(payload: { sub: string; role: string }) => Promise<string>>()
        .mockResolvedValue('test-access-token'),
    };
    service = new AuthService(prisma as unknown as PrismaService, jwt as unknown as JwtService);
  });

  it('registers a user with a normalized email and hashed password', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      userId: 'user-1',
      name: data.name,
      email: data.email,
      role: data.role,
      createdAt: data.createdAt,
    }));

    const result = await service.register({
      name: ' Test User ',
      email: ' TEST@example.com ',
      password: 'a-test-password-123',
    });

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Test User',
          email: 'test@example.com',
          role: 'customer',
        }),
      }),
    );
    const savedPassword = prisma.user.create.mock.calls[0][0].data.passwordHash;
    expect(savedPassword).not.toBe('a-test-password-123');
    expect(result.accessToken).toBe('test-access-token');
  });

  it('rejects registration when the email already exists', async () => {
    prisma.user.findUnique.mockResolvedValue({
      userId: 'existing-user',
      name: 'Existing User',
      email: 'test@example.com',
      passwordHash: 'already-hashed',
      role: 'customer',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      service.register({
        name: 'Test User',
        email: 'test@example.com',
        password: 'a-test-password-123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with a correct password and rejects an incorrect one', async () => {
    const passwordHash = await hash('a-test-password-123', 4);
    prisma.user.findUnique.mockResolvedValue({
      userId: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
      passwordHash,
      role: 'customer',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const result = await service.login({
      email: 'TEST@example.com',
      password: 'a-test-password-123',
    });
    expect(result.accessToken).toBe('test-access-token');

    await expect(
      service.login({ email: 'test@example.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
