export type EmergencyTopic = 'immediate-danger' | 'burn-care' | 'evacuation' | 'fire-safety' | 'reassurance' | 'general';

export function classifyEmergencyTopic(input: string): EmergencyTopic {
  const lower = input.toLowerCase();
  if (/smoke|trapped|burning|flame|explosion|emergency/.test(lower)) return 'immediate-danger';
  if (/burn|scald|hot liquid/.test(lower)) return 'burn-care';
  if (/exit|escape|evacuat|way out/.test(lower)) return 'evacuation';
  if (/fire|extinguish|suppress/.test(lower)) return 'fire-safety';
  if (/calm|scared|panic|afraid|stress|help/.test(lower)) return 'reassurance';
  return 'general';
}

export function getOfflineEmergencyGuidance(input: string): string {
  const topic = classifyEmergencyTopic(input);

  if (topic === 'immediate-danger') {
    return `If anyone is in immediate danger, leave the area now, warn others if you can do so safely, and contact local emergency services. Do not use elevators or re-enter a smoke-filled or burning building. FireWatch does not send an alert from this chat.`;
  }

  if (topic === 'burn-care') {
    return `For a burn, move away from the heat source and cool the area under clean, cool running water for 20 minutes. Do not use ice, butter, toothpaste, or break blisters. Seek urgent medical care for a large or deep burn, or one affecting the face, hands, feet, or joints. If there is immediate danger, contact local emergency services.`;
  }

  if (topic === 'evacuation') {
    return `Use the nearest safe exit and stairs, not an elevator. Stay low if there is smoke, close doors behind you if safe, and move well away from the building. Do not return inside. Follow instructions from emergency responders.`;
  }

  if (topic === 'fire-safety') {
    return `Evacuate and contact local emergency services if the fire is spreading, producing heavy smoke, or you are unsure it is safe. Only consider an extinguisher for a very small, contained fire when you have a clear escape route and know how to use it. Never use water on an electrical or cooking-oil fire.`;
  }

  if (topic === 'reassurance') {
    return `Move to a safer place first. If you can, take a slow breath in and a longer breath out, then focus on one immediate safe step. Ask someone nearby to stay with you. If anyone is in immediate danger, contact local emergency services.`;
  }

  return `I can offer general fire-safety guidance, but I cannot see your building or contact emergency services. If anyone may be in danger, move to safety and contact local emergency services. Tell me what is happening, without sharing names or exact addresses.`;
}