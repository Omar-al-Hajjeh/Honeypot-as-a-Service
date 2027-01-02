import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import * as dotenv from 'dotenv';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

dotenv.config({ path: '.env.test' });
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !new URL(databaseUrl).pathname.toLowerCase().includes('test')) {
  throw new Error('Alert rule e2e tests require a dedicated test database');
}

describe('Organization alert rules (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const tokens: string[] = [];
  const orgs: string[] = [];
  const users: string[] = [];
  let potId: string;
  let typeId: number;
  const api = (user: number, method: 'get' | 'post' | 'patch' | 'delete', path: string) =>
    request(app.getHttpServer())
      [method](`/api/v1${path}`)
      .set('Authorization', `Bearer ${tokens[user]}`);
  const base = () => `/organizations/${orgs[0]}`;
  const createRule = (body: object) => api(0, 'post', `${base()}/alert-rules`).send(body);
  const createEvent = (eventType: string, severity?: string) =>
    api(0, 'post', `${base()}/events`).send({
      honeypotId: potId,
      sourceIp: '192.0.2.1',
      eventType,
      severity,
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    for (let i = 0; i < 3; i++) {
      const registered = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          name: 'Alert test',
          email: `alert-${randomUUID()}@example.com`,
          password: 'A-long-test-password-123!',
        })
        .expect(201);
      tokens.push(registered.body.accessToken);
      users.push(registered.body.user.userId);
    }
    for (let i = 0; i < 2; i++) {
      const org = await api(i, 'post', '/organizations').send({ name: 'Alert test' }).expect(201);
      orgs.push(org.body.organizationId);
    }
    const type = await prisma.honeypotType.create({ data: { typeName: `alert-${randomUUID()}` } });
    typeId = type.typeId;
    const pot = await api(0, 'post', `${base()}/honeypots`)
      .send({ name: 'SSH', typeId, ipAddress: '127.0.0.1' })
      .expect(201);
    potId = pot.body.honeypotId;
    const invitation = await api(0, 'post', `${base()}/invitations`)
      .send({
        email: (await prisma.user.findUniqueOrThrow({ where: { userId: users[2] } })).email,
        role: 'VIEWER',
      })
      .expect(201);
    await api(2, 'post', '/invitations/accept').send({ token: invitation.body.token }).expect(201);
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      const organizationId = { in: orgs };
      await prisma.alert.deleteMany({ where: { organizationId } });
      await prisma.alertRule.deleteMany({ where: { organizationId } });
      await prisma.attackEvent.deleteMany({ where: { organizationId } });
      await prisma.honeypotIngestKey.deleteMany({ where: { honeypot: { organizationId } } });
      await prisma.honeypot.deleteMany({ where: { organizationId } });
      await prisma.invitation.deleteMany({ where: { organizationId } });
      await prisma.membership.deleteMany({ where: { organizationId } });
      await prisma.organization.deleteMany({ where: { organizationId } });
      if (typeId) await prisma.honeypotType.delete({ where: { typeId } });
      await prisma.user.deleteMany({ where: { userId: { in: users } } });
    }
    if (app) await app.close();
  });

  it('validates rules and restricts configuration to organization admins', async () => {
    await createRule({ name: 'No condition' }).expect(400);
    await createRule({ name: 'Invalid', severity: 'UNKNOWN' }).expect(400);
    await createRule({ name: '  ', eventType: 'ssh.test' }).expect(400);
    await api(1, 'get', `${base()}/alert-rules`).expect(403);
    await api(2, 'get', `${base()}/alert-rules`).expect(200);
    await api(2, 'post', `${base()}/alert-rules`)
      .send({ name: 'Denied', severity: 'HIGH' })
      .expect(403);
    const rule = await createRule({
      name: 'SSH high',
      eventType: 'ssh.test',
      severity: 'HIGH',
    }).expect(201);
    await api(1, 'patch', `/organizations/${orgs[1]}/alert-rules/${rule.body.ruleId}`)
      .send({ enabled: false })
      .expect(404);
    await api(2, 'delete', `${base()}/alert-rules/${rule.body.ruleId}`).expect(403);
    await api(0, 'patch', `${base()}/alert-rules/${rule.body.ruleId}`)
      .send({ eventType: null })
      .expect(200);
    await api(0, 'patch', `${base()}/alert-rules/${rule.body.ruleId}`)
      .send({ severity: null })
      .expect(400);
    await api(0, 'delete', `${base()}/alert-rules/${rule.body.ruleId}`).expect(200);
    await api(0, 'patch', `${base()}/alert-rules/${rule.body.ruleId}`)
      .send({ enabled: true })
      .expect(404);
  });

  it('creates one alert for matching events and preserves the condition and read timestamp', async () => {
    const first = await createRule({
      name: 'SSH high',
      eventType: 'ssh.match',
      severity: 'HIGH',
    }).expect(201);
    const second = await createRule({
      name: 'Second match',
      eventType: 'ssh.match',
      severity: 'HIGH',
    }).expect(201);
    const winner = await prisma.alertRule.findFirstOrThrow({
      where: { ruleId: { in: [first.body.ruleId, second.body.ruleId] } },
      orderBy: [{ createdAt: 'asc' }, { ruleId: 'asc' }],
    });
    await createRule({ name: 'Disabled', eventType: 'ssh.disabled', enabled: false }).expect(201);
    const unmatched = await createEvent('ssh.match', 'LOW').expect(201);
    const disabled = await createEvent('ssh.disabled').expect(201);
    const matched = await createEvent('ssh.match', 'HIGH').expect(201);
    const count = (eventId: string) => prisma.alert.count({ where: { eventId } });
    expect(await count(unmatched.body.eventId)).toBe(0);
    expect(await count(disabled.body.eventId)).toBe(0);
    expect(await count(matched.body.eventId)).toBe(1);
    const alert = await prisma.alert.findFirstOrThrow({ where: { eventId: matched.body.eventId } });
    expect(alert).toMatchObject({
      ruleId: winner.ruleId,
      ruleName: winner.name,
      ruleCondition: { eventType: 'ssh.match', severity: 'HIGH' },
      isRead: false,
      readAt: null,
    });
    await api(0, 'patch', `${base()}/alert-rules/${winner.ruleId}`)
      .send({ name: 'Renamed' })
      .expect(200);
    await api(0, 'delete', `${base()}/alert-rules/${winner.ruleId}`).expect(200);
    await api(2, 'patch', `${base()}/alerts/${alert.alertId}/read`).expect(403);
    await api(1, 'patch', `/organizations/${orgs[1]}/alerts/${alert.alertId}/read`).expect(404);
    const read = await api(0, 'patch', `${base()}/alerts/${alert.alertId}/read`).expect(200);
    expect(read.body).toMatchObject({ isRead: true, ruleName: winner.name });
    expect(read.body.readAt).toBeTruthy();
    const again = await api(0, 'patch', `${base()}/alerts/${alert.alertId}/read`).expect(200);
    expect(again.body.readAt).toBe(read.body.readAt);
    const listed = await api(2, 'get', `${base()}/alerts`).expect(200);
    expect(listed.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          alertId: alert.alertId,
          ruleCondition: { eventType: 'ssh.match', severity: 'HIGH' },
          readAt: read.body.readAt,
        }),
      ]),
    );
    const other = await api(1, 'get', `/organizations/${orgs[1]}/alerts`).expect(200);
    expect(other.body.total).toBe(0);
  });

  it('assigns Cowrie severity and creates only one alert on resubmission', async () => {
    await createRule({ name: 'High', severity: 'HIGH' }).expect(201);
    const key = await api(0, 'post', `${base()}/honeypots/${potId}/ingest-key`).expect(201);
    const body = {
      externalEventId: 'alert-retry',
      sourceIp: '192.0.2.2',
      eventType: 'cowrie.login.success',
      timestamp: '2026-01-02T03:04:05Z',
    };
    const submit = () =>
      request(app.getHttpServer())
        .post('/api/v1/ingest/events')
        .set('Authorization', `Bearer ${key.body.key}`)
        .send(body)
        .expect(201);
    const [a, b] = await Promise.all([submit(), submit()]);
    expect(a.body.eventId).toBe(b.body.eventId);
    expect([a.body.duplicate, b.body.duplicate].sort()).toEqual([false, true]);
    const event = await prisma.attackEvent.findUniqueOrThrow({ where: { eventId: a.body.eventId } });
    expect(event.severity).toBe('HIGH');
    expect(await prisma.alert.count({ where: { eventId: a.body.eventId } })).toBe(1);

    const override = await request(app.getHttpServer())
      .post('/api/v1/ingest/events')
      .set('Authorization', `Bearer ${key.body.key}`)
      .send({ ...body, externalEventId: 'alert-override', severity: 'LOW' })
      .expect(201);
    expect(await prisma.attackEvent.findUniqueOrThrow({ where: { eventId: override.body.eventId } }))
      .toMatchObject({ severity: 'HIGH' });
  });
});
