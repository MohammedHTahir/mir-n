"use client";

import React, { useContext, useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Code2,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  Play,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Wrench,
  XCircle,
} from "lucide-react";
import axios from "axios";
import { UserDetailContext } from "@/context/UserDetailContext";
import type {
  SecurityCheck,
  UserRepo,
  VerificationEvidence,
  VerificationPlan,
} from "@/lib/security-types";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  checks: SecurityCheck[];
  repository: UserRepo;
};

type RunState = {
  checkId: number;
  status:
    | "idle"
    | "generating"
    | "running"
    | "vulnerable"
    | "secure"
    | "inconclusive"
    | "error";
  findingSummary?: string;
  evidence: VerificationEvidence[];
  logs: string[];
  error?: string;
  sessionId?: string;
  sessionUrl?: string;
  verificationPlan?: VerificationPlan | null;
  remediationPatch?: string | null;
};

export default function SecurityVerificationModal({
  isOpen,
  onClose,
  checks,
  repository,
}: Props) {
  const [baseUrl, setBaseUrl] = useState(repository?.targetDomain || "");
  const [currentIdx, setCurrentIdx] = useState<number>(-1);
  const [isExecuting, setIsExecuting] = useState(false);
  const [results, setResults] = useState<Record<number, RunState>>({});
  const [selectedDetailId, setSelectedDetailId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"evidence" | "plan" | "patch">("evidence");
  const [copiedPatch, setCopiedPatch] = useState(false);

  const { setUserDetail } = useContext(UserDetailContext);

  const [executionMode, setExecutionMode] = useState<"cache" | "generate">("cache");
  const [customPrompt, setCustomPrompt] = useState("");
  const [showOptions, setShowOptions] = useState(false);

  useEffect(() => {
    if (isOpen && checks.length > 0) {
      const initial: Record<number, RunState> = {};
      checks.forEach((chk) => {
        const st = chk.status;
        const mappedStatus: RunState["status"] =
          st === "vulnerable" || st === "secure" || st === "inconclusive" || st === "error"
            ? st
            : "idle";
        initial[chk.id] = {
          checkId: chk.id,
          status: mappedStatus,
          findingSummary: chk.findingSummary || undefined,
          evidence: Array.isArray(chk.evidence) ? chk.evidence : [],
          logs:
            Array.isArray(chk.logs) && chk.logs.length > 0
              ? chk.logs
              : ["Waiting to launch cloud browser verification..."],
          verificationPlan: chk.verificationPlan || null,
          remediationPatch: chk.remediationPatch || null,
          sessionId: chk.sessionId || undefined,
          sessionUrl: chk.sessionUrl || undefined,
        };
      });
      setResults(initial);
      setSelectedDetailId(checks[0].id);
      setCurrentIdx(-1);
      setIsExecuting(false);
      setCustomPrompt("");
      setActiveTab("evidence");
      setBaseUrl(repository?.targetDomain || "");

      const missingPlan = checks.some((c) => !c.verificationPlan?.steps?.length);
      setExecutionMode(missingPlan ? "generate" : "cache");
    }
  }, [isOpen, checks, repository]);

  useEffect(() => {
    if (!isExecuting || currentIdx < 0 || currentIdx >= checks.length) {
      if (currentIdx >= checks.length) {
        setIsExecuting(false);
      }
      return;
    }

    const runCheck = async () => {
      const currentCheck = checks[currentIdx];
      const checkId = currentCheck.id;

      setSelectedDetailId(checkId);

      const isRegenerating =
        executionMode === "generate" || !results[checkId]?.verificationPlan?.steps?.length;

      setResults((prev) => ({
        ...prev,
        [checkId]: {
          ...prev[checkId],
          status: isRegenerating ? "generating" : "running",
          logs: [
            isRegenerating
              ? "[MIR-N] Synthesizing safe declarative verification plan from GitHub source..."
              : "[MIR-N] Running cached declarative security plan in Browserbase cloud browser...",
          ],
        },
      }));

      try {
        const res = await axios.post("/api/security-checks/run", {
          checkId,
          baseUrl: baseUrl.trim(),
          mode: executionMode,
          customPrompt: customPrompt.trim(),
        });

        const data = res.data;

        if (data.credits !== undefined) {
          setUserDetail((prev: Record<string, unknown>) => ({
            ...prev,
            credits: data.credits,
          }));
        }

        setResults((prev) => ({
          ...prev,
          [checkId]: {
            checkId,
            status: data.status || "inconclusive",
            findingSummary: data.findingSummary,
            evidence: data.evidence || [],
            logs: data.logs || [],
            verificationPlan: data.verificationPlan,
            remediationPatch: data.remediationPatch,
            sessionId: data.sessionId,
            sessionUrl: data.sessionUrl,
            error: data.error,
          },
        }));
      } catch (err: unknown) {
        const errMsg =
          axios.isAxiosError(err) && err.response?.data?.error
            ? err.response.data.error
            : err instanceof Error
            ? err.message
            : "Verification failed";

        setResults((prev) => ({
          ...prev,
          [checkId]: {
            ...prev[checkId],
            status: "error",
            error: errMsg,
            logs: [...(prev[checkId]?.logs || []), `[MIR-N ERROR] ${errMsg}`],
          },
        }));
      }

      setCurrentIdx((prev) => prev + 1);
    };

    runCheck();
  }, [isExecuting, currentIdx, checks, baseUrl, executionMode, customPrompt]);

  const startVerification = () => {
    const reset: Record<number, RunState> = {};
    checks.forEach((chk) => {
      reset[chk.id] = {
        checkId: chk.id,
        status: "idle",
        evidence: [],
        logs: ["Queued for isolated cloud browser verification..."],
        verificationPlan: chk.verificationPlan || null,
        remediationPatch: chk.remediationPatch || null,
      };
    });
    setResults(reset);
    setIsExecuting(true);
    setCurrentIdx(0);
    setSelectedDetailId(checks[0].id);
  };

  const stopVerification = () => {
    setIsExecuting(false);
    setCurrentIdx(-1);
  };

  const currentResult = selectedDetailId ? results[selectedDetailId] : null;
  const currentCheck = checks.find((c) => c.id === selectedDetailId);

  const copyPatch = async () => {
    if (!currentResult?.remediationPatch) return;
    await navigator.clipboard.writeText(currentResult.remediationPatch);
    setCopiedPatch(true);
    setTimeout(() => setCopiedPatch(false), 1800);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[90vh] max-w-5xl flex-col gap-4 overflow-hidden rounded-2xl border bg-white p-6 shadow-2xl">
        <DialogHeader className="shrink-0 border-b pb-4">
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            MIR-N Cloud Security Verifier
          </DialogTitle>
          <DialogDescription className="text-sm text-slate-500">
            Executes safe, declarative, non-destructive security probes inside isolated Browserbase cloud browsers.
          </DialogDescription>
        </DialogHeader>

        {!repository?.domainVerified && (
          <div className="flex shrink-0 items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Domain ownership not verified yet.</strong> Close this modal and open{" "}
              <strong>Scope &amp; Verify</strong> to verify ownership of{" "}
              <code className="font-mono">{repository?.targetDomain || "your staging URL"}</code>{" "}
              before launching live probes.
            </span>
          </div>
        )}

        {/* Target Config Bar */}
        <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-col items-end gap-3 sm:flex-row">
            <div className="flex-1 space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Globe className="h-3.5 w-3.5 text-emerald-600" /> Verified Target URL
              </label>
              <Input
                placeholder="https://staging.yourapp.com"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                disabled={isExecuting}
                className="h-10 bg-white font-mono text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowOptions(!showOptions)}
                className="h-10 gap-1.5 text-xs"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Options
                {showOptions ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </Button>
              {!isExecuting ? (
                <Button
                  onClick={startVerification}
                  disabled={!baseUrl.trim() || !repository?.domainVerified}
                  className="h-10 gap-2 px-5"
                >
                  <Play className="h-4 w-4 fill-current" /> Run Verification
                </Button>
              ) : (
                <Button
                  onClick={stopVerification}
                  variant="destructive"
                  className="h-10 gap-2 px-5"
                >
                  <Loader2 className="h-4 w-4 animate-spin" /> Stop
                </Button>
              )}
            </div>
          </div>

          {showOptions && (
            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-3 md:grid-cols-3">
              <div className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Plan Mode
                </span>
                <div className="grid grid-cols-2 rounded-lg border bg-slate-200/70 p-1">
                  <button
                    type="button"
                    disabled={isExecuting}
                    onClick={() => setExecutionMode("cache")}
                    className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold ${
                      executionMode === "cache"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    <Database className="h-3.5 w-3.5" /> Cached Plan
                  </button>
                  <button
                    type="button"
                    disabled={isExecuting}
                    onClick={() => setExecutionMode("generate")}
                    className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-semibold ${
                      executionMode === "generate"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> Regenerate
                  </button>
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Runtime Probe Notes (Merged with Scope)
                </span>
                <Input
                  placeholder="e.g. Probe /api/invoices?userId=2 and verify 401/403 status..."
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  disabled={isExecuting || executionMode === "cache"}
                  className="h-9 bg-white text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Main Split Panel */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-3">
          {/* Left Queue */}
          <div className="flex flex-col gap-2 overflow-y-auto rounded-xl border bg-slate-50/70 p-3 md:col-span-1">
            <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
              Verification Queue ({checks.length})
            </h3>
            {checks.map((chk, idx) => {
              const res = results[chk.id];
              const isActive = selectedDetailId === chk.id;
              const isRunning = currentIdx === idx && isExecuting;
              return (
                <div
                  key={chk.id}
                  onClick={() => setSelectedDetailId(chk.id)}
                  className={`cursor-pointer rounded-lg border p-3 transition-all ${
                    isActive
                      ? "border-emerald-500 bg-white shadow-sm ring-1 ring-emerald-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <h4 className="line-clamp-1 text-sm font-semibold text-slate-800">
                      {chk.title}
                    </h4>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isActive ? "rotate-90 text-emerald-600" : ""
                      }`}
                    />
                  </div>
                  <p className="mb-2 line-clamp-1 font-mono text-[11px] text-slate-500">
                    {chk.targetRoute || "/"} {chk.cwe ? `· ${chk.cwe}` : ""}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <SeverityPill severity={chk.severity} />
                    <VerdictBadge status={res?.status || "idle"} isRunning={isRunning} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Detail Panel */}
          <div className="flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm md:col-span-2">
            {currentCheck ? (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex shrink-0 items-start justify-between gap-3 border-b bg-slate-50/70 p-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {currentCheck.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {currentResult?.findingSummary || currentCheck.hypothesis || currentCheck.description}
                    </p>
                  </div>
                  {currentResult?.sessionUrl && (
                    <Button
                      onClick={() => window.open(currentResult.sessionUrl, "_blank")}
                      variant="outline"
                      size="sm"
                      className="shrink-0 gap-1.5 border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Watch Replay
                    </Button>
                  )}
                </div>

                {/* Tabs */}
                <div className="flex shrink-0 gap-1 border-b bg-white px-4 pt-2">
                  {[
                    { id: "evidence" as const, label: "Evidence & Console", icon: Terminal },
                    { id: "plan" as const, label: "Declarative Plan", icon: Code2 },
                    { id: "patch" as const, label: "Remediation Patch", icon: Wrench },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                          activeTab === tab.id
                            ? "border-emerald-600 text-emerald-700"
                            : "border-transparent text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Tab Content */}
                <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
                  {activeTab === "evidence" && (
                    <>
                      {currentResult?.evidence && currentResult.evidence.length > 0 && (
                        <div className="space-y-2">
                          {currentResult.evidence.map((ev, idx) => (
                            <div
                              key={`${ev.stepId}-${idx}`}
                              className={`rounded-lg border p-3 text-xs ${
                                ev.outcome === "vulnerable"
                                  ? "border-rose-200 bg-rose-50 text-rose-900"
                                  : ev.outcome === "secure"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 font-semibold">
                                <span>{ev.stepLabel}</span>
                                <span className="font-mono uppercase text-[10px]">
                                  {ev.outcome} {ev.httpStatus ? `· HTTP ${ev.httpStatus}` : ""}
                                </span>
                              </div>
                              <p className="mt-1 leading-relaxed">{ev.detail}</p>
                              {ev.snippet && (
                                <pre className="mt-2 max-h-24 overflow-x-auto rounded bg-slate-950 p-2 font-mono text-[11px] text-slate-300">
                                  {ev.snippet}
                                </pre>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex min-h-48 flex-1 flex-col overflow-hidden rounded-lg border">
                        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-slate-950 px-3.5 py-2 font-mono text-xs text-emerald-400">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Terminal className="h-3.5 w-3.5" /> Verification Telemetry
                          </span>
                          <Badge className="border-none bg-slate-800 text-[10px] uppercase text-slate-300">
                            {currentResult?.status || "idle"}
                          </Badge>
                        </div>
                        <div className="flex-1 space-y-1.5 overflow-y-auto bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                          {currentResult?.logs.map((log, i) => (
                            <div key={i} className="whitespace-pre-wrap leading-relaxed">
                              {log.startsWith("[MIR-N ERROR]") || log.includes("[STEP ERROR]") ? (
                                <span className="font-semibold text-rose-400">{log}</span>
                              ) : log.startsWith("[MIR-N]") ? (
                                <span className="text-emerald-400">{log}</span>
                              ) : log.startsWith("[STEP:") ? (
                                <span className="text-sky-400">{log}</span>
                              ) : (
                                <span>{log}</span>
                              )}
                            </div>
                          ))}
                          {currentResult?.error && (
                            <div className="mt-2 border-t border-slate-800 pt-2 font-bold text-rose-400">
                              Error: {currentResult.error}
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {activeTab === "plan" && (
                    <div className="overflow-hidden rounded-lg border">
                      <div className="border-b bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700">
                        Safe Declarative Probe Plan (Zero-Eval JSON)
                      </div>
                      <pre className="max-h-96 overflow-auto bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-300">
                        {currentResult?.verificationPlan
                          ? JSON.stringify(currentResult.verificationPlan, null, 2)
                          : "No declarative plan cached yet. Run in Regenerate mode to synthesize one."}
                      </pre>
                    </div>
                  )}

                  {activeTab === "patch" && (
                    <div className="overflow-hidden rounded-lg border">
                      <div className="flex items-center justify-between border-b bg-slate-100 px-3.5 py-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Recommended Code Remediation
                        </span>
                        {currentResult?.remediationPatch && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={copyPatch}
                            className="h-7 gap-1 text-xs"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedPatch ? "Copied" : "Copy Patch"}
                          </Button>
                        )}
                      </div>
                      <pre className="max-h-96 overflow-auto whitespace-pre-wrap bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                        {currentResult?.remediationPatch ||
                          "No remediation patch available yet."}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <Terminal className="mb-3 h-10 w-10 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">
                  Select a security check to inspect live evidence and remediation.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t pt-3">
          <Button variant="outline" onClick={onClose} disabled={isExecuting}>
            Close &amp; Refresh Posture
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SeverityPill({ severity }: { severity: string }) {
  const s = severity?.toLowerCase();
  if (s === "critical") {
    return (
      <Badge className="border-none bg-rose-100 font-mono text-[10px] uppercase text-rose-800">
        Critical
      </Badge>
    );
  }
  if (s === "high") {
    return (
      <Badge className="border-none bg-orange-100 font-mono text-[10px] uppercase text-orange-800">
        High
      </Badge>
    );
  }
  if (s === "medium") {
    return (
      <Badge className="border-none bg-amber-100 font-mono text-[10px] uppercase text-amber-800">
        Medium
      </Badge>
    );
  }
  return (
    <Badge className="border-none bg-slate-100 font-mono text-[10px] uppercase text-slate-700">
      Low
    </Badge>
  );
}

function VerdictBadge({
  status,
  isRunning,
}: {
  status: RunState["status"];
  isRunning: boolean;
}) {
  if (isRunning || status === "running") {
    return (
      <Badge className="flex items-center gap-1 border-none bg-sky-100 text-[10px] text-sky-800">
        <Loader2 className="h-3 w-3 animate-spin" /> Probing
      </Badge>
    );
  }
  switch (status) {
    case "generating":
      return (
        <Badge className="flex items-center gap-1 border-none bg-indigo-100 text-[10px] text-indigo-800">
          <Loader2 className="h-3 w-3 animate-spin" /> Planning
        </Badge>
      );
    case "vulnerable":
      return (
        <Badge className="flex items-center gap-1 border-none bg-rose-600 text-[10px] text-white">
          <ShieldAlert className="h-3 w-3" /> Vulnerable
        </Badge>
      );
    case "secure":
      return (
        <Badge className="flex items-center gap-1 border-none bg-emerald-100 text-[10px] text-emerald-800">
          <CheckCircle2 className="h-3 w-3" /> Verified Safe
        </Badge>
      );
    case "error":
      return (
        <Badge className="flex items-center gap-1 border-none bg-rose-100 text-[10px] text-rose-800">
          <XCircle className="h-3 w-3" /> Error
        </Badge>
      );
    case "inconclusive":
      return (
        <Badge className="border-none bg-amber-100 text-[10px] text-amber-800">
          Inconclusive
        </Badge>
      );
    default:
      return (
        <Badge variant="secondary" className="text-[10px] text-slate-600">
          Queued
        </Badge>
      );
  }
}
