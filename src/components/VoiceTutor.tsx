import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mic, Square, Send, Volume2, Bot, User, RotateCcw, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { Textarea } from "@/components/ui/textarea";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
}

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      [index: number]: SpeechRecognitionResultItem;
    };
  };
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

const CONVERSATION_TOPICS = [
  "Job Interview Practice",
  "Ordering Food at a Restaurant",
  "Discussing Hobbies & Travel",
  "Business Presentation Pitch",
  "Grammar & Pronunciation Check",
];

const VoiceTutor = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! I am your LinguaGlow Voice Tutor. Press the microphone button or type below to practice conversational English. You can also click any topic below to get started!",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRecognitionSupported, setSpeechRecognitionSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  
  const { isRecording, startRecording, stopRecording } = useVoiceRecorder();
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const speechSynthRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    // Check SpeechRecognition support in browser
    const win = window as unknown as WindowWithSpeech;
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechRecognitionSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let transcript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInput(transcript);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.warn("Speech recognition error:", event.error);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const speakText = (text: string) => {
    if (!("speechSynthesis" in window)) {
      toast({
        title: "Not supported",
        description: "Text-to-speech is not supported in this browser.",
        variant: "destructive",
      });
      return;
    }

    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const utterance = new SpeechSynthesisUtterance(text);

    const englishVoice = voices.find((v) => v.lang.startsWith("en"));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.lang = "en-US";

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    speechSynthRef.current = utterance;

    if (voices.length === 0) {
      window.speechSynthesis.addEventListener(
        "voiceschanged",
        () => window.speechSynthesis.speak(utterance),
        { once: true }
      );
    } else {
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const streamChat = async (userMessages: Message[]) => {
    const CHAT_URL = import.meta.env.VITE_SUPABASE_URL
      ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-tutor`
      : "/api/chat-tutor";

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
      headers.Authorization = `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`;
    }

    const resp = await fetch(CHAT_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ messages: userMessages }),
    });

    if (!resp.ok || !resp.body) {
      throw new Error("Failed to connect to Voice Tutor backend");
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let accumulatedText = "";

    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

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
            accumulatedText += content;
            setMessages((prev) => {
              const newMessages = [...prev];
              newMessages[newMessages.length - 1] = {
                role: "assistant",
                content: accumulatedText,
              };
              return newMessages;
            });
          }
        } catch {
          continue;
        }
      }
    }
  };

  const handleSendMessage = async (text?: string) => {
    const messageText = text || input.trim();
    if (!messageText) return;

    if (isRecording) {
      handleVoiceRecording();
    }

    const userMsg: Message = { role: "user", content: messageText };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);

    try {
      await streamChat(updatedMessages);
    } catch (error) {
      console.error(error);
      toast({
        title: "Tutor Connection Error",
        description: "Failed to receive response. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceRecording = async () => {
    if (isRecording) {
      stopRecording();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          console.error(e);
        }
      }
      toast({
        title: "Voice capture finished",
        description: "Your speech has been captured.",
      });
    } else {
      startRecording();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          console.error(e);
        }
      }
      toast({
        title: "Listening...",
        description: "Speak into your microphone now.",
      });
    }
  };

  const handleResetChat = () => {
    stopSpeaking();
    setMessages([
      {
        role: "assistant",
        content:
          "Conversation restarted! What topic or grammar question would you like to explore?",
      },
    ]);
  };

  return (
    <div className="space-y-4 flex flex-col h-[calc(100vh-10rem)] max-h-[850px]" id="voice-tutor-workspace">
      {/* Header card with Topic Pills */}
      <Card className="border-border/60 shadow-sm shrink-0">
        <CardHeader className="py-3 px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-semibold">Interactive English Voice Tutor</CardTitle>
                <Badge variant="secondary" className="text-[10px] bg-primary/10 text-primary">
                  Live AI Speaking Partner
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Speak or chat to practice conversational flow, vocabulary, and grammar
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetChat}
                className="h-7 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                Reset
              </Button>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pb-0.5 no-scrollbar">
            <span className="text-[11px] text-muted-foreground shrink-0 font-medium">Topics:</span>
            {CONVERSATION_TOPICS.map((topic, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSendMessage(`Let's practice: ${topic}`)}
                className="text-[11px] bg-muted/60 hover:bg-muted text-foreground/80 hover:text-foreground border border-border/50 rounded-full px-2.5 py-0.5 whitespace-nowrap transition-colors"
              >
                {topic}
              </button>
            ))}
          </div>
        </CardHeader>
      </Card>

      {/* Main Chat Scroll Container */}
      <Card className="border-border/60 shadow-sm flex-1 flex flex-col min-h-0 bg-muted/10">
        <CardContent className="p-3 sm:p-4 flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto pr-1 space-y-3.5" id="chat-messages-container">
            {messages.map((message, index) => {
              const isAssistant = message.role === "assistant";
              return (
                <div
                  key={index}
                  className={`flex gap-2.5 items-start ${isAssistant ? "justify-start" : "justify-end"}`}
                >
                  {isAssistant && (
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-1">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div className={`flex flex-col ${isAssistant ? "items-start" : "items-end"} max-w-[85%] sm:max-w-[78%]`}>
                    <div
                      className={`p-3.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                        isAssistant
                          ? "bg-card border border-border/70 text-foreground rounded-tl-sm"
                          : "bg-primary text-primary-foreground rounded-tr-sm"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    </div>

                    {isAssistant && message.content && (
                      <div className="flex items-center gap-1 mt-1 pl-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                          onClick={() => speakText(message.content)}
                          title="Listen to pronunciation"
                        >
                          <Volume2 className="h-3 w-3 mr-1" />
                          Listen
                        </Button>
                      </div>
                    )}
                  </div>

                  {!isAssistant && (
                    <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-secondary-foreground shrink-0 mt-1">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-2.5 items-start">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-1">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="p-3 bg-card border border-border/70 rounded-2xl rounded-tl-sm text-sm">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                    <span className="w-2 h-2 bg-primary rounded-full animate-pulse delay-150" />
                    <span className="w-2 h-2 bg-primary rounded-full animate-pulse delay-300" />
                    <span className="text-xs text-muted-foreground ml-1">Tutor is thinking...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Bottom Chat Input Bar */}
          <div className="border-t border-border/60 pt-3 mt-2">
            <div className="flex items-end gap-2">
              <Button
                id="voice-record-button"
                variant={isRecording ? "destructive" : "outline"}
                size="icon"
                onClick={handleVoiceRecording}
                disabled={isLoading}
                className={`h-11 w-11 shrink-0 rounded-xl transition-all ${
                  isRecording ? "animate-pulse ring-2 ring-destructive ring-offset-1" : ""
                }`}
                title={isRecording ? "Stop recording voice" : "Speak to voice tutor"}
              >
                {isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5 text-primary" />}
              </Button>

              {isSpeaking && (
                <Button
                  variant="secondary"
                  size="icon"
                  onClick={stopSpeaking}
                  className="h-11 w-11 shrink-0 rounded-xl"
                  title="Stop audio playback"
                >
                  <Square className="h-4 w-4" />
                </Button>
              )}

              <Textarea
                id="voice-tutor-text-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={
                  isRecording
                    ? "Listening to your voice..."
                    : "Type a response or press the microphone to speak..."
                }
                className="flex-1 min-h-[44px] max-h-[100px] resize-none text-sm py-2.5 focus-visible:ring-primary rounded-xl"
                disabled={isLoading}
                rows={1}
              />

              <Button
                id="voice-tutor-send-button"
                onClick={() => handleSendMessage()}
                disabled={isLoading || (!input.trim() && !isRecording)}
                size="icon"
                className="h-11 w-11 shrink-0 rounded-xl"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-2 px-1">
              <span>
                {speechRecognitionSupported
                  ? "Microphone voice transcription enabled"
                  : "Voice recording active (use microphone button to speak)"}
              </span>
              <span>Press Enter to send</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default VoiceTutor;
