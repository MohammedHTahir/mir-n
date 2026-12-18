"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import React, { useContext } from "react";
import { UserDetailContext } from "@/context/UserDetailContext";
import { isClerkConfigured } from "@/lib/clerk-config";
import { Coins, ShieldCheck } from "lucide-react";

function WorkspaceHeader() {
  const { userDetail } = useContext(UserDetailContext);
  const clerkReady = isClerkConfigured();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/workspace" className="flex items-center">
          <img src="/logo.svg" alt="MIR-N AppSec" className="h-9 w-auto" />
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 sm:flex">
          <Link href="/workspace" className="text-emerald-700">
            Security Console
          </Link>
          <Link href="/" className="transition-colors hover:text-emerald-700">
            Overview
          </Link>
          <a
            href="https://mir-n.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-emerald-700"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            mir-n.com
          </a>
        </nav>

        <div className="flex items-center gap-4">
          {userDetail && (
            <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
              <Coins className="h-4 w-4 text-emerald-600" />
              {userDetail.credits} Credits
            </div>
          )}
          {clerkReady ? (
            <UserButton />
          ) : (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
              UI Preview (Add Clerk .env)
            </span>
          )}
        </div>
      </div>
    </header>
  );
}

export default WorkspaceHeader;
