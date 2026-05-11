import Link from "next/link";
import { ArrowRight, BarChart3, Database, Shield, Zap } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      
      {/* Navigation Bar */}
      <header className="container mx-auto px-6 py-4 flex justify-between items-center border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-brand-500 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-white">AI Data Analyst</span>
        </div>
        <nav className="flex items-center gap-4">
          <Link href="/login" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">
            Sign In
          </Link>
          <Link 
            href="/register" 
            className="text-sm font-medium bg-brand-600 hover:bg-brand-500 text-white px-4 py-2 rounded-lg transition-all shadow-[0_0_15px_rgba(20,184,166,0.3)] hover:shadow-[0_0_25px_rgba(20,184,166,0.5)]"
          >
            Get Started
          </Link>
        </nav>
      </header>

      {/* Hero Section */}
      <main className="flex-grow flex flex-col items-center justify-center text-center px-6 py-20">
        <div className="max-w-4xl mx-auto animate-fade-in-up">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/50 border border-slate-700 text-brand-400 text-sm font-medium mb-8">
            <Zap className="w-4 h-4" />
            <span>Powered by LangChain & OpenAI</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight text-white mb-6 leading-tight">
            Talk to your data. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-400 to-blue-500">
              Instantly understand it.
            </span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            Upload your CSV or Excel files and let our elite AI agent analyze, chart, and generate professional reports in seconds. No coding required.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link 
              href="/register" 
              className="flex items-center gap-2 bg-brand-500 hover:bg-brand-400 text-slate-950 font-bold px-8 py-4 rounded-xl text-lg transition-all transform hover:scale-105"
            >
              Start Analyzing for Free
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link 
              href="#features" 
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-medium px-8 py-4 rounded-xl text-lg transition-all border border-slate-700"
            >
              See how it works
            </Link>
          </div>
        </div>

        {/* Feature Highlights */}
        <div id="features" className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto mt-32 text-left animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
          
          <div className="bg-slate-800/30 border border-slate-700/50 p-6 rounded-2xl hover:bg-slate-800/50 transition-colors">
            <div className="w-12 h-12 bg-blue-500/10 rounded-xl flex items-center justify-center mb-4 border border-blue-500/20">
              <Database className="w-6 h-6 text-blue-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Secure Object Storage</h3>
            <p className="text-slate-400">Your datasets are securely encrypted and isolated in DigitalOcean Spaces. Strict multi-tenant architecture ensures complete privacy.</p>
          </div>

          <div className="bg-slate-800/30 border border-slate-700/50 p-6 rounded-2xl hover:bg-slate-800/50 transition-colors">
            <div className="w-12 h-12 bg-brand-500/10 rounded-xl flex items-center justify-center mb-4 border border-brand-500/20">
              <BarChart3 className="w-6 h-6 text-brand-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Interactive Dashboards</h3>
            <p className="text-slate-400">Ask the AI to visualize trends, and watch it generate beautiful, dynamic Recharts right on your screen.</p>
          </div>

          <div className="bg-slate-800/30 border border-slate-700/50 p-6 rounded-2xl hover:bg-slate-800/50 transition-colors">
            <div className="w-12 h-12 bg-purple-500/10 rounded-xl flex items-center justify-center mb-4 border border-purple-500/20">
              <Shield className="w-6 h-6 text-purple-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">Downloadable Reports</h3>
            <p className="text-slate-400">Need to present to the boss? Tell the AI to generate a polished PDF or an interactive Excel dashboard with one prompt.</p>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 text-center text-slate-500 text-sm">
        <p>© {new Date().getFullYear()} AI Data Analyst. All rights reserved.</p>
      </footer>
    </div>
  );
}