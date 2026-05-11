"use client";

import { useState, useRef, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Send, Paperclip, Bot, User, Loader2, FileSpreadsheet } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm"
import DataChart from "@components/charts/DataChart";

// Define the shape of our chat messages
interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

// Helper to safely check if a string is our Chart JSON
const parseChartData = (content: string) => {
  try {
    const parsed = JSON.parse(content);
    // Check if it has the signature of your dashboard_tool
    if (parsed.chartType && parsed.data) {
      return parsed;
    }
  } catch (e) {
    return null; // Not valid JSON, meaning it's just regular conversational text
  }
  return null;
};

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hello! I am your AI Data Analyst. Upload a CSV or Excel file below, and ask me anything about your data.",
    }
  ]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentFileId, setCurrentFileId] = useState<string | null>(null);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // NEW: State to track if the AI is currently thinking
  const [isTyping, setIsTyping] = useState(false);
  
  // Ref to automatically scroll to the bottom of the chat
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const searchParams = useSearchParams();

  // Fetch history directly from the PostgreSQL Database on load!
  useEffect(() => {
    const fetchDatabaseHistory = async () => {
      const savedConvId = localStorage.getItem("active_conversation_id");
      if (!savedConvId) return; 
      
      setConversationId(savedConvId);
      const token = (session as any)?.apiToken;

      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/chat/${savedConvId}/messages`, {
          headers: { "Authorization": `Bearer ${token}` }
        });

        if (response.ok) {
          const historyData = await response.json();
          setMessages(historyData); 
        }
      } catch (error) {
        console.error("Failed to fetch chat history from database:", error);
      }
    };

    if (status === "authenticated") {
      fetchDatabaseHistory();
    }
  }, [status, session]); 

  // Listen for changes to the URL
  useEffect(() => {
    const passedFileId = searchParams.get("fileId");
    const passedFileName = searchParams.get("fileName");
    

    if (passedFileId && passedFileName) {
      setCurrentFileId(passedFileId);
      setCurrentFileName(passedFileName);
      setMessages([
        {
          id: "welcome",
          role: "assistant",
          content: `Welcome back! I've successfully loaded **${passedFileName}** from your files. What would you like to analyze today?`,
        }
      ]);
    }
  }, [searchParams]);

  // Handle File Upload to our FastAPI backend
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const token = (session as any)?.apiToken;

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/files/upload`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`
        },
        body: formData,
      });

      if (!response.ok) throw new Error("Upload failed");
      
      const data = await response.json();
      setCurrentFileId(data.file_id);
      setCurrentFileName(file.name);
      
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: "assistant",
        content: `Successfully loaded **${file.name}**. What would you like to know about it?`
      }]);
    } catch (error) {
      console.error(error);
      alert("Failed to upload file. Make sure your Python backend is running!");
    } finally {
      setIsUploading(false);
    }
  };

  // Handle sending a message to the AI
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    if (!currentFileId) {
      alert("Please upload a data file first!");
      return;
    }

    const userMessage = input.trim();
    setInput("");
    
    setMessages(prev => [...prev, { id: Date.now().toString(), role: "user", content: userMessage }]);
    
    // TURN ON LOADERS
    setIsLoading(true);
    setIsTyping(true);

    try {
      const token = (session as any)?.apiToken;

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/chat/`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          file_id: currentFileId,
          message: userMessage,
          conversation_id: conversationId
        }),
      });

      if (!response.ok) throw new Error("Chat request failed");
      
      const data = await response.json();

      setConversationId(data.conversation_id);
      localStorage.setItem("active_conversation_id", data.conversation_id);
      
      setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", content: data.response }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { id: Date.now().toString(), role: "assistant", content: "Sorry, I encountered an error analyzing your data." }]);
    } finally {
      // TURN OFF LOADERS
      setIsLoading(false);
      setIsTyping(false);
    }
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div className="flex flex-col h-full bg-slate-900 relative">
      
      {/* Top Header */}
      <header className="h-16 flex items-center px-8 border-b border-slate-800 shrink-0 bg-slate-900/80 backdrop-blur-sm z-10">
        <h1 className="text-xl font-semibold text-white">Analysis Workspace</h1>
        {currentFileId && (
          <div className="ml-4 px-3 py-1 bg-brand-500/10 border border-brand-500/20 rounded-full flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-brand-400" />
            <span className="text-xs font-medium text-brand-400 max-w-[200px] truncate" title={currentFileName || "Dataset"}>
              {currentFileName || "Active Dataset Loaded"}
            </span>
          </div>
        )}
      </header>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6">
        {/* NEW: Filter out the AI's internal TOOLCALL thoughts so they don't show on screen */}
        {messages
          .filter(msg => !msg.content.includes("TOOLCALL>") && !msg.content.includes("Action:") && !msg.content.includes("CALL>"))
          .map((msg) => (
          <div key={msg.id} className={`flex gap-4 max-w-4xl mx-auto ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
            
            {/* Avatar */}
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-lg ${
              msg.role === 'assistant' 
                ? 'bg-brand-500 text-white shadow-brand-500/20' 
                : 'bg-slate-700 text-slate-300'
            }`}>
              {msg.role === 'assistant' ? <Bot className="w-6 h-6" /> : <User className="w-6 h-6" />}
            </div>
            
            {/* Message Bubble */}
            <div className={`px-6 py-4 rounded-2xl max-w-full overflow-x-auto ${
              msg.role === 'assistant' 
                ? 'bg-slate-800 border border-slate-700 text-slate-200' 
                : 'bg-brand-600 text-white'
            }`}>
              {msg.role === 'assistant' ? (
                parseChartData(msg.content) ? (
                  <div>
                    <p className="text-sm text-brand-400 font-medium mb-2">Generated Data Visualization:</p>
                    <DataChart 
                      type={parseChartData(msg.content).chartType} 
                      data={parseChartData(msg.content).data} 
                    />
                  </div>
                ) : (
                  <div className="prose prose-invert prose-brand max-w-none prose-pre:bg-slate-900 prose-pre:border prose-pre:border-slate-700">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                )
              ) : (
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
              )}
            </div>
          </div>
        ))}

        {/* NEW: Bouncing Typing Indicator */}
        {isTyping && (
          <div className="flex gap-4 max-w-4xl mx-auto items-start animate-fade-in-up">
            <div className="w-10 h-10 rounded-xl bg-brand-500 text-white shadow-brand-500/20 flex items-center justify-center shrink-0 shadow-lg">
              <Bot className="w-6 h-6" />
            </div>
            <div className="px-6 py-4 rounded-2xl bg-slate-800 border border-slate-700 flex items-center gap-2 shadow-sm">
              <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
              <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
              <div className="w-2 h-2 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              <span className="ml-2 text-sm text-slate-400 font-medium">Agent is analyzing data...</span>
            </div>
          </div>
        )}

        {/* Invisible div to snap scroll to bottom */}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-6 bg-slate-900 border-t border-slate-800 shrink-0">
        <div className="max-w-4xl mx-auto">
          <form 
            onSubmit={handleSendMessage}
            className="flex items-end gap-3 bg-slate-800 border border-slate-700 rounded-2xl p-2 shadow-2xl focus-within:ring-2 focus-within:ring-brand-500 focus-within:border-transparent transition-all"
          >
            {/* Hidden File Input */}
            <input 
              type="file" 
              accept=".csv, .xlsx" 
              className="hidden" 
              ref={fileInputRef}
              onChange={handleFileUpload}
            />
            
            {/* Upload Button */}
            <button 
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="p-3 text-slate-400 hover:text-brand-400 hover:bg-slate-700 rounded-xl transition-colors disabled:opacity-50"
              title="Upload Data File"
            >
              {isUploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Paperclip className="w-6 h-6" />}
            </button>

            {/* Text Input */}
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={currentFileId ? "Ask a question about your data..." : "Upload a file first to start analyzing..."}
              disabled={isLoading || !currentFileId}
              className="flex-1 bg-transparent border-none text-slate-100 placeholder-slate-500 focus:outline-none py-3 px-2 disabled:opacity-50"
            />

            {/* Send Button */}
            <button 
              type="submit"
              disabled={!input.trim() || isLoading || !currentFileId}
              className="p-3 bg-brand-500 hover:bg-brand-400 text-slate-950 rounded-xl font-bold transition-colors disabled:opacity-50 shadow-lg"
            >
              {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send className="w-6 h-6" />}
            </button>
          </form>
          <div className="text-center mt-3">
            <span className="text-xs text-slate-500">AI can make mistakes. Always verify important data analysis.</span>
          </div>
        </div>
      </div>

    </div>
  );
}