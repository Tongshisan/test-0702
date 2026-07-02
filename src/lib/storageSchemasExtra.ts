// MemoryStore schema for useWattMemory.ts
import { z } from "zod";

export const MemoryStoreSchema = z.object({
  recentTopics: z.array(z.string()).default([]),
  weakTopics: z.array(z.string()).default([]),
  strongTopics: z.array(z.string()).default([]),
  topicConfidence: z.record(z.string(), z.number()).default({}),
  pageHistory: z.array(z.object({
    page: z.string(),
    question: z.string(),
    answer: z.string(),
    ts: z.number(),
  }).passthrough()).default([]),
  quizResults: z.array(z.object({
    topic: z.string(),
    correct: z.boolean(),
    ts: z.number(),
  }).passthrough()).default([]),
  learnSections: z.array(z.object({
    section: z.string(),
    depth: z.string(),
    ts: z.number(),
  }).passthrough()).default([]),
  skillSignals: z.array(z.object({
    topic: z.string(),
    signal: z.string(),
    ts: z.number(),
  }).passthrough()).default([]),
  conversationCount: z.number().default(0),
  explicitMemories: z.array(z.record(z.string(), z.unknown())).default([]),
  sessionSignals: z.array(z.record(z.string(), z.unknown())).default([]),
  topicLastReinforced: z.record(z.string(), z.number()).default({}),
  patternCounts: z.record(z.string(), z.object({
    count: z.number(),
    lastAskedAt: z.number(),
    deepDiveOffered: z.boolean(),
  }).passthrough()).default({}),
}).passthrough();

// Region info — already in storageSchemas.ts but repeating for clarity
export const RegionInfoSchema = z.object({
  regionCode: z.string(),
  countryCode: z.string(),
  currency: z.string(),
  currencySymbol: z.string(),
  detected: z.boolean(),
  subRegion: z.string().optional(),
  subRegionCode: z.string().optional(),
}).passthrough();

// Palette planning destination
export const PlanningDestSchema = z.object({
  planning_destination: z.object({
    paletteId: z.string().optional(),
    expiresAt: z.string().nullable().optional(),
  }).passthrough().optional(),
}).passthrough();

// Dismissed flags record
export const DismissedFlagsSchema = z.record(z.string(), z.unknown()).default({});

// Dev JWT cache
export const DevJwtCacheSchema = z.object({
  token: z.string(),
  exp: z.number(),
}).passthrough();