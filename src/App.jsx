import React, { useState, useCallback, useMemo } from 'react';
import { 
  Wand2, 
  Play, 
  RotateCcw, 
  Copy, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  AlertCircle,
  Zap,
  Target,
  FileText,
  BarChart3,
  Search,
  MessageSquare,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utility for Tailwind class merging
 */
function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// --- CONSTANTS & SYSTEM PROMPTS ---

const MODELS = {
  CLAUDE_SONNET: "claude-sonnet-4-20250514",
};

const SYSTEM_PROMPTS = {
  OPTIMIZER: `You are an expert Prompt Engineer specializing in meta-prompting. Your goal is to rewrite a given prompt to maximize its effectiveness with Large Language Models.

Follow these meta-prompting rules:
1. Add a clear role/persona (e.g., "You are an expert...")
2. Add explicit output format instructions (e.g., JSON, markdown, etc.)
3. Add chain-of-thought instructions (e.g., "Think step-by-step")
4. Remove ambiguity and improve specificity.
5. Add clear constraints and boundaries.
6. Improve the structural clarity of the prompt.

RETURN ONLY A JSON OBJECT with this structure:
{
  "optimizedPrompt": "The full rewritten prompt text",
  "changesMade": ["description of change 1", "description of change 2", ...],
  "techniquesUsed": ["Role Injection", "Format Constraints", "Chain-of-Thought", "Ambiguity Reduction", "Boundary Setting"]
}

Do not include any other text or explanation outside the JSON.`,

  SCORER: `You are an objective AI evaluator. Your task is to score two competing AI outputs (Output A and Output B) based on a specific prompt.

Score both outputs on these 5 dimensions (1-10 scale):
1. Clarity: How clear and understandable is the response?
2. Relevance: How well does it address the user's intent?
3. Completeness: Does it fully answer what was asked?
4. Structure: Is it well-organized and formatted?
5. Actionability: Can the user act on this response?

RETURN ONLY A JSON OBJECT with this structure:
{
  "scoreA": { "clarity": n, "relevance": n, "completeness": n, "structure": n, "actionability": n, "total": sum },
  "scoreB": { "clarity": n, "relevance": n, "completeness": n, "structure": n, "actionability": n, "total": sum },
  "verdict": "A concise one-line summary of why the winner is better"
}`
};

// --- COMPONENTS ---

const Header = () => (
  <header className="py-8 border-b border-slate-800">
    <div className="container mx-auto px-4 flex items-center justify-between">
      <div className="flex items-center space-x-3">
        <div className="w-10 h-10 bg-cyan-500 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
          <Zap className="text-white w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Prompt<span className="text-cyan-400">Genius</span></h1>
          <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">LLM Optimizer v4.0</p>
        </div>
      </div>
      <div className="hidden md:flex items-center space-x-6 text-sm">
        <span className="text-slate-400 flex items-center"><Target className="w-4 h-4 mr-2" /> Precision Optimization</span>
        <span className="text-slate-400 flex items-center"><BarChart3 className="w-4 h-4 mr-2" /> A/B Scoring</span>
      </div>
    </div>
  </header>
);

const ProgressBar = ({ label, score, colorClass }) => {
  const percentage = (score / 10) * 100;
  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs font-medium text-slate-400 uppercase tracking-tighter">{label}</span>
        <span className="text-xs font-bold text-white">{score}/10</span>
      </div>
      <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className={cn("h-full rounded-full shadow-[0_0_8px_rgba(255,255,255,0.2)]", colorClass)}
        />
      </div>
    </div>
  );
};

const CopyButton = ({ text }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button 
      onClick={handleCopy}
      className="p-1.5 rounded-md hover:bg-slate-700 transition-colors text-slate-400 hover:text-white"
      title="Copy to clipboard"
    >
      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
    </button>
  );
};

// --- MAIN APP COMPONENT ---

export default function App() {
  const [originalPrompt, setOriginalPrompt] = useState('');
  const [context, setContext] = useState('');
  const [tone, setTone] = useState('Professional');
  const [isLoading, setIsLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState(null);
  const [apiKey, setApiKey] = useState('');
  const [isSimulationMode, setIsSimulationMode] = useState(true); // Default to simulation for free testing

  const [results, setResults] = useState(null);

  const [showChanges, setShowChanges] = useState(true);

  const steps = [
    "Optimizing your prompt...",
    "Running A/B comparison...",
    "Scoring outputs..."
  ];

  const handleExample = () => {
    setOriginalPrompt("write something about marketing");
    setContext("I need a blog post intro for a tech SaaS product.");
    setTone("Creative");
  };

  const handleReset = () => {
    setOriginalPrompt('');
    setContext('');
    setTone('Professional');
    setResults(null);
    setError(null);
    setCurrentStep(0);
  };

  const parseJson = (text) => {
    try {
      // Clean markdown fences
      const cleaned = text.replace(/```json\n?|```/g, '').trim();
      return JSON.parse(cleaned);
    } catch (e) {
      console.error("JSON Parse Error:", e);
      throw new Error("Failed to parse AI response. The model might have returned malformed data.");
    }
  };

  const callAnthropic = async (system, user) => {
    if (isSimulationMode) {
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const sysLower = system.toLowerCase();
      
      // Return mock data based on the system prompt context
      if (sysLower.includes("expert prompt engineer")) {
        return JSON.stringify({
          "optimizedPrompt": `You are an expert marketing strategist. Please write a highly engaging, 300-word blog post introduction for a SaaS tech product. 
          
Context: ${context || "A tech SaaS product"}
Tone: ${tone}

Guidelines:
- Start with a surprising statistic or relatable pain point.
- Use an evocative, professional tone.
- Think step-by-step about the user's journey.
- Format the output in clean markdown.`,
          "changesMade": [
            "Injected an Expert Marketing Strategist persona",
            "Added explicit word count and formatting constraints",
            "Included prompt-specific context for better relevance",
            "Added Chain-of-Thought instruction for structural flow"
          ],
          "techniquesUsed": ["Role Injection", "Format Constraints", "Ambiguity Reduction"]
        });
      }
      
      if (sysLower.includes("objective ai evaluator")) {
        return JSON.stringify({
          "scoreA": { "clarity": 5, "relevance": 6, "completeness": 4, "structure": 5, "actionability": 4, "total": 24 },
          "scoreB": { "clarity": 9, "relevance": 9, "completeness": 9, "structure": 8, "actionability": 9, "total": 44 },
          "verdict": "The optimized prompt (B) provided much clearer direction and constraints, resulting in a significantly more professional and usable output."
        });
      }

      // Default mock for comparison results
      if (user === originalPrompt) {
        return "Marketing is very important for businesses. You should use social media and ads to reach people. It helps you sell things and grow your brand. SaaS products need good marketing to explain what they do.";
      } else {
        return "### The SaaS Growth Engine: Why Your 'Aha!' Moment is Hiding in Plain Sight\n\nDid you know that 92% of users abandon complex SaaS tools within the first 30 days? It's not because the tech failed—it's because the marketing did. \n\nBuilding a great product is only half the battle. The real challenge lies in bridging the gap between a line of code and a solved problem. In this guide, we'll dive deep into the 'Aha!' framework to help your SaaS product resonate with users instantly and drive long-term retention.";
      }
    }

    const headers = {
      "Content-Type": "application/json",
      "anthropic-version": "2023-06-01",
    };

    if (apiKey) {
      headers["x-api-key"] = apiKey;
    }

    const response = await fetch("/anthropic/v1/messages", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        model: MODELS.CLAUDE_SONNET,
        max_tokens: 1000,
        system: system,
        messages: [{ role: "user", content: user }]
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData?.error?.message || `API call failed: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return data.content[0].text;
  };

  const handleOptimize = async () => {
    if (!originalPrompt.trim()) {
      setError("Please enter a prompt to optimize.");
      return;
    }

    setIsLoading(true);
    setCurrentStep(1);
    setError(null);
    
    try {
      // STEP 1: Optimize Prompt
      const optimizerInput = `Original Prompt: "${originalPrompt}"
${context ? `Context/Goal: ${context}` : ''}
Desired Tone: ${tone}`;

      const optimizerRaw = await callAnthropic(SYSTEM_PROMPTS.OPTIMIZER, optimizerInput);
      const optimizerData = parseJson(optimizerRaw);
      
      setCurrentStep(2);

      // STEP 2: Run A/B Comparison
      // We run these in parallel
      const [outputA, outputB] = await Promise.all([
        callAnthropic("You are a helpful assistant.", originalPrompt),
        callAnthropic("You are a helpful assistant.", optimizerData.optimizedPrompt)
      ]);

      setCurrentStep(3);

      // STEP 3: Scoring
      const scorerInput = `Prompt A (Original): ${originalPrompt}
Output A: ${outputA}

Prompt B (Optimized): ${optimizerData.optimizedPrompt}
Output B: ${outputB}`;

      const scorerRaw = await callAnthropic(SYSTEM_PROMPTS.SCORER, scorerInput);
      const scorerData = parseJson(scorerRaw);

      setResults({
        optimizedPrompt: optimizerData.optimizedPrompt,
        changes: optimizerData.changesMade,
        techniques: optimizerData.techniquesUsed,
        outputA,
        outputB,
        scores: scorerData
      });

    } catch (err) {
      setError(err.message || "An unexpected error occurred. Please check your API key and try again.");
    } finally {
      setIsLoading(false);
      setCurrentStep(0);
    }
  };

  const getScoreColor = (score) => {
    if (score < 5) return "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]";
    if (score < 8) return "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]";
    return "bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.4)]";
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 font-sans selection:bg-cyan-500/30">
      <Header />
      
      <main className="container mx-auto px-4 py-12 max-w-6xl">
        
        {/* INPUT SECTION */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
          
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 backdrop-blur-sm shadow-xl">
              <div className="flex justify-between items-center mb-4">
                <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center">
                  <MessageSquare className="w-4 h-4 mr-2 text-cyan-500" />
                  Your Original Prompt
                </label>
                <span className="text-xs text-slate-500 font-mono">{originalPrompt.length} characters</span>
              </div>
              <textarea 
                value={originalPrompt}
                onChange={(e) => setOriginalPrompt(e.target.value)}
                placeholder="e.g., write something about marketing"
                className="w-full h-48 bg-slate-950/50 border border-slate-700 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-all resize-none placeholder:text-slate-700"
              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Context (Optional)</label>
                  <input 
                    type="text"
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder="Who is this for? What's the goal?"
                    className="w-full bg-slate-950/50 border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Desired Tone</label>
                  <select 
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-700 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-1 focus:ring-cyan-500/50 appearance-none cursor-pointer"
                  >
                    <option>Professional</option>
                    <option>Creative</option>
                    <option>Technical</option>
                    <option>Concise</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 items-center">
              <button 
                onClick={handleOptimize}
                disabled={isLoading}
                className="flex-1 min-w-[200px] bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 px-8 rounded-xl shadow-lg shadow-cyan-900/40 flex items-center justify-center transition-all group overflow-hidden relative"
              >
                <span className="relative z-10 flex items-center">
                  {isLoading ? (
                    <RotateCcw className="w-5 h-5 mr-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-5 h-5 mr-3 group-hover:scale-125 transition-transform" />
                  )}
                  {isLoading ? "Processing..." : "Optimize & Compare"}
                </span>
                <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
              </button>
              
              <button 
                onClick={handleExample}
                disabled={isLoading}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold py-4 px-6 rounded-xl border border-slate-700 transition-colors"
              >
                Try an Example
              </button>
              
              <button 
                onClick={handleReset}
                disabled={isLoading}
                className="p-4 text-slate-500 hover:text-rose-400 transition-colors"
                title="Reset all"
              >
                <RotateCcw className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-slate-900/30 border border-slate-800/50 rounded-2xl p-6 h-full">
              <div className="flex items-center text-amber-400 mb-4 font-semibold text-sm">
                <AlertCircle className="w-4 h-4 mr-2" />
                API Configuration
              </div>
              <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                Enter your Anthropic API Key below. This tool makes requests directly from your browser to the Claude API. Your key is not stored.
              </p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                <input 
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-ant-api..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-4 py-2.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-amber-500/50"
                />
              </div>
              
              <div className="mt-8 space-y-4">
                <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-800">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Simulation Mode</span>
                    <span className="text-[9px] text-slate-600 uppercase">Test without API costs</span>
                  </div>
                  <button 
                    onClick={() => setIsSimulationMode(!isSimulationMode)}
                    className={cn(
                      "w-10 h-5 rounded-full relative transition-colors duration-300",
                      isSimulationMode ? "bg-cyan-500" : "bg-slate-700"
                    )}
                  >
                    <div className={cn(
                      "absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-300",
                      isSimulationMode ? "right-1" : "left-1"
                    )} />
                  </button>
                </div>

                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Optimizing Techniques</h4>
                {[
                  { icon: <User className="w-3 h-3" />, label: "Role Injection" },
                  { icon: <ArrowRight className="w-3 h-3" />, label: "Structure" },
                  { icon: <Check className="w-3 h-3" />, label: "Formatting" },
                  { icon: <Zap className="w-3 h-3" />, label: "CoT Thinking" }
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center text-xs text-slate-400">
                    <div className="w-5 h-5 bg-slate-800 rounded flex items-center justify-center mr-3 text-cyan-400">
                      {item.icon}
                    </div>
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ERROR STATE */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-12 p-4 bg-rose-500/10 border border-rose-500/50 rounded-xl flex items-start text-rose-400"
            >
              <AlertCircle className="w-5 h-5 mr-3 mt-0.5" />
              <div>
                <h3 className="font-bold text-sm">Optimization Failed</h3>
                <p className="text-xs opacity-90 mt-1">{error}</p>
                <button 
                  onClick={handleOptimize}
                  className="mt-3 text-xs font-bold underline hover:no-underline"
                >
                  Try Again
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* LOADING STATE */}
        <AnimatePresence>
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="mb-12"
            >
              <div className="space-y-6">
                {steps.map((step, idx) => {
                  const stepNum = idx + 1;
                  const isActive = currentStep === stepNum;
                  const isCompleted = currentStep > stepNum;
                  
                  return (
                    <div 
                      key={idx}
                      className={cn(
                        "flex items-center p-4 rounded-xl border transition-all duration-500",
                        isActive ? "bg-cyan-500/5 border-cyan-500/30 shadow-[0_0_20px_rgba(6,182,212,0.1)] scale-[1.02]" : 
                        isCompleted ? "bg-slate-900 border-green-500/20 opacity-60" : "bg-slate-900/30 border-slate-800 opacity-40"
                      )}
                    >
                      <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center mr-4 text-sm font-bold",
                        isActive ? "bg-cyan-500 text-white animate-pulse" : 
                        isCompleted ? "bg-green-500 text-white" : "bg-slate-800 text-slate-600"
                      )}>
                        {isCompleted ? <Check className="w-5 h-5" /> : stepNum}
                      </div>
                      <span className={cn(
                        "flex-1 font-medium",
                        isActive ? "text-cyan-400" : isCompleted ? "text-green-400" : "text-slate-500"
                      )}>
                        {step}
                      </span>
                      {isActive && (
                        <div className="flex space-x-1">
                          <motion.div animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1, delay: 0 }} className="w-1.5 h-1.5 bg-cyan-500 rounded-full" />
                          <motion.div animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 bg-cyan-500 rounded-full" />
                          <motion.div animate={{ opacity: [0, 1, 0] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 bg-cyan-500 rounded-full" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* RESULTS SECTION */}
        {results && !isLoading && (
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-12"
          >
            {/* PROMPT COMPARISON */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-800 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
              <div className="bg-slate-900/80 p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs font-bold text-rose-500 uppercase tracking-widest flex items-center">
                    <span className="w-2 h-2 rounded-full bg-rose-500 mr-2 shadow-[0_0_8px_rgba(244,63,94,0.6)]"></span>
                    Original Prompt
                  </h3>
                  <CopyButton text={originalPrompt} />
                </div>
                <div className="text-slate-400 text-sm leading-relaxed p-4 bg-slate-950/40 rounded-xl min-h-[120px]">
                  {originalPrompt}
                </div>
              </div>
              
              <div className="bg-slate-900/80 p-6 border-l border-slate-800">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest flex items-center">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 mr-2 shadow-[0_0_8px_rgba(34,211,238,0.6)]"></span>
                    Optimized Prompt
                  </h3>
                  <CopyButton text={results.optimizedPrompt} />
                </div>
                <div className="text-white text-sm leading-relaxed p-4 bg-cyan-500/5 rounded-xl min-h-[120px] border border-cyan-500/20">
                  {results.optimizedPrompt}
                </div>
              </div>
            </div>

            {/* CHANGES & TECHNIQUES */}
            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden">
              <button 
                onClick={() => setShowChanges(!showChanges)}
                className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center">
                  <Wand2 className="w-4 h-4 mr-3 text-cyan-400" />
                  <span className="font-bold text-sm text-slate-300">Analysis of Changes</span>
                  <div className="ml-4 flex gap-2">
                    {results.techniques.map((tech, i) => (
                      <span key={i} className="text-[10px] bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-full border border-cyan-500/20 font-medium whitespace-nowrap">
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
                {showChanges ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              
              <AnimatePresence>
                {showChanges && (
                  <motion.div 
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-6 pt-2 border-t border-slate-800/50">
                      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {results.changes.map((change, i) => (
                          <li key={i} className="flex items-start text-sm text-slate-400 p-3 bg-slate-950/30 rounded-lg">
                            <span className="text-cyan-500 mr-3 mt-1.5 flex-shrink-0">•</span>
                            {change}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* OUTPUT COMPARISON */}
            <div className="space-y-6">
              <div className="flex items-center space-x-4">
                <div className="h-px flex-1 bg-slate-800" />
                <h2 className="text-lg font-bold text-white tracking-tight px-4">A/B Result Comparison</h2>
                <div className="h-px flex-1 bg-slate-800" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* OUTPUT A */}
                <div className="flex flex-col h-full">
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl flex-1 flex flex-col shadow-lg">
                    <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 rounded-t-2xl">
                      <span className="text-xs font-bold text-slate-500 uppercase">Output A (Original)</span>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] text-slate-600 uppercase font-mono">{results.outputA.split(/\s+/).length} words</span>
                        <CopyButton text={results.outputA} />
                      </div>
                    </div>
                    <div className="p-6 text-sm text-slate-400 leading-relaxed whitespace-pre-wrap font-sans max-h-[500px] overflow-y-auto custom-scrollbar">
                      {results.outputA}
                    </div>
                  </div>
                  
                  {/* Score A */}
                  <div className="mt-4 p-6 bg-slate-900/50 border border-slate-800 rounded-2xl">
                    <div className="flex justify-between items-end mb-6">
                      <div>
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Score</h4>
                        <div className="text-3xl font-black text-rose-500 font-mono">{results.scores.scoreA.total}/50</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Rating</div>
                        <div className="text-sm font-bold text-slate-300">
                          {results.scores.scoreA.total > 40 ? "Excellent" : results.scores.scoreA.total > 30 ? "Good" : "Needs Improvement"}
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <ProgressBar label="Clarity" score={results.scores.scoreA.clarity} colorClass={getScoreColor(results.scores.scoreA.clarity)} />
                      <ProgressBar label="Relevance" score={results.scores.scoreA.relevance} colorClass={getScoreColor(results.scores.scoreA.relevance)} />
                      <ProgressBar label="Completeness" score={results.scores.scoreA.completeness} colorClass={getScoreColor(results.scores.scoreA.completeness)} />
                      <ProgressBar label="Structure" score={results.scores.scoreA.structure} colorClass={getScoreColor(results.scores.scoreA.structure)} />
                      <ProgressBar label="Actionability" score={results.scores.scoreA.actionability} colorClass={getScoreColor(results.scores.scoreA.actionability)} />
                    </div>
                  </div>
                </div>

                {/* OUTPUT B */}
                <div className="flex flex-col h-full">
                  <div className="bg-slate-900 border border-cyan-500/30 rounded-2xl flex-1 flex flex-col shadow-[0_0_30px_rgba(6,182,212,0.1)] relative">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-cyan-500 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-tighter shadow-lg shadow-cyan-900/50">
                      Optimized Winner
                    </div>
                    <div className="p-4 border-b border-cyan-500/10 flex justify-between items-center bg-cyan-500/5 rounded-t-2xl">
                      <span className="text-xs font-bold text-cyan-400 uppercase">Output B (Improved)</span>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] text-cyan-600 uppercase font-mono">{results.outputB.split(/\s+/).length} words</span>
                        <CopyButton text={results.outputB} />
                      </div>
                    </div>
                    <div className="p-6 text-sm text-white leading-relaxed whitespace-pre-wrap font-sans max-h-[500px] overflow-y-auto custom-scrollbar">
                      {results.outputB}
                    </div>
                  </div>
                  
                  {/* Score B */}
                  <div className="mt-4 p-6 bg-slate-900/50 border border-cyan-500/20 rounded-2xl relative overflow-hidden">
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-cyan-500/5 rounded-full blur-3xl" />
                    <div className="flex justify-between items-end mb-6">
                      <div>
                        <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Score</h4>
                        <div className="flex items-center">
                          <div className="text-3xl font-black text-white font-mono">{results.scores.scoreB.total}/50</div>
                          <div className="ml-3 px-2 py-0.5 bg-green-500/20 text-green-400 text-[10px] font-bold rounded-md border border-green-500/20">
                            +{results.scores.scoreB.total - results.scores.scoreA.total} points
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Rating</div>
                        <div className="text-sm font-bold text-cyan-400">Superior</div>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <ProgressBar label="Clarity" score={results.scores.scoreB.clarity} colorClass={getScoreColor(results.scores.scoreB.clarity)} />
                      <ProgressBar label="Relevance" score={results.scores.scoreB.relevance} colorClass={getScoreColor(results.scores.scoreB.relevance)} />
                      <ProgressBar label="Completeness" score={results.scores.scoreB.completeness} colorClass={getScoreColor(results.scores.scoreB.completeness)} />
                      <ProgressBar label="Structure" score={results.scores.scoreB.structure} colorClass={getScoreColor(results.scores.scoreB.structure)} />
                      <ProgressBar label="Actionability" score={results.scores.scoreB.actionability} colorClass={getScoreColor(results.scores.scoreB.actionability)} />
                    </div>
                  </div>
                </div>
              </div>

              {/* VERDICT BOX */}
              <div className="bg-gradient-to-br from-cyan-600/20 to-blue-600/20 border border-cyan-500/30 p-8 rounded-3xl relative overflow-hidden backdrop-blur-sm shadow-2xl">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <FileText className="w-32 h-32 text-cyan-500" />
                </div>
                <div className="relative z-10">
                  <h3 className="text-xs font-black text-cyan-400 uppercase tracking-[0.2em] mb-4 flex items-center">
                   <Check className="w-4 h-4 mr-2" /> Expert Verdict
                  </h3>
                  <p className="text-xl md:text-2xl font-bold text-white leading-snug">
                    "{results.scores.verdict}"
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="py-12 border-t border-slate-800/50 mt-12 bg-slate-950/30">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center space-x-2 text-slate-500 mb-4">
            <Sparkles className="w-4 h-4 text-cyan-500" />
            <span className="text-xs font-bold uppercase tracking-widest">Enhanced with Claude AI engine</span>
          </div>
          <p className="text-slate-600 text-[10px] uppercase font-medium tracking-tighter">
            &copy; 2026 PROMPT OPTIMIZER LABS • SYSTEM STATUS: OPTIMAL
          </p>
        </div>
      </footer>

      {/* CUSTOM SCROLLBAR CSS */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(15, 23, 42, 0.5);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(51, 65, 85, 0.8);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(6, 182, 212, 0.5);
        }
      `}</style>
    </div>
  );
}

// Support components
const User = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
  </svg>
);
