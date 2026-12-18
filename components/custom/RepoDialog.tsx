"use client";

import React, { useEffect, useMemo, useState } from "react";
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
import axios from "axios";
import { Input } from "../ui/input";
import { Loader2, Plus, Lock, Globe } from "lucide-react";

export type Repo = {
  id: number;
  name: string;
  full_name: string;
  private_: boolean;
  html_url: string;
  description: string | null;
  language: string | null;
  updated_at: string;
  default_branch: string;
  owner: string;
};

function RepoDialog({
  setRefreshPage,
  compact = false,
}: {
  setRefreshPage: (refresh: boolean) => void;
  compact?: boolean;
}) {
  const [repoList, setRepoList] = useState<Repo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && repoList.length === 0) {
      GetRepoList();
    }
  }, [isOpen]);

  const GetRepoList = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await axios.get("/api/github/repos");
      setRepoList(Array.isArray(result.data) ? result.data : []);
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Failed to load GitHub repositories.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const filteredRepoList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return repoList;
    return repoList.filter((r) => r.full_name.toLowerCase().includes(q));
  }, [searchTerm, repoList]);

  const SaveRepoToDB = async () => {
    if (!selectedRepo) return;
    setSaving(true);
    setError(null);
    try {
      await axios.post("/api/user-repo", {
        repoId: selectedRepo.id,
        name: selectedRepo.name,
        full_name: selectedRepo.full_name,
        private_: selectedRepo.private_,
        html_url: selectedRepo.html_url,
        description: selectedRepo.description,
        owner: selectedRepo.owner,
        language: selectedRepo.language,
        default_branch: selectedRepo.default_branch,
      });

      setIsOpen(false);
      setSelectedRepo(null);
      setRefreshPage(true);
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Failed to add repository.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {compact ? (
          <Button
            size="icon"
            variant="outline"
            title="Add another repository"
            className="h-8 w-8 shrink-0 rounded-xl border-[#e4def7] bg-[#f4f1fc] text-[#5b35d5] hover:bg-[#e9e2ff]"
          >
            <Plus className="h-4 w-4" />
          </Button>
        ) : (
          <Button className="gap-1.5">
            <Plus className="h-4 w-4" /> Add Repository
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add Repository for Security Verification</DialogTitle>
          <DialogDescription>
            Select a GitHub repository to analyze middleware, API routes, and
            business-logic flows.
          </DialogDescription>
        </DialogHeader>

        <div>
          <Input
            placeholder="Search repositories by owner/name..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />

          {error && (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="mt-4 max-h-64 overflow-y-auto rounded-xl border border-slate-200">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading repositories...
              </div>
            ) : filteredRepoList.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No matching repositories found.
              </div>
            ) : (
              <ul>
                {filteredRepoList.map((repo) => (
                  <li
                    key={repo.id}
                    className={`flex cursor-pointer items-center justify-between border-b px-4 py-3 text-sm transition-colors last:border-b-0 hover:bg-slate-50 ${
                      selectedRepo?.id === repo.id
                        ? "bg-emerald-50 font-medium text-emerald-900"
                        : "text-slate-700"
                    }`}
                    onClick={() => setSelectedRepo(repo)}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      {repo.private_ ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">{repo.full_name}</span>
                    </div>
                    <span className="ml-2 shrink-0 text-xs text-slate-400">
                      {repo.default_branch}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            onClick={SaveRepoToDB}
            disabled={!selectedRepo || saving}
            className="gap-1.5"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Add to Console
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default RepoDialog;
