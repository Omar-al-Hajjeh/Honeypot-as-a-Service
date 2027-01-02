import { severityForEventType } from './event-severity';

describe('severityForEventType', () => {
  it.each([
    ['cowrie.session.connect', 'LOW'],
    ['cowrie.login.failed', 'LOW'],
    ['cowrie.login.success', 'HIGH'],
    ['cowrie.command.input', 'HIGH'],
    ['cowrie.session.file_download', 'CRITICAL'],
    ['cowrie.session.file_upload', 'CRITICAL'],
    ['cowrie.unknown', 'LOW'],
    ['unknown', 'LOW'],
    ['toString', 'LOW'],
  ])('maps %s to %s', (eventType, severity) => {
    expect(severityForEventType(eventType)).toBe(severity);
  });
});
