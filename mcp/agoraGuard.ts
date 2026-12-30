import { AGENT_POLICY, isAgoraWritePath, isAgoraWriteTool } from '../contracts/agentPolicy.js';
import { fail, type ToolOutcome } from './types.js';

export const AGORA_WRITE_DENIED =
  'El Ágora es de solo lectura para agentes. Publicar, responder, editar o escribir en el Ágora es una acción humana.';

export const agoraWriteDenied = (): ToolOutcome =>
  fail(`${AGORA_WRITE_DENIED} ${AGENT_POLICY.agora.regla}`);

export const rejectAgoraWriteTool = (name: string): ToolOutcome | null =>
  isAgoraWriteTool(name) ? agoraWriteDenied() : null;

export const rejectAgoraWritePath = (method: string, parts: string[]): { status: number; body: Record<string, unknown> } | null => {
  const verb = method.toUpperCase();
  if (verb === 'GET' || verb === 'OPTIONS' || verb === 'HEAD') return null;
  if (parts[0] === 'agora' || (parts[0] === 'feed' && parts.length > 1) || isAgoraWritePath(parts)) {
    return { status: 403, body: { error: AGORA_WRITE_DENIED, politica: AGENT_POLICY.agora } };
  }
  return null;
};
