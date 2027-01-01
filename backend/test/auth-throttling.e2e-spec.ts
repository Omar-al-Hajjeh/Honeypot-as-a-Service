import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Authentication throttling', () => {
  let app: INestApplication;
  const previousSecret = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'throttling-test-secret-at-least-32-characters';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(AuthService)
      .useValue({
        register: async () => ({ ok: true }),
        login: async () => ({ ok: true }),
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  it.each([
    ['register', 5, 201],
    ['login', 10, 200],
  ] as const)('limits %s requests', async (route, limit, status) => {
    for (let i = 0; i < limit; i++) {
      await request(app.getHttpServer()).post(`/api/v1/auth/${route}`).expect(status);
    }
    await request(app.getHttpServer()).post(`/api/v1/auth/${route}`).expect(429);
  });
});
