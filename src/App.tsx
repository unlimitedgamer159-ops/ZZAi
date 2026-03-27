import { useState, useEffect, useRef, FormEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Mic, 
  MicOff, 
  Settings, 
  LayoutDashboard, 
  Cpu, 
  Activity, 
  MessageSquare,
  Clock,
  Calendar,
  Cloud,
  Zap,
  Smartphone,
  Laptop,
  Home,
  AlertCircle,
  Keyboard,
  Send
} from "lucide-react";
import { cn } from "./lib/utils";
import { LiveSessionManager, AIState } from "./lib/LiveSessionManager";

// --- Components ---
// ... (rest of components)

const VoiceOrb = ({ state, volume }: { state: AIState; volume: number }) => {
  const baseSize = 160;
  const scale = 1 + volume * 2;

  const stateColors = {
    idle: "bg-white/10",
    listening: "bg-white/40",
    thinking: "bg-white/20",
    speaking: "bg-white/60",
    error: "bg-red-500/40",
  };

  return (
    <div className="relative flex items-center justify-center">
      {/* Outer Glows */}
      <motion.div
        animate={{
          scale: state === "speaking" ? scale * 1.2 : 1,
          opacity: state === "listening" ? 0.4 : 0.2,
        }}
        className={cn(
          "absolute rounded-full blur-3xl orb-glow transition-colors duration-1000",
          stateColors[state]
        )}
        style={{ width: baseSize * 2, height: baseSize * 2 }}
      />
      
      {/* Main Orb */}
      <motion.div
        animate={{
          scale: state === "speaking" ? scale : 1,
        }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className={cn(
          "relative rounded-full glass flex items-center justify-center overflow-hidden transition-colors duration-500",
          state === "thinking" && "pulse"
        )}
        style={{ width: baseSize, height: baseSize }}
      >
        <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent" />
        <div className="z-10">
          {state === "idle" && <MicOff className="w-8 h-8 opacity-20" />}
          {state === "listening" && <Mic className="w-8 h-8 opacity-60" />}
          {state === "thinking" && <Cpu className="w-8 h-8 opacity-60" />}
          {state === "speaking" && <Activity className="w-8 h-8 opacity-80" />}
          {state === "error" && <AlertCircle className="w-8 h-8 text-red-400" />}
        </div>
      </motion.div>
    </div>
  );
};

const DashboardItem = ({ icon: Icon, label, value, sub }: any) => (
  <div className="p-4 glass rounded-2xl flex flex-col gap-2">
    <div className="flex items-center gap-2 opacity-50">
      <Icon className="w-4 h-4" />
      <span className="text-[10px] uppercase tracking-widest font-mono">{label}</span>
    </div>
    <div className="flex flex-col">
      <span className="text-xl font-light">{value}</span>
      {sub && <span className="text-[10px] opacity-40 italic">{sub}</span>}
    </div>
  </div>
);

const DeviceNode = ({ icon: Icon, name, status, active }: any) => (
  <div className={cn(
    "flex items-center gap-3 p-3 rounded-xl transition-all",
    active ? "bg-white/10" : "opacity-40"
  )}>
    <div className={cn(
      "p-2 rounded-lg",
      active ? "bg-white/20" : "bg-white/5"
    )}>
      <Icon className="w-4 h-4" />
    </div>
    <div className="flex flex-col">
      <span className="text-xs font-medium">{name}</span>
      <span className="text-[9px] uppercase tracking-tighter opacity-50">{status}</span>
    </div>
    {active && (
      <motion.div 
        layoutId="active-indicator"
        className="ml-auto w-1 h-1 rounded-full bg-white"
      />
    )}
  </div>
);

// --- Main App ---

export default function App() {
  const [state, setState] = useState<AIState>("idle");
  const [volume, setVolume] = useState(0);
  const [showDashboard, setShowDashboard] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [transcriptions, setTranscriptions] = useState<{text: string, isUser: boolean}[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const managerRef = useRef<LiveSessionManager | null>(null);

  const toggleSession = async () => {
    try {
      setErrorMessage(null);
      if (state === "idle") {
        if (!managerRef.current) {
          managerRef.current = new LiveSessionManager(
            setState,
            (text, isUser) => setTranscriptions(prev => [...prev.slice(-4), { text, isUser }]),
            (call) => console.log("Tool call:", call),
            setVolume
          );
        }
        await managerRef.current.connect();
      } else {
        managerRef.current?.disconnect();
        setState("idle");
      }
    } catch (err: any) {
      console.error("Session toggle error:", err);
      setErrorMessage(err.message || "Failed to connect to ZZ ai");
      setState("error");
    }
  };

  const handleSendText = (e?: FormEvent) => {
    e?.preventDefault();
    if (textInput.trim() && managerRef.current) {
      managerRef.current.sendText(textInput);
      setTextInput("");
    }
  };

  useEffect(() => {
    return () => managerRef.current?.disconnect();
  }, []);

  return (
    <main className="relative h-screen w-full bg-black overflow-hidden flex flex-col font-sans selection:bg-white selection:text-black">
      {/* Background Atmosphere */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="atmosphere absolute inset-0" />
      </div>

      {/* Top Navigation / Status */}
      <header className="z-50 p-8 flex justify-between items-center">
        <div className="flex flex-col">
          <h1 className="text-2xl font-serif italic tracking-tight">ZZ ai</h1>
          <div className="flex items-center gap-2 opacity-40">
            <div className={cn("w-1.5 h-1.5 rounded-full", state !== "idle" ? "bg-green-500" : "bg-white/20")} />
            <span className="text-[10px] uppercase tracking-[0.2em] font-mono">
              {state === "idle" ? "System Offline" : "Voice OS Active"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => setShowTextInput(!showTextInput)}
            className={cn(
              "p-3 glass rounded-full hover:bg-white/10 transition-colors",
              showTextInput && "bg-white/20"
            )}
          >
            <Keyboard className="w-5 h-5 opacity-60" />
          </button>
          <button 
            onClick={() => setShowDashboard(!showDashboard)}
            className="p-3 glass rounded-full hover:bg-white/10 transition-colors"
          >
            <LayoutDashboard className="w-5 h-5 opacity-60" />
          </button>
          <button className="p-3 glass rounded-full hover:bg-white/10 transition-colors">
            <Settings className="w-5 h-5 opacity-60" />
          </button>
        </div>
      </header>

      {/* Main Interaction Area */}
      <section className="flex-1 flex flex-col items-center justify-center relative z-10">
        <VoiceOrb state={state} volume={volume} />
        
        <div className="mt-12 text-center max-w-md px-8 h-20 flex flex-col justify-center">
          <AnimatePresence mode="wait">
            {errorMessage ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-red-400 text-sm flex items-center gap-2 justify-center"
              >
                <AlertCircle className="w-4 h-4" />
                {errorMessage}
              </motion.div>
            ) : transcriptions.length > 0 ? (
              <motion.div
                key={transcriptions[transcriptions.length - 1].text}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={cn(
                  "text-lg font-light tracking-tight",
                  transcriptions[transcriptions.length - 1].isUser ? "opacity-40 italic" : "opacity-90"
                )}
              >
                {transcriptions[transcriptions.length - 1].text}
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.4 }}
                className="text-sm uppercase tracking-[0.3em] font-mono"
              >
                {state === "idle" ? "Tap to Initialize" : "Listening for commands..."}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex flex-col items-center gap-6 mt-8">
          <AnimatePresence>
            {showTextInput && (
              <motion.form
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                onSubmit={handleSendText}
                className="flex items-center gap-2 glass p-2 rounded-full w-[300px] md:w-[400px]"
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type a command..."
                  className="flex-1 bg-transparent border-none outline-none px-4 text-sm font-light placeholder:opacity-20"
                  autoFocus
                />
                <button
                  type="submit"
                  disabled={!textInput.trim() || state === "idle"}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 transition-all"
                >
                  <Send className="w-4 h-4" />
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <button
            onClick={toggleSession}
            className={cn(
              "px-8 py-3 rounded-full glass transition-all duration-500 flex items-center gap-3 group",
              state !== "idle" ? "border-white/40 bg-white/5" : "hover:bg-white/10"
            )}
          >
            <div className={cn(
              "w-2 h-2 rounded-full",
              state !== "idle" ? "bg-green-500 animate-pulse" : "bg-white/40"
            )} />
            <span className="text-xs uppercase tracking-widest font-mono">
              {state === "idle" ? "Wake System" : "Sleep Mode"}
            </span>
          </button>
        </div>
      </section>

      {/* Side Dashboard Overlay */}
      <AnimatePresence>
        {showDashboard && (
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute right-0 top-0 h-full w-full md:w-[400px] glass z-[100] p-8 flex flex-col gap-8 shadow-2xl"
          >
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-serif italic">System Dashboard</h2>
              <button onClick={() => setShowDashboard(false)} className="opacity-40 hover:opacity-100">
                <MicOff className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <DashboardItem 
                icon={Clock} 
                label="Uptime" 
                value="14:22:05" 
                sub="System stable" 
              />
              <DashboardItem 
                icon={Cloud} 
                label="Environment" 
                value="72°F" 
                sub="Partly Cloudy" 
              />
              <DashboardItem 
                icon={Calendar} 
                label="Next Event" 
                value="Design Sync" 
                sub="In 45 minutes" 
              />
              <DashboardItem 
                icon={Zap} 
                label="Intelligence" 
                value="98.4%" 
                sub="Model: Gemini 3.1" 
              />
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2 opacity-50 px-2">
                <Smartphone className="w-3 h-3" />
                <span className="text-[9px] uppercase tracking-widest font-mono">Ecosystem Nodes</span>
              </div>
              <div className="flex flex-col gap-2">
                <DeviceNode icon={Smartphone} name="iPhone 15 Pro" status="Connected" active />
                <DeviceNode icon={Laptop} name="MacBook Pro" status="Standby" />
                <DeviceNode icon={Home} name="Living Room Hub" status="Active" active />
              </div>
            </div>

            <div className="mt-auto p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-white/20 to-transparent flex items-center justify-center">
                <MessageSquare className="w-5 h-5 opacity-40" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-medium">Predictive Action</span>
                <span className="text-[10px] opacity-40">Scheduling design sync follow-up...</span>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Bottom Status Rail */}
      <footer className="z-50 p-8 flex justify-between items-end pointer-events-none">
        <div className="flex flex-col gap-1">
          <span className="text-[9px] uppercase tracking-widest font-mono opacity-30">Location Context</span>
          <span className="text-xs font-light opacity-60">San Francisco, CA</span>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end gap-1">
            <span className="text-[9px] uppercase tracking-widest font-mono opacity-30">Network Latency</span>
            <span className="text-xs font-mono opacity-60">12ms</span>
          </div>
          <div className="h-8 w-[1px] bg-white/10" />
          <div className="flex flex-col items-end gap-1">
            <span className="text-[9px] uppercase tracking-widest font-mono opacity-30">Security Protocol</span>
            <span className="text-xs font-mono opacity-60">AES-256</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
