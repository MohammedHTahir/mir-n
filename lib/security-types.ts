export type SecurityCategory =
  | "auth-bypass"
  | "idor"
  | "token-leak"
  | "csrf"
  | "misconfig"
  | "injection"
  | "paywall-bypass"
  | "info-disclosure";

export type SecuritySeverity = "critical" | "high" | "medium" | "low";

export type SecurityStatus =
  | "generated"
  | "running"
  | "vulnerable"
  | "secure"
  | "inconclusive"
  | "error";

export type VerificationStepAction =
  | "goto"
  | "http_probe"
  | "check_headers"
  | "check_cookies"
  | "check_client_exposure"
  | "interact";

export type VerificationStep = {
  id: string;
  label: string;
  action: VerificationStepAction;
  path?: string;
  method?: "GET" | "HEAD" | "OPTIONS" | "POST";
  persona?: "unauthenticated" | "authenticated";
  body?: Record<string, unknown>;
  /**
   * Expected safe status codes for http_probe or goto (e.g. [401, 403, 302, 307]).
   * If a response matches `vulnerableIfStatus` instead, the check flags `vulnerable`.
   */
  expectedSafeStatuses?: number[];
  vulnerableIfStatuses?: number[];
  /**
   * Substrings that indicate sensitive/unauthorized data leaked if present in body or DOM.
   */
  vulnerableIfBodyContains?: string[];
  /**
   * Expected redirect path substring (e.g. "/sign-in") when unauthenticated.
   */
  expectedRedirectContains?: string;
  /**
   * Required HTTP security headers for check_headers (lowercase).
   */
  requiredHeaders?: string[];
  /**
   * Cookie name substrings to audit for HttpOnly / Secure / SameSite flags.
   */
  sensitiveCookiePatterns?: string[];
  /**
   * Safe UI interaction fields for `interact`.
   */
  selector?: string;
  value?: string;
  interactionType?: "fill" | "click" | "wait";
  waitMs?: number;
};

export type VerificationPlan = {
  summary: string;
  persona: "unauthenticated" | "authenticated" | "both";
  steps: VerificationStep[];
};

export type VerificationEvidence = {
  stepId: string;
  stepLabel: string;
  outcome: "vulnerable" | "secure" | "info" | "error";
  detail: string;
  httpStatus?: number;
  url?: string;
  snippet?: string;
};

export type UserRepo = {
  id: number;
  repoId: number;
  name: string;
  fullName: string;
  private: number | boolean;
  htmlUrl: string;
  description: string | null;
  userId: number;
  owner: string;
  language: string | null;
  defaultBranch: string;
  targetDomain: string | null;
  verificationToken: string | null;
  domainVerified: boolean;
  verifiedHostname: string | null;
  stagingAuthHeader: string | null;
  globalInstruction: string | null;
};

export type SecurityCheck = {
  id: number;
  userId: number;
  repoId: number;
  repoName: string;
  repoOwner: string;
  branch: string | null;
  title: string;
  description: string;
  category: SecurityCategory | string;
  severity: SecuritySeverity | string;
  cwe: string | null;
  targetRoute: string | null;
  targetFiles: string[] | null;
  hypothesis: string | null;
  expectedSafeBehavior: string | null;
  verificationPlan: VerificationPlan | null;
  remediationPatch: string | null;
  status: SecurityStatus | string;
  findingSummary: string | null;
  evidence: VerificationEvidence[] | null;
  logs: string[] | null;
  sessionId: string | null;
  sessionUrl: string | null;
  createdAt?: string | Date;
  lastRunAt?: string | Date | null;
};
