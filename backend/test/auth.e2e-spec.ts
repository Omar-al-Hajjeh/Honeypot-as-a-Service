import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

// Keep end-to-end tests isolated from development data.
dotenv.config({ path: '.env.test' });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.toLowerCase().includes('test')) {
  throw new Error('Auth e2e tests require a separate test database. Set DATABASE_URL in backend/.env.test to a database with "test" in its name.');
}

describe('Auth API (e2e)', () => {
  let app: INestApplication | undefined;
  let prisma: PrismaService | undefined;
  const email = `auth-e2e-${randomUUID()}@example.com`;
  const password = 'A-long-test-password-123!';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (prisma) await prisma.user.deleteMany({ where: { email } });
    if (app) await app.close();
  });

  it('registers, logs in, accepts the token, and rejects a wrong password', async () => {
    const register = await request(app!.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: 'Test User', email, password })
      .expect(201);

    expect(register.body.accessToken).toBeDefined();

    const login = await request(app!.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);

    await request(app!.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);

    await request(app!.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
  });
});
