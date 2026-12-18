"use client";

import React, { useState } from "react";
import type { SecurityCheck, UserRepo } from "@/lib/security-types";
import { Checkbox } from "../ui/checkbox";
import { Badge } from "../ui/badge";
import { Play, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "../ui/button";
import SecurityCheckSettingDialog from "./SecurityCheckSettingDialog";
import SecurityVerificationModal from "./SecurityVerificationModal";

type Props = {
  checks: SecurityCheck[];
  onReload: (repoId: number) => void;
  repository: UserRepo;
};

function SecurityCheckList({ checks, onReload, repository }: Props) {
  const [selectedChecks, setSelectedChecks] = useState<SecurityCheck[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const toggleCheck = (checked: boolean | string, item: SecurityCheck) => {
    if (checked) {
      setSelectedChecks((prev) =>
        prev.some((c) => c.id === item.id) ? prev : [...prev, item]
      );
    } else {
      setSelectedChecks((prev) => prev.filter((c) => c.id !== item.id));
    }
  };

  const toggleAll = () => {
    if (selectedChecks.length === checks.length) {
      setSelectedChecks([]);
    } else {
      setSelectedChecks([...checks]);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-700">
            Synthesized Threat Hypotheses ({checks.length})
          </h2>
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-emerald-700 hover:underline"
          >
            {selectedChecks.length === checks.length ? "Clear Selection" : "Select All"}
          </button>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => onReload(repository.repoId)}
          className="gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {checks.map((chk) => (
          <div
            key={chk.id}
            className="flex flex-col justify-between gap-3 border-b p-4 transition-colors last:border-b-0 hover:bg-slate-50/60 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <Checkbox
                className="mt-1"
                checked={selectedChecks.some((c) => c.id === chk.id)}
                onCheckedChange={(checked) => toggleCheck(checked, chk)}
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {chk.title}
                  </h3>
                  {chk.cwe && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                      {chk.cwe}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{chk.description}</p>
                {chk.targetRoute && (
                  <p className="mt-1 font-mono text-[11px] text-slate-400">
                    Target: {chk.targetRoute}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <SeverityBadge severity={chk.severity} />
              <Badge variant="secondary" className="font-mono text-[10px]">
                {chk.category}
              </Badge>
              <StatusBadge status={chk.status} />
              <SecurityCheckSettingDialog
                check={chk}
                setReload={() => onReload(repository.repoId)}
              />
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-4 py-3">
          <div className="text-xs text-slate-600">
            <strong>{selectedChecks.length}</strong> check(s) selected for live
            Browserbase verification
          </div>
          <Button
            disabled={selectedChecks.length === 0}
            onClick={() => setIsModalOpen(true)}
            className="gap-2"
          >
            <Play className="h-4 w-4 fill-current" />
            Verify Selected Checks
          </Button>
        </div>
      </div>

      <SecurityVerificationModal
        checks={selectedChecks}
        repository={repository}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          onReload(repository.repoId);
        }}
      />
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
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

function StatusBadge({ status }: { status: string }) {
  if (status === "vulnerable") {
    return (
      <Badge className="gap-1 border-none bg-rose-600 text-[10px] text-white">
        <ShieldAlert className="h-3 w-3" /> Vulnerable
      </Badge>
    );
  }
  if (status === "secure") {
    return (
      <Badge className="gap-1 border-none bg-emerald-600 text-[10px] text-white">
        <ShieldCheck className="h-3 w-3" /> Secure
      </Badge>
    );
  }
  if (status === "running") {
    return (
      <Badge className="border-none bg-sky-600 text-[10px] text-white">
        Running
      </Badge>
    );
  }
  if (status === "inconclusive" || status === "error") {
    return (
      <Badge className="border-none bg-amber-100 text-[10px] text-amber-800">
        {status}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-[10px] text-slate-500">
      Unverified
    </Badge>
  );
}

export default SecurityCheckList;
