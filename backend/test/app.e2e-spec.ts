import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Application startup (e2e)', () => {
  let app: INestApplication;
  const previousSecret = process.env.JWT_SECRET;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'startup-test-secret-at-least-32-characters';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  it('boots all modules and resolves guards on protected routes', async () => {
    await request(app.getHttpServer())
      .get('/organizations/00000000-0000-4000-8000-000000000001/dashboard/overview')
      .expect(401);
    await request(app.getHttpServer())
      .get('/organizations/00000000-0000-4000-8000-000000000001/honeypots')
      .expect(401);
    await request(app.getHttpServer())
      .get('/organizations/00000000-0000-4000-8000-000000000001/events')
      .expect(401);
    await request(app.getHttpServer())
      .get('/organizations/00000000-0000-4000-8000-000000000001/alerts')
      .expect(401);
  });
});
