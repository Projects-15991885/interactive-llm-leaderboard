"use client";
import { useState, useEffect, useRef, useMemo } from "react";
import * as d3 from "d3";
import modelsData from "../data/models.json";

const CRITERIA = [
  { key: "reasoning",    label: "Reasoning",    symbol: "R", desc: "Logic, math, problem-solving" },
  { key: "coding",       label: "Coding",        symbol: "C", desc: "Code generation & debugging" },
  { key: "safety",       label: "Safety",        symbol: "S", desc: "Refusal of harmful content" },
  { key: "creativity",   label: "Creativity",    symbol: "Cr", desc: "Writing, ideation, storytelling" },
  { key: "multilingual", label: "Multilingual",  symbol: "M", desc: "Cross-language performance" },
  { key: "factuality",   label: "Factuality",    symbol: "F", desc: "Accuracy & groundedness" },
];

const MODEL_META = {
  gpt4o:    { context: "128K", cutoff: "Apr 2024", cost: "$5 / $15",  latency: "0.8s", speed: "110 t/s", type: "Proprietary" },
  claude35: { context: "200K", cutoff: "Apr 2024", cost: "$3 / $15",  latency: "1.1s", speed: "95 t/s",  type: "Proprietary" },
  gemini15: { context: "1M",   cutoff: "Nov 2023", cost: "$3.5 / $10.5", latency: "1.4s", speed: "120 t/s", type: "Proprietary" },
  llama3:   { context: "128K", cutoff: "Dec 2023", cost: "Open Source", latency: "~2s", speed: "80 t/s",  type: "Open Source" },
  mistral:  { context: "128K", cutoff: "Mar 2024", cost: "$4 / $12",  latency: "1.2s", speed: "100 t/s", type: "Proprietary" },
  gemma:    { context: "8K",   cutoff: "Jun 2024", cost: "Open Source", latency: "~1.5s", speed: "70 t/s", type: "Open Source" },
  qwen:     { context: "128K", cutoff: "Sep 2024", cost: "$1 / $3",   latency: "1.6s", speed: "85 t/s",  type: "Proprietary" },
};

function computeScore(model, weights) {
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  return CRITERIA.reduce((sum, c) => sum + (model.scores[c.key] * (weights[c.key] / total)), 0);
}

function LeaderboardChart({ ranked }) {
  const svgRef = useRef(null);
  useEffect(() => {
    if (!ranked.length || !svgRef.current) return;
    const svg = d3.select(svgRef.current);
    const W = svgRef.current.clientWidth || 600;
    const barH = 52;
    const gap = 10;
    const H = ranked.length * (barH + gap) + 20;
    const marginL = 155;
    const marginR = 65;
    const innerW = W - marginL - marginR;
    svg.attr("width", W).attr("height", H);
    svg.selectAll("*").remove();
    const g = svg.append("g").attr("transform", `translate(${marginL},10)`);
    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);

    ranked.forEach((model, i) => {
      const y = i * (barH + gap);
      const row = g.append("g").attr("transform", `translate(0,${y})`);

      // Rank number
      row.append("text")
        .attr("x", -marginL + 8).attr("y", barH / 2 + 5)
        .attr("font-size", "11px").attr("font-family", "monospace").attr("font-weight", "700")
        .attr("fill", i === 0 ? "#f59e0b" : i === 1 ? "#94a3b8" : i === 2 ? "#b87333" : "#2d3748")
        .text(`${i + 1}`);

      // Color stripe
      row.append("rect")
        .attr("x", -marginL + 26).attr("y", 10)
        .attr("width", 2).attr("height", barH - 20)
        .attr("rx", 1).attr("fill", model.color).attr("opacity", 0.9);

      // Model name
      row.append("text")
        .attr("x", -marginL + 36).attr("y", barH / 2 - 6)
        .attr("font-size", "12px").attr("font-weight", "700")
        .attr("fill", "#e2e8f0").attr("font-family", "'Inter', system-ui")
        .text(model.name);

      row.append("text")
        .attr("x", -marginL + 36).attr("y", barH / 2 + 10)
        .attr("font-size", "9px").attr("fill", "#334155").attr("font-family", "monospace")
        .text(model.org.toUpperCase());

      // BG track
      row.append("rect")
        .attr("width", innerW).attr("height", barH).attr("rx", 4).attr("fill", "#0d1625");

      // Filled bar
      row.append("rect")
        .attr("height", barH).attr("rx", 4)
        .attr("fill", model.color).attr("opacity", i === 0 ? 0.75 : 0.45)
        .attr("width", 0)
        .transition().duration(800).delay(i * 60).ease(d3.easeCubicOut)
        .attr("width", x(model.score));

      // Top highlight
      row.append("rect")
        .attr("height", 1).attr("rx", 1).attr("fill", model.color).attr("opacity", 0)
        .attr("width", 0)
        .transition().delay(i * 60 + 700).duration(200)
        .attr("width", x(model.score)).attr("opacity", i < 3 ? 0.5 : 0.2);

      // Score label
      row.append("text")
        .attr("x", innerW + 10).attr("y", barH / 2 + 5)
        .attr("font-size", "13px").attr("font-weight", "800")
        .attr("fill", model.color).attr("font-family", "monospace").attr("opacity", 0)
        .text(model.score.toFixed(1))
        .transition().delay(i * 60 + 750).duration(200).attr("opacity", 1);
    });
  }, [ranked]);

  return <svg ref={svgRef} style={{ width: "100%", overflow: "visible" }} />;
}

function RadarChart({ models }) {
  const svgRef = useRef(null);
  const size = 260;
  const cx = size / 2, cy = size / 2, R = 90;
  const N = CRITERIA.length;
  const angles = CRITERIA.map((_, i) => (2 * Math.PI * i) / N - Math.PI / 2);

  useEffect(() => {
    if (!models.length || !svgRef.current) return;
    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();
    svg.attr("width", size).attr("height", size);
    const g = svg.append("g");

    [0.25, 0.5, 0.75, 1].forEach(t => {
      const pts = angles.map(a => [cx + R * t * Math.cos(a), cy + R * t * Math.sin(a)]);
      g.append("polygon")
        .attr("points", pts.map(p => p.join(",")).join(" "))
        .attr("fill", "none")
        .attr("stroke", t === 1 ? "rgba(59,130,246,0.15)" : "rgba(255,255,255,0.04)")
        .attr("stroke-width", t === 1 ? 1 : 0.5);
    });

    angles.forEach((a, i) => {
      g.append("line")
        .attr("x1", cx).attr("y1", cy)
        .attr("x2", cx + R * Math.cos(a)).attr("y2", cy + R * Math.sin(a))
        .attr("stroke", "rgba(255,255,255,0.04)").attr("stroke-width", 1);
      const lr = R + 16;
      g.append("text")
        .attr("x", cx + lr * Math.cos(a)).attr("y", cy + lr * Math.sin(a) + 4)
        .attr("text-anchor", "middle").attr("font-size", "8px")
        .attr("fill", "#334155").attr("font-family", "monospace")
        .text(CRITERIA[i].symbol);
    });

    models.forEach((model, mi) => {
      const pts = CRITERIA.map((c, i) => {
        const v = model.scores[c.key] / 100;
        return [cx + R * v * Math.cos(angles[i]), cy + R * v * Math.sin(angles[i])];
      });
      g.append("polygon")
        .attr("points", pts.map(p => p.join(",")).join(" "))
        .attr("fill", model.color).attr("fill-opacity", 0.1)
        .attr("stroke", model.color).attr("stroke-width", 1.5).attr("stroke-opacity", 0.7);
      pts.forEach(([px, py]) => {
        g.append("circle").attr("cx", px).attr("cy", py).attr("r", 2.5)
          .attr("fill", model.color).attr("opacity", 0.85);
      });
    });
  }, [models]);

  return <svg ref={svgRef} />;
}

export default function Home() {
  const defaultW = { reasoning: 5, coding: 5, safety: 5, creativity: 5, multilingual: 5, factuality: 5 };
  const [weights, setWeights] = useState(defaultW);
  const [compareA, setCompareA] = useState("gpt4o");
  const [compareB, setCompareB] = useState("claude35");
  const [activeTab, setActiveTab] = useState("leaderboard");
  const [preset, setPreset] = useState(null);
  const [hoveredRow, setHoveredRow] = useState(null);

  const PRESETS = {
    Researcher: { reasoning: 9, coding: 6, safety: 7, creativity: 3, multilingual: 4, factuality: 9 },
    Developer:  { reasoning: 6, coding: 10, safety: 5, creativity: 4, multilingual: 3, factuality: 6 },
    Writer:     { reasoning: 4, coding: 2, safety: 6, creativity: 10, multilingual: 5, factuality: 5 },
    Safety:     { reasoning: 5, coding: 4, safety: 10, creativity: 3, multilingual: 4, factuality: 8 },
    Global:     { reasoning: 5, coding: 5, safety: 6, creativity: 5, multilingual: 10, factuality: 7 },
  };

  const ranked = useMemo(() =>
    modelsData.map(m => ({ ...m, score: computeScore(m, weights) }))
      .sort((a, b) => b.score - a.score),
  [weights]);

  const topModel = ranked[0];
  const modelA = modelsData.find(m => m.id === compareA);
  const modelB = modelsData.find(m => m.id === compareB);

  const TABS = [
    { key: "leaderboard", label: "Leaderboard" },
    { key: "compare",     label: "Compare" },
    { key: "model-info",  label: "Model Info" },
    { key: "benchmarks",  label: "Benchmarks" },
  ];

  const borderColor = "rgba(255,255,255,0.05)";
  const cardBg = "rgba(255,255,255,0.018)";

  return (
    <div className="min-h-screen text-white" style={{ background: "#060b14", fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* Subtle dot grid */}
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage: "radial-gradient(rgba(59,130,246,0.08) 1px, transparent 1px)",
        backgroundSize: "28px 28px",
      }} />
      {/* Top glow line */}
      <div className="fixed top-0 left-0 right-0 h-px pointer-events-none"
        style={{ background: "linear-gradient(90deg, transparent 0%, rgba(59,130,246,0.4) 50%, transparent 100%)" }} />

      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:translateY(0); } }
        input[type=range] { -webkit-appearance:none; appearance:none; height:2px; border-radius:2px; outline:none; cursor:pointer; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:12px; height:12px; border-radius:50%; cursor:pointer; transition:transform 0.15s; }
        input[type=range]::-webkit-slider-thumb:hover { transform: scale(1.3); }
        select option { background: #060b14; }
        .row-hover { transition: background 0.15s; }
        .row-hover:hover { background: rgba(255,255,255,0.03); }
      `}</style>

      {/* HEADER */}
      <header style={{ borderBottom:`1px solid ${borderColor}`, background:"rgba(6,11,20,0.92)", backdropFilter:"blur(24px)" }}
        className="sticky top-0 z-50 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded flex items-center justify-center"
              style={{ background:"linear-gradient(135deg,#1d4ed8,#6d28d9)" }}>
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M6 1L11 10H1L6 1Z" stroke="white" strokeWidth="1.2" fill="none"/>
                <circle cx="6" cy="6" r="1.5" fill="white"/>
              </svg>
            </div>
            <span className="text-sm font-semibold text-white tracking-tight">LLM Leaderboard</span>
          </div>
          <div className="hidden md:block w-px h-4" style={{ background:borderColor }} />
          <span className="hidden md:block text-xs" style={{ color:"rgba(255,255,255,0.2)", fontFamily:"monospace" }}>
            Interactive · User-Defined
          </span>
        </div>
        <div className="text-xs font-mono" style={{ color:"rgba(59,130,246,0.35)" }}>
          Kahng et al. · FAccT 2026
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 md:px-6 py-10" style={{ animation:"fadeUp 0.5s ease forwards" }}>

        {/* HERO */}
        <div className="mb-10">
          <p className="text-xs font-mono tracking-widest mb-3" style={{ color:"rgba(59,130,246,0.45)" }}>
            INTERACTIVE EVALUATION
          </p>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white mb-3" style={{ letterSpacing:"-0.025em" }}>
            Who Defines{" "}
            <span style={{ color:"#3b82f6" }}>"Best"</span>
            ?
          </h1>
          <p style={{ color:"rgba(255,255,255,0.35)", fontSize:"14px", lineHeight:"1.6", maxWidth:"520px" }}>
            Standard leaderboards apply a fixed metric. Your priorities are different.
            Set criteria weights below — rankings update in real time.
          </p>
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-5">

          {/* LEFT */}
          <div className="space-y-4">

            {/* Presets */}
            <div className="rounded-xl p-4" style={{ background:cardBg, border:`1px solid ${borderColor}` }}>
              <p className="text-xs font-mono mb-3" style={{ color:"rgba(255,255,255,0.18)", letterSpacing:"0.1em" }}>
                PRESETS
              </p>
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(PRESETS).map(k => (
                  <button key={k}
                    onClick={() => { setWeights(PRESETS[k]); setPreset(k); }}
                    className="px-3 py-1 rounded-md text-xs font-medium transition-all"
                    style={{
                      background:  preset === k ? "rgba(59,130,246,0.15)" : "rgba(255,255,255,0.04)",
                      color:       preset === k ? "#60a5fa" : "rgba(255,255,255,0.35)",
                      border:      `1px solid ${preset === k ? "rgba(59,130,246,0.35)" : "transparent"}`,
                    }}>
                    {k}
                  </button>
                ))}
                <button onClick={() => { setWeights(defaultW); setPreset(null); }}
                  className="px-3 py-1 rounded-md text-xs font-medium transition-all"
                  style={{ background:"rgba(255,255,255,0.04)", color:"rgba(255,255,255,0.2)", border:"1px solid transparent" }}>
                  Reset
                </button>
              </div>
            </div>

            {/* Sliders */}
            <div className="rounded-xl p-5 space-y-5" style={{ background:cardBg, border:`1px solid ${borderColor}` }}>
              <p className="text-xs font-mono" style={{ color:"rgba(255,255,255,0.18)", letterSpacing:"0.1em" }}>
                CRITERIA WEIGHTS
              </p>
              {CRITERIA.map((c, idx) => {
                const pct = (weights[c.key] / 10) * 100;
                const colors = ["#3b82f6","#8b5cf6","#06b6d4","#10b981","#f59e0b","#ef4444"];
                const col = colors[idx];
                return (
                  <div key={c.key}>
                    <div className="flex justify-between items-baseline mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded text-center text-[9px] font-black flex items-center justify-center"
                          style={{ background:`${col}18`, color:col, lineHeight:1 }}>
                          {c.symbol}
                        </span>
                        <span className="text-xs font-medium" style={{ color:"rgba(255,255,255,0.6)" }}>{c.label}</span>
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums" style={{ color:col }}>
                        {weights[c.key]}
                      </span>
                    </div>
                    <input type="range" min="0" max="10" step="1"
                      value={weights[c.key]}
                      onChange={e => { setWeights(p => ({ ...p, [c.key]: +e.target.value })); setPreset(null); }}
                      className="w-full"
                      style={{
                        background:`linear-gradient(90deg, ${col} ${pct}%, rgba(255,255,255,0.07) ${pct}%)`,
                        "--thumb-color": col,
                      }}
                    />
                    <style>{`
                      input[type=range]:nth-of-type(${idx+1})::-webkit-slider-thumb { background: ${col}; box-shadow: 0 0 8px ${col}60; }
                    `}</style>
                  </div>
                );
              })}
            </div>

            {/* Top model */}
            {topModel && (
              <div className="rounded-xl p-4" style={{ background:`${topModel.color}09`, border:`1px solid ${topModel.color}22` }}>
                <p className="text-[10px] font-mono mb-3" style={{ color:"rgba(255,255,255,0.2)", letterSpacing:"0.1em" }}>
                  TOP MODEL · YOUR CRITERIA
                </p>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-lg font-bold" style={{ color:topModel.color }}>{topModel.name}</div>
                    <div className="text-[10px] font-mono mt-0.5" style={{ color:"rgba(255,255,255,0.25)" }}>{topModel.org}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-black tabular-nums" style={{ color:topModel.color }}>
                      {topModel.score.toFixed(1)}
                    </div>
                    <div className="text-[9px] font-mono" style={{ color:"rgba(255,255,255,0.2)" }}>/ 100</div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT */}
          <div>
            {/* Tabs */}
            <div className="flex mb-4 border-b" style={{ borderColor }}>
              {TABS.map(t => (
                <button key={t.key} onClick={() => setActiveTab(t.key)}
                  className="px-4 py-2.5 text-xs font-medium transition-all relative"
                  style={{ color: activeTab === t.key ? "#60a5fa" : "rgba(255,255,255,0.3)" }}>
                  {t.label}
                  {activeTab === t.key && (
                    <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background:"#3b82f6" }} />
                  )}
                </button>
              ))}
            </div>

            {/* TAB: Leaderboard */}
            {activeTab === "leaderboard" && (
              <div className="rounded-xl p-6" style={{ background:cardBg, border:`1px solid ${borderColor}` }}>
                <div className="flex items-center justify-between mb-6">
                  <p className="text-xs font-mono" style={{ color:"rgba(255,255,255,0.18)", letterSpacing:"0.1em" }}>
                    LIVE RANKING
                  </p>
                  <div className="flex items-center gap-1.5 text-xs" style={{ color:"rgba(255,255,255,0.2)" }}>
                    <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background:"#3b82f6" }} />
                    Updates as you adjust weights
                  </div>
                </div>
                <LeaderboardChart ranked={ranked} />
              </div>
            )}

            {/* TAB: Compare */}
            {activeTab === "compare" && (
              <div className="rounded-xl p-6" style={{ background:cardBg, border:`1px solid ${borderColor}` }}>
                <p className="text-xs font-mono mb-5" style={{ color:"rgba(255,255,255,0.18)", letterSpacing:"0.1em" }}>
                  HEAD-TO-HEAD
                </p>
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {[{ val: compareA, set: setCompareA, model: modelA },
                    { val: compareB, set: setCompareB, model: modelB }].map(({ val, set, model }, idx) => (
                    <div key={`sel-${idx}`}>
                      <div className="text-[9px] font-mono mb-1.5" style={{ color: model?.color || "rgba(255,255,255,0.2)" }}>
                        MODEL {idx === 0 ? "A" : "B"}
                      </div>
                      <select value={val} onChange={e => set(e.target.value)}
                        className="w-full rounded-lg px-3 py-2 text-sm font-medium focus:outline-none"
                        style={{ background:"rgba(255,255,255,0.04)", border:`1px solid ${model?.color}30`, color: model?.color || "white" }}>
                        {modelsData.map(m => (
                          <option key={`${idx}-${m.id}`} value={m.id}>{m.name}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {modelA && modelB && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                    <div className="flex flex-col items-center gap-3">
                      <RadarChart models={[modelA, modelB]} />
                      <div className="flex gap-4 text-xs font-mono">
                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background:modelA.color }}/>{modelA.name}</span>
                        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background:modelB.color }}/>{modelB.name}</span>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {CRITERIA.map(c => {
                        const a = modelA.scores[c.key];
                        const b = modelB.scores[c.key];
                        const winner = a > b ? "A" : b > a ? "B" : null;
                        return (
                          <div key={`cmp-${c.key}`}>
                            <div className="flex justify-between text-xs mb-1.5">
                              <span style={{ color:"rgba(255,255,255,0.3)" }}>{c.label}</span>
                              <span className="font-mono">
                                <span style={{ color: winner === "A" ? modelA.color : "rgba(255,255,255,0.4)" }}>{a}</span>
                                <span style={{ color:"rgba(255,255,255,0.15)", margin:"0 4px" }}>—</span>
                                <span style={{ color: winner === "B" ? modelB.color : "rgba(255,255,255,0.4)" }}>{b}</span>
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background:"rgba(255,255,255,0.04)" }}>
                                <div className="h-full rounded-full" style={{ width:`${a}%`, background:modelA.color, opacity: winner === "A" ? 0.9 : 0.4 }} />
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background:"rgba(255,255,255,0.04)" }}>
                                <div className="h-full rounded-full" style={{ width:`${b}%`, background:modelB.color, opacity: winner === "B" ? 0.9 : 0.4 }} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <div className="pt-4 grid grid-cols-2 gap-3" style={{ borderTop:`1px solid ${borderColor}` }}>
                        {[modelA, modelB].map(m => (
                          <div key={`ws-${m.id}`} className="rounded-lg p-3 text-center"
                            style={{ background:`${m.color}08`, border:`1px solid ${m.color}20` }}>
                            <div className="text-xl font-black tabular-nums" style={{ color:m.color }}>
                              {computeScore(m, weights).toFixed(1)}
                            </div>
                            <div className="text-[9px] font-mono mt-0.5" style={{ color:"rgba(255,255,255,0.2)" }}>
                              {m.name}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB: Model Info */}
            {activeTab === "model-info" && (
              <div className="rounded-xl overflow-hidden" style={{ border:`1px solid ${borderColor}` }}>
                <div className="px-5 py-4" style={{ background:cardBg, borderBottom:`1px solid ${borderColor}` }}>
                  <p className="text-xs font-mono" style={{ color:"rgba(255,255,255,0.18)", letterSpacing:"0.1em" }}>
                    MODEL SPECIFICATIONS
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px]">
                    <thead>
                      <tr style={{ borderBottom:`1px solid ${borderColor}`, background:"rgba(255,255,255,0.01)" }}>
                        {["Model","Type","Context","Cutoff","Cost (in/out)","Latency","Speed"].map(h => (
                          <th key={h} className="text-left px-4 py-3 text-[10px] font-mono font-medium"
                            style={{ color:"rgba(255,255,255,0.2)", letterSpacing:"0.06em" }}>
                            {h.toUpperCase()}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ranked.map((m, i) => {
                        const meta = MODEL_META[m.id] || {};
                        const isOSS = meta.type === "Open Source";
                        return (
                          <tr key={`info-${m.id}`}
                            className="row-hover"
                            style={{ borderBottom:`1px solid rgba(255,255,255,0.03)` }}
                            onMouseEnter={() => setHoveredRow(m.id)}
                            onMouseLeave={() => setHoveredRow(null)}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background:m.color }} />
                                <div>
                                  <div className="text-sm font-semibold" style={{ color: hoveredRow === m.id ? m.color : "#e2e8f0" }}>
                                    {m.name}
                                  </div>
                                  <div className="text-[10px] font-mono" style={{ color:"rgba(255,255,255,0.2)" }}>{m.org}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs px-2 py-0.5 rounded font-mono"
                                style={{
                                  background: isOSS ? "rgba(16,185,129,0.1)" : "rgba(59,130,246,0.08)",
                                  color:      isOSS ? "#10b981" : "#60a5fa",
                                  border:     `1px solid ${isOSS ? "rgba(16,185,129,0.2)" : "rgba(59,130,246,0.15)"}`,
                                }}>
                                {isOSS ? "Open Source" : "Proprietary"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs font-mono" style={{ color:"rgba(255,255,255,0.5)" }}>{meta.context || "—"}</td>
                            <td className="px-4 py-3 text-xs font-mono" style={{ color:"rgba(255,255,255,0.5)" }}>{meta.cutoff || "—"}</td>
                            <td className="px-4 py-3 text-xs font-mono" style={{ color: isOSS ? "#10b981" : "rgba(255,255,255,0.5)" }}>
                              {isOSS ? "Free" : meta.cost || "—"}
                            </td>
                            <td className="px-4 py-3 text-xs font-mono" style={{ color:"rgba(255,255,255,0.5)" }}>{meta.latency || "—"}</td>
                            <td className="px-4 py-3 text-xs font-mono" style={{ color:"rgba(255,255,255,0.5)" }}>{meta.speed || "—"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB: Benchmarks */}
            {activeTab === "benchmarks" && (
              <div className="rounded-xl overflow-hidden" style={{ border:`1px solid ${borderColor}` }}>
                <div className="px-5 py-4" style={{ background:cardBg, borderBottom:`1px solid ${borderColor}` }}>
                  <p className="text-xs font-mono" style={{ color:"rgba(255,255,255,0.18)", letterSpacing:"0.1em" }}>
                    RAW BENCHMARK SCORES
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[500px]">
                    <thead>
                      <tr style={{ borderBottom:`1px solid ${borderColor}`, background:"rgba(255,255,255,0.01)" }}>
                        <th className="text-left px-4 py-3 text-[10px] font-mono" style={{ color:"rgba(255,255,255,0.2)" }}>MODEL</th>
                        {["MMLU","HumanEval","TruthfulQA","HellaSwag","GSM8K"].map(b => (
                          <th key={b} className="text-right px-4 py-3 text-[10px] font-mono" style={{ color:"rgba(255,255,255,0.2)" }}>{b}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ranked.map(m => (
                        <tr key={`bm-${m.id}`}
                          className="row-hover"
                          style={{ borderBottom:`1px solid rgba(255,255,255,0.03)` }}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background:m.color }} />
                              <span className="text-sm font-medium" style={{ color:"#e2e8f0" }}>{m.name}</span>
                            </div>
                          </td>
                          {["MMLU","HumanEval","TruthfulQA","HellaSwag","GSM8K"].map(b => (
                            <td key={`${m.id}-${b}`} className="text-right px-4 py-3 text-xs font-mono tabular-nums"
                              style={{ color:"rgba(255,255,255,0.45)" }}>
                              {m.benchmarks[b]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-4 py-3 text-[10px] font-mono" style={{ color:"rgba(255,255,255,0.12)", borderTop:`1px solid ${borderColor}` }}>
                  Representative values from public benchmarks. Leaderboard rankings reflect your custom weights, not raw scores.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* FOOTER */}
        <div className="mt-16 pt-5 flex items-center justify-between" style={{ borderTop:`1px solid rgba(255,255,255,0.04)` }}>
          <p className="text-[10px] font-mono" style={{ color:"rgba(255,255,255,0.1)" }}>
            "Who Defines 'Best'? Towards Interactive, User-Defined Evaluation of LLM Leaderboards"
          </p>
          <p className="text-[10px] font-mono" style={{ color:"rgba(59,130,246,0.25)" }}>
            Kahng et al. · FAccT 2026
          </p>
        </div>
      </div>
    </div>
  );
}