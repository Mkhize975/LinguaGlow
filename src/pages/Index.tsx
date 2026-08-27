import { useState } from "react";
import { ParaphraserView } from "@/components/ParaphraserView";
import { FormulaGeneratorView } from "@/components/FormulaGeneratorView";
import VoiceTutor from "@/components/VoiceTutor";
import {
  Type,
  FileSpreadsheet,
  Mic,
  Sparkles,
  Layers,
  Menu,
  X,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export type ToolId = "paraphraser" | "formula-generator" | "voice-tutor";

interface ToolItem {
  id: ToolId;
  name: string;
  shortName: string;
  description: string;
  icon: React.ElementType;
  badge?: string;
}

const TOOLS: ToolItem[] = [
  {
    id: "paraphraser",
    name: "AI Paraphraser",
    shortName: "Paraphraser",
    description: "Multi-mode rewriter with synonym slider and interactive word replacement",
    icon: Type,
    badge: "8 Modes",
  },
  {
    id: "formula-generator",
    name: "Formula Generator",
    shortName: "Formulas",
    description: "Create Excel & Google Sheets formulas",
    icon: FileSpreadsheet,
    badge: "Excel/Sheets",
  },
  {
    id: "voice-tutor",
    name: "Voice Tutor",
    shortName: "Voice Tutor",
    description: "Interactive conversational English practice",
    icon: Mic,
    badge: "Live Audio",
  },
];

const Index = () => {
  const [activeTool, setActiveTool] = useState<ToolId>("paraphraser");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentTool = TOOLS.find((t) => t.id === activeTool) || TOOLS[0];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans antialiased">
      {/* Header for Branding */}
      <header
        id="app-header"
        className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-md"
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo & Brand Identity */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
                  LinguaGlow
                </span>
                <Badge
                  variant="secondary"
                  className="hidden sm:inline-flex text-[10px] uppercase font-semibold tracking-wide py-0.5 px-2 bg-primary/10 text-primary border-primary/20"
                >
                  AI Content Studio
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground hidden sm:block">
                Intelligent paraphrasing, formula generation, and voice coaching
              </p>
            </div>
          </div>

          {/* Right Header Status / Mobile Menu Toggle */}
          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/60 border border-border/60 text-xs text-muted-foreground">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span>AI Engine Connected</span>
            </div>

            {/* Mobile Tool Selector Button */}
            <Button
              variant="outline"
              size="sm"
              className="md:hidden flex items-center gap-2 text-xs h-9 px-3"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              id="mobile-tool-selector-toggle"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              <span>{currentTool.shortName}</span>
            </Button>
          </div>
        </div>

        {/* Mobile Navigation Drawer / Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-border bg-card p-4 space-y-2 shadow-lg animate-in slide-in-from-top-2 duration-200">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-1 mb-2">
              Select Tool
            </p>
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isSelected = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  id={`mobile-nav-${tool.id}`}
                  onClick={() => {
                    setActiveTool(tool.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-lg text-left transition-all border ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary font-medium"
                      : "bg-muted/30 hover:bg-muted border-border/50 text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-lg ${
                        isSelected ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-primary"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm">{tool.name}</div>
                      <div
                        className={`text-xs ${
                          isSelected ? "text-primary-foreground/80" : "text-muted-foreground"
                        }`}
                      >
                        {tool.description}
                      </div>
                    </div>
                  </div>
                  {isSelected && <CheckCircle2 className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Layout Grid: Sidebar + Primary Content Area */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8 flex flex-col md:flex-row gap-6 lg:gap-8 items-start">
        {/* Sidebar for Selecting Tools */}
        <aside
          id="tools-sidebar"
          className="hidden md:flex flex-col w-64 lg:w-72 shrink-0 space-y-5 sticky top-24"
        >
          {/* Tool Navigation Menu Card */}
          <div className="bg-card border border-border/70 rounded-xl p-3.5 shadow-sm space-y-1.5">
            <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <Layers className="h-3.5 w-3.5" />
              <span>Workspace Tools</span>
            </div>

            <nav className="space-y-1 pt-1">
              {TOOLS.map((tool) => {
                const Icon = tool.icon;
                const isSelected = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    id={`sidebar-tool-${tool.id}`}
                    onClick={() => setActiveTool(tool.id)}
                    className={`w-full flex items-center justify-between p-3 rounded-lg text-left transition-all ${
                      isSelected
                        ? "bg-primary text-primary-foreground shadow-sm font-medium"
                        : "hover:bg-muted text-foreground/90 hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          isSelected
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted text-primary"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm leading-tight">{tool.name}</div>
                        <div
                          className={`text-[11px] line-clamp-1 mt-0.5 ${
                            isSelected ? "text-primary-foreground/80" : "text-muted-foreground"
                          }`}
                        >
                          {tool.description}
                        </div>
                      </div>
                    </div>
                    {isSelected ? (
                      <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
                    ) : (
                      tool.badge && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
                          {tool.badge}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Capabilities & Info Box */}
          <div className="bg-muted/40 border border-border/60 rounded-xl p-4 space-y-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <Zap className="h-4 w-4 text-primary" />
              <span>Built-in Intelligence</span>
            </div>
            <p className="leading-relaxed text-[11px]">
              Switch between tools anytime. Your active queries and drafts are retained in the session for seamless editing.
            </p>
            <div className="flex items-center gap-2 pt-1 border-t border-border/50 text-[10px]">
              <ShieldCheck className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
              <span>Real-time AI text processing</span>
            </div>
          </div>
        </aside>

        {/* Primary Content Area for Text Processing */}
        <main
          id="primary-content-area"
          className="flex-1 w-full min-w-0"
          role="main"
          aria-label="Text processing workspace"
        >
          {/* Active View Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-4 border-b border-border/60">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary border border-primary/20">
                <currentTool.icon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  {currentTool.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {currentTool.description}
                </p>
              </div>
            </div>

            {/* Quick Pill Indicator */}
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                Tool: <span className="font-semibold text-foreground ml-1">{currentTool.name}</span>
              </Badge>
            </div>
          </div>

          {/* Render Active Tool Content */}
          <div className="w-full">
            {activeTool === "paraphraser" && <ParaphraserView />}
            {activeTool === "formula-generator" && <FormulaGeneratorView />}
            {activeTool === "voice-tutor" && <VoiceTutor />}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Index;
