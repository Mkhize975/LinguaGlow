import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  Copy,
  Check,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  Upload,
  ClipboardPaste,
  Sparkles,
  RefreshCw,
  Eye,
  Sliders,
  Globe,
  HelpCircle,
  Clock,
  Zap,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export type ParaphraseMode =
  | "standard"
  | "fluency"
  | "formal"
  | "academic"
  | "simple"
  | "creative"
  | "expand"
  | "shorten";

interface ModeConfig {
  id: ParaphraseMode;
  label: string;
  badge?: string;
  description: string;
  tagline: string;
}

const MODES: ModeConfig[] = [
  {
    id: "standard",
    label: "Balanced",
    description: "Preserves natural sentence structure while upgrading key vocabulary",
    tagline: "Natural & balanced rewrite",
  },
  {
    id: "fluency",
    label: "Smooth Flow",
    description: "Fixes awkward phrasing, smooths transitions, and elevates readability",
    tagline: "Grammar & pacing polish",
  },
  {
    id: "formal",
    label: "Professional",
    description: "Adopts refined, executive vocabulary suitable for client and corporate communication",
    tagline: "Executive tone & precision",
  },
  {
    id: "academic",
    label: "Scholarly",
    badge: "Research",
    description: "Applies rigorous academic terminology and analytical sentence structures",
    tagline: "Formal scholarship & papers",
  },
  {
    id: "simple",
    label: "Clear & Direct",
    description: "Eliminates dense jargon to explain ideas in crisp, plain language",
    tagline: "Easy to understand",
  },
  {
    id: "creative",
    label: "Engaging",
    description: "Injects dynamic sentence rhythm, vivid descriptors, and compelling phrasing",
    tagline: "Vibrant & expressive",
  },
  {
    id: "expand",
    label: "Elaborate",
    description: "Builds out underlying points with richer descriptive context and depth",
    tagline: "Expands on ideas",
  },
  {
    id: "shorten",
    label: "Summarize",
    description: "Strips filler phrases to deliver core insights in punchy, concise sentences",
    tagline: "Concise & brief",
  },
];

const SYNONYM_LEVELS = [
  { level: 1, label: "Subtle", desc: "Minimal word changes, keeps core syntax" },
  { level: 2, label: "Moderate", desc: "Natural vocabulary substitution" },
  { level: 3, label: "Dynamic", desc: "Significant vocabulary transformation" },
  { level: 4, label: "Max Shift", desc: "Extensive restructuring and new phrasing" },
];

const SAMPLE_TEXTS = [
  {
    title: "Project Update",
    text: "Our development sprint has hit a brief roadblock with the database sync, but our engineering group is pushing out a reliable hotfix by early tomorrow morning to keep the launch on schedule.",
  },
  {
    title: "Research Paper",
    text: "Modern transformer models continue to revolutionize natural language processing workflows, yet maintaining contextual accuracy during automated paraphrasing remains an active area of empirical study.",
  },
  {
    title: "Customer Support Note",
    text: "Thanks for reaching out about your subscription renewal issue. We reviewed your account and resolved the billing discrepancy so you can keep using all features without interruption.",
  },
];

const DIALECTS = [
  { id: "us", label: "US English", flag: "🇺🇸" },
  { id: "uk", label: "UK English", flag: "🇬🇧" },
  { id: "ca", label: "Canadian", flag: "🇨🇦" },
  { id: "au", label: "Australian", flag: "🇦🇺" },
];

interface WordToken {
  id: string;
  original: string;
  clean: string;
  isChanged: boolean;
  isStructural: boolean;
  prefix: string;
  suffix: string;
}

export const ParaphraserView = () => {
  const [inputText, setInputText] = useState("");
  const [paraphrasedText, setParaphrasedText] = useState("");
  const [activeMode, setActiveMode] = useState<ParaphraseMode>("standard");
  const [synonymLevel, setSynonymLevel] = useState<number>(2);
  const [selectedDialect, setSelectedDialect] = useState<string>("us");
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showDiffView, setShowDiffView] = useState(false);

  // Popover state for word replacement
  const [, setActiveWordToken] = useState<WordToken | null>(null);
  const [wordSynonyms, setWordSynonyms] = useState<string[]>([]);
  const [isLoadingSynonyms, setIsLoadingSynonyms] = useState(false);
  const [customWordInput, setCustomWordInput] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();

  // Metrics
  const inputWordCount = inputText.trim() ? inputText.trim().split(/\s+/).length : 0;
  const inputCharCount = inputText.length;
  const outputWordCount = paraphrasedText.trim() ? paraphrasedText.trim().split(/\s+/).length : 0;

  // Split paraphrased text into tokens for interactive word highlighting
  const tokens: WordToken[] = (() => {
    if (!paraphrasedText.trim()) return [];

    const inputWordsSet = new Set(
      inputText
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean)
    );

    const rawWords = paraphrasedText.split(/\s+/);
    return rawWords.map((raw, index) => {
      const match = raw.match(/^([^a-zA-Z0-9]*)(.*?)([^a-zA-Z0-9]*)$/);
      const prefix = match ? match[1] : "";
      const clean = match ? match[2] : raw;
      const suffix = match ? match[3] : "";

      const lowerClean = clean.toLowerCase();
      const isWord = clean.length > 0;
      const isChanged = isWord && !inputWordsSet.has(lowerClean);
      // Mark structural transition words
      const structuralWords = new Set([
        "however",
        "moreover",
        "furthermore",
        "consequently",
        "specifically",
        "therefore",
        "additionally",
        "meanwhile",
        "nevertheless",
        "subsequently",
        "thus",
        "accordingly",
        "similarly",
      ]);
      const isStructural = isChanged && structuralWords.has(lowerClean);

      return {
        id: `token-${index}-${clean}`,
        original: raw,
        clean,
        isChanged,
        isStructural,
        prefix,
        suffix,
      };
    });
  })();

  // Calculate statistics
  const changedWordsCount = tokens.filter((t) => t.isChanged).length;
  const changePercentage = outputWordCount > 0 ? Math.round((changedWordsCount / outputWordCount) * 100) : 0;
  const readingTimeSec = Math.max(1, Math.round((outputWordCount / 200) * 60));

  const handleParaphrase = useCallback(
    async (overrideMode?: ParaphraseMode) => {
      const modeToUse = overrideMode || activeMode;
      if (!inputText.trim()) {
        toast({
          title: "Input Required",
          description: "Please type or paste text into the input field to paraphrase.",
          variant: "destructive",
        });
        return;
      }

      setIsProcessing(true);
      setParaphrasedText("");
      setActiveWordToken(null);

      try {
        const CHAT_URL = import.meta.env.VITE_SUPABASE_URL
          ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-tutor`
          : "/api/chat-tutor";

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
          headers.Authorization = `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`;
        }

        const currentModeObj = MODES.find((m) => m.id === modeToUse) || MODES[0];
        const synonymDesc = SYNONYM_LEVELS[synonymLevel - 1].desc;
        const dialectName = DIALECTS.find((d) => d.id === selectedDialect)?.label || "US English";

        const prompt = `You are LinguaGlow, a sophisticated AI text rewriting and paraphrasing engine.
Paraphrase the following text in "${currentModeObj.label}" style (${currentModeObj.description}).
- Target Dialect: ${dialectName}
- Synonym Substitution Intensity: ${synonymDesc} (Level ${synonymLevel}/4).
- Rule: Deliver ONLY the final paraphrased text. Do not add quotes, intro headers, formatting markers, or meta commentary. Preserve all crucial facts and core meaning.

Text to paraphrase:
${inputText}`;

        const response = await fetch(CHAT_URL, {
          method: "POST",
          headers,
          body: JSON.stringify({
            messages: [{ role: "user", content: prompt }],
          }),
        });

        if (!response.ok || !response.body) {
          throw new Error("Paraphrasing service is currently unreachable");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          let newlineIndex: number;

          while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
            let line = buffer.slice(0, newlineIndex);
            buffer = buffer.slice(newlineIndex + 1);

            if (line.endsWith("\r")) line = line.slice(0, -1);
            if (line.startsWith(":") || line.trim() === "") continue;
            if (!line.startsWith("data: ")) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === "[DONE]") break;

            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                setParaphrasedText((prev) => prev + content);
              }
            } catch {
              continue;
            }
          }
        }
      } catch (error) {
        console.error("Paraphrase error:", error);
        toast({
          title: "Paraphrasing Error",
          description: "Unable to process text at the moment. Please try again.",
          variant: "destructive",
        });
      } finally {
        setIsProcessing(false);
      }
    },
    [activeMode, inputText, selectedDialect, synonymLevel, toast]
  );

  // Keyboard shortcut Ctrl+Enter / Cmd+Enter to paraphrase
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (!isProcessing && inputText.trim()) {
          handleParaphrase();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleParaphrase, inputText, isProcessing]);

  // Fetch synonyms when a word is clicked
  const handleWordClick = async (token: WordToken) => {
    if (!token.clean) return;
    setActiveWordToken(token);
    setIsLoadingSynonyms(true);
    setCustomWordInput("");

    try {
      const resp = await fetch("/api/synonyms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: token.clean,
          sentence: paraphrasedText,
        }),
      });

      if (resp.ok) {
        const data = await resp.json();
        setWordSynonyms(data.synonyms || []);
      } else {
        setWordSynonyms([`${token.clean} (alt 1)`, `${token.clean} (alt 2)`]);
      }
    } catch {
      setWordSynonyms([`${token.clean} (synonym)`]);
    } finally {
      setIsLoadingSynonyms(false);
    }
  };

  // Replace word in output text
  const replaceWord = (oldToken: WordToken, newWord: string) => {
    if (!newWord.trim()) return;

    let formattedNewWord = newWord.trim();
    if (oldToken.clean && oldToken.clean[0] === oldToken.clean[0].toUpperCase()) {
      formattedNewWord = formattedNewWord.charAt(0).toUpperCase() + formattedNewWord.slice(1);
    }

    const replacedTokenString = `${oldToken.prefix}${formattedNewWord}${oldToken.suffix}`;
    const newWordsArray = tokens.map((t) => (t.id === oldToken.id ? replacedTokenString : t.original));
    setParaphrasedText(newWordsArray.join(" "));
    setActiveWordToken(null);

    toast({
      title: "Word Updated",
      description: `Replaced with "${formattedNewWord}"`,
    });
  };

  // Clipboard paste
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputText(text);
        toast({ title: "Text Pasted", description: `Loaded ${text.split(/\s+/).length} words from clipboard.` });
      }
    } catch {
      toast({
        title: "Manual Paste Required",
        description: "Please press Ctrl+V / ⌘+V inside the text box.",
      });
    }
  };

  // File upload (.txt, .md)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setInputText(content);
        toast({
          title: "Document Loaded",
          description: `Imported ${file.name} (${content.split(/\s+/).length} words)`,
        });
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Copy full output
  const handleCopy = () => {
    if (!paraphrasedText) return;
    navigator.clipboard.writeText(paraphrasedText);
    setCopied(true);
    toast({
      title: "Copied",
      description: "Paraphrased text copied to clipboard.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  // Download .txt
  const handleDownload = () => {
    if (!paraphrasedText) return;
    const blob = new Blob([paraphrasedText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `linguaglow-paraphrase-${activeMode}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "File Downloaded", description: "Saved paraphrased text to your device." });
  };

  // Text-To-Speech Listen
  const handleSpeak = () => {
    if (!paraphrasedText) return;
    if (!("speechSynthesis" in window)) {
      toast({ title: "Audio Not Supported", description: "Voice playback is unavailable in this browser." });
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(paraphrasedText);
    utterance.rate = 0.95;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="space-y-4" id="linguaglow-paraphraser-workspace">
      {/* Top Modes Ribbon */}
      <div className="bg-card border border-border/80 rounded-xl shadow-sm p-2 sm:p-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Modes Horizontal Scrollable Bar */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-2 shrink-0">
              Style:
            </span>
            {MODES.map((mode) => {
              const isSelected = activeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  id={`mode-pill-${mode.id}`}
                  onClick={() => {
                    setActiveMode(mode.id);
                    if (inputText.trim() && paraphrasedText) {
                      handleParaphrase(mode.id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? "bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-500"
                      : "hover:bg-muted text-foreground/80 hover:text-foreground"
                  }`}
                  title={mode.description}
                >
                  <span>{mode.label}</span>
                  {mode.badge && (
                    <span
                      className={`text-[9px] px-1 py-0.2 rounded font-normal ${
                        isSelected ? "bg-white/20 text-white" : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {mode.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Controls: Synonym Intensity Slider & Dialect */}
          <div className="flex items-center gap-4 px-2 shrink-0 border-t lg:border-t-0 pt-2 lg:pt-0 border-border/50">
            {/* Synonym Slider */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Sliders className="h-3.5 w-3.5 text-emerald-600" />
                <span className="font-medium hidden sm:inline">Synonyms:</span>
              </div>
              <div className="w-24 sm:w-28 flex items-center">
                <Slider
                  value={[synonymLevel]}
                  min={1}
                  max={4}
                  step={1}
                  onValueChange={(val) => setSynonymLevel(val[0])}
                  className="cursor-pointer"
                />
              </div>
              <Badge
                variant="outline"
                className="text-[10px] py-0 px-1.5 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 font-medium"
              >
                {SYNONYM_LEVELS[synonymLevel - 1].label}
              </Badge>
            </div>

            {/* Dialect Selector */}
            <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-lg border border-border/50">
              <Globe className="h-3.5 w-3.5 ml-1.5 text-muted-foreground" />
              <select
                id="dialect-selector"
                value={selectedDialect}
                onChange={(e) => setSelectedDialect(e.target.value)}
                aria-label="Target English dialect"
                className="bg-transparent text-xs text-foreground font-medium py-1 px-1.5 focus:outline-none cursor-pointer"
              >
                {DIALECTS.map((d) => (
                  <option key={d.id} value={d.id} className="bg-popover text-popover-foreground">
                    {d.flag} {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dual-Pane Workspace */}
      <div className="bg-card border border-border/80 rounded-2xl shadow-md overflow-hidden grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border/80">
        {/* Left Side: Source Input Box */}
        <div className="flex flex-col min-h-[380px] p-4 sm:p-5 bg-background">
          {/* Top Input Toolbar */}
          <div className="flex items-center justify-between pb-3 border-b border-border/40 gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePaste}
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground font-medium"
                id="paste-input-btn"
              >
                <ClipboardPaste className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                Paste Text
              </Button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".txt,.md"
                className="hidden"
                id="document-upload-input"
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
                title="Upload .txt or .md file"
              >
                <Upload className="h-3.5 w-3.5 mr-1" />
                <span className="hidden sm:inline">Upload File</span>
              </Button>
            </div>

            {/* Quick Sample Text Dropdown */}
            <div className="flex items-center gap-1">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5 mr-1 text-amber-500" />
                    Sample Texts
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-80 p-3">
                  <p className="text-xs font-semibold text-foreground mb-2">Select a sample:</p>
                  <div className="space-y-1.5">
                    {SAMPLE_TEXTS.map((sample, idx) => (
                      <button
                        key={idx}
                        onClick={() => setInputText(sample.text)}
                        className="w-full text-left p-2 rounded-lg bg-muted/40 hover:bg-muted text-xs transition-colors border border-border/40"
                      >
                        <div className="font-semibold text-foreground">{sample.title}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                          {sample.text}
                        </div>
                      </button>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>

              {inputText && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setInputText("");
                    setParaphrasedText("");
                  }}
                  className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                  title="Clear editor"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>

          {/* Textarea Input Body */}
          <div className="flex-1 py-3 flex flex-col">
            <textarea
              id="source-paraphrase-textarea"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Enter or paste text here to rephrase, or choose a style mode above (Ctrl+Enter)..."
              className="flex-1 w-full bg-transparent resize-none border-0 text-sm sm:text-base leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none min-h-[220px]"
            />
          </div>

          {/* Bottom Left Status & Action */}
          <div className="pt-3 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{inputWordCount} {inputWordCount === 1 ? "word" : "words"}</span>
              <span>•</span>
              <span>{inputCharCount} chars</span>
            </div>

            <Button
              id="primary-paraphrase-button"
              onClick={() => handleParaphrase()}
              disabled={isProcessing || !inputText.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm h-10 px-6 rounded-xl shadow-md transition-all active:scale-[0.98]"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Rewriting...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-1.5 fill-white" />
                  Paraphrase ({MODES.find((m) => m.id === activeMode)?.label})
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Right Side: Interactive Output Box */}
        <div className="flex flex-col min-h-[380px] p-4 sm:p-5 bg-muted/10">
          {/* Top Output Toolbar */}
          <div className="flex items-center justify-between pb-3 border-b border-border/40 gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                Refined Result
              </span>
              {paraphrasedText && (
                <Badge
                  variant="secondary"
                  className="text-[10px] bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-medium"
                >
                  {changePercentage}% revised
                </Badge>
              )}
            </div>

            {paraphrasedText && (
              <div className="flex items-center gap-1">
                {/* Compare Diff Toggle */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDiffView(!showDiffView)}
                  className={`h-8 px-2.5 text-xs font-medium ${
                    showDiffView ? "bg-primary/10 text-primary" : "text-muted-foreground"
                  }`}
                  title="Toggle side-by-side comparison"
                >
                  <Eye className="h-3.5 w-3.5 mr-1" />
                  Compare
                </Button>

                {/* Audio Text-To-Speech */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSpeak}
                  className="h-8 px-2 text-xs"
                  title="Listen with voice synthesis"
                >
                  {isSpeaking ? (
                    <VolumeX className="h-3.5 w-3.5 text-destructive animate-pulse" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </Button>

                {/* Re-generate Variation */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleParaphrase()}
                  disabled={isProcessing}
                  className="h-8 px-2 text-xs"
                  title="Generate alternative phrasing"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isProcessing ? "animate-spin" : ""}`} />
                </Button>

                {/* Download Text File */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownload}
                  className="h-8 px-2 text-xs"
                  title="Download as text file"
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>

                {/* Copy Text */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopy}
                  className="h-8 px-2.5 text-xs font-medium"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1 text-green-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 mr-1" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>

          {/* Interactive Output Body */}
          <div className="flex-1 py-3 flex flex-col relative" id="interactive-paraphrase-canvas">
            {isProcessing && !paraphrasedText && (
              <div className="flex flex-col items-center justify-center flex-1 text-muted-foreground gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
                <span className="text-xs font-medium">Refining text in {MODES.find((m) => m.id === activeMode)?.label} style...</span>
              </div>
            )}

            {!isProcessing && !paraphrasedText && (
              <div className="flex flex-col items-center justify-center flex-1 text-center text-muted-foreground p-6">
                <Sparkles className="h-10 w-10 mb-3 opacity-25 text-emerald-600" />
                <p className="text-sm font-semibold text-foreground/80">
                  Ready to Rephrase
                </p>
                <p className="text-xs text-muted-foreground max-w-sm mt-1 leading-relaxed">
                  Enter your text on the left and select your desired tone. Any highlighted words in the generated output can be clicked to swap synonyms on the fly.
                </p>
              </div>
            )}

            {paraphrasedText && !showDiffView && (
              <div className="text-sm sm:text-base leading-relaxed text-foreground select-text whitespace-pre-wrap">
                {tokens.map((token) => {
                  if (!token.clean) {
                    return <span key={token.id}>{token.original} </span>;
                  }

                  if (token.isChanged) {
                    const isOrange = !token.isStructural;
                    return (
                      <span key={token.id} className="inline-block">
                        {token.prefix}
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              onClick={() => handleWordClick(token)}
                              className={`rounded px-1 py-0.5 transition-all font-medium inline-block text-left cursor-pointer select-none ${
                                isOrange
                                  ? "text-amber-800 bg-amber-100 hover:bg-amber-200 dark:text-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 border-b-2 border-amber-500"
                                  : "text-blue-800 bg-blue-100 hover:bg-blue-200 dark:text-blue-200 dark:bg-blue-950/60 dark:hover:bg-blue-900/80 border-b-2 border-blue-500"
                              }`}
                              title="Click for synonym alternatives"
                            >
                              {token.clean}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-64 p-3 shadow-xl z-50">
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between border-b pb-1.5">
                                <span className="text-xs font-semibold text-muted-foreground uppercase">
                                  Synonyms for: <span className="text-foreground capitalize">{token.clean}</span>
                                </span>
                              </div>

                              {isLoadingSynonyms ? (
                                <div className="flex items-center justify-center py-4 text-xs text-muted-foreground gap-2">
                                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                                  <span>Finding alternatives...</span>
                                </div>
                              ) : (
                                <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                                  {wordSynonyms.map((syn, sIdx) => (
                                    <button
                                      key={sIdx}
                                      onClick={() => replaceWord(token, syn)}
                                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-medium transition-colors flex items-center justify-between group"
                                    >
                                      <span>{syn}</span>
                                      <Check className="h-3 w-3 opacity-0 group-hover:opacity-100 text-emerald-600 transition-opacity" />
                                    </button>
                                  ))}
                                  {wordSynonyms.length === 0 && (
                                    <p className="text-xs text-muted-foreground py-2 text-center">
                                      No suggestions found
                                    </p>
                                  )}
                                </div>
                              )}

                              {/* Custom word input */}
                              <div className="pt-2 border-t flex gap-1.5">
                                <Input
                                  placeholder="Type custom word..."
                                  value={customWordInput}
                                  onChange={(e) => setCustomWordInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && customWordInput.trim()) {
                                      replaceWord(token, customWordInput);
                                    }
                                  }}
                                  className="h-7 text-xs"
                                />
                                <Button
                                  size="sm"
                                  disabled={!customWordInput.trim()}
                                  onClick={() => replaceWord(token, customWordInput)}
                                  className="h-7 px-2 text-xs bg-emerald-600 hover:bg-emerald-700"
                                >
                                  Swap
                                </Button>
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                        {token.suffix}{" "}
                      </span>
                    );
                  }

                  // Regular unchanged word
                  return (
                    <span key={token.id}>
                      {token.original}{" "}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Compare / Diff View */}
            {paraphrasedText && showDiffView && (
              <div className="space-y-3">
                <div className="p-3 bg-card border rounded-lg text-xs space-y-1">
                  <div className="font-semibold text-muted-foreground uppercase text-[10px]">Original:</div>
                  <p className="text-foreground leading-relaxed">{inputText}</p>
                </div>
                <div className="p-3 bg-card border rounded-lg text-xs space-y-1">
                  <div className="font-semibold text-emerald-600 uppercase text-[10px]">Paraphrased ({MODES.find((m) => m.id === activeMode)?.label}):</div>
                  <p className="text-foreground leading-relaxed">{paraphrasedText}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Right: Color Guide & Stats */}
          <div className="pt-3 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
            {/* Color Guide */}
            <div className="flex items-center gap-3 flex-wrap text-[11px]">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                <span>Changed Words (Click to swap)</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-400" />
                <span>Structural Shifts</span>
              </span>
            </div>

            {/* Metrics */}
            <div className="flex items-center gap-3">
              <span>{outputWordCount} {outputWordCount === 1 ? "word" : "words"}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {readingTimeSec}s read
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Explanations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs text-muted-foreground">
        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-start gap-2.5 shadow-sm">
          <Sparkles className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-foreground block">Interactive Thesaurus</span>
            <span>Click any highlighted word in the result to view and swap context-aware synonyms.</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-start gap-2.5 shadow-sm">
          <Sliders className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-foreground block">Synonym Intensity</span>
            <span>Adjust the slider above to control how aggressively vocabulary is replaced.</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-card border border-border/60 flex items-start gap-2.5 shadow-sm">
          <HelpCircle className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-foreground block">Keyboard Shortcut</span>
            <span>Press <kbd className="px-1 py-0.5 bg-muted rounded font-mono text-[10px]">Ctrl+Enter</kbd> to paraphrase instantly.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
