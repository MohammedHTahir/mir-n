"use client";

import React, { useState } from "react";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { MIRN_PLANS, type PlanId } from "@/lib/plans";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  currentCredits: number;
};

export default function UpgradeModal({ isOpen, onClose, currentCredits }: Props) {
  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheckout = async (planId: PlanId) => {
    setLoadingPlan(planId);
    setError(null);
    try {
      const res = await axios.post("/api/checkout/whop", { planId });
      if (res.data?.url) {
        window.location.href = res.data.url;
      } else {
        setError("Whop checkout did not return a purchase URL.");
      }
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err) && err.response?.data?.error
          ? err.response.data.error
          : "Unable to start Whop checkout.";
      setError(msg);
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="mirn-canvas max-h-[90vh] max-w-4xl overflow-y-auto rounded-3xl border border-white/90 p-6 sm:p-8">
        <DialogHeader className="text-left">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#efeaff] px-3 py-1 text-xs font-semibold text-[#5b35d5]">
            <Sparkles className="h-3.5 w-3.5 text-[#6d4aff]" />
            Current balance: {currentCredits.toLocaleString()} credits
          </div>
          <DialogTitle className="mt-2 text-2xl font-extrabold tracking-tight text-[#121324]">
            Unlock Continuous Security Verification
          </DialogTitle>
          <DialogDescription className="text-sm text-[#5c607a]">
            Each full repo threat model uses 200 credits; each live Browserbase cloud verification uses 70–100 credits.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-2 grid grid-cols-1 gap-4 md:grid-cols-3">
          {MIRN_PLANS.map((plan) => {
            const isPopular = Boolean(plan.badge);
            const busy = loadingPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`mirn-glass-card flex flex-col justify-between rounded-2xl p-5 ${
                  isPopular ? "ring-2 ring-[#6d4aff]/45" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#14162b]">
                      {plan.name}
                    </h3>
                    {plan.badge && (
                      <span className="rounded-full bg-[#6d4aff] px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#686b82]">{plan.description}</p>

                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold text-[#121324]">
                      ${plan.priceMonthly}
                    </span>
                    <span className="text-xs text-[#686b82]">/ month</span>
                  </div>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#6d4aff]">
                    {plan.credits.toLocaleString()} credits / mo
                  </p>

                  <ul className="mt-4 space-y-2 text-xs text-[#434660]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6d4aff]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={loadingPlan !== null}
                  onClick={() => handleCheckout(plan.id)}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
                    isPopular
                      ? "mirn-btn-primary"
                      : "bg-[#f1edff] text-[#4c2ec7] hover:bg-[#e5ddff]"
                  }`}
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Upgrade to {plan.name}
                </button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
