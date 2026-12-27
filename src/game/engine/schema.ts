// The complete list of things a browser may ask the server to do.
import { z } from 'zod';
import { CHALLENGE_KEYS } from '../config/achievements';
import { AGENT_STATS, AGENT_TYPES } from '../config/agents';
import { BUG_TYPES } from '../config/bugs';
import { EQUIPMENT_KEYS } from '../config/equipment';
import { COSMETIC_KEYS } from '../config/office';

const id = z.uuid();
const tier = z.number().int().min(1).max(20);
const volume = z.number().min(0).max(1);
const cosmetic = z.enum(COSMETIC_KEYS);
const command = <T extends string, S extends z.ZodRawShape>(type: T, shape: S) => z.strictObject({ type: z.literal(type), ...shape });

export const commandSchema = z.discriminatedUnion('type', [
  command('sync', {}),
  command('claim', { contractId: id, bugId: id }),
  command('release', { contractId: id, bugId: id }),
  command('repair', { contractId: id, bugId: id, solution: z.unknown() }),
  command('run_tests', { contractId: id }),
  command('scan', { contractId: id, fileIndex: z.number().int().min(0).max(50) }),
  command('deliver', { contractId: id }),
  command('accept', { contractId: id }),
  command('abandon', { contractId: id }),
  command('reroll', {}),
  command('squash', { contractId: id }),
  command('take_hotfix', { id }),
  command('fix_hotfix', { id, solution: z.unknown() }),
  command('buy_equipment', { key: z.enum(EQUIPMENT_KEYS), tier }),
  command('buy_office', { tier }),
  command('buy_cosmetic', { key: cosmetic }),
  command('hire', { agentType: z.enum(AGENT_TYPES), agentId: id }),
  command('upgrade_agent', { agentId: id, stat: z.enum(AGENT_STATS), tier }),
  command('assign_agent', { agentId: id, contractId: id.nullable() }),
  command('assign_bug', { agentId: id, contractId: id, bugId: id }),
  command('cancel_job', { jobId: id }),
  command('pause_agent', { agentId: id, paused: z.boolean() }),
  command('dismiss_agent', { agentId: id }),
  command('review', { jobId: id, approve: z.boolean() }),
  command('claim_challenge', { key: z.enum(CHALLENGE_KEYS) }),
  command('automation', { autoApprove: z.boolean().optional(), autoDeliver: z.boolean().optional(), autoAccept: z.boolean().optional() }),
  // Tabs and line breaks come along when a name is pasted, and PostgreSQL refuses to store a zero.
  command('rename', { company: z.string().overwrite((name) => name.replace(/\p{Cc}+/gu, ' ')).trim().min(1).max(32) }),
  command('settings', {
    settings: z.strictObject({
      music: volume, sfx: volume, ui: volume,
      motion: z.enum(['auto', 'reduced', 'full']),
      theme: cosmetic, trail: cosmetic, decor: z.array(cosmetic).max(COSMETIC_KEYS.length),
    }).partial(),
  }),
  /** Seconds of attention in the sitting that just ended. Analytics only. */
  command('session', { seconds: z.number().int().min(1).max(86_400) }),
  command('tutorial', { step: z.number().int().min(0).max(30).optional(), done: z.boolean().optional(), seen: z.enum(BUG_TYPES).optional() }),
]);
export type Command = z.infer<typeof commandSchema>;
