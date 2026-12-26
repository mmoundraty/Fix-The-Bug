// Copies reference data from src/game/config into the database. Safe to run on every deploy.
import { PrismaPg } from '@prisma/adapter-pg';
import '../scripts/env';
import { PrismaClient } from '../src/generated/prisma/client';
import { ACHIEVEMENTS, ACHIEVEMENT_KEYS } from '../src/game/config/achievements';
import { AGENTS, AGENT_TYPES } from '../src/game/config/agents';
import { CONTRACTS, CONTRACT_KEYS, contractTier } from '../src/game/config/contracts';
import { EQUIPMENT, EQUIPMENT_KEYS } from '../src/game/config/equipment';

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });

const upsert = <T extends { key: string }>(rows: T[], write: (row: T) => Promise<unknown>) => Promise.all(rows.map(write));
try {
  await upsert(AGENT_TYPES.map((key) => ({ key, name: AGENTS[key].name, role: AGENTS[key].role, unlockLevel: AGENTS[key].unlockLevel })), (row) =>
    db.agentDefinition.upsert({ where: { key: row.key }, create: row, update: row }));
  await upsert(CONTRACT_KEYS.map((key) => ({ key, name: CONTRACTS[key].name, tier: contractTier(key), unlockLevel: CONTRACTS[key].level })), (row) =>
    db.contractDefinition.upsert({ where: { key: row.key }, create: row, update: row }));
  await upsert(EQUIPMENT_KEYS.map((key) => ({ key, name: EQUIPMENT[key].name, maxTier: EQUIPMENT[key].tiers.length - 1 })), (row) =>
    db.equipmentDefinition.upsert({ where: { key: row.key }, create: row, update: row }));
  await upsert(ACHIEVEMENT_KEYS.map((key) => ({ key, name: ACHIEVEMENTS[key].name, text: ACHIEVEMENTS[key].text })), (row) =>
    db.achievement.upsert({ where: { key: row.key }, create: row, update: row }));
  console.log(`Seeded ${AGENT_TYPES.length} agents, ${CONTRACT_KEYS.length} products, ${EQUIPMENT_KEYS.length} items, ${ACHIEVEMENT_KEYS.length} achievements.`);
} finally {
  await db.$disconnect();
}
