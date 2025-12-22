import type { Express } from "express";
import { createServer, type Server } from "node:http";
import OpenAI, { toFile } from "openai";
import multer from "multer";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { db } from "./db";
import { userStats } from "@shared/schema";
import { eq, sql } from "drizzle-orm";

const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).substring(2)}`;
      cb(null, `voice-${uniqueSuffix}${path.extname(file.originalname) || '.m4a'}`);
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['audio/m4a', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/x-m4a', 'audio/aac'];
    if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(m4a|mp3|wav|webm|ogg|aac|mp4)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid audio file type'));
    }
  },
});

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  nl: "Dutch",
  fr: "French",
  de: "German",
  es: "Spanish",
  it: "Italian",
  pt: "Portuguese",
  pl: "Polish",
  tr: "Turkish",
  ar: "Arabic",
};

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/parse-task", async (req, res) => {
    try {
      const { input, language = "en" } = req.body;

      if (!input || typeof input !== "string") {
        return res.status(400).json({ error: "Input is required" });
      }

      const now = new Date();
      const langName = LANGUAGE_NAMES[language] || "English";
      
      const systemPrompt = `You are a task extraction assistant. Extract ALL separate tasks from the user's input.

LANGUAGE: You MUST respond in ${langName}. All task titles and notes MUST be in ${langName}.
Current date/time: ${now.toISOString()}
Timezone: Europe/Brussels

Rules:
1. IMPORTANT: If the user mentions multiple separate activities, create MULTIPLE tasks. Look for:
   - Conjunctions like "and", "en", "und", "et", "also", "plus", "ook"
   - Multiple locations, stores, or places mentioned
   - Multiple days or times mentioned for different activities
   - Separate sentences or clauses describing different actions
2. Task titles must be SHORT and actionable (max 50 chars, prefer under 40)
   - Good: "Brico bezoeken" or "Visit Brico"
   - Bad: "I need to go to the Brico store to buy some things"
3. Keep original language terms for names, places, stores (Brico, Hubo, etc.)
4. Determine the deadline based on any time references:
   - Clear deadline ("tomorrow", "morgen", "before Friday"): due_source = "explicit"
   - Fuzzy timeframe ("this month", "soon", "binnenkort"): due_source = "inferred"
   - No time info: deadline = 7 days from now, due_source = "default"
5. Notes are optional, only include if there's useful context (max 150 chars)

Respond with valid JSON only:
{
  "tasks": [
    {
      "title": "string - short actionable title in ${langName}",
      "due_at": "string - ISO 8601 date format",
      "due_source": "explicit" | "inferred" | "default",
      "notes": "string or null"
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: input },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 512,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return res.status(500).json({ error: "No response from AI" });
      }

      const parsed = JSON.parse(content);
      res.json(parsed);
    } catch (error) {
      console.error("Error parsing task:", error);
      res.status(500).json({ error: "Failed to parse task" });
    }
  });

  app.get("/api/stats/:deviceId", async (req, res) => {
    try {
      const { deviceId } = req.params;
      
      if (!deviceId) {
        return res.status(400).json({ error: "Device ID is required" });
      }

      const [stats] = await db
        .select()
        .from(userStats)
        .where(eq(userStats.deviceId, deviceId));

      if (!stats) {
        const [newStats] = await db
          .insert(userStats)
          .values({ deviceId, doneCount: 0 })
          .returning();
        return res.json({ doneCount: newStats.doneCount });
      }

      res.json({ doneCount: stats.doneCount });
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  app.post("/api/stats/:deviceId/increment-done", async (req, res) => {
    try {
      const { deviceId } = req.params;
      
      if (!deviceId) {
        return res.status(400).json({ error: "Device ID is required" });
      }

      const [updated] = await db
        .insert(userStats)
        .values({ deviceId, doneCount: 1 })
        .onConflictDoUpdate({
          target: userStats.deviceId,
          set: { doneCount: sql`${userStats.doneCount} + 1` },
        })
        .returning();

      res.json({ doneCount: updated.doneCount });
    } catch (error) {
      console.error("Error incrementing done count:", error);
      res.status(500).json({ error: "Failed to increment done count" });
    }
  });

  app.post("/api/voice/transcribe", upload.single("audio"), async (req, res) => {
    let filePath: string | undefined;
    
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No audio file provided" });
      }
      
      filePath = req.file.path;
      const languageHint = req.body.language || undefined;
      
      const fileStream = fs.createReadStream(filePath);
      const file = await toFile(fileStream, req.file.originalname || "audio.m4a");
      
      const transcription = await openai.audio.transcriptions.create({
        model: "whisper-1",
        file,
        language: languageHint && languageHint !== "auto" ? languageHint : undefined,
        response_format: "verbose_json",
      });
      
      fs.unlink(filePath, () => {});
      
      res.json({
        text: transcription.text,
        detected_language: transcription.language || languageHint || "en",
      });
    } catch (error) {
      console.error("Error transcribing audio:", error);
      
      if (filePath) {
        fs.unlink(filePath, () => {});
      }
      
      res.status(500).json({ error: "Failed to transcribe audio" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
