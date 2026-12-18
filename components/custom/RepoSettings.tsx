"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "../ui/button";
import {
  CheckCircle2,
  Copy,
  GlobeLock,
  Loader2,
  Settings2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import type { UserRepo } from "@/lib/security-types";
import axios from "axios";

type Props = {
  repo: UserRepo;
  setReload: () => void;
  compact?: boolean;
};

function RepoSettings({ repo, setReload, compact = false }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [authorizedConfirmed, setAuthorizedConfirmed] = useState(
    Boolean(repo?.domainVerified)
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const hasEncryptedHeader = repo?.stagingAuthHeader === "__ENCRYPTED__";
  const [repoSettings, setRepoSettings] = useState({
    targetDomain: repo?.targetDomain || "",
    stagingAuthHeader: hasEncryptedHeader ? "" : repo?.stagingAuthHeader || "",
    globalInstruction: repo?.globalInstruction || "",
  });

  useEffect(() => {
    setRepoSettings({
      targetDomain: repo?.targetDomain || "",
      stagingAuthHeader:
        repo?.stagingAuthHeader === "__ENCRYPTED__"
          ? ""
          : repo?.stagingAuthHeader || "",
      globalInstruction: repo?.globalInstruction || "",
    });
    setAuthorizedConfirmed(Boolean(repo?.domainVerified));
  }, [repo]);

  const handleSaveSettings = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const payloadHeader =
        repoSettings.stagingAuthHeader.trim() ||
        (hasEncryptedHeader ? "__ENCRYPTED__" : "");

      await axios.post("/api/user-repo/settings", {
        repoId: repo.repoId,
        targetDomain: repoSettings.targetDomain.trim(),
        stagingAuthHeader: payloadHeader,
        globalInstruction: repoSettings.globalInstruction.trim(),
        authorizedTestingAccepted: authorizedConfirmed,
      });
      setFeedback({
        type: "success",
        text: "Scope configuration saved (staging credentials encrypted with AES-256-GCM). Verify domain ownership below to unlock live probes.",
      });
      setReload();
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Failed to save configuration.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyDomain = async () => {
    if (!authorizedConfirmed) {
      setFeedback({
        type: "error",
        text: "Please confirm you own or have written authorization to test this target domain.",
      });
      return;
    }
    setVerifying(true);
    setFeedback(null);
    try {
      const payloadHeader =
        repoSettings.stagingAuthHeader.trim() ||
        (hasEncryptedHeader ? "__ENCRYPTED__" : "");

      if (repoSettings.targetDomain.trim() !== (repo.targetDomain || "") || authorizedConfirmed) {
        await axios.post("/api/user-repo/settings", {
          repoId: repo.repoId,
          targetDomain: repoSettings.targetDomain.trim(),
          stagingAuthHeader: payloadHeader,
          globalInstruction: repoSettings.globalInstruction.trim(),
          authorizedTestingAccepted: true,
        });
      }

      const res = await axios.post("/api/user-repo/verify-domain", {
        repoId: repo.repoId,
      });

      setFeedback({
        type: "success",
        text: `Domain ownership verified via ${res.data.verifiedVia === "dns-txt" ? "DNS TXT record" : "/.well-known/mirn-verify.txt"}! Live Browserbase verification is now unlocked.`,
      });
      setReload();
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Domain verification failed.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setVerifying(false);
    }
  };

  const copyToken = async () => {
    if (!repo.verificationToken) return;
    await navigator.clipboard.writeText(repo.verificationToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {compact ? (
          <Button
            variant="outline"
            size="sm"
            title="Scope & Domain Verification"
            className="h-8 shrink-0 gap-1 rounded-xl border-[#e4def7] bg-[#f4f1fc] px-2.5 text-xs font-semibold text-[#5b35d5] hover:bg-[#e9e2ff]"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>Scope</span>
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="gap-1.5">
            <Settings2 className="h-4 w-4" /> Scope &amp; Verify
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GlobeLock className="h-5 w-5 text-emerald-600" />
            Target Scope &amp; Domain Ownership
          </DialogTitle>
          <DialogDescription>
            Configure your public staging/production URL, verify domain ownership,
            and provide optional authenticated staging headers for multi-role IDOR checks.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Target Staging / Production URL
            </label>
            <Input
              value={repoSettings.targetDomain}
              onChange={(e) =>
                setRepoSettings({ ...repoSettings, targetDomain: e.target.value })
              }
              placeholder="https://staging.yourapp.com"
              className="mt-1 font-mono text-sm"
            />
            <p className="mt-1 text-xs text-slate-400">
              Must be publicly reachable by Browserbase cloud browsers (localhost and private IPs are blocked).
            </p>
          </div>

          {/* Domain Ownership Verification Box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {repo.domainVerified ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                )}
                <span className="text-sm font-semibold text-slate-800">
                  Domain Ownership Verification
                </span>
              </div>
              {repo.domainVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified ({repo.verifiedHostname})
                </span>
              ) : (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Required before live probes
                </span>
              )}
            </div>

            {repo.verificationToken && (
              <div className="mt-3 space-y-2 text-xs text-slate-600">
                <p>
                  Publish this token at{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-800">
                    /.well-known/mirn-verify.txt
                  </code>{" "}
                  or as a DNS <code className="rounded bg-white px-1 py-0.5 font-mono">TXT</code>{" "}
                  record on your target hostname:
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-emerald-800">
                    {repo.verificationToken}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={copyToken}
                    className="shrink-0 gap-1"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
                <label className="flex cursor-pointer items-start gap-2 pt-1 text-[11px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={authorizedConfirmed}
                    onChange={(e) => setAuthorizedConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 accent-[#6d4aff]"
                  />
                  <span>
                    I confirm I own or hold written authorization to run automated
                    non-destructive security verification against this domain.
                  </span>
                </label>

                <div className="pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleVerifyDomain}
                    disabled={
                      verifying ||
                      !repoSettings.targetDomain.trim() ||
                      !authorizedConfirmed
                    }
                    className="gap-1.5"
                  >
                    {verifying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                    Verify Domain Ownership Now
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Staging Test Persona Header (Optional)
            </label>
            <Input
              type="password"
              value={repoSettings.stagingAuthHeader}
              onChange={(e) =>
                setRepoSettings({
                  ...repoSettings,
                  stagingAuthHeader: e.target.value,
                })
              }
              placeholder={
                hasEncryptedHeader
                  ? "Encrypted header saved (AES-256-GCM) — enter new value to replace"
                  : "Bearer <staging_token> or session_cookie=..."
              }
              className="mt-1 font-mono text-xs"
            />
            <p className="mt-1 text-xs text-slate-400">
              Used for authenticated persona probes (cross-tenant IDOR &amp; privilege escalation checks) on staging.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Global Security Scope &amp; Context
            </label>
            <Textarea
              value={repoSettings.globalInstruction}
              onChange={(e) =>
                setRepoSettings({
                  ...repoSettings,
                  globalInstruction: e.target.value,
                })
              }
              placeholder="e.g. /api/health and /pricing are intentionally public. Focus heavily on /api/invoices and admin role guards."
              className="mt-1 text-sm"
              rows={3}
            />
          </div>

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2.5 text-xs ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
          <Button onClick={handleSaveSettings} disabled={saving} className="gap-1.5">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Scope Config
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RepoSettings;
