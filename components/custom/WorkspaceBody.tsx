"use client";

import React, { useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { UserButton } from "@clerk/nextjs";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Home,
  Layers,
  LayoutGrid,
  Link2,
  Maximize2,
  Pause,
  Play,
  Plus,
  Printer,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { UserDetailContext } from "@/context/UserDetailContext";
import { isClerkConfigured } from "@/lib/clerk-config";
import {
  buildJsonAuditReport,
  buildMarkdownAuditReport,
  triggerFileDownload,
} from "@/lib/report-export";
import type { SecurityCheck, UserRepo } from "@/lib/security-types";
import RepoDialog from "./RepoDialog";
import UserRepoList from "./UserRepoList";
import RepoSettings from "./RepoSettings";
import UpgradeModal from "./UpgradeModal";

type SidebarTab = "overview" | "scans" | "projects" | "reports" | "integrations";

type DemoFinding = {
  id: string;
  title: string;
  subtitle: string;
  severity: "critical" | "high" | "medium";
  cwe: string;
  url: string;
  duration: string;
  payload: string;
  patch: string;
  sessionUrl?: string | null;
};

const SAMPLE_FINDINGS: DemoFinding[] = [
  {
    id: "sample-1",
    title: "IDOR – Access to other users' data",
    subtitle: "/api/user-repo?userId=123 · Confirmed exploit",
    severity: "critical",
    cwe: "CWE-639",
    url: "https://staging.yourapp.com/api/user-repo?userId=123",
    duration: "0:14",
    payload: `{
  "id": "123",
  "name": "Other User",
  "email": "other@acme.app",
  "role": "workspace_owner"
}`,
    patch: `// app/api/user-repo/route.ts
const user = await getAuthenticatedUser();
if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

// Scope query strictly to session user.id — ignore query param userId
const repos = await db
  .select()
  .from(repositories)
  .where(eq(repositories.userId, user.id));`,
  },
  {
    id: "sample-2",
    title: "Broken auth middleware",
    subtitle: "Protected routes accessible without a valid session",
    severity: "high",
    cwe: "CWE-306",
    url: "https://staging.yourapp.com/api/security-checks?repoId=42",
    duration: "0:11",
    payload: `{
  "status": 200,
  "session": null,
  "leakedRecords": 14,
  "warning": "Middleware bypassed on /api/* matcher"
}`,
    patch: `// proxy.ts
const isProtected = createRouteMatcher(["/workspace(.*)", "/api/(.*)"]);
export default clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect();
});`,
  },
  {
    id: "sample-3",
    title: "Role escalation",
    subtitle: "User can gain admin access via API request",
    severity: "high",
    cwe: "CWE-269",
    url: "https://staging.yourapp.com/api/team/role",
    duration: "0:18",
    payload: `{
  "updated": true,
  "userId": "usr_standard_09",
  "role": "admin",
  "checkedPermissions": false
}`,
    patch: `// app/api/team/role/route.ts
if (sessionUser.role !== "admin") {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}`,
  },
];

function formatProofPayload(raw: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "{}";
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return trimmed;
  }
}

export default function WorkspaceBody() {
  const { userDetail } = useContext(UserDetailContext);
  const router = useRouter();
  const clerkReady = isClerkConfigured();

  const [activeTab, setActiveTab] = useState<SidebarTab>("overview");
  const [githubConnected, setGithubConnected] = useState(false);
  const [userRepoList, setUserRepoList] = useState<UserRepo[]>([]);
  const [liveChecks, setLiveChecks] = useState<SecurityCheck[]>([]);
  const [stagingUrlInput, setStagingUrlInput] = useState("");
  const [loading, setLoading] = useState(true);

  const [selectedFindingId, setSelectedFindingId] = useState<string>(SAMPLE_FINDINGS[0].id);
  const [proofView, setProofView] = useState<"proof" | "patch">("proof");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(28);
  const [copiedPatch, setCopiedPatch] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);

  useEffect(() => {
    if (userDetail?.isPreview) {
      setLoading(false);
      return;
    }
    checkGithubConnection();
  }, [userDetail?.isPreview]);

  useEffect(() => {
    if (userDetail?.isPreview) {
      setLoading(false);
      return;
    }
    if (userDetail?.id) {
      fetchUserRepos();
    }
  }, [userDetail?.id, userDetail?.isPreview]);

  // Refresh overview findings whenever returning to Overview or Reports tab
  useEffect(() => {
    if (
      !userDetail?.isPreview &&
      (activeTab === "overview" || activeTab === "reports") &&
      userRepoList[0]?.repoId
    ) {
      axios
        .get(`/api/security-checks?repoId=${userRepoList[0].repoId}`)
        .then((res) => {
          if (Array.isArray(res.data)) {
            setLiveChecks(res.data);
          }
        })
        .catch(() => {});
    }
  }, [activeTab, userDetail?.isPreview, userRepoList]);

  // Smooth replay scrubber animation when user clicks play
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setPlayProgress((p) => {
        if (p >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return p + 3;
      });
    }, 180);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const checkGithubConnection = async () => {
    try {
      const result = await axios.get("/api/github/token");
      setGithubConnected(Boolean(result.data?.connected));
    } catch {
      setGithubConnected(false);
    }
  };

  const fetchUserRepos = async () => {
    setLoading(true);
    try {
      const result = await axios.get("/api/user-repo");
      const repos = (Array.isArray(result.data) ? result.data : []) as UserRepo[];
      setUserRepoList(repos);
      if (repos[0]?.targetDomain) {
        setStagingUrlInput(repos[0].targetDomain);
      }
      if (repos[0]?.repoId) {
        const checksRes = await axios.get(`/api/security-checks?repoId=${repos[0].repoId}`);
        if (Array.isArray(checksRes.data)) {
          setLiveChecks(checksRes.data);
        }
      }
    } catch {
      setUserRepoList([]);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectGithub = () => {
    router.push("/api/github");
  };

  const primaryRepo = userRepoList[0] || null;

  // Map real DB checks into the Overview Findings view, falling back cleanly to interactive preview items
  const findings: DemoFinding[] = useMemo(() => {
    if (liveChecks.length > 0) {
      return liveChecks.slice(0, 6).map((chk) => {
        const firstEv = chk.evidence?.[0];
        return {
          id: String(chk.id),
          title: chk.title,
          subtitle: `${chk.targetRoute || "/"} · ${
            chk.status === "vulnerable"
              ? "Confirmed exploit"
              : chk.status === "secure"
              ? "Verified safe"
              : chk.description
          }`,
          severity:
            chk.severity === "critical" || chk.severity === "high" || chk.severity === "medium"
              ? chk.severity
              : "medium",
          cwe: chk.cwe || "AppSec",
          url: `${primaryRepo?.targetDomain || "https://staging.yourapp.com"}${chk.targetRoute || "/"}`,
          duration: "0:14",
          payload: formatProofPayload(
            firstEv?.snippet ||
              JSON.stringify(
                {
                  status: chk.status,
                  verdict: chk.findingSummary || chk.hypothesis,
                  httpStatus: firstEv?.httpStatus ?? 200,
                },
                null,
                2
              )
          ),
          patch: chk.remediationPatch || "// Run verification to synthesize a tailored code patch.",
          sessionUrl: chk.sessionUrl,
        };
      });
    }
    return SAMPLE_FINDINGS;
  }, [liveChecks, primaryRepo]);

  const activeFinding =
    findings.find((f) => f.id === selectedFindingId) || findings[0];

  const kpis = useMemo(() => {
    if (liveChecks.length > 0) {
      return {
        critical: liveChecks.filter((c) => c.severity === "critical").length,
        high: liveChecks.filter((c) => c.severity === "high").length,
        medium: liveChecks.filter((c) => c.severity === "medium" || c.severity === "low").length,
        falsePositives: 0,
      };
    }
    return { critical: 3, high: 5, medium: 4, falsePositives: 0 };
  }, [liveChecks]);

  const copyPatch = async () => {
    if (!activeFinding?.patch) return;
    await navigator.clipboard.writeText(activeFinding.patch);
    setCopiedPatch(true);
    setTimeout(() => setCopiedPatch(false), 1800);
  };

  const navItems: { id: SidebarTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "overview", label: "Overview", icon: Home },
    { id: "scans", label: "Scans", icon: Play },
    { id: "projects", label: "Projects", icon: Layers },
    { id: "reports", label: "Reports", icon: FileText },
    { id: "integrations", label: "Integrations", icon: LayoutGrid },
  ];

  return (
    <div className="flex min-h-screen w-full max-w-full overflow-x-hidden text-[#121324]">
      {/* Left Frosted Sidebar */}
      <aside className="hidden w-56 shrink-0 flex-col justify-between border-r border-white/70 bg-white/60 px-4 py-6 backdrop-blur-xl md:flex lg:w-60">
        <div>
          <Link href="/" className="mb-1.5 flex items-center px-2">
            <img src="/logo.svg" alt="MIR-N" className="h-9 w-auto" />
          </Link>
          <p className="mb-7 px-2 font-mono text-[10px] leading-relaxed text-[#7c7f99]">
            Map · Interrogate
            <br />
            Reproduce · Neutralize
          </p>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? "mirn-nav-active font-semibold"
                      : "text-[#4c4f69] hover:bg-white/60 hover:text-[#121324]"
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      isActive ? "text-[#6d4aff]" : "text-[#7c7f99]"
                    }`}
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Upgrade Fading Card */}
        <button
          type="button"
          onClick={() => setIsUpgradeOpen(true)}
          className="w-full rounded-2xl border border-white/90 bg-gradient-to-br from-[#f2edff]/90 via-[#f6f3ff]/75 to-white/60 p-4 text-left shadow-[0_10px_28px_-14px_rgba(109,74,255,0.22)] transition-all hover:scale-[1.01] hover:ring-2 hover:ring-[#6d4aff]/25"
        >
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#6d4aff]/10 text-[#6d4aff]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#18192c]">Upgrade</p>
              <p className="text-xs text-[#6d708a]">Unlock more scans</p>
              <p className="mt-1.5 font-mono text-[11px] font-medium text-[#6d4aff]">
                {userDetail?.credits ?? 1000} credits left
              </p>
            </div>
          </div>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        {/* Minimal Floating Top Utility Row */}
        <header className="flex items-center justify-between px-6 pt-5 md:justify-end md:px-10">
          <Link href="/" className="flex items-center md:hidden">
            <img src="/logo.svg" alt="MIR-N" className="h-8 w-auto" />
          </Link>

          <div className="flex items-center gap-3">
            {!clerkReady && (
              <span className="hidden rounded-full border border-white/90 bg-white/75 px-3 py-1 text-xs font-medium text-[#6d4aff] shadow-xs backdrop-blur sm:inline-flex">
                UI Preview Mode
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveTab("reports")}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/90 bg-white/75 text-[#4c4f69] shadow-xs backdrop-blur transition-colors hover:bg-white"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#6d4aff]" />
            </button>
            {clerkReady ? (
              <UserButton />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/90 bg-[#ebe7fa] text-xs font-bold text-[#4c2ec7] shadow-xs">
                M
              </div>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-14 pt-4 md:px-10">
          {activeTab === "overview" && (
            <>
              {/* Hero Title matching mockup */}
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-[#111322] sm:text-[42px] sm:leading-[1.12]">
                  Verify{" "}
                  <span className="inline-block bg-gradient-to-r from-[#6d4aff] to-[#8b5cf6] bg-clip-text pr-1.5 italic text-transparent">
                    real
                  </span>{" "}
                  security risks in your app.
                </h1>
                <p className="mt-2.5 text-sm text-[#5f637d] sm:text-base">
                  AI + real attack testing to find and confirm business-logic and auth
                  vulnerabilities — with <strong className="font-semibold text-[#23253b]">zero false positives.</strong>
                </p>
              </div>

              {/* 3-Item Fading Action Strip */}
              <div className="mt-7 grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] lg:items-center">
                {/* Pill 1: Connect GitHub */}
                <div className="mirn-fade-pill flex min-w-0 items-center justify-between gap-2.5 overflow-hidden rounded-2xl px-3.5 py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f4f2fc]">
                      <img src="/github.png" alt="GitHub" className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        title={primaryRepo ? primaryRepo.fullName : "Connect GitHub"}
                        className="truncate text-sm font-semibold text-[#15172b]"
                      >
                        {primaryRepo ? primaryRepo.fullName : "Connect GitHub"}
                      </p>
                      {primaryRepo && (
                        <p className="truncate text-xs text-[#6f738f]">
                          {primaryRepo.defaultBranch}
                        </p>
                      )}
                    </div>
                  </div>
                  {githubConnected || userDetail?.isPreview ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100/80 text-emerald-600">
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      </span>
                      {githubConnected && (
                        <RepoDialog compact setRefreshPage={() => fetchUserRepos()} />
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGithub}
                      className="shrink-0 rounded-xl bg-[#f1edff] px-3 py-1.5 text-xs font-semibold text-[#5b35d5] transition-colors hover:bg-[#e5ddff]"
                    >
                      Connect
                    </button>
                  )}
                </div>

                <div className="hidden items-center justify-center text-[#9b9db5] lg:flex">
                  <Plus className="h-4 w-4" />
                </div>

                {/* Pill 2: Add Staging URL */}
                <div className="mirn-fade-pill flex min-w-0 items-center justify-between gap-2.5 overflow-hidden rounded-2xl px-3.5 py-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f4f2fc] text-[#4c4f69]">
                      <Link2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#15172b]">
                        Staging URL
                      </p>
                      <input
                        type="url"
                        value={stagingUrlInput}
                        onChange={(e) => setStagingUrlInput(e.target.value)}
                        placeholder="https://staging.yourapp.com"
                        className="w-full min-w-0 truncate bg-transparent text-xs text-[#686b82] placeholder:text-[#989bb2] focus:outline-none"
                      />
                    </div>
                  </div>
                  {primaryRepo && (
                    <RepoSettings compact repo={primaryRepo} setReload={fetchUserRepos} />
                  )}
                </div>

                {/* CTA: Run Security Scan */}
                <button
                  type="button"
                  onClick={() => setActiveTab("scans")}
                  className="mirn-btn-primary inline-flex h-[58px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-5 text-sm font-semibold"
                >
                  <Play className="h-4 w-4 fill-white/25" />
                  Run Security Scan
                </button>
              </div>

              {/* 4 Pastel-Fading KPI Cards */}
              <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="mirn-kpi-critical flex items-center gap-4 rounded-2xl px-5 py-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-100/80 text-rose-600 shadow-inner">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-3xl font-bold leading-none text-[#15172b]">
                      {kpis.critical}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#6c6f87]">
                      Critical
                    </div>
                  </div>
                </div>

                <div className="mirn-kpi-high flex items-center gap-4 rounded-2xl px-5 py-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-100/80 text-orange-600 shadow-inner">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-3xl font-bold leading-none text-[#15172b]">
                      {kpis.high}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#6c6f87]">
                      High
                    </div>
                  </div>
                </div>

                <div className="mirn-kpi-medium flex items-center gap-4 rounded-2xl px-5 py-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100/80 text-amber-600 shadow-inner">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-3xl font-bold leading-none text-[#15172b]">
                      {kpis.medium}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#6c6f87]">
                      Medium
                    </div>
                  </div>
                </div>

                <div className="mirn-kpi-safe flex items-center gap-4 rounded-2xl px-5 py-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100/80 text-emerald-600 shadow-inner">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-3xl font-bold leading-none text-[#15172b]">
                      {kpis.falsePositives}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#6c6f87]">
                      False Positives
                    </div>
                  </div>
                </div>
              </div>

              {/* 2-Column Split: Verified Findings + Exploit Proof */}
              <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Left Card: Verified Findings */}
                <section className="mirn-glass-card min-w-0 rounded-3xl p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#efeaff] text-[#6d4aff]">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[#14162b]">
                          Verified Findings
                        </h2>
                        <p className="text-xs text-[#6d708a]">
                          Real, exploitable vulnerabilities (tested with Playwright).
                        </p>
                      </div>
                    </div>
                    {liveChecks.length === 0 && (
                      <span className="rounded-full bg-[#f3effe] px-2.5 py-0.5 text-[10px] font-semibold text-[#6d4aff]">
                        Sample
                      </span>
                    )}
                  </div>

                  <div className="mt-5 space-y-2.5">
                    {findings.map((finding) => {
                      const isSelected = activeFinding?.id === finding.id;
                      const isCritical = finding.severity === "critical";
                      return (
                        <button
                          key={finding.id}
                          type="button"
                          onClick={() => {
                            setSelectedFindingId(finding.id);
                            setPlayProgress(28);
                            setIsPlaying(false);
                          }}
                          className={`group flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-all ${
                            isCritical
                              ? "mirn-finding-critical"
                              : "mirn-finding-row"
                          } ${
                            isSelected
                              ? "ring-2 ring-[#6d4aff]/30 shadow-sm"
                              : "hover:ring-1 hover:ring-[#6d4aff]/20"
                          }`}
                        >
                          <div className="flex items-start gap-3.5 min-w-0">
                            <span
                              className={`mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 ${
                                isCritical
                                  ? "border-rose-500 bg-rose-50"
                                  : finding.severity === "high"
                                  ? "border-orange-500 bg-orange-50"
                                  : "border-amber-500 bg-amber-50"
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#16182d]">
                                {finding.title}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-[#686b82]">
                                {finding.subtitle}
                              </p>
                            </div>
                          </div>
                          <ChevronRight className="h-4 w-4 shrink-0 text-[#979ab0] transition-transform group-hover:translate-x-0.5 group-hover:text-[#6d4aff]" />
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Right Card: Exploit Proof (Real Test) */}
                <section className="mirn-glass-card flex min-w-0 flex-col justify-between rounded-3xl p-6">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#efeaff] text-[#6d4aff]">
                          <Play className="h-4 w-4" />
                        </div>
                        <div>
                          <h2 className="text-base font-bold text-[#14162b]">
                            Exploit Proof (Real Test)
                          </h2>
                          <p className="text-xs text-[#6d708a]">
                            Automated attack against your staging app.
                          </p>
                        </div>
                      </div>

                      <div className="flex rounded-xl bg-[#f3f0fc] p-1 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => setProofView("proof")}
                          className={`rounded-lg px-2.5 py-1 transition-all ${
                            proofView === "proof"
                              ? "bg-white text-[#5b35d5] shadow-xs"
                              : "text-[#6d708a]"
                          }`}
                        >
                          Proof
                        </button>
                        <button
                          type="button"
                          onClick={() => setProofView("patch")}
                          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                            proofView === "patch"
                              ? "bg-white text-[#5b35d5] shadow-xs"
                              : "text-[#6d708a]"
                          }`}
                        >
                          <Code2 className="h-3 w-3" /> Patch
                        </button>
                      </div>
                    </div>

                    {/* Inner Browser Proof Window */}
                    <div className="mt-5 overflow-hidden rounded-2xl border border-[#ece8f8] bg-gradient-to-b from-[#faf9fe] to-[#f4f1fc] shadow-inner">
                      {/* Browser chrome bar */}
                      <div className="flex items-center gap-3 border-b border-[#ece8f8] bg-white/80 px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                        </div>
                        <div className="flex-1 truncate rounded-lg border border-[#ebe7f7] bg-[#f8f7fc] px-3 py-1 font-mono text-[11px] text-[#3a3d56]">
                          {activeFinding?.url}
                        </div>
                      </div>

                      {/* Response Payload or Patch */}
                      <div className="relative max-h-[210px] min-h-[155px] overflow-y-auto p-4">
                        {proofView === "proof" ? (
                          <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#25273d]">
                            {activeFinding?.payload}
                          </pre>
                        ) : (
                          <div>
                            <div className="mb-2 flex items-center justify-between">
                              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6d4aff]">
                                Recommended Fix · {activeFinding?.cwe}
                              </span>
                              <button
                                type="button"
                                onClick={copyPatch}
                                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-[#4c4f69] shadow-xs hover:text-[#6d4aff]"
                              >
                                <Copy className="h-3 w-3" />
                                {copiedPatch ? "Copied" : "Copy"}
                              </button>
                            </div>
                            <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#25273d]">
                              {activeFinding?.patch}
                            </pre>
                          </div>
                        )}
                      </div>

                      {/* Scrubber Player Bar */}
                      <div className="flex items-center gap-3 border-t border-[#ebe7f7] bg-white/75 px-4 py-2.5 text-xs text-[#4c4f69]">
                        <button
                          type="button"
                          onClick={() => {
                            if (playProgress >= 100) setPlayProgress(0);
                            setIsPlaying(!isPlaying);
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-[#1d1f36] hover:bg-[#efeaff] hover:text-[#6d4aff]"
                          aria-label={isPlaying ? "Pause replay" : "Play replay"}
                        >
                          {isPlaying ? (
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-current" />
                          )}
                        </button>
                        <span className="font-mono text-[11px] tabular-nums text-[#5d6078]">
                          0:{String(Math.round((playProgress / 100) * 14)).padStart(2, "0")} / {activeFinding?.duration}
                        </span>
                        <div
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const pct = Math.max(
                              0,
                              Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
                            );
                            setPlayProgress(pct);
                          }}
                          className="relative h-1.5 flex-1 cursor-pointer rounded-full bg-[#e4def7]"
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#8b5cf6] to-[#6d4aff]"
                            style={{ width: `${playProgress}%` }}
                          />
                          <span
                            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6d4aff] shadow-[0_0_0_3px_rgba(109,74,255,0.2)]"
                            style={{ left: `${playProgress}%` }}
                          />
                        </div>
                        {activeFinding?.sessionUrl ? (
                          <button
                            type="button"
                            onClick={() => window.open(activeFinding.sessionUrl!, "_blank")}
                            title="Open full Browserbase session replay"
                            className="text-[#6d4aff] hover:text-[#4c2ec7]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>
                        ) : (
                          <Maximize2 className="h-3.5 w-3.5 text-[#7a7d96]" />
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}

          {/* Projects / Scans Tab: Full Live Repo & Verification Management */}
          {(activeTab === "scans" || activeTab === "projects") && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight text-[#121324]">
                    {activeTab === "scans" ? "Live Security Scans" : "Connected Projects"}
                  </h1>
                  <p className="mt-1 text-sm text-[#666982]">
                    Connect GitHub repos, verify domain ownership, and run isolated Browserbase probes.
                  </p>
                </div>
                <div>
                  {githubConnected ? (
                    <RepoDialog setRefreshPage={() => fetchUserRepos()} />
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGithub}
                      className="mirn-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                    >
                      Connect GitHub
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div
                      key={i}
                      className="mirn-glass-card h-20 animate-pulse rounded-2xl"
                    />
                  ))}
                </div>
              ) : userRepoList.length === 0 ? (
                <div className="mirn-glass-card rounded-3xl p-10 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#efeaff] text-[#6d4aff]">
                    <ShieldCheck className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-[#14162b]">
                    No repositories connected yet
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[#666982]">
                    Connect your GitHub account to synthesize business-logic security checks
                    and run verified cloud browser proofs against your staging app.
                  </p>
                  <button
                    type="button"
                    onClick={handleConnectGithub}
                    className="mirn-btn-primary mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    Connect GitHub Repository
                  </button>
                </div>
              ) : (
                <UserRepoList repoList={userRepoList} setReload={fetchUserRepos} />
              )}
            </div>
          )}

          {/* Reports Tab */}
          {activeTab === "reports" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold tracking-tight text-[#121324]">
                    Verification Reports
                  </h1>
                  <p className="mt-1 text-sm text-[#666982]">
                    Audit-ready proof bundles with HTTP traces, Browserbase replays, and remediation patches.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const md = buildMarkdownAuditReport({
                        projectName: primaryRepo?.fullName || "MIR-N Preview Workspace",
                        targetUrl: primaryRepo?.targetDomain || "https://staging.yourapp.com",
                        findings,
                      });
                      triggerFileDownload(
                        `mir-n-security-report-${new Date().toISOString().slice(0, 10)}.md`,
                        md,
                        "text/markdown;charset=utf-8"
                      );
                    }}
                    className="mirn-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" /> Export Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const json = buildJsonAuditReport({
                        projectName: primaryRepo?.fullName || "MIR-N Preview Workspace",
                        targetUrl: primaryRepo?.targetDomain || "https://staging.yourapp.com",
                        findings,
                      });
                      triggerFileDownload(
                        `mir-n-evidence-${new Date().toISOString().slice(0, 10)}.json`,
                        json,
                        "application/json;charset=utf-8"
                      );
                    }}
                    className="mirn-fade-pill inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#4c2ec7] hover:text-[#6d4aff]"
                  >
                    <FileCode2 className="h-3.5 w-3.5" /> JSON Bundle
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="mirn-fade-pill inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#4c4f69] hover:text-[#121324]"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print / PDF
                  </button>
                </div>
              </div>
              <div className="mirn-glass-card space-y-3 rounded-3xl p-6">
                {findings.map((f) => (
                  <div
                    key={f.id}
                    className="mirn-finding-row flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#15172b]">{f.title}</p>
                      <p className="text-xs text-[#666982]">
                        {f.cwe} · {f.url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFindingId(f.id);
                        setActiveTab("overview");
                      }}
                      className="rounded-xl bg-[#efeaff] px-3.5 py-1.5 text-xs font-semibold text-[#5b35d5] hover:bg-[#e5ddff]"
                    >
                      Inspect Proof
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Integrations Tab */}
          {activeTab === "integrations" && (
            <div className="space-y-6">
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight text-[#121324]">
                  Integrations
                </h1>
                <p className="mt-1 text-sm text-[#666982]">
                  Core cloud infrastructure powering MIR-N autonomous verification.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  {
                    name: "GitHub Repositories",
                    desc: "White-box source access for middleware, API routes, and DB schemas.",
                    status: githubConnected ? "Connected" : "Connect",
                    action: handleConnectGithub,
                  },
                  {
                    name: "Browserbase Cloud Grid",
                    desc: "Isolated Playwright cloud browsers with full session video recordings.",
                    status: "Configured via .env",
                  },
                  {
                    name: "Google Gemini Threat Engine",
                    desc: "Synthesizes non-destructive declarative probe plans & code patches.",
                    status: "Configured via .env",
                  },
                  {
                    name: "Domain Ownership Guard",
                    desc: "Verifies /.well-known/mirn-verify.txt or DNS TXT before any live probe.",
                    status: "Active",
                  },
                ].map((intg) => (
                  <div key={intg.name} className="mirn-glass-card rounded-2xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#14162b]">{intg.name}</h3>
                      <span className="rounded-full bg-[#efeaff] px-2.5 py-0.5 text-[11px] font-semibold text-[#5b35d5]">
                        {intg.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#686b82]">
                      {intg.desc}
                    </p>
                    {intg.action && !githubConnected && (
                      <button
                        type="button"
                        onClick={intg.action}
                        className="mt-4 rounded-xl bg-[#6d4aff] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5936e8]"
                      >
                        Authorize GitHub
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <UpgradeModal
        isOpen={isUpgradeOpen}
        onClose={() => setIsUpgradeOpen(false)}
        currentCredits={Number(userDetail?.credits ?? 1000)}
      />
    </div>
  );
}
