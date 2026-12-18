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
import { Loader2, SettingsIcon } from "lucide-react";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import type { SecurityCheck } from "@/lib/security-types";
import axios from "axios";

type Props = {
  check: SecurityCheck;
  setReload: () => void;
};

function SecurityCheckSettingDialog({ check, setReload }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formState, setFormState] = useState({
    title: check.title || "",
    description: check.description || "",
    targetRoute: check.targetRoute || "",
    hypothesis: check.hypothesis || "",
    expectedSafeBehavior: check.expectedSafeBehavior || "",
    severity: check.severity || "medium",
  });

  useEffect(() => {
    setFormState({
      title: check.title || "",
      description: check.description || "",
      targetRoute: check.targetRoute || "",
      hypothesis: check.hypothesis || "",
      expectedSafeBehavior: check.expectedSafeBehavior || "",
      severity: check.severity || "medium",
    });
  }, [check]);

  const updateCheck = async () => {
    setSaving(true);
    try {
      await axios.post("/api/security-checks/settings", {
        ...formState,
        checkId: check.id,
      });
      setIsOpen(false);
      setReload();
    } catch (err) {
      console.error("Failed to update security check:", err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="outline" title="Edit security check">
          <SettingsIcon className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Security Hypothesis</DialogTitle>
          <DialogDescription>
            Updating these fields automatically clears the cached verification plan
            so MIR-N synthesizes fresh probes on the next run.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Check Title
            </label>
            <Input
              value={formState.title}
              onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              className="mt-1"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Target Route
              </label>
              <Input
                value={formState.targetRoute}
                onChange={(e) =>
                  setFormState({ ...formState, targetRoute: e.target.value })
                }
                placeholder="/api/..."
                className="mt-1 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Severity
              </label>
              <select
                value={formState.severity}
                onChange={(e) =>
                  setFormState({ ...formState, severity: e.target.value })
                }
                className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Threat Hypothesis
            </label>
            <Textarea
              value={formState.hypothesis}
              onChange={(e) =>
                setFormState({ ...formState, hypothesis: e.target.value })
              }
              rows={3}
              className="mt-1 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Expected Safe Behavior
            </label>
            <Textarea
              value={formState.expectedSafeBehavior}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  expectedSafeBehavior: e.target.value,
                })
              }
              rows={2}
              className="mt-1 text-sm"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button onClick={updateCheck} disabled={saving} className="gap-1.5">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default SecurityCheckSettingDialog;
