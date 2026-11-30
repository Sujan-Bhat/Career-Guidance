"use client";

import { useState } from "react";
import Editor from "@monaco-editor/react";
import { endpoints } from "@/lib/api/client";
import { usePersistedState } from "@/lib/persistance/usePersistedState";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type Msg = { role: "user" | "assistant"; content: string };

const STARTER: Record<string, string> = {
  python: "def solve():\n    pass\n\nif __name__ == '__main__':\n    print('Hello')\n",
  java: "import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    System.out.println(\"Hello\");\n  }\n}\n",
  cpp: "#include <iostream>\nusing namespace std;\nint main() {\n  cout << \"Hello\" << endl;\n  return 0;\n}\n",
};

type SpeechRecCtor = new () => {
  lang: string;
  onstart: () => void;
  onend: () => void;
  onresult: (ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void;
  start: () => void;
};

export default function InterviewPage() {
  const [company, setCompany] = usePersistedState("cm_int_company", "");
  const [role, setRole] = usePersistedState("cm_int_role", "");
  const [started, setStarted] = usePersistedState("cm_int_started", false);
  const [messages, setMessages] = usePersistedState<Msg[]>("cm_int_msgs", []);
  const [input, setInput] = usePersistedState("cm_int_input", "");
  const [voiceOn, setVoiceOn] = useState(true);
  const [listening, setListening] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const [language, setLanguage] = usePersistedState("cm_int_lang", "python");
  const [code, setCode] = usePersistedState("cm_int_code", STARTER.python);
  const [stdin, setStdin] = usePersistedState("cm_int_stdin", "");
  const [output, setOutput] = useState("");
  const [running, setRunning] = useState(false);

  const speak = (text: string) => {
    if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const askInterviewer = async (nextMsgs: Msg[]) => {
    setAiBusy(true);
    try {
      const { data } = await endpoints.llm.interview(company.trim(), role.trim(), nextMsgs);
      const updated: Msg[] = [...nextMsgs, { role: "assistant", content: data.reply }];
      setMessages(updated);
      speak(data.reply);
    } finally {
      setAiBusy(false);
    }
  };

  const startInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    setStarted(true);
    const init: Msg[] = [{ role: "user", content: `Hi, I am ready for my ${role} interview at ${company}.` }];
    setMessages(init);
    await askInterviewer(init);
  };

  const sendMessage = async (text = input) => {
    const clean = text.trim();
    if (!clean || aiBusy) return;
    const next: Msg[] = [...messages, { role: "user", content: clean }];
    setMessages(next);
    setInput("");
    await askInterviewer(next);
  };

  const toggleMic = () => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return alert("Speech recognition is supported in Chrome, Edge, and Safari.");
    const rec = new SR();
    rec.lang = "en-US";
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onresult = (ev) => setInput((prev) => (prev ? `${prev} ` : "") + ev.results[0][0].transcript);
    rec.start();
  };

  const runCode = async () => {
    setRunning(true);
    setOutput("Running...");
    try {
      const { data } = await endpoints.problems.runCode(language, code, stdin);
      setOutput(data.stderr ? `${data.stdout}\n${data.stderr}` : data.stdout || "(no output)");
    } catch {
      setOutput("Error running code.");
    } finally {
      setRunning(false);
    }
  };

  if (!started) {
    return (
      <div className="min-h-screen bg-[#0B1020] px-4 py-12 text-slate-100">
        <div className="mx-auto max-w-lg">
          <Card title="AI Mock Interview" className="!border !border-slate-800 !bg-[#111827]">
            <form onSubmit={startInterview} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Company Name</label>
                <input
                  type="text"
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Google, Wakefit, Amazon"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Role</label>
                <input
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. SDE-1, Backend Intern"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
                />
              </div>
              <Button type="submit" className="w-full">Start Interview</Button>
            </form>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1020] p-4 text-slate-100">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title={`${company} — ${role}`} className="flex h-[82vh] flex-col !border !border-slate-800 !bg-[#111827]">
          <div className="mb-2 flex justify-between text-xs">
            <button type="button" onClick={() => setVoiceOn((v) => !v)} className="text-violet-400">
              {voiceOn ? "🔊 Voice On" : "🔇 Voice Off"}
            </button>
            <button type="button" onClick={() => { setStarted(false); setMessages([]); }} className="text-slate-400 hover:text-white">
              End Interview
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto pr-1 text-sm">
            {messages.map((m, i) => (
              <div key={i} className={`rounded-lg p-3 ${m.role === "user" ? "ml-8 bg-violet-600/20 text-slate-100" : "mr-8 bg-[#0B1020] text-slate-200"}`}>
                <p className="mb-1 text-[10px] font-bold uppercase text-slate-400">{m.role === "user" ? "You" : "Interviewer"}</p>
                <p className="whitespace-pre-wrap">{m.content}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Type or speak your answer..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0B1020] px-3 py-2 text-sm text-white"
            />
            <Button type="button" onClick={toggleMic}>{listening ? "🎙️..." : "🎙️"}</Button>
            <Button type="button" onClick={() => sendMessage()} disabled={aiBusy}>
              {aiBusy ? "..." : "Send"}
            </Button>
          </div>
        </Card>

        <Card title="Code Editor" className="flex h-[82vh] flex-col !border !border-slate-800 !bg-[#111827]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <select
              value={language}
              onChange={(e) => { setLanguage(e.target.value); setCode(STARTER[e.target.value]); }}
              className="rounded-lg border border-slate-700 bg-[#0B1020] px-3 py-1.5 text-xs text-white"
            >
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
            </select>
            <div className="flex gap-2">
              <Button type="button" onClick={runCode} disabled={running}>{running ? "Running..." : "Run Code"}</Button>
              <Button type="button" onClick={() => sendMessage(`Here is my ${language} solution:\n\`\`\`${language}\n${code}\n\`\`\`\nOutput:\n${output}`)}>
                Submit to AI
              </Button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-800">
            <Editor height="100%" theme="vs-dark" language={language} value={code} onChange={(v) => setCode(v ?? "")} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <textarea
              rows={3}
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              placeholder="Test case input (stdin)..."
              className="rounded-lg border border-slate-700 bg-[#0B1020] p-2 font-mono text-xs text-white"
            />
            <pre className="overflow-auto rounded-lg border border-slate-800 bg-[#0B1020] p-2 font-mono text-xs text-emerald-300">
              {output || "Output will appear here..."}
            </pre>
          </div>
        </Card>
      </div>
    </div>
  );
}