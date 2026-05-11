"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { FileSpreadsheet, Trash2, Database, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";

// Define the shape of our file data coming from Python
interface FileData {
  id: string;
  original_name: string; 
  uploaded_at: string;
  file_size?: number;
}

const formatBytes = (bytes?: number) => {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export default function MyFilesPage() {
  // 1. ADD 'status' HERE to track NextAuth's loading state
  const { data: session, status } = useSession(); 
  
  const [files, setFiles] = useState<FileData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // ... existing state variables ...
  const [currentFileId, setCurrentFileId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Ref to automatically scroll to the bottom of the chat
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ADD THIS NEW BLOCK: Check the URL for a file when the page loads!
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const passedFileId = params.get("fileId");
    const passedFileName = params.get("fileName");

    if (passedFileId && passedFileName) {
      setCurrentFileId(passedFileId);
      // Replace the default welcome message with a custom one!
      postMessage([
        {
          id: "welcome",
          role: "assistant",
          content: `Welcome back! I've successfully loaded **${passedFileName}** from your files. What would you like to analyze today?`,
        }
      ]);
    }
  }, []);



  useEffect(() => {
    // 2. WAIT for NextAuth to finish checking the login state
    if (status === "loading") return;

    const fetchMyFiles = async () => {
      try {
        const token = (session as any)?.apiToken;
        
        // 3. Prevent getting stuck if the token is missing
        if (!token) {
          setError("Session token missing. Please log out and log back in.");
          setIsLoading(false);
          return;
        }

        console.log("Fetching files from backend..."); // Diagnostic log

        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/files`, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });

        console.log("Backend status:", response.status); // Diagnostic log

        if (!response.ok) {
          throw new Error("Failed to fetch files from backend.");
        }

        const data = await response.json();
        console.log("Data from Python:", data); // Check the exact data structure!
        
        setFiles(data);
      } catch (err: any) {
        console.error(err);
        setError("Could not load your datasets. Is the Python backend running?");
      } finally {
        setIsLoading(false); // 4. This will now reliably trigger and stop the loading spinner
      }
    };

    fetchMyFiles();
  }, [session, status]); // 5. Added 'status' to the dependency array

  // ... existing useEffect block ...

  // NEW FUNCTION: Handle the delete button click
  const handleDelete = async (fileId: string) => {
    // 1. Ask for confirmation so they don't delete by accident!
    const confirmDelete = window.confirm("Are you sure you want to delete this dataset? This cannot be undone.");
    if (!confirmDelete) return;

    try {
      const token = (session as any)?.apiToken;
      
      // 2. Call the Python backend DELETE route
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/files/${fileId}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error("Failed to delete the file.");
      }

      // 3. Update the UI instantly! Filter out the deleted file from our state array.
      setFiles(prevFiles => prevFiles.filter(file => file.id !== fileId));
      
    } catch (err) {
      console.error(err);
      alert("Encountered an error while deleting the dataset.");
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-y-auto">
      
      {/* Header */}
      <header className="h-16 flex items-center px-8 border-b border-slate-800 shrink-0 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <h1 className="text-xl font-semibold text-white">Dataset Manager</h1>
      </header>

      {/* Main Content */}
      <div className="p-8 max-w-6xl mx-auto w-full animate-fade-in-up">
        
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Your Uploaded Files</h2>
            <p className="text-slate-400">Manage your datasets securely stored in DigitalOcean Spaces.</p>
          </div>
          
          <Link 
            href="/dashboard"
            className="flex items-center gap-2 bg-brand-500 hover:bg-brand-400 text-slate-950 px-4 py-2 rounded-lg font-semibold transition-all shadow-lg shadow-brand-500/20"
          >
            <Database className="w-4 h-4" />
            New Upload
          </Link>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-4 rounded-xl mb-6">
            {error}
          </div>
        )}

        {/* Files Table */}
        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-800/80 border-b border-slate-700 text-slate-400 text-sm">
                <th className="py-4 px-6 font-medium">File Name</th>
                <th className="py-4 px-6 font-medium">Size</th>
                <th className="py-4 px-6 font-medium">Date Uploaded</th>
                <th className="py-4 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              
              {/* Loading State */}
              {isLoading && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-brand-500" />
                    Fetching your datasets...
                  </td>
                </tr>
              )}

              {/* Data State */}
             {!isLoading && files.map((file) => (
                <tr key={file.id} className="hover:bg-slate-700/30 transition-colors group">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-brand-500/10 rounded-lg border border-brand-500/20 text-brand-400">
                        <FileSpreadsheet className="w-5 h-5" />
                      </div>
                      <span className="font-medium text-slate-200 group-hover:text-white transition-colors">
                        {/* 1. USE original_name HERE */}
                        {file.original_name}
                      </span>
                    </div>
                  </td>
                  {/* 2. Placeholders for size until we add it to the backend */}
                  <td className="py-4 px-6 text-slate-400 text-sm">{formatBytes(file.file_size)}</td>
                  {/* 3. USE uploaded_at HERE, and format it so it looks nice! */}
                  <td className="py-4 px-6 text-slate-400 text-sm">
                    {new Date(file.uploaded_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center justify-end gap-3">
                      <Link 
                        href={`/dashboard?fileId=${file.id}&fileName=${encodeURIComponent(file.original_name)}`}
                        className="text-slate-400 hover:text-brand-400 transition-colors text-sm font-medium flex items-center gap-1"
                      >
                        Analyze <ArrowRight className="w-4 h-4" />
                      </Link>
                      <div className="w-px h-4 bg-slate-700"></div>
                      <button 
                        onClick={() => handleDelete(file.id)}
                        className="text-slate-500 hover:text-red-400 transition-colors" 
                        title="Delete file"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {/* Empty State */}
          {!isLoading && files.length === 0 && !error && (
            <div className="p-12 text-center text-slate-500 flex flex-col items-center">
              <Database className="w-12 h-12 mb-4 opacity-50" />
              <p>No datasets found. Upload a file in the Analysis Chat to see it here.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}