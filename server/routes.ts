import type { Express } from "express";
import { createServer, type Server } from "node:http";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/parse-task", async (req, res) => {
    try {
      const { input } = req.body;

      if (!input || typeof input !== "string") {
        return res.status(400).json({ error: "Input is required" });
      }

      const now = new Date();
      const systemPrompt = `You are a task extraction assistant. Extract ALL separate tasks from the user's input.

Current date/time: ${now.toISOString()}
Timezone: Europe/Brussels

Rules:
1. IMPORTANT: If the user mentions multiple separate activities, create MULTIPLE tasks. Look for:
   - Conjunctions like "and", "en", "also", "plus", "ook"
   - Multiple locations, stores, or places mentioned
   - Multiple days or times mentioned for different activities
   - Separate sentences or clauses describing different actions
2. Extract a clear, actionable task title for each task (keep it concise, max 60 chars)
3. Determine the deadline based on any time references
4. If a clear deadline is given (specific date, "before Friday", "tomorrow", "overmorgen"), use it with due_source: "explicit"
5. If a fuzzy timeframe is given ("this month", "sometime soon"), pick a reasonable date and use due_source: "inferred"
6. If no time info at all, set deadline to 7 days from now with due_source: "default"
7. Extract any context or notes (who it's for, additional details)

Examples of multiple tasks:
- "Go to Brico day after tomorrow and Hubo the day after" = 2 tasks
- "Call mom and finish the report by Friday" = 2 tasks
- "I need to buy groceries, pick up the kids, and send that email" = 3 tasks

Respond with valid JSON only:
{
  "tasks": [
    {
      "title": "string - the task title",
      "due_at": "string - ISO 8601 date format",
      "due_source": "explicit" | "inferred" | "default",
      "notes": "string or null - any additional context"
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

  const httpServer = createServer(app);
  return httpServer;
}
