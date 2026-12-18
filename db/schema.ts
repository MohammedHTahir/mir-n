import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import type {
  VerificationEvidence,
  VerificationPlan,
} from "@/lib/security-types";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name"),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  credits: integer("credits").default(1000).notNull(),
});

export const repositories = pgTable("repositories", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  repoId: integer("repo_id").notNull(),
  name: text("name").notNull(),
  fullName: text("full_name").notNull(),
  private: integer("private").notNull(),
  htmlUrl: text("html_url").notNull(),
  description: text("description"),
  owner: text("owner").notNull(),
  language: text("language"),
  defaultBranch: text("default_branch").notNull(),
  targetDomain: varchar("target_domain", { length: 500 }).default(""),
  verificationToken: varchar("verification_token", { length: 128 }),
  domainVerified: boolean("domain_verified").default(false).notNull(),
  verifiedHostname: varchar("verified_hostname", { length: 255 }),
  stagingAuthHeader: text("staging_auth_header"),
  globalInstruction: text("global_instruction"),
  authorizedTestingAcceptedAt: timestamp("authorized_testing_accepted_at"),
});

export const securityChecks = pgTable("security_checks", {
  id: serial("id").primaryKey(),

  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  repoId: integer("repo_id").notNull(),
  repoName: varchar("repo_name", { length: 255 }).notNull(),
  repoOwner: varchar("repo_owner", { length: 255 }).notNull(),
  branch: varchar("branch", { length: 100 }).default("main"),

  title: varchar("title", { length: 500 }).notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  severity: varchar("severity", { length: 50 }).notNull(),
  cwe: varchar("cwe", { length: 50 }),

  targetRoute: varchar("target_route", { length: 500 }),
  targetFiles: jsonb("target_files").$type<string[]>().default([]),
  hypothesis: text("hypothesis"),
  expectedSafeBehavior: text("expected_safe_behavior"),

  verificationPlan: jsonb("verification_plan").$type<VerificationPlan | null>(),
  remediationPatch: text("remediation_patch"),

  status: varchar("status", { length: 50 }).default("generated").notNull(),
  findingSummary: text("finding_summary"),
  evidence: jsonb("evidence").$type<VerificationEvidence[]>().default([]),
  logs: jsonb("logs").$type<string[]>().default([]),
  sessionId: varchar("session_id", { length: 255 }),
  sessionUrl: varchar("session_url", { length: 500 }),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastRunAt: timestamp("last_run_at"),
});

export const billingEvents = pgTable("billing_events", {
  id: serial("id").primaryKey(),
  providerEventId: varchar("provider_event_id", { length: 255 })
    .notNull()
    .unique(),
  provider: varchar("provider", { length: 32 }).default("whop").notNull(),
  userId: integer("user_id")
    .references(() => users.id)
    .notNull(),
  planId: varchar("plan_id", { length: 64 }),
  eventType: varchar("event_type", { length: 128 }).notNull(),
  creditsAdded: integer("credits_added").notNull(),
  amountCents: integer("amount_cents"),
  currency: varchar("currency", { length: 16 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type RepositoryRow = typeof repositories.$inferSelect;
export type SecurityCheckRow = typeof securityChecks.$inferSelect;
export type BillingEventRow = typeof billingEvents.$inferSelect;
