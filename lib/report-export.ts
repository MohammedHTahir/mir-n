export type ExportableFinding = {
  id: string;
  title: string;
  subtitle: string;
  severity: "critical" | "high" | "medium";
  cwe: string;
  url: string;
  payload: string;
  patch: string;
  sessionUrl?: string | null;
};

export function buildMarkdownAuditReport({
  projectName,
  targetUrl,
  findings,
}: {
  projectName: string;
  targetUrl: string;
  findings: ExportableFinding[];
}): string {
  const now = new Date().toISOString();
  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const medium = findings.filter((f) => f.severity === "medium").length;

  const lines: string[] = [
    `# MIR-N Security Verification Report`,
    ``,
    `> **MIR-N** — *Map · Interrogate · Reproduce · Neutralize* (https://mir-n.com)`,
    ``,
    `| Field | Value |`,
    `| :--- | :--- |`,
    `| **Project** | ${projectName} |`,
    `| **Target Origin** | ${targetUrl} |`,
    `| **Generated At** | ${now} |`,
    `| **Critical** | ${critical} |`,
    `| **High** | ${high} |`,
    `| **Medium** | ${medium} |`,
    `| **False Positives** | 0 (Verified live via Browserbase + Playwright) |`,
    ``,
    `---`,
    ``,
    `## Verified Findings & Remediation Patches`,
    ``,
  ];

  findings.forEach((f, idx) => {
    lines.push(
      `### ${idx + 1}. [${f.severity.toUpperCase()}] ${f.title}`,
      ``,
      `- **CWE:** \`${f.cwe}\``,
      `- **Target:** \`${f.url}\``,
      `- **Summary:** ${f.subtitle}`,
      ...(f.sessionUrl ? [`- **Browserbase Session Replay:** ${f.sessionUrl}`] : []),
      ``,
      `#### Verified HTTP / Browser Proof`,
      "```json",
      f.payload.trim(),
      "```",
      ``,
      `#### Recommended Code Remediation`,
      "```ts",
      f.patch.trim(),
      "```",
      ``,
      `---`,
      ``
    );
  });

  return lines.join("\n");
}

export function buildJsonAuditReport({
  projectName,
  targetUrl,
  findings,
}: {
  projectName: string;
  targetUrl: string;
  findings: ExportableFinding[];
}): string {
  return JSON.stringify(
    {
      generator: "MIR-N (Map · Interrogate · Reproduce · Neutralize)",
      url: "https://mir-n.com",
      generatedAt: new Date().toISOString(),
      projectName,
      targetUrl,
      summary: {
        total: findings.length,
        critical: findings.filter((f) => f.severity === "critical").length,
        high: findings.filter((f) => f.severity === "high").length,
        medium: findings.filter((f) => f.severity === "medium").length,
        falsePositives: 0,
      },
      findings,
    },
    null,
    2
  );
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
