"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { FileText, FileSpreadsheet, Download, Trash2, Loader2, Clock, AlertCircle } from "lucide-react";

// Define the shape of our Report data coming from PostgreSQL
interface Report {
  id: string;
  original_name: string;
  storage_url: string;
  uploaded_at: string;
}

export default function ReportsPage() {
  const { data: session, status } = useSession();
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // 1. Fetch the AI-generated reports on load
  useEffect(() => {
    const fetchReports = async () => {
      if (status !== "authenticated") return;
      
      try {
        const token = (session as any)?.apiToken;
        // Notice we are hitting the specialized /reports endpoint we built!
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/files/reports`, {
          headers: { "Authorization": `Bearer ${token}` }
        });

        if (response.ok) {
          const data = await response.json();
          setReports(data);
        }
      } catch (error) {
        console.error("Failed to fetch reports:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchReports();
  }, [status, session]);

  // 2. Handle manual deletion before the 10-minute timer finishes
  const handleDelete = async (reportId: string) => {
    if (!confirm("Are you sure you want to delete this report?")) return;
    
    setDeletingId(reportId);
    try {
      const token = (session as any)?.apiToken;
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/files/${reportId}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });

      if (response.ok) {
        // Instantly remove it from the UI
        setReports(prev => prev.filter(r => r.id !== reportId));
      } else {
        alert("Failed to delete the report.");
      }
    } catch (error) {
      console.error("Delete error:", error);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 relative">
      {/* Top Header */}
      <header className="h-16 flex items-center px-8 border-b border-slate-800 shrink-0 bg-slate-900/80 backdrop-blur-sm z-10">
        <h1 className="text-xl font-semibold text-white">My Generated Reports</h1>
      </header>

      {/* Main Content Area */}
      <div className="p-8 max-w-6xl mx-auto w-full">
        
        {/* The 10-Minute Self-Destruct Warning Banner */}
        <div className="mb-8 flex items-start gap-3 bg-brand-500/10 border border-brand-500/20 p-4 rounded-xl">
          <AlertCircle className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-brand-400 font-semibold text-sm">Ephemeral Storage</h3>
            <p className="text-slate-400 text-sm mt-1">
              For your security and privacy, all AI-generated PDF and Excel reports will automatically self-destruct <strong>10 minutes</strong> after creation. Please download them to your device if you need to keep them permanently.
            </p>
          </div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
          </div>
        ) : reports.length === 0 ? (
          /* Empty State */
          <div className="text-center py-20 border-2 border-dashed border-slate-800 rounded-2xl">
            <Clock className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-300">No active reports</h3>
            <p className="text-slate-500 mt-2">Ask the AI Agent to generate a PDF or Excel dashboard to see it here.</p>
          </div>
        ) : (
          /* Reports Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {reports.map((report) => {
              // Determine if it's a PDF or Excel file to show the correct icon
              const isPdf = report.original_name.endsWith(".pdf");
              
              return (
                <div key={report.id} className="bg-slate-800 border border-slate-700 rounded-2xl p-5 flex flex-col hover:border-slate-600 transition-colors shadow-lg">
                  <div className="flex items-start gap-4 mb-4">
                    <div className={`p-3 rounded-xl ${isPdf ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                      {isPdf ? <FileText className="w-6 h-6" /> : <FileSpreadsheet className="w-6 h-6" />}
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <h3 className="text-slate-200 font-medium truncate" title={report.original_name}>
                        {report.original_name.replace("Report_PDF_", "").replace("Dashboard_Excel_", "")}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {new Date(report.uploaded_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>

                  <div className="mt-auto pt-4 border-t border-slate-700 flex gap-3">
                    {/* Secure Download Button linking straight to DigitalOcean Spaces */}
                    <a 
                      href={report.storage_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 bg-brand-500/10 hover:bg-brand-500/20 text-brand-400 py-2 rounded-lg text-sm font-medium transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </a>
                    
                    {/* Manual Delete Button */}
                    <button 
                      onClick={() => handleDelete(report.id)}
                      disabled={deletingId === report.id}
                      className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-50"
                      title="Delete Report"
                    >
                      {deletingId === report.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}