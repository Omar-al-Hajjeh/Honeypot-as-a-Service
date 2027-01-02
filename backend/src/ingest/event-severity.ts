import { EVENT_SEVERITIES } from '../events/dto/create-event.dto';

export function severityForEventType(eventType: string): (typeof EVENT_SEVERITIES)[number] {
  switch (eventType.trim()) {
    case 'cowrie.login.success':
    case 'cowrie.command.input':
      return 'HIGH';
    case 'cowrie.session.file_download':
    case 'cowrie.session.file_upload':
      return 'CRITICAL';
    case 'cowrie.session.connect':
    case 'cowrie.login.failed':
    default:
      return 'LOW';
  }
}
