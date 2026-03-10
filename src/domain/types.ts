import { z } from "zod";

export const toneSchema = z.enum(["direct", "warm"]);

export const cliInputSchema = z.object({
  recipientName: z.string().trim().min(1).max(80),
  companyName: z.string().trim().min(1).max(120),
  companyDescription: z.string().trim().min(20).max(600),
  tone: toneSchema,
});

export type CliInput = z.infer<typeof cliInputSchema>;
export type Tone = z.infer<typeof toneSchema>;

export const companyAnalysisSchema = z.object({
  vertical: z.string().trim().min(1).nullable().optional(),
  companyType: z.string().trim().min(1).nullable().optional(),
  operatingRegions: z.array(z.string().trim().min(1)).default([]),
  supportMotion: z.string().trim().min(1).nullable().optional(),
  isCryptoRelated: z.boolean().nullable().optional(),
  kycAmlIntensity: z.string().trim().min(1).nullable().optional(),
  confidence: z.number().min(0).max(1),
});

export type CompanyAnalysis = z.infer<typeof companyAnalysisSchema>;

export const researchNotesSchema = z.object({
  sectorSummary: z.string().min(1),
  supportPainPoints: z.array(z.string().min(1)).min(1).max(5),
  outreachAngle: z.string().min(1),
});

export type ResearchNotes = z.infer<typeof researchNotesSchema>;

export const generatedCandidateSchema = z.object({
  angle: z.string().min(1).max(120),
  body: z.string().min(1),
});

export type GeneratedCandidate = z.infer<typeof generatedCandidateSchema>;

export type HelperConfidenceTier = "high" | "medium" | "low";
export type RunConfidence = "high" | "medium" | "low";

export type HelperLookupResult =
  | {
      status: "available";
      analysis: CompanyAnalysis;
      attempts: number;
      elapsedMs: number;
    }
  | {
      status: "unavailable";
      attempts: number;
      elapsedMs: number;
      error: string;
    };
