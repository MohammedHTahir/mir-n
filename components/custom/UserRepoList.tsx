"use client";

import React, { useContext, useState } from "react";
import type { SecurityCheck, UserRepo } from "@/lib/security-types";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import Image from "next/image";
import {
  CheckCircle2,
  Link2Icon,
  ListChecks,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "../ui/button";
import axios from "axios";
import { UserDetailContext } from "@/context/UserDetailContext";
import SecurityCheckList from "./SecurityCheckList";
import RepoSettings from "./RepoSettings";

type Props = {
  repoList: UserRepo[];
  setReload: () => void;
};

type PostureData = {
  totalChecks: number;
  vulnerableCount: number;
  secureCount: number;
  postureScore: number;
};

function UserRepoList({ repoList, setReload }: Props) {
  const [posture, setPosture] = useState<PostureData>({
    totalChecks: 0,
    vulnerableCount: 0,
    secureCount: 0,
    postureScore: 100,
  });

  const { userDetail, setUserDetail } = useContext(UserDetailContext);
  const [generating, setGenerating] = useState(false);
  const [checksLoading, setChecksLoading] = useState(false);
  const [checks, setChecks] = useState<SecurityCheck[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerateChecks = async (repo: UserRepo) => {
    setGenerating(true);
    setErrorMsg(null);
    try {
      const result = await axios.post("/api/generate-security-checks", {
        repoId: repo.repoId,
      });

      if (result.data.credits !== undefined) {
        setUserDetail({ ...userDetail, credits: result.data.credits });
      }

      await fetchSecurityChecks(repo.repoId);
    } catch (error: unknown) {
      const msg =
        axios.isAxiosError(error) && error.response?.data?.error
          ? error.response.data.error
          : "Failed to synthesize security checks.";
      setErrorMsg(msg);
    } finally {
      setGenerating(false);
    }
  };

  const fetchSecurityChecks = async (repoId: number) => {
    if (!repoId || Number.isNaN(repoId)) return;
    setChecksLoading(true);
    setErrorMsg(null);
    setChecks([]);
    try {
      const result = await axios.get(`/api/security-checks?repoId=${repoId}`);
      const list = (Array.isArray(result.data) ? result.data : []) as SecurityCheck[];
      const vulnerableCount = list.filter((c) => c.status === "vulnerable").length;
      const secureCount = list.filter((c) => c.status === "secure").length;
      const verifiedTotal = vulnerableCount + secureCount;
      const postureScore =
        verifiedTotal > 0 ? Math.round((secureCount / verifiedTotal) * 100) : 100;

      setPosture({
        totalChecks: list.length,
        vulnerableCount,
        secureCount,
        postureScore,
      });
      setChecks(list);
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Failed to load security checks.";
      setErrorMsg(msg);
    } finally {
      setChecksLoading(false);
    }
  };

  return (
    <div className="mt-8">
      <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
        Connected Repositories
      </h2>

      <Accordion
        type="single"
        collapsible
        onValueChange={(value) => {
          if (value) fetchSecurityChecks(Number(value));
        }}
      >
        {repoList.map((repo) => (
          <AccordionItem
            key={repo.id}
            value={String(repo.repoId)}
            className="mb-4 rounded-xl border border-slate-200 bg-white px-5 shadow-xs"
          >
            <AccordionTrigger className="hover:no-underline">
              <div className="flex w-full items-center justify-between pr-4">
                <div className="flex items-center gap-4">
                  <Image src="/github.png" alt="github" width={28} height={28} />
                  <div className="flex flex-col items-start gap-0.5">
                    <span className="font-semibold text-slate-900">
                      {repo.fullName}
                    </span>
                    <span className="text-xs text-slate-500">
                      {repo.defaultBranch} · {repo.language || "Web App"}
                    </span>
                  </div>
                </div>
                {repo.domainVerified ? (
                  <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 sm:inline-flex">
                    <ShieldCheck className="h-3.5 w-3.5" /> Domain Verified
                  </span>
                ) : (
                  <span className="hidden items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 sm:inline-flex">
                    <ShieldAlert className="h-3.5 w-3.5" /> Domain Unverified
                  </span>
                )}
              </div>
            </AccordionTrigger>

            <AccordionContent>
              <div className="space-y-5 pt-3">
                {/* Scope & Domain Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Link2Icon className="h-4 w-4 text-emerald-600" />
                    <span className="font-medium text-slate-600">Target URL:</span>
                    <span className="rounded-md border bg-white px-2.5 py-0.5 font-mono text-xs text-slate-800">
                      {repo.targetDomain || "Not configured yet"}
                    </span>
                  </div>
                  <RepoSettings repo={repo} setReload={setReload} />
                </div>

                {/* Posture Summary Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <PostureCard
                    title="Total Checks"
                    value={posture.totalChecks}
                    icon={<ListChecks className="h-5 w-5 text-slate-700" />}
                    bgColor="bg-slate-100"
                  />
                  <PostureCard
                    title="Confirmed Vulnerable"
                    value={posture.vulnerableCount}
                    icon={<ShieldAlert className="h-5 w-5 text-rose-600" />}
                    bgColor="bg-rose-50"
                  />
                  <PostureCard
                    title="Verified Safe"
                    value={posture.secureCount}
                    icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                    bgColor="bg-emerald-50"
                  />
                  <PostureCard
                    title="Verified Posture"
                    value={`${posture.postureScore}%`}
                    icon={<ShieldCheck className="h-5 w-5 text-teal-600" />}
                    bgColor="bg-teal-50"
                  />
                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                    {errorMsg}
                  </div>
                )}

                {!checksLoading && checks.length > 0 && (
                  <div className="space-y-4">
                    <SecurityCheckList
                      checks={checks}
                      onReload={(repoId) => fetchSecurityChecks(repoId)}
                      repository={repo}
                    />
                    <div className="flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={generating}
                        onClick={() => handleGenerateChecks(repo)}
                        className="gap-1.5"
                      >
                        {generating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        Synthesize More Threat Checks (200 Credits)
                      </Button>
                    </div>
                  </div>
                )}

                {checksLoading ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading security checks...
                  </div>
                ) : (
                  checks.length === 0 && (
                    <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
                      <div>
                        <h3 className="font-semibold text-slate-900">
                          {generating
                            ? "Analyzing Repo Architecture & Synthesizing Threats..."
                            : "Run AI Security Threat Modeling"}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          MIR-N inspects your middleware, API routes, webhooks, and DB
                          schema to build verifiable business-logic checks (200 credits).
                        </p>
                      </div>

                      <Button
                        className="shrink-0 gap-2"
                        disabled={generating}
                        onClick={() => handleGenerateChecks(repo)}
                      >
                        {generating ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        Generate Security Checks
                      </Button>
                    </div>
                  )
                )}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

function PostureCard({
  title,
  value,
  icon,
  bgColor,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  bgColor: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <h3 className="mt-1 text-2xl font-bold text-slate-900">{value}</h3>
      </div>
      <div className={`flex h-10 w-10 items-center justify-center rounded-full ${bgColor}`}>
        {icon}
      </div>
    </div>
  );
}

export default UserRepoList;
