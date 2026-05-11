"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import { User, Mail, Bell, Shield, Key, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export default function SettingsPage() {
  const { data: session, status } = useSession();
  
  // NEW: State for the password form
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [passwords, setPasswords] = useState({ old: "", new: "" });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // NEW: Function to handle the update
  const handlePasswordUpdate = async () => {
    if (!passwords.old || !passwords.new) {
      setFeedback({ type: 'error', message: "Please fill in both fields." });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const token = (session as any)?.apiToken;
      
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/users/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          old_password: passwords.old,
          new_password: passwords.new
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Failed to update password.");
      }

      // Success! Reset the form.
      setFeedback({ type: 'success', message: "Password updated successfully!" });
      setPasswords({ old: "", new: "" });
      setTimeout(() => setIsEditingPassword(false), 2000); // Close form after 2 seconds
      
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-y-auto">
      
      {/* Header */}
      <header className="h-16 flex items-center px-8 border-b border-slate-800 shrink-0 bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <h1 className="text-xl font-semibold text-white">Account Settings</h1>
      </header>

      {/* Main Content */}
      <div className="p-8 max-w-4xl mx-auto w-full animate-fade-in-up">
        
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-white mb-2">Profile & Preferences</h2>
          <p className="text-slate-400">Manage your personal information and application settings.</p>
        </div>

        {status === "loading" ? (
          <div className="flex justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* Section 1: Personal Information */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
              <div className="p-6 border-b border-slate-700/50 bg-slate-800/80">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <User className="w-5 h-5 text-brand-400" />
                  Personal Information
                </h3>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Name Field */}
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Full Name</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <User className="h-4 w-4 text-slate-500" />
                      </div>
                      <input 
                        type="text" 
                        disabled
                        value={session?.user?.name || "Loading..."} 
                        className="w-full bg-slate-900/50 border border-slate-700 rounded-lg pl-10 pr-4 py-2.5 text-slate-300 opacity-70 cursor-not-allowed"
                      />
                    </div>
                  </div>
                  
                  {/* Email Field */}
                  <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Email Address</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-4 w-4 text-slate-500" />
                      </div>
                      <input 
                        type="email" 
                        disabled
                        value={session?.user?.email || "Loading..."} 
                        className="w-full bg-slate-900/50 border border-slate-700 rounded-lg pl-10 pr-4 py-2.5 text-slate-300 opacity-70 cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  * Profile information is managed by your authentication provider.
                </p>
              </div>
            </div>

            {/* Section 2: Security (Static placeholders for UI design) */}
            {/* Dynamic Password Update Block */}
                <div className="py-4 border-b border-slate-700/50">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="text-slate-200 font-medium mb-1">Change Password</h4>
                      <p className="text-sm text-slate-400">Update your account password to keep it secure.</p>
                    </div>
                    <button 
                      onClick={() => {
                        setIsEditingPassword(!isEditingPassword);
                        setFeedback(null);
                      }}
                      className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm font-medium"
                    >
                      {isEditingPassword ? "Cancel" : "Update"}
                    </button>
                  </div>

                  {/* The Dropdown Form */}
                  {isEditingPassword && (
                    <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 animate-fade-in-up mt-4">
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-400 mb-1">Current Password</label>
                          <input 
                            type="password" 
                            value={passwords.old}
                            onChange={(e) => setPasswords({...passwords, old: e.target.value})}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-brand-500"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-400 mb-1">New Password</label>
                          <input 
                            type="password" 
                            value={passwords.new}
                            onChange={(e) => setPasswords({...passwords, new: e.target.value})}
                            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:border-brand-500"
                          />
                        </div>

                        {/* Feedback Messages */}
                        {feedback && (
                          <div className={`flex items-center gap-2 text-sm p-3 rounded-lg ${
                            feedback.type === 'success' ? 'bg-brand-500/10 text-brand-400 border border-brand-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                            {feedback.message}
                          </div>
                        )}

                        <button 
                          onClick={handlePasswordUpdate}
                          disabled={isSubmitting}
                          className="w-full py-2 bg-brand-500 hover:bg-brand-400 text-slate-950 font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center gap-2"
                        >
                          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save New Password"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

          </div>
        )}
      </div>
    </div>
  );
}