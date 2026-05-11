import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "../api/auth/[...nextauth]/route";
import Link from "next/link";
import { 
  BarChart3, 
  MessageSquare, 
  Files, 
  Settings, 
  LogOut,
  User,
  FileBarChart
} from "lucide-react";
// NextAuth client component for the sign-out button
import SignOutButton from "../../components/layout/SignOutButton";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // 1. Secure the route: Check if the user has a valid session token
  const session = await getServerSession(authOptions);
  
  // If no session exists, redirect them to the login page immediately
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 font-sans overflow-hidden">
      
      {/* LEFT SIDEBAR */}
      <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col justify-between shrink-0 transition-all duration-300">
        
        {/* Top Section: Logo & Nav */}
        <div>
          <div className="h-16 flex items-center px-6 border-b border-slate-800 mb-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center shadow-[0_0_15px_rgba(20,184,166,0.3)]">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold tracking-tight text-white">Data Analyst</span>
            </div>
          </div>

          <nav className="px-4 space-y-2">
            <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors font-medium">
              <MessageSquare className="w-5 h-5" />
              Analysis Chat
            </Link>
            <Link href="/dashboard/files" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors font-medium">
              <Files className="w-5 h-5" />
              My Files
            </Link>
            <Link href="/dashboard/reports" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors font-medium">
              <FileBarChart className="w-5 h-5" />
              My Reports
            </Link>
            <Link href="/dashboard/settings" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors font-medium">
              <Settings className="w-5 h-5" />
              Settings
            </Link>
          </nav>
        </div>

        {/* Bottom Section: User Profile & Logout */}
        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-2 py-3 mb-2 rounded-lg bg-slate-900 border border-slate-800">
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center shrink-0 border border-slate-700">
              <User className="w-5 h-5 text-slate-400" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold text-white truncate">
                {session.user?.name || "Analyst"}
              </span>
              <span className="text-xs text-slate-400 truncate">
                {session.user?.email}
              </span>
            </div>
          </div>
          <SignOutButton />
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0 bg-slate-900 relative">
        {/* The 'children' here will be our Chat Interface (page.tsx) */}
        {children}
      </main>

    </div>
  );
}