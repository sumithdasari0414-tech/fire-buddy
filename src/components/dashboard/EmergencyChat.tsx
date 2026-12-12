import { DemoFeatureUnavailable } from './DemoFeatureUnavailable';

export function EmergencyChat() {
  return (
    <DemoFeatureUnavailable
      title="Emergency guidance chat is unavailable"
      description="This demo has no qualified emergency operator, live emergency-service connection, verified building plan, or validated first-aid decision support. Do not rely on a chatbot for emergency instructions. If someone is in immediate danger, move to safety if possible and contact your local emergency services."
    />
  );
}
