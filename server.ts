import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

let genAIClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  if (!genAIClient) {
    genAIClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return genAIClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Chat tutor and content assistant handler
  const handleChatRequest = async (req: express.Request, res: express.Response) => {
    const { messages = [] } = req.body;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const sendChunk = (text: string) => {
      const payload = {
        choices: [
          {
            delta: {
              content: text,
            },
          },
        ],
      };
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    const ai = getGenAI();

    if (!ai) {
      // Fallback if no API key is provided
      const lastUserMsg = [...messages].reverse().find((m: { role: string; content: string }) => m.role === "user")?.content || "";
      let mockReply = "";

      if (lastUserMsg.toLowerCase().includes("paraphrase")) {
        const textToParaphrase = lastUserMsg.replace(/^.*paraphrase.*?:/i, "").trim() || lastUserMsg;
        mockReply = `Here is a polished, professional paraphrase:\n\n"${textToParaphrase.replace(/very /gi, "exceptionally ").replace(/good/gi, "exemplary")}"\n\n*(To enable live Gemini AI generation, add your GEMINI_API_KEY in the project settings)*`;
      } else if (lastUserMsg.toLowerCase().includes("formula")) {
        mockReply = `=IFERROR(VLOOKUP(A2, Sheet2!A:B, 2, FALSE), "Not Found")\n\n**Explanation:**\nThis formula searches for the value in cell A2 within column A of Sheet2 and returns the corresponding value from column B. If no match is found, it returns "Not Found" rather than an error.\n\n*(Add your GEMINI_API_KEY in project settings for custom AI generation)*`;
      } else {
        mockReply = `Hello! Great to practice with you. I received your message: "${lastUserMsg || "Hello!"}". Let's continue practicing English speaking and writing together!\n\n*(Tip: Add your GEMINI_API_KEY in project settings to unlock full real-time conversational intelligence!)*`;
      }

      // Simulate streaming for smooth UX
      const words = mockReply.split(" ");
      for (const word of words) {
        sendChunk(word + " ");
        await new Promise((r) => setTimeout(r, 40));
      }
      res.write("data: [DONE]\n\n");
      res.end();
      return;
    }

    try {
      // Transform incoming messages into Gemini prompt contents
      const systemInstruction = "You are LinguaGlow, an expert AI assistant specializing in English tutoring, text paraphrasing, and Excel formula creation. When users ask to paraphrase text, provide clear, refined, natural, and professional rewrites while retaining the original meaning. When users ask for Excel formulas, provide the exact formula and a clear explanation. When users practice speaking or conversational English, respond warmly, supportively, and provide helpful grammatical feedback. Be concise, polite, and helpful.";

      // Format conversation contents for Gemini
      const contents = messages.map((m: { role: string; content: string }) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

      const responseStream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents: contents.length > 0 ? contents : [{ role: "user", parts: [{ text: "Hello!" }] }],
        config: {
          systemInstruction,
        },
      });

      for await (const chunk of responseStream) {
        const text = chunk.text;
        if (text) {
          sendChunk(text);
        }
      }

      res.write("data: [DONE]\n\n");
      res.end();
    } catch (err: unknown) {
      console.error("Gemini stream error:", err);
      const errorMessage = err instanceof Error ? err.message : "Internal AI processing error";
      sendChunk(`\n\n[Error generating response: ${errorMessage}]`);
      res.write("data: [DONE]\n\n");
      res.end();
    }
  };

  // Synonym suggestion endpoint (like QuillBot interactive word click)
  app.post("/api/synonyms", async (req, res) => {
    const { word, sentence = "" } = req.body;
    if (!word) {
      return res.status(400).json({ error: "Word is required" });
    }

    const ai = getGenAI();
    if (!ai) {
      // Offline fallback dictionary for common words
      const cleanWord = word.toLowerCase().replace(/[^a-z]/g, "");
      const offlineThesaurus: Record<string, string[]> = {
        important: ["crucial", "essential", "vital", "significant", "paramount", "key"],
        good: ["great", "excellent", "superb", "fine", "high-quality", "favorable"],
        bad: ["suboptimal", "adverse", "unfavorable", "poor", "detrimental", "inadequate"],
        help: ["assist", "aid", "support", "facilitate", "guide", "bolster"],
        make: ["create", "generate", "produce", "construct", "formulate", "establish"],
        change: ["alter", "modify", "adjust", "transform", "revise", "adapt"],
        show: ["demonstrate", "illustrate", "exhibit", "reveal", "display", "indicate"],
        use: ["utilize", "apply", "employ", "leverage", "harness", "deploy"],
        fast: ["rapid", "swift", "expeditious", "speedy", "brisk", "prompt"],
        new: ["novel", "modern", "contemporary", "fresh", "latest", "innovative"],
        big: ["substantial", "extensive", "massive", "sizeable", "considerable"],
        small: ["compact", "modest", "minor", "diminutive", "concise"],
        improve: ["enhance", "boost", "elevate", "refine", "upgrade", "advance"],
        problem: ["issue", "challenge", "obstacle", "complication", "dilemma"],
        result: ["outcome", "consequence", "effect", "finding", "aftermath"],
      };

      const found = offlineThesaurus[cleanWord] || [
        `${word} (alternative)`,
        `refined ${word}`,
        `adapted ${word}`,
      ];
      return res.json({ word, synonyms: found });
    }

    try {
      const prompt = `Given the word "${word}" used in this sentence context: "${sentence}"
Return a JSON array of 5 to 7 accurate, natural synonyms or alternative phrasings that can fit into this exact context.
Output ONLY valid JSON array of strings, nothing else. Example: ["crucial", "essential", "vital"]`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
        },
      });

      const text = response.text || "[]";
      let synonyms: string[] = [];
      try {
        synonyms = JSON.parse(text);
        if (!Array.isArray(synonyms)) synonyms = [];
      } catch {
        synonyms = [];
      }

      res.json({ word, synonyms });
    } catch (e: unknown) {
      console.error("Synonyms error:", e);
      res.json({ word, synonyms: [] });
    }
  });

  // Register endpoints
  app.post("/api/chat-tutor", handleChatRequest);
  app.post("/functions/v1/chat-tutor", handleChatRequest);

  // Vite middleware in dev / static serve in prod
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // In Express v5, wildcard route is '*all'
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
