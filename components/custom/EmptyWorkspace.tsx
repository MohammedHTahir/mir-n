"use client";

import React from "react";
import { Button } from "../ui/button";
import { GitBranch, Shield } from "lucide-react";

type Props = {
  githubConnected: boolean;
  onConnectGithub: () => void;
};

function EmptyWorkspace({ githubConnected, onConnectGithub }: Props) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
        <Shield className="h-8 w-8" />
      </div>
      <h2 className="mt-5 text-2xl font-semibold text-slate-900">
        No Repository Connected Yet
      </h2>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Connect your GitHub repository to synthesize code-grounded business-logic
        security hypotheses and verify them safely in Browserbase cloud browsers.
      </p>

      {!githubConnected && (
        <Button className="mt-6 gap-2" onClick={onConnectGithub}>
          <GitBranch className="h-4 w-4" />
          Connect GitHub Account
        </Button>
      )}
    </div>
  );
}

export default EmptyWorkspace;
