import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

dotenv.config({ path: '.env.test' });
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.toLowerCase().includes('test')) {
  throw new Error('Organization e2e tests require a dedicated test database');
}

describe('Organization isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const suffix = randomUUID();
  const emails = [`a-${suffix}@example.com`, `b-${suffix}@example.com`];
  const tokens: string[] = [];
  const orgs: string[] = [];
  let typeId: number;
  const userIds: string[] = [];
  let potId: string;
  let eventId: string;
  let alertId: string;
  const api = (token: string, method: 'get' | 'post' | 'patch' | 'delete', path: string) =>
    request(app.getHttpServer())[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    for (const email of emails) {
      const registered = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ name: 'Test User', email, password: 'A-long-test-password-123!' })
        .expect(201);
      tokens.push(registered.body.accessToken);
      userIds.push(registered.body.user.userId);
      const org = await api(tokens[tokens.length - 1], 'post', '/organizations')
        .send({ name: 'Test organization' })
        .expect(201);
      orgs.push(org.body.organizationId);
    }
    const type = await prisma.honeypotType.create({ data: { typeName: `test-${suffix}` } });
    typeId = type.typeId;
    const pot = await api(tokens[0], 'post', `/organizations/${orgs[0]}/honeypots`)
      .send({ name: 'Test decoy', typeId, ipAddress: '127.0.0.1' })
      .expect(201);
    potId = pot.body.honeypotId;
    const event = await api(tokens[0], 'post', `/organizations/${orgs[0]}/events`)
      .send({ honeypotId: potId, sourceIp: '192.0.2.1', eventType: 'TEST' })
      .expect(201);
    eventId = event.body.eventId;
    const alert = await prisma.alert.create({
      data: { eventId, organizationId: orgs[0], message: 'Test alert', isRead: false },
    });
    alertId = alert.alertId;
  }, 30000);

  afterAll(async () => {
    if (prisma && orgs.length) {
      const organizationId = { in: orgs };
      await prisma.alert.deleteMany({ where: { organizationId } });
      await prisma.attackEvent.deleteMany({ where: { organizationId } });
      await prisma.deployment.deleteMany({ where: { organizationId } });
      await prisma.honeypot.deleteMany({ where: { organizationId } });
      await prisma.invitation.deleteMany({ where: { organizationId } });
      await prisma.membership.deleteMany({ where: { organizationId } });
      await prisma.organization.deleteMany({ where: { organizationId } });
    }
    if (prisma && typeId) await prisma.honeypotType.delete({ where: { typeId } });
    if (prisma) await prisma.user.deleteMany({ where: { userId: { in: userIds } } });
    if (app) await app.close();
  });

  it('denies cross-organization reads and writes', async () => {
    const base = `/organizations/${orgs[0]}`;
    for (const path of [
      '/honeypots',
      `/honeypots/${potId}`,
      '/events',
      `/events/${eventId}`,
      '/alerts',
      '/dashboard/overview',
      '/members',
    ]) {
      await api(tokens[1], 'get', base + path).expect(403);
    }
    await api(tokens[1], 'post', `${base}/honeypots/${potId}/start`).expect(403);
    await api(tokens[1], 'patch', `${base}/alerts/${alertId}/read`).expect(403);
    await api(tokens[1], 'post', `/organizations/${orgs[1]}/events`)
      .send({ honeypotId: potId, sourceIp: '192.0.2.1', eventType: 'TEST' })
      .expect(404);
    await api(tokens[1], 'get', `/organizations/${orgs[1]}/honeypots/${potId}`).expect(404);
    await api(tokens[1], 'patch', `/organizations/${orgs[1]}/alerts/${alertId}/read`).expect(404);
  });

  it('invites a viewer once and enforces current membership roles', async () => {
    const base = `/organizations/${orgs[0]}`;
    const invitation = await api(tokens[0], 'post', `${base}/invitations`)
      .send({ email: emails[1], role: 'VIEWER' })
      .expect(201);
    await api(tokens[1], 'post', '/invitations/accept')
      .send({ token: invitation.body.token })
      .expect(201);
    await api(tokens[1], 'post', '/invitations/accept')
      .send({ token: invitation.body.token })
      .expect(400);
    await api(tokens[1], 'get', `${base}/honeypots`).expect(200);
    await api(tokens[1], 'post', `${base}/honeypots/${potId}/start`).expect(403);
    await api(tokens[1], 'post', `${base}/invitations`)
      .send({ email: emails[0], role: 'ADMIN' })
      .expect(403);
    await api(tokens[0], 'patch', `${base}/members/${userIds[1]}`)
      .send({ role: 'MEMBER' })
      .expect(200);
    await api(tokens[1], 'post', `${base}/honeypots/${potId}/start`).expect(201);
    await api(tokens[0], 'delete', `${base}/members/${userIds[1]}`).expect(200);
    await api(tokens[1], 'get', `${base}/honeypots`).expect(403);
    await api(tokens[0], 'delete', `${base}/members/${userIds[0]}`).expect(409);
  });

  it('validates severity, description and honeypot query IDs', async () => {
    const base = `/organizations/${orgs[0]}/events`;
    const event = { honeypotId: potId, sourceIp: '192.0.2.1', eventType: 'TEST' };
    await api(tokens[0], 'post', base)
      .send({ ...event, severity: 'INVALID' })
      .expect(400);
    await api(tokens[0], 'post', base)
      .send({ ...event, description: 'x'.repeat(2049) })
      .expect(400);
    await api(tokens[0], 'get', `${base}?honeypotId=invalid`).expect(400);
    await api(tokens[0], 'get', `${base}?honeypotId=${potId}`).expect(200);
    await api(tokens[0], 'post', base)
      .send({ ...event, severity: 'HIGH' })
      .expect(201);
  });

  it('creates only one deployment for concurrent start requests', async () => {
    const base = `/organizations/${orgs[0]}/honeypots`;
    const created = await api(tokens[0], 'post', base)
      .send({ name: 'Concurrent test', typeId, ipAddress: '127.0.0.1' })
      .expect(201);
    const id = created.body.honeypotId;
    const responses = await Promise.all([
      api(tokens[0], 'post', `${base}/${id}/start`),
      api(tokens[0], 'post', `${base}/${id}/start`),
    ]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(
      await prisma.deployment.count({ where: { honeypotId: id, organizationId: orgs[0] } }),
    ).toBe(1);
  });

  it('paginates alerts with stable, non-overlapping pages', async () => {
    await prisma.alert.createMany({
      data: Array.from({ length: 3 }, () => ({
        eventId,
        organizationId: orgs[0],
        message: 'Pagination test',
        isRead: false,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      })),
    });
    const base = `/organizations/${orgs[0]}/alerts`;
    const first = await api(tokens[0], 'get', `${base}?page=1&limit=2`).expect(200);
    const second = await api(tokens[0], 'get', `${base}?page=2&limit=2`).expect(200);
    expect(first.body.total).toBe(4);
    expect(second.body.total).toBe(4);
    const ids = [...first.body.items, ...second.body.items].map(
      (a: { alertId: string }) => a.alertId,
    );
    expect(new Set(ids).size).toBe(4);
    await api(tokens[0], 'get', `${base}?limit=101`).expect(400);
    await api(tokens[0], 'get', `${base}?page=0`).expect(400);
  });

  it('seeds SSH and HTTP idempotently across concurrent runs', async () => {
    const count = (typeName: string) => prisma.honeypotType.count({ where: { typeName } });
    const before = await Promise.all(['SSH', 'HTTP'].map(count));
    const run = () => promisify(execFile)(process.execPath, [resolve('prisma/seed.cjs')]);
    await Promise.all([run(), run()]);
    await run();
    expect(await Promise.all(['SSH', 'HTTP'].map(count))).toEqual(
      before.map((n) => Math.max(1, n)),
    );
  });
});
