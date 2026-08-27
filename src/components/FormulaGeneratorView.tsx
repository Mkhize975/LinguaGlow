import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Copy, Check, FileSpreadsheet, Sparkles, HelpCircle, ArrowRight, Lightbulb } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type TargetApp = "excel" | "sheets";

const QUICK_PROMPTS = [
  { label: "VLOOKUP Match", prompt: "VLOOKUP search for customer ID in Column A and return email from Column C in Sheet2" },
  { label: "Count Unique", prompt: "Count unique values in column B excluding blank cells" },
  { label: "Sum by Condition", prompt: "Sum sales in Column D if Region in Column A is 'North' and Month in Column B is 'March'" },
  { label: "Calculate Age", prompt: "Calculate exact age in years from birthdate in cell B2" },
  { label: "Extract Domain", prompt: "Extract website domain name from email address in cell A1" },
  { label: "Working Days", prompt: "Calculate business/working days between start date in A2 and end date in B2 excluding holidays" },
];

export const FormulaGeneratorView = () => {
  const [formulaRequest, setFormulaRequest] = useState("");
  const [targetApp, setTargetApp] = useState<TargetApp>("excel");
  const [generatedResult, setGeneratedResult] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedFormula, setCopiedFormula] = useState(false);
  const { toast } = useToast();

  const handleGenerateFormula = async () => {
    if (!formulaRequest.trim()) {
      toast({
        title: "Prompt required",
        description: "Please describe what formula you need.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setGeneratedResult("");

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

      const prompt = `You are an expert spreadsheet formula architect. Generate the most efficient ${
        targetApp === "excel" ? "Microsoft Excel" : "Google Sheets"
      } formula for the following requirement:

"${formulaRequest}"

Format your response clearly:
1. Provide the exact formula on the first line starting with '='.
2. Provide a concise bulleted breakdown explaining how each parameter and function works.
3. If applicable, mention any specific version requirements (e.g. XLOOKUP vs VLOOKUP).`;

      const response = await fetch(CHAT_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Failed to generate formula");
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
              setGeneratedResult((prev) => prev + content);
            }
          } catch {
            continue;
          }
        }
      }
    } catch (error) {
      console.error("Formula generation error:", error);
      toast({
        title: "Generation Error",
        description: "Failed to generate formula. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  // Extract the raw formula line if present
  const formulaMatch = generatedResult.match(/^(=[^\n]+)/m);
  const rawFormula = formulaMatch ? formulaMatch[1].trim() : "";

  const handleCopyFormula = (textToCopy: string) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopiedFormula(true);
    toast({
      title: "Copied!",
      description: "Formula copied to clipboard.",
    });
    setTimeout(() => setCopiedFormula(false), 2000);
  };

  return (
    <div className="space-y-6" id="formula-workspace">
      {/* Target Application & Setup */}
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold">Spreadsheet Target Platform</CardTitle>
              <CardDescription className="text-xs">
                Select your spreadsheet environment for accurate syntax and function compatibility
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5 bg-muted/60 p-1 rounded-lg border border-border/50">
              <button
                type="button"
                id="target-excel-button"
                onClick={() => setTargetApp("excel")}
                className={`px-3 py-1 text-xs rounded-md font-medium transition-all ${
                  targetApp === "excel"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Microsoft Excel
              </button>
              <button
                type="button"
                id="target-sheets-button"
                onClick={() => setTargetApp("sheets")}
                className={`px-3 py-1 text-xs rounded-md font-medium transition-all ${
                  targetApp === "sheets"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Google Sheets
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4 sm:px-6">
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Input
                  id="formula-request-input"
                  placeholder="e.g., 'Look up product ID from Column A in Sheet2 and return Price from Column D...'"
                  value={formulaRequest}
                  onChange={(e) => setFormulaRequest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !isGenerating) {
                      handleGenerateFormula();
                    }
                  }}
                  className="pr-10 text-sm h-11 focus-visible:ring-primary"
                />
                <FileSpreadsheet className="absolute right-3 top-3 h-5 w-5 text-muted-foreground/60 pointer-events-none" />
              </div>
              <Button
                id="generate-formula-button"
                onClick={handleGenerateFormula}
                disabled={isGenerating || !formulaRequest.trim()}
                className="h-11 px-6 font-medium whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Create Formula
                    <ArrowRight className="w-4 h-4 ml-1.5" />
                  </>
                )}
              </Button>
            </div>

            {/* Quick Prompts Suggestions */}
            <div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                <span className="font-medium">Quick formula templates:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setFormulaRequest(item.prompt)}
                    className="text-xs bg-muted/50 hover:bg-muted text-foreground/80 hover:text-foreground border border-border/50 rounded-md px-2.5 py-1 transition-colors text-left"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Formula Output & Explanation */}
      <Card className="border-border/60 shadow-sm bg-muted/10">
        <CardHeader className="pb-3 pt-4 px-4 sm:px-6 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base font-semibold">Generated Formula & Explanation</CardTitle>
            <CardDescription className="text-xs">
              AI-formulated syntax optimized for {targetApp === "excel" ? "Microsoft Excel" : "Google Sheets"}
            </CardDescription>
          </div>
          {generatedResult && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleCopyFormula(rawFormula || generatedResult)}
                className="h-8 px-3 text-xs"
              >
                {copiedFormula ? (
                  <>
                    <Check className="h-3.5 w-3.5 mr-1 text-green-600" />
                    Formula Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    Copy Formula
                  </>
                )}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="px-4 pb-6 sm:px-6 space-y-4">
          {/* Main Formula Callout Box */}
          {rawFormula && (
            <div className="p-3.5 bg-background border border-primary/20 rounded-lg shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-primary uppercase tracking-wider">Formula:</span>
                <Badge variant="secondary" className="text-[10px] font-mono">
                  Ready to paste in {targetApp === "excel" ? "Excel" : "Sheets"}
                </Badge>
              </div>
              <code className="block p-2.5 rounded bg-muted/60 font-mono text-sm font-semibold text-foreground overflow-x-auto select-all">
                {rawFormula}
              </code>
            </div>
          )}

          {/* Full Markdown / Breakdown Output */}
          <div
            id="formula-output-box"
            className="min-h-[160px] rounded-lg border border-border/70 bg-background p-4 text-sm leading-relaxed overflow-y-auto"
          >
            {isGenerating && !generatedResult && (
              <div className="flex flex-col items-center justify-center h-36 text-muted-foreground gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs">Calculating optimal formula syntax and logic...</span>
              </div>
            )}
            {!isGenerating && !generatedResult && (
              <div className="flex flex-col items-center justify-center h-36 text-center text-muted-foreground p-4">
                <FileSpreadsheet className="h-8 w-8 mb-2 opacity-30 text-primary" />
                <p className="text-xs font-medium">No formula generated yet</p>
                <p className="text-[11px] text-muted-foreground/80 mt-1 max-w-sm">
                  Type what you want to calculate above or click one of the quick templates.
                </p>
              </div>
            )}
            {generatedResult && (
              <div className="whitespace-pre-wrap font-sans text-sm space-y-2">
                {generatedResult}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-md border border-border/40">
            <HelpCircle className="h-4 w-4 text-muted-foreground/70 shrink-0" />
            <span>
              Tip: Paste formulas directly into your cell starting with an equals sign (<code className="font-mono font-bold">=</code>).
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
