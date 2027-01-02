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
  throw new Error('Flood protection e2e tests require a dedicated test database');
}

describe('Ingest flood protection (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let userId: string;
  let orgId: string;
  let typeId: number;
  const previous = {
    limit: process.env.INGEST_RATE_LIMIT,
    rateWindow: process.env.INGEST_RATE_WINDOW_SECONDS,
    alertWindow: process.env.ALERT_WINDOW_SECONDS,
  };
  const api = (path: string) => request(app.getHttpServer()).post(`/api/v1${path}`)
    .set('Authorization', `Bearer ${token}`);
  const createSensor = async () => {
    const pot = await api(`/organizations/${orgId}/honeypots`)
      .send({ name: 'SSH', typeId, ipAddress: '127.0.0.1' }).expect(201);
    const key = await api(`/organizations/${orgId}/honeypots/${pot.body.honeypotId}/ingest-key`).expect(201);
    return { key: key.body.key as string, pot: pot.body.honeypotId as string };
  };
  const submit = (key: string, externalEventId: string, sourceIp = '192.0.2.1', eventType = 'cowrie.login.success') =>
    request(app.getHttpServer()).post('/api/v1/ingest/events')
      .set('Authorization', `Bearer ${key}`)
      .send({ externalEventId, sourceIp, eventType, timestamp: '2026-01-02T03:04:05Z' });

  beforeAll(async () => {
    process.env.INGEST_RATE_LIMIT = '10';
    process.env.INGEST_RATE_WINDOW_SECONDS = '60';
    process.env.ALERT_WINDOW_SECONDS = '300';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    const registered = await request(app.getHttpServer()).post('/api/v1/auth/register')
      .send({ name: 'Flood test', email: `flood-${randomUUID()}@example.com`, password: 'A-long-test-password-123!' }).expect(201);
    token = registered.body.accessToken;
    userId = registered.body.user.userId;
    const org = await api('/organizations').send({ name: 'Flood test' }).expect(201);
    orgId = org.body.organizationId;
    const type = await prisma.honeypotType.create({ data: { typeName: `flood-${randomUUID()}` } });
    typeId = type.typeId;
  }, 30000);

  afterAll(async () => {
    if (prisma && orgId) {
      const organizationId = orgId;
      await prisma.alert.deleteMany({ where: { organizationId } });
      await prisma.alertWindow.deleteMany({ where: { organizationId } });
      await prisma.alertRule.deleteMany({ where: { organizationId } });
      await prisma.attackEvent.deleteMany({ where: { organizationId } });
      await prisma.honeypotIngestKey.deleteMany({ where: { honeypot: { organizationId } } });
      await prisma.honeypot.deleteMany({ where: { organizationId } });
      await prisma.invitation.deleteMany({ where: { organizationId } });
      await prisma.membership.deleteMany({ where: { organizationId } });
      await prisma.organization.delete({ where: { organizationId } });
    }
    if (prisma && typeId) await prisma.honeypotType.delete({ where: { typeId } });
    if (prisma && userId) await prisma.user.delete({ where: { userId } });
    if (app) await app.close();
    for (const [name, value] of Object.entries({
      INGEST_RATE_LIMIT: previous.limit,
      INGEST_RATE_WINDOW_SECONDS: previous.rateWindow,
      ALERT_WINDOW_SECONDS: previous.alertWindow,
    })) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it('returns 429 for a busy key while another key and a new rate window remain usable', async () => {
    const first = await createSensor();
    const second = await createSensor();
    for (let i = 0; i < 10; i++) await submit(first.key, `rate-${i}`).expect(201);
    await submit(first.key, 'rate-over').expect(429);
    await submit(second.key, 'other-key').expect(201);
    expect(await prisma.attackEvent.count({ where: { honeypotId: first.pot } })).toBe(10);

    await prisma.ingestRateBucket.updateMany({
      where: { key: { honeypotId: first.pot } },
      data: { windowStartedAt: new Date(Date.now() - 61000) },
    });
    await submit(first.key, 'rate-over').expect(201);
    expect(await prisma.attackEvent.count({ where: { honeypotId: first.pot } })).toBe(11);
  }, 30000);

  it('stores concurrent matching events while suppressing alerts per rule, honeypot and IP', async () => {
    const sensor = await createSensor();
    const otherSensor = await createSensor();
    await api(`/organizations/${orgId}/alert-rules`)
      .send({ name: 'Successful login', eventType: 'cowrie.login.success' }).expect(201);
    await api(`/organizations/${orgId}/alert-rules`)
      .send({ name: 'Command', eventType: 'cowrie.command.input' }).expect(201);

    const responses = await Promise.all(Array.from({ length: 6 }, (_, i) => submit(sensor.key, `burst-${i}`).expect(201)));
    expect(new Set(responses.map((r) => r.body.eventId)).size).toBe(6);
    const alertCount = () => prisma.alert.count({ where: { organizationId: orgId } });
    expect(await prisma.attackEvent.count({ where: { honeypotId: sensor.pot } })).toBe(6);
    expect(await alertCount()).toBe(1);
    const retry = await submit(sensor.key, 'burst-0').expect(201);
    expect(retry.body).toMatchObject({ eventId: responses[0].body.eventId, duplicate: true });
    expect(await alertCount()).toBe(1);

    await submit(sensor.key, 'different-ip', '192.0.2.2').expect(201);
    expect(await alertCount()).toBe(2);
    await prisma.alertWindow.updateMany({
      where: { honeypotId: sensor.pot, sourceIp: '192.0.2.1' },
      data: { lastAlertAt: new Date(Date.now() - 301000) },
    });
    await submit(sensor.key, 'new-window').expect(201);
    expect(await alertCount()).toBe(3);
    await submit(sensor.key, 'different-rule', '192.0.2.1', 'cowrie.command.input').expect(201);
    await submit(otherSensor.key, 'different-pot').expect(201);
    expect(await alertCount()).toBe(5);
  }, 30000);

  it('enforces the rate limit under concurrent requests', async () => {
    const sensor = await createSensor();
    const responses = await Promise.all(Array.from({ length: 14 }, (_, i) => submit(sensor.key, `parallel-${i}`)));
    expect(responses.filter((r) => r.status === 201)).toHaveLength(10);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(4);
    expect(await prisma.attackEvent.count({ where: { honeypotId: sensor.pot } })).toBe(10);
  }, 30000);

  it('claims one alert window for concurrent authenticated events with equivalent IPv6 addresses', async () => {
    const sensor = await createSensor();
    const rule = await api(`/organizations/${orgId}/alert-rules`)
      .send({ name: 'File transfer', eventType: 'cowrie.session.file_download' }).expect(201);
    const events = await Promise.all(Array.from({ length: 6 }, (_, i) =>
      api(`/organizations/${orgId}/events`).send({
        honeypotId: sensor.pot,
        sourceIp: i % 2 ? '2001:db8::1' : '2001:0db8:0:0:0:0:0:1',
        eventType: 'cowrie.session.file_download',
        severity: 'CRITICAL',
      }).expect(201),
    ));
    expect(new Set(events.map((event) => event.body.eventId)).size).toBe(6);
    expect(await prisma.alert.count({ where: { ruleId: rule.body.ruleId } })).toBe(1);
  }, 30000);
});
