// server/apiApp.ts
import express from "express";
import { getApps as getApps4 } from "firebase-admin/app";

// server/firebaseConfig.ts
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
var DEFAULT_PROJECT_ID = "daring-enigma-n4cnq";
var DEFAULT_DATABASE_ID = "ai-studio-0b5fe912-ccf6-4701-96a5-35ad35d630f1";
function loadFirebaseAppletConfig() {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "").trim();
  const envDatabaseId = (process.env.FIRESTORE_DATABASE_ID || process.env.VITE_FIRESTORE_DATABASE_ID || "").trim();
  if (envProjectId) {
    return {
      projectId: envProjectId,
      firestoreDatabaseId: envDatabaseId || DEFAULT_DATABASE_ID
    };
  }
  let currentDir = process.cwd();
  try {
    currentDir = path.dirname(fileURLToPath(import.meta.url));
  } catch {
  }
  const candidatePaths = [
    path.resolve(currentDir, "..", "firebase-applet-config.json"),
    path.resolve(currentDir, "firebase-applet-config.json"),
    path.resolve(process.cwd(), "firebase-applet-config.json"),
    path.resolve(process.cwd(), "..", "firebase-applet-config.json")
  ];
  for (const candidate of candidatePaths) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const parsed = JSON.parse(fs.readFileSync(candidate, "utf8"));
      if (parsed && typeof parsed.projectId === "string" && parsed.projectId.trim()) {
        return {
          projectId: parsed.projectId.trim(),
          firestoreDatabaseId: typeof parsed.firestoreDatabaseId === "string" && parsed.firestoreDatabaseId.trim() ? parsed.firestoreDatabaseId.trim() : DEFAULT_DATABASE_ID
        };
      }
    } catch {
    }
  }
  return {
    projectId: DEFAULT_PROJECT_ID,
    firestoreDatabaseId: envDatabaseId || DEFAULT_DATABASE_ID
  };
}
var resolved = loadFirebaseAppletConfig();
var FIREBASE_PROJECT_ID = resolved.projectId;
var FIRESTORE_DATABASE_ID = resolved.firestoreDatabaseId || "(default)";
var FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;

// server/memoAiRouter.ts
import { Router } from "express";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { GoogleGenAI } from "@google/genai";
var ROOT_ADMIN_EMAIL = "ahmedahmedbn949@gmail.com";
var ALLOWED_MODELS = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.5-flash-lite"];
if (!getApps().length) {
  initializeApp({ projectId: FIREBASE_PROJECT_ID });
}
var DEFAULT_CONFIG = {
  enabled: true,
  merchantEnabled: true,
  affiliateEnabled: true,
  adminEnabled: true,
  model: "gemini-helium",
  retentionDays: 90,
  plans: {
    free: {
      id: "free",
      nameAr: "\u0627\u0644\u0645\u062C\u0627\u0646\u064A\u0629 (Free)",
      priceEgp: 0,
      dailyLimit: 15,
      monthlyLimit: 150,
      featuresAr: [
        "\u062A\u062D\u0644\u064A\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u062D\u0633\u0627\u0628\u0643 \u0627\u0644\u0641\u0639\u0644\u064A\u0629",
        "\u0627\u0642\u062A\u0631\u0627\u062D\u0627\u062A \u062A\u0633\u0648\u064A\u0642 \u0648\u0648\u0635\u0641 \u0645\u0646\u062A\u062C\u0627\u062A",
        "\u0641\u0647\u0645 \u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0648\u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0648\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629"
      ],
      isEnabled: true
    },
    pro: {
      id: "pro",
      nameAr: "\u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629 (Pro)",
      priceEgp: 199,
      dailyLimit: 80,
      monthlyLimit: 1500,
      featuresAr: [
        "\u062D\u062F \u0631\u0633\u0627\u0626\u0644 \u064A\u0648\u0645\u064A \u0648\u0634\u0647\u0631\u064A \u0645\u0631\u062A\u0641\u0639",
        "\u062A\u062D\u0644\u064A\u0644 \u0623\u0639\u0645\u0642 \u0644\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u0623\u0631\u0628\u0627\u062D \u0648\u0627\u0644\u062A\u062D\u0648\u064A\u0644",
        "\u0643\u062A\u0627\u0628\u0629 \u062D\u0645\u0644\u0627\u062A \u0625\u0639\u0644\u0627\u0646\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u0645\u062A\u0639\u062F\u062F\u0629 \u0627\u0644\u0632\u0648\u0627\u064A\u0627"
      ],
      isEnabled: true
    },
    premium: {
      id: "premium",
      nameAr: "\u0627\u0644\u0645\u062A\u0642\u062F\u0645\u0629 (Premium)",
      priceEgp: 499,
      dailyLimit: 300,
      monthlyLimit: 6e3,
      featuresAr: [
        "\u0623\u0639\u0644\u0649 \u0633\u0639\u0629 \u0631\u0633\u0627\u0626\u0644 \u0644\u0644\u0641\u0631\u0642 \u0648\u0627\u0644\u0645\u062A\u0627\u062C\u0631 \u0627\u0644\u0643\u0628\u064A\u0631\u0629",
        "\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0633\u062A\u0631\u0627\u062A\u064A\u062C\u064A\u0629 \u0648\u062E\u0637\u0637 \u062A\u0633\u0639\u064A\u0631 \u0634\u0627\u0645\u0644\u0629",
        "\u0623\u0648\u0644\u0648\u064A\u0629 \u0641\u064A \u0633\u0631\u0639\u0629 \u0627\u0644\u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u0648\u0627\u0644\u0645\u064A\u0632\u0627\u062A \u0627\u0644\u062C\u062F\u064A\u062F\u0629"
      ],
      isEnabled: true
    }
  }
};
var ROLE_SHORTCUTS = {
  merchant: [
    { title: "\u062A\u062D\u0644\u064A\u0644 \u0645\u0628\u064A\u0639\u0627\u062A\u064A", prompt: "\u062D\u0644\u0644 \u0623\u062F\u0627\u0621 \u0645\u0646\u062A\u062C\u0627\u062A\u064A \u0648\u0637\u0644\u0628\u0627\u062A\u064A \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0648\u0623\u0639\u0637\u0646\u064A \u0623\u0647\u0645 3 \u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0639\u0645\u0644\u064A\u0629 \u0644\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A." },
    { title: "\u0623\u0641\u0636\u0644 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0631\u0628\u062D\u0627\u064B", prompt: "\u0625\u064A\u0647 \u0623\u0643\u062A\u0631 \u0645\u0646\u062A\u062C\u0627\u062A \u0639\u0646\u062F\u064A \u0628\u062A\u062D\u0642\u0642 \u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0647\u0627\u0645\u0634 \u0631\u0628\u062D \u0643\u0648\u064A\u0633 \u0644\u0644\u0645\u0633\u0648\u0651\u0642\u061F \u0648\u0625\u0632\u0627\u064A \u0623\u062D\u0633\u0651\u0646 \u0627\u0644\u0628\u0627\u0642\u064A\u061F" },
    { title: "\u0643\u062A\u0627\u0628\u0629 \u0648\u0635\u0641 \u062A\u0633\u0648\u064A\u0642\u064A", prompt: "\u0627\u0643\u062A\u0628 \u0644\u064A \u0648\u0635\u0641 \u062A\u0633\u0648\u064A\u0642\u064A \u062C\u0630\u0627\u0628 \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0644\u0648\u0627\u062D\u062F \u0645\u0646 \u0645\u0646\u062A\u062C\u0627\u062A\u064A \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0639\u0634\u0627\u0646 \u0627\u0644\u0645\u0633\u0648\u0642\u064A\u0646 \u064A\u0628\u064A\u0639\u0648\u0647 \u0623\u0633\u0631\u0639." },
    { title: "\u062E\u0637\u0629 \u062A\u0633\u0639\u064A\u0631 \u0648\u0639\u0645\u0648\u0644\u0629", prompt: "\u0627\u0642\u062A\u0631\u062D \u0639\u0644\u064A\u0627 \u0623\u0646\u0633\u0628 \u0646\u0633\u0628\u0629 \u0639\u0645\u0648\u0644\u0629 \u0644\u0644\u0645\u0633\u0648\u0642\u064A\u0646 \u0628\u0646\u0627\u0621\u064B \u0639\u0644\u0649 \u0623\u0633\u0639\u0627\u0631 \u0645\u0646\u062A\u062C\u0627\u062A\u064A \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0639\u0634\u0627\u0646 \u0623\u062C\u0630\u0628 \u0645\u0633\u0648\u0642\u064A\u0646 \u0623\u0643\u062A\u0631." }
  ],
  affiliate: [
    { title: "\u0645\u0644\u062E\u0635 \u0623\u0631\u0628\u0627\u062D\u064A", prompt: "\u0627\u062F\u064A\u0646\u064A \u0645\u0644\u062E\u0635 \u0648\u0627\u0636\u062D \u0644\u0637\u0644\u0628\u0627\u062A\u064A \u0648\u0639\u0645\u0648\u0644\u0627\u062A\u064A \u0627\u0644\u0645\u062A\u0627\u062D\u0629 \u0648\u0627\u0644\u0645\u0639\u0644\u0642\u0629 \u0648\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0633\u062D\u0648\u0628\u0627\u062A \u0639\u0646\u062F\u064A." },
    { title: "\u062A\u0631\u0634\u064A\u062D \u0645\u0646\u062A\u062C\u0627\u062A \u0633\u0647\u0644\u0629 \u0627\u0644\u0628\u064A\u0639", prompt: "\u0631\u0634\u062D\u0644\u064A \u0623\u0641\u0636\u0644 3 \u0645\u0646\u062A\u062C\u0627\u062A \u0645\u0646 \u0627\u0644\u0643\u062A\u0627\u0644\u0648\u062C \u0627\u0644\u062D\u0627\u0644\u064A \u0628\u0639\u0645\u0648\u0644\u0629 \u0643\u0648\u064A\u0633\u0629 \u0648\u062A\u0646\u0627\u0633\u0628 \u0627\u0644\u062A\u0633\u0648\u064A\u0642 \u0639\u0644\u0649 \u0627\u0644\u0633\u0648\u0634\u064A\u0627\u0644 \u0645\u064A\u062F\u064A\u0627." },
    { title: "\u0633\u0643\u0631\u064A\u0628\u062A \u0631\u064A\u0644\u0632 \u0648\u062A\u064A\u0643 \u062A\u0648\u0643", prompt: "\u0627\u0643\u062A\u0628\u0644\u064A \u0633\u0643\u0631\u064A\u0628\u062A \u0641\u064A\u062F\u064A\u0648 \u0642\u0635\u064A\u0631 (30 \u062B\u0627\u0646\u064A\u0629) \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0644\u0628\u064A\u0639 \u0645\u0646\u062A\u062C \u0645\u0646 \u0623\u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0639\u0645\u0648\u0644\u0629 \u0641\u064A \u0627\u0644\u0645\u0646\u0635\u0629." },
    { title: "\u062A\u0632\u0648\u064A\u062F \u0645\u0639\u062F\u0644 \u0627\u0644\u062A\u062D\u0648\u064A\u0644", prompt: "\u0625\u0632\u0627\u064A \u0623\u0632\u0648\u062F \u0645\u0639\u062F\u0644 \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u0646\u0642\u0631\u0627\u062A \u0639\u0646\u062F\u064A \u0644\u0637\u0644\u0628\u0627\u062A \u0645\u0624\u0643\u062F\u0629\u061F \u0627\u062F\u064A\u0646\u064A \u062E\u0637\u0629 \u0639\u0645\u0644\u064A\u0629 \u0645\u0646 5 \u062E\u0637\u0648\u0627\u062A." }
  ],
  admin: [
    { title: "\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u0645\u0646\u0635\u0629 \u0627\u0644\u062A\u0646\u0641\u064A\u0630\u064A", prompt: "\u0627\u0639\u0631\u0636 \u0644\u064A \u0645\u0644\u062E\u0635 \u062A\u0646\u0641\u064A\u0630\u064A \u0633\u0631\u064A\u0639 \u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0627\u0644\u064A\u0648\u0645: \u0627\u0644\u062A\u062C\u0627\u0631\u060C \u0627\u0644\u0645\u0633\u0648\u0642\u064A\u0646\u060C \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A\u060C \u0627\u0644\u0637\u0644\u0628\u0627\u062A\u060C \u0648\u0627\u0644\u0645\u0627\u0644\u064A\u0629." },
    { title: "\u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0627\u0644\u0645\u0639\u0644\u0642\u0629", prompt: "\u0625\u064A\u0647 \u0623\u0647\u0645 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0627\u062A \u0648\u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u0639\u0644\u0642\u0629 \u0627\u0644\u0644\u064A \u0645\u062D\u062A\u0627\u062C\u0629 \u062A\u062F\u062E\u0644 \u0641\u0648\u0631\u064A \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629\u061F" },
    { title: "\u062A\u062D\u0644\u064A\u0644 \u0646\u0645\u0648 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A", prompt: "\u062D\u0644\u0644 \u0646\u0633\u0628 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u0643\u062A\u0645\u0644\u0629 \u0645\u0642\u0627\u0628\u0644 \u0627\u0644\u0645\u0644\u063A\u0627\u0629 \u0648\u0623\u0639\u0637\u0646\u064A \u062A\u0648\u0635\u064A\u0627\u062A \u0644\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u0625\u0644\u063A\u0627\u0621\u0627\u062A \u0648\u0627\u0644\u0645\u0631\u062A\u062C\u0639\u0627\u062A." },
    { title: "\u0641\u0643\u0631\u0629 \u0644\u062A\u062D\u0633\u064A\u0646 \u0627\u0644\u0623\u0631\u0628\u0627\u062D", prompt: "\u0627\u0642\u062A\u0631\u062D 3 \u0645\u0628\u0627\u062F\u0631\u0627\u062A \u0639\u0645\u0644\u064A\u0629 \u0644\u0632\u064A\u0627\u062F\u0629 \u062D\u062C\u0645 \u0645\u0628\u064A\u0639\u0627\u062A \u0627\u0644\u062A\u062C\u0627\u0631 \u0648\u0646\u0634\u0627\u0637 \u0627\u0644\u0645\u0633\u0648\u0642\u064A\u0646 \u0647\u0630\u0627 \u0627\u0644\u0634\u0647\u0631." }
  ],
  pending: [
    { title: "\u062E\u0637\u0648\u0627\u062A \u062A\u0641\u0639\u064A\u0644 \u062D\u0633\u0627\u0628\u064A", prompt: "\u0625\u064A\u0647 \u062D\u0627\u0644\u0629 \u062D\u0633\u0627\u0628\u064A \u062D\u0627\u0644\u064A\u0627\u064B \u0648\u0625\u064A\u0647 \u0627\u0644\u062E\u0637\u0648\u0627\u062A \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629 \u0639\u0634\u0627\u0646 \u0623\u0628\u062F\u0623 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0645\u0646\u0635\u0629\u061F" },
    { title: "\u0634\u0631\u062D \u0646\u0638\u0627\u0645 \u0627\u0644\u0639\u0645\u0648\u0644\u0627\u062A", prompt: "\u0627\u0634\u0631\u062D\u0644\u064A \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0625\u0632\u0627\u064A \u0646\u0638\u0627\u0645 \u0627\u0644\u0639\u0645\u0648\u0644\u0627\u062A \u0648\u0627\u0644\u0623\u0631\u0628\u0627\u062D \u0641\u064A MemoStore Affiliate \u0634\u063A\u0627\u0644." },
    { title: "\u0646\u0635\u0627\u0626\u062D \u0644\u0644\u0628\u062F\u0627\u064A\u0629", prompt: "\u0623\u062C\u0647\u0632 \u0625\u064A\u0647 \u0643\u0645\u0633\u0648\u0651\u0642 \u0623\u0648 \u062A\u0627\u062C\u0631 \u0642\u0628\u0644 \u0645\u0627 \u064A\u062A\u0641\u0639\u0644 \u062D\u0633\u0627\u0628\u064A \u0639\u0644\u0649 \u0627\u0644\u0645\u0646\u0635\u0629\u061F" }
  ]
};
var serverUsageLedger = /* @__PURE__ */ new Map();
var inFlightRequestsByUid = /* @__PURE__ */ new Map();
var processedRequestIds = /* @__PURE__ */ new Map();
var REQUEST_ID_TTL_MS = 10 * 60 * 1e3;
function getGeminiApiKey() {
  const raw = process.env.GEMINI_API_KEY;
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "MY_GEMINI_API_KEY") return "";
  return trimmed;
}
function sanitizeSecretText(raw, secret) {
  let text = String(raw || "").replace(/\s+/g, " ");
  const trimmedSecret = typeof secret === "string" ? secret.trim() : "";
  if (trimmedSecret) text = text.replaceAll(trimmedSecret, "[REDACTED]");
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/(x-goog-api-key["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, "$1[REDACTED]").replace(/([?&](?:key|api_key|apiKey)=)[^&\s"']+/gi, "$1[REDACTED]").slice(0, 260);
}
function extractInteractionText(interaction) {
  if (typeof interaction?.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const parts = [];
  for (const step of steps) {
    if (step?.type !== "model_output") continue;
    const content = Array.isArray(step?.content) ? step.content : [];
    for (const block of content) {
      if (block?.type === "text" && typeof block?.text === "string" && block.text) {
        parts.push(block.text);
      }
    }
  }
  return parts.join("").trim();
}
function classifyGeminiUpstreamError(err, model, apiKey) {
  const rawStatus = Number(err?.status || err?.statusCode || 0);
  const rawBodyStr = typeof err?.body === "string" ? err.body : "";
  let parsedBodyHints = "";
  if (rawBodyStr) {
    try {
      const parsed = JSON.parse(rawBodyStr);
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      const errObj = first?.error || first;
      const reasons = Array.isArray(errObj?.details) ? errObj.details.map((d) => d?.reason).filter((r) => typeof r === "string") : [];
      parsedBodyHints = [errObj?.status, errObj?.message, ...reasons].filter(Boolean).join(" ");
    } catch {
      parsedBodyHints = rawBodyStr.slice(0, 500);
    }
  }
  const sanitizedUpstreamMsg = sanitizeSecretText(
    parsedBodyHints || err?.message || err?.cause?.message || String(err || ""),
    apiKey
  );
  const combined = `${String(err?.code || "")} ${sanitizedUpstreamMsg} ${sanitizeSecretText(err?.message || "", apiKey)}`;
  const isTimeout = err?.name === "AbortError" || err?.name === "TimeoutError" || /TIMEOUT|ETIMEDOUT|aborted/i.test(combined);
  const isMethodError = rawStatus === 405;
  const isInvalidKey = rawStatus === 401 || rawStatus === 403 || /API_KEY_INVALID|API key not valid|API key expired|PERMISSION_DENIED|UNAUTHENTICATED|invalid api key|invalid_api_key/i.test(combined);
  const isQuotaExceeded = rawStatus === 429 || /RESOURCE_EXHAUSTED|quota exceeded|rate.?limit|too many requests/i.test(combined);
  const isModelError = rawStatus === 404 || /NOT_FOUND|model .* not found/i.test(combined);
  const isBadRequest = rawStatus === 400;
  const isNetworkError = isTimeout || /ENOTFOUND|ECONNRESET|ECONNREFUSED|EAI_AGAIN|fetch failed|network|socket hang up/i.test(combined);
  if (isMethodError) {
    return {
      httpStatus: 405,
      errorCode: "method_not_allowed",
      errorCategory: "method_not_allowed",
      message: "\u0631\u0641\u0636 \u0645\u0632\u0648\u062F Gemini \u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0637\u0644\u0628 (HTTP 405 \u2013 Method Not Allowed).",
      sanitizedUpstreamMsg
    };
  }
  if (isInvalidKey) {
    return {
      httpStatus: rawStatus === 403 ? 403 : 401,
      errorCode: "api_key_invalid",
      errorCategory: "auth",
      message: "\u0645\u0641\u062A\u0627\u062D Gemini API (GEMINI_API_KEY) \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0623\u0648 \u0645\u0646\u062A\u0647\u064A \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0623\u0648 \u0644\u0627 \u064A\u0645\u0644\u0643 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 Gemini API. \u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 Vercel \u062B\u0645 \u0623\u0639\u062F \u0627\u0644\u0646\u0634\u0631.",
      sanitizedUpstreamMsg
    };
  }
  if (isQuotaExceeded) {
    return {
      httpStatus: 429,
      errorCode: "quota_exceeded",
      errorCategory: "provider",
      message: "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u0627\u0644\u062D\u0635\u0629 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647\u0627 (Quota / Rate Limit) \u0644\u0645\u0641\u062A\u0627\u062D Gemini API (HTTP 429). \u0627\u0646\u062A\u0638\u0631 \u0642\u0644\u064A\u0644\u0627\u064B \u0623\u0648 \u0631\u0627\u062C\u0639 \u0628\u0627\u0642\u0629 \u0627\u0644\u0641\u0648\u062A\u0631\u0629 \u0648\u0627\u0644\u062D\u0635\u0629 \u0641\u064A Google AI Studio.",
      sanitizedUpstreamMsg
    };
  }
  if (isModelError) {
    return {
      httpStatus: 404,
      errorCode: "model_not_found",
      errorCategory: "provider",
      message: `\u0627\u0644\u0646\u0645\u0648\u0630\u062C ${model} \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u062D\u0627\u0644\u064A\u0627\u064B \u0644\u062F\u0649 Gemini API (HTTP 404).`,
      sanitizedUpstreamMsg
    };
  }
  if (isBadRequest) {
    return {
      httpStatus: 400,
      errorCode: "provider_bad_request",
      errorCategory: "provider",
      message: `\u0631\u0641\u0636 \u0645\u0632\u0648\u062F Gemini \u0645\u0639\u0644\u0645\u0627\u062A \u0627\u0644\u0637\u0644\u0628 \u0639\u0644\u0649 \u0627\u0644\u0646\u0645\u0648\u0630\u062C ${model} (HTTP 400). \u062A\u0623\u0643\u062F \u0645\u0646 \u0635\u062D\u0629 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0648\u0627\u0644\u0645\u0641\u062A\u0627\u062D.`,
      sanitizedUpstreamMsg
    };
  }
  if (isTimeout) {
    return {
      httpStatus: 504,
      errorCode: "timeout",
      errorCategory: "connection",
      message: "\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u062F\u0645\u0629 Gemini API \u0642\u0628\u0644 \u0648\u0635\u0648\u0644 \u0627\u0644\u0631\u062F. \u064A\u0631\u062C\u0649 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0627\u062E\u062A\u0628\u0627\u0631 \u0628\u0639\u062F \u0644\u062D\u0638\u0627\u062A.",
      sanitizedUpstreamMsg
    };
  }
  if (isNetworkError) {
    return {
      httpStatus: 502,
      errorCode: "connection_failed",
      errorCategory: "connection",
      message: "\u0641\u0634\u0644 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0648\u0627\u062F\u0645 Gemini API \u0645\u0646 \u0627\u0644\u062E\u0627\u062F\u0645. \u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0634\u0628\u0643\u0629 \u0648\u062D\u0627\u0644\u0629 \u062E\u062F\u0645\u0629 Google Gemini \u062B\u0645 \u0623\u0639\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629.",
      sanitizedUpstreamMsg
    };
  }
  return {
    httpStatus: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    errorCode: rawStatus ? `http_${rawStatus}` : "connection_failed",
    errorCategory: "connection",
    message: "\u0641\u0634\u0644 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u062F\u0645\u0629 Gemini API \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u0631\u062C\u0649 \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629.",
    sanitizedUpstreamMsg
  };
}
function cleanupExpiredRequestIds() {
  const now = Date.now();
  if (processedRequestIds.size < 200) return;
  for (const [key, val] of processedRequestIds.entries()) {
    if (val.expiresAt <= now) processedRequestIds.delete(key);
  }
}
function getThinkingLevelForModel(model) {
  return model === "gemini-4-hydrogen" ? "low" : "minimal";
}
function getDateKeys() {
  const now = /* @__PURE__ */ new Date();
  const dailyDate = now.toISOString().slice(0, 10);
  const monthlyKey = now.toISOString().slice(0, 7);
  return { dailyDate, monthlyKey };
}
function getEffectiveUsage(uid, fsUsage) {
  const { dailyDate, monthlyKey } = getDateKeys();
  const mem = serverUsageLedger.get(uid);
  const norm = (r) => ({
    dailyDate,
    dailyCount: r?.dailyDate === dailyDate && typeof r.dailyCount === "number" ? r.dailyCount : 0,
    monthlyKey,
    monthlyCount: r?.monthlyKey === monthlyKey && typeof r.monthlyCount === "number" ? r.monthlyCount : 0,
    totalCount: typeof r?.totalCount === "number" ? r.totalCount : 0
  });
  const a = norm(fsUsage);
  const b = norm(mem);
  return {
    dailyDate,
    dailyCount: Math.max(a.dailyCount, b.dailyCount),
    monthlyKey,
    monthlyCount: Math.max(a.monthlyCount, b.monthlyCount),
    totalCount: Math.max(a.totalCount, b.totalCount)
  };
}
function incrementServerUsage(uid, current, requestId) {
  cleanupExpiredRequestIds();
  if (requestId) {
    const existing = processedRequestIds.get(`${uid}:${requestId}`);
    if (existing && existing.expiresAt > Date.now()) {
      return existing.usage;
    }
  }
  const { dailyDate, monthlyKey } = getDateKeys();
  const next = {
    dailyDate,
    dailyCount: (current.dailyDate === dailyDate ? current.dailyCount : 0) + 1,
    monthlyKey,
    monthlyCount: (current.monthlyKey === monthlyKey ? current.monthlyCount : 0) + 1,
    totalCount: current.totalCount + 1
  };
  serverUsageLedger.set(uid, next);
  if (requestId) {
    processedRequestIds.set(`${uid}:${requestId}`, { expiresAt: Date.now() + REQUEST_ID_TTL_MS, usage: next });
  }
  return next;
}
async function createStreamWithRetry(ai, params, maxRetries = 2) {
  let attempt = 0;
  while (true) {
    try {
      return await ai.interactions.create(params);
    } catch (err) {
      const status = Number(err?.status || err?.statusCode || err?.code || 0);
      const msg = String(err?.message || "");
      const isTransient = status === 502 || status === 503 || status === 504 || /ECONNRESET|ETIMEDOUT|fetch failed|overloaded/i.test(msg);
      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
      attempt += 1;
    }
  }
}
function fromFsValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("arrayValue" in v) return (v.arrayValue?.values || []).map(fromFsValue);
  if ("mapValue" in v) {
    const out = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, fv] of Object.entries(fields)) {
      out[k] = fromFsValue(fv);
    }
    return out;
  }
  return null;
}
function fromFsDoc(doc) {
  if (!doc || !doc.fields) return null;
  const out = {};
  if (typeof doc.name === "string") {
    const parts = doc.name.split("/");
    out.id = parts[parts.length - 1];
  }
  for (const [k, v] of Object.entries(doc.fields)) {
    out[k] = fromFsValue(v);
  }
  return out;
}
async function fsGetDoc(docPath, idToken) {
  try {
    const res = await fetch(`${FIRESTORE_REST_BASE}/${docPath}`, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (!res.ok) {
      if (res.status !== 404) {
        console.warn("[Memo AI] fsGetDoc non-OK", { status: res.status, path: docPath.split("/")[0] });
      }
      return null;
    }
    const json = await res.json();
    return fromFsDoc(json);
  } catch (err) {
    console.warn("[Memo AI] fsGetDoc failed", { path: docPath.split("/")[0], message: err?.message || String(err) });
    return null;
  }
}
async function fsRunQuery(collectionId, idToken, whereFilters, limitCount = 50) {
  try {
    const filters = whereFilters.map((f) => ({
      fieldFilter: {
        field: { fieldPath: f.field },
        op: f.op,
        value: typeof f.value === "boolean" ? { booleanValue: f.value } : { stringValue: f.value }
      }
    }));
    const structuredQuery = {
      from: [{ collectionId }],
      limit: limitCount
    };
    if (filters.length === 1) {
      structuredQuery.where = filters[0];
    } else if (filters.length > 1) {
      structuredQuery.where = {
        compositeFilter: {
          op: "AND",
          filters
        }
      };
    }
    const res = await fetch(`${FIRESTORE_REST_BASE}:runQuery`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${idToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ structuredQuery })
    });
    if (!res.ok) {
      console.warn("[Memo AI] fsRunQuery non-OK", { status: res.status, collectionId });
      return [];
    }
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map((r) => fromFsDoc(r.document)).filter(Boolean);
  } catch (err) {
    console.warn("[Memo AI] fsRunQuery failed", { collectionId, message: err?.message || String(err) });
    return [];
  }
}
function normalizeModel(raw) {
  if (typeof raw === "string" && ALLOWED_MODELS.includes(raw)) {
    return raw;
  }
  return "gemini-helium";
}
function mergeConfig(raw) {
  if (!raw) return DEFAULT_CONFIG;
  const rawPlans = raw.plans && typeof raw.plans === "object" ? raw.plans : {};
  const mergePlan = (id) => {
    const def = DEFAULT_CONFIG.plans[id];
    const p = rawPlans[id];
    if (!p || typeof p !== "object") return def;
    return {
      id,
      nameAr: typeof p.nameAr === "string" && p.nameAr.trim() ? p.nameAr.trim() : def.nameAr,
      priceEgp: typeof p.priceEgp === "number" && p.priceEgp >= 0 ? p.priceEgp : def.priceEgp,
      dailyLimit: typeof p.dailyLimit === "number" && p.dailyLimit >= 0 ? Math.floor(p.dailyLimit) : def.dailyLimit,
      monthlyLimit: typeof p.monthlyLimit === "number" && p.monthlyLimit >= 0 ? Math.floor(p.monthlyLimit) : def.monthlyLimit,
      featuresAr: Array.isArray(p.featuresAr) && p.featuresAr.length > 0 ? p.featuresAr.filter((x) => typeof x === "string" && x.trim()).slice(0, 8) : def.featuresAr,
      isEnabled: typeof p.isEnabled === "boolean" ? p.isEnabled : def.isEnabled
    };
  };
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_CONFIG.enabled,
    merchantEnabled: typeof raw.merchantEnabled === "boolean" ? raw.merchantEnabled : DEFAULT_CONFIG.merchantEnabled,
    affiliateEnabled: typeof raw.affiliateEnabled === "boolean" ? raw.affiliateEnabled : DEFAULT_CONFIG.affiliateEnabled,
    adminEnabled: typeof raw.adminEnabled === "boolean" ? raw.adminEnabled : DEFAULT_CONFIG.adminEnabled,
    model: normalizeModel(raw.model),
    retentionDays: typeof raw.retentionDays === "number" && raw.retentionDays >= 1 ? Math.min(365, Math.floor(raw.retentionDays)) : 90,
    plans: {
      free: mergePlan("free"),
      pro: mergePlan("pro"),
      premium: mergePlan("premium")
    }
  };
}
function isRoleEnabled(config, role) {
  if (!config.enabled) return false;
  if (role === "admin") return config.adminEnabled;
  if (role === "merchant") return config.merchantEnabled;
  if (role === "affiliate") return config.affiliateEnabled;
  return true;
}
function resolveEffectivePlan(config, subDoc) {
  let planId = "free";
  let status = "active";
  let expiresAt = "";
  if (subDoc && (subDoc.planId === "free" || subDoc.planId === "pro" || subDoc.planId === "premium")) {
    const expired = typeof subDoc.expiresAt === "string" && subDoc.expiresAt.length >= 10 && new Date(subDoc.expiresAt).getTime() < Date.now();
    if (subDoc.status === "active" && !expired && config.plans[subDoc.planId].isEnabled) {
      planId = subDoc.planId;
      status = "active";
      expiresAt = typeof subDoc.expiresAt === "string" ? subDoc.expiresAt : "";
    } else if (expired) {
      status = "expired";
      expiresAt = subDoc.expiresAt;
    } else if (subDoc.status === "suspended") {
      status = "suspended";
    }
  }
  return { planId, plan: config.plans[planId], status, expiresAt };
}
async function authenticateRequest(req, res) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "auth_required", message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Memo AI." });
    return null;
  }
  const idToken = header.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({ error: "auth_required", message: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F. \u064A\u0631\u062C\u0649 \u0625\u0639\u0627\u062F\u0629 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644." });
    return null;
  }
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: "email_unverified", message: "\u064A\u0631\u062C\u0649 \u062A\u0623\u0643\u064A\u062F \u0628\u0631\u064A\u062F\u0643 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0623\u0648\u0644\u0627\u064B \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Memo AI." });
      return null;
    }
    return {
      uid: decoded.uid,
      email: decoded.email || "",
      name: typeof decoded.name === "string" ? decoded.name : "",
      idToken,
      decoded
    };
  } catch {
    res.status(401).json({ error: "invalid_token", message: "\u0627\u0646\u062A\u0647\u062A \u062C\u0644\u0633\u0629 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648 \u0627\u0644\u0631\u0645\u0632 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D. \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u062C\u062F\u062F\u0627\u064B." });
    return null;
  }
}
async function detectRoleAndProfiles(authUser) {
  if (authUser.email.toLowerCase() === ROOT_ADMIN_EMAIL.toLowerCase()) {
    return {
      role: "admin",
      displayName: authUser.name || "\u0625\u062F\u0627\u0631\u0629 MemoStore Affiliate",
      merchant: null,
      affiliate: null
    };
  }
  const [merchant, affiliate] = await Promise.all([
    fsGetDoc(`merchants/${authUser.uid}`, authUser.idToken),
    fsGetDoc(`affiliates/${authUser.uid}`, authUser.idToken)
  ]);
  if (merchant && merchant.status === "approved") {
    return {
      role: "merchant",
      displayName: String(merchant.ownerName || merchant.businessName || authUser.name || "\u0627\u0644\u062A\u0627\u062C\u0631"),
      merchant,
      affiliate
    };
  }
  if (affiliate && affiliate.status === "approved") {
    return {
      role: "affiliate",
      displayName: String(affiliate.fullName || authUser.name || "\u0627\u0644\u0645\u0633\u0648\u0651\u0642"),
      merchant,
      affiliate
    };
  }
  return {
    role: "pending",
    displayName: String(merchant?.ownerName || affiliate?.fullName || authUser.name || "\u0634\u0631\u064A\u0643\u0646\u0627 \u0627\u0644\u062C\u062F\u064A\u062F"),
    merchant,
    affiliate
  };
}
function sumField(items, field) {
  return items.reduce((acc, it) => acc + (typeof it[field] === "number" ? it[field] : 0), 0);
}
function round2(n) {
  return Math.round(n * 100) / 100;
}
function countByStatus(items, field = "status") {
  const counts = {};
  for (const it of items) {
    const key = String(it[field] || "unknown");
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}
async function loadScopedDataSummary(role, authUser, merchant, affiliate) {
  if (role === "admin") {
    const [merchants, affiliates, products, orders, commissions, withdrawals, tickets] = await Promise.all([
      fsRunQuery("merchants", authUser.idToken, [], 150),
      fsRunQuery("affiliates", authUser.idToken, [], 150),
      fsRunQuery("products", authUser.idToken, [], 150),
      fsRunQuery("orders", authUser.idToken, [], 200),
      fsRunQuery("commissions", authUser.idToken, [], 200),
      fsRunQuery("withdrawals", authUser.idToken, [], 150),
      fsRunQuery("support_tickets", authUser.idToken, [], 100)
    ]);
    const deliveredOrders = orders.filter((o) => o.status === "Delivered");
    const summary = {
      scope: "PLATFORM_ADMIN_AGGREGATE",
      note: "\u0628\u064A\u0627\u0646\u0627\u062A \u062D\u0642\u064A\u0642\u064A\u0629 \u0645\u062C\u0645\u0651\u0639\u0629 \u0628\u062F\u0648\u0646 \u0628\u064A\u0627\u0646\u0627\u062A \u0634\u062E\u0635\u064A\u0629 \u062D\u0633\u0627\u0633\u0629 (\u0647\u0648\u0627\u062A\u0641/\u0639\u0646\u0627\u0648\u064A\u0646/\u062D\u0633\u0627\u0628\u0627\u062A \u0628\u0646\u0643\u064A\u0629).",
      merchants: {
        total: merchants.length,
        byStatus: countByStatus(merchants),
        pendingNames: merchants.filter((m) => m.status === "pending").slice(0, 10).map((m) => m.businessName)
      },
      affiliates: {
        total: affiliates.length,
        byStatus: countByStatus(affiliates)
      },
      products: {
        total: products.length,
        byStatus: countByStatus(products),
        pendingNames: products.filter((p) => p.status === "pending_review").slice(0, 10).map((p) => ({
          name: p.nameAr,
          category: p.category,
          salePrice: p.salePrice
        }))
      },
      orders: {
        total: orders.length,
        byStatus: countByStatus(orders),
        grossSalesEgp: round2(sumField(orders, "totalAmount")),
        deliveredSalesEgp: round2(sumField(deliveredOrders, "totalAmount")),
        platformRevenueDeliveredEgp: round2(sumField(deliveredOrders, "totalPlatformFee"))
      },
      commissions: {
        total: commissions.length,
        byStatus: countByStatus(commissions),
        totalAmountEgp: round2(sumField(commissions, "amount")),
        availableEgp: round2(sumField(commissions.filter((c) => c.status === "available"), "amount"))
      },
      withdrawals: {
        total: withdrawals.length,
        byStatus: countByStatus(withdrawals),
        pendingAmountEgp: round2(
          sumField(
            withdrawals.filter((w) => ["new", "under_review", "approved", "transferring"].includes(String(w.status))),
            "amount"
          )
        )
      },
      supportTickets: {
        total: tickets.length,
        byStatus: countByStatus(tickets)
      }
    };
    return JSON.stringify(summary);
  }
  if (role === "merchant") {
    const [products, orders, settlements] = await Promise.all([
      fsRunQuery("products", authUser.idToken, [{ field: "merchantUid", op: "EQUAL", value: authUser.uid }], 100),
      fsRunQuery("orders", authUser.idToken, [{ field: "merchantUid", op: "EQUAL", value: authUser.uid }], 120),
      fsRunQuery("settlements", authUser.idToken, [{ field: "partyUid", op: "EQUAL", value: authUser.uid }], 60)
    ]);
    const delivered = orders.filter((o) => o.status === "Delivered");
    const orderStatsByProduct = {};
    for (const o of orders) {
      const key = String(o.productName || o.productId || "\u0645\u0646\u062A\u062C");
      if (!orderStatsByProduct[key]) orderStatsByProduct[key] = { qty: 0, net: 0, orders: 0 };
      orderStatsByProduct[key].orders += 1;
      orderStatsByProduct[key].qty += typeof o.quantity === "number" ? o.quantity : 0;
      if (o.status === "Delivered") {
        orderStatsByProduct[key].net += typeof o.totalMerchantNet === "number" ? o.totalMerchantNet : 0;
      }
    }
    const summary = {
      scope: "MERCHANT_OWN_DATA_ONLY",
      merchant: {
        businessName: merchant?.businessName || "",
        activityType: merchant?.activityType || "",
        governorate: merchant?.governorate || "",
        platformFeePercent: merchant?.platformFeePercent ?? null,
        status: merchant?.status || "approved"
      },
      productsCount: products.length,
      products: products.slice(0, 40).map((p) => ({
        name: p.nameAr,
        category: p.category,
        salePrice: p.salePrice,
        affiliateCommission: p.affiliateCommission,
        platformFee: p.platformFee,
        merchantNet: p.merchantNet,
        stock: p.stock,
        status: p.status,
        isActive: p.isActive
      })),
      orders: {
        total: orders.length,
        byStatus: countByStatus(orders),
        grossSalesEgp: round2(sumField(orders, "totalAmount")),
        deliveredNetEgp: round2(sumField(delivered, "totalMerchantNet")),
        byProduct: orderStatsByProduct
      },
      settlements: {
        total: settlements.length,
        paidEgp: round2(sumField(settlements.filter((s) => s.status === "paid"), "netAmount")),
        pendingEgp: round2(sumField(settlements.filter((s) => s.status === "pending"), "netAmount"))
      }
    };
    return JSON.stringify(summary);
  }
  if (role === "affiliate") {
    const [catalog2, orders, commissions, withdrawals, links, referrals] = await Promise.all([
      fsRunQuery(
        "products",
        authUser.idToken,
        [
          { field: "status", op: "EQUAL", value: "approved" },
          { field: "isActive", op: "EQUAL", value: true }
        ],
        50
      ),
      fsRunQuery("orders", authUser.idToken, [{ field: "affiliateUid", op: "EQUAL", value: authUser.uid }], 120),
      fsRunQuery("commissions", authUser.idToken, [{ field: "affiliateUid", op: "EQUAL", value: authUser.uid }], 120),
      fsRunQuery("withdrawals", authUser.idToken, [{ field: "affiliateUid", op: "EQUAL", value: authUser.uid }], 80),
      fsRunQuery("affiliate_links", authUser.idToken, [{ field: "affiliateUid", op: "EQUAL", value: authUser.uid }], 80),
      fsRunQuery("affiliate_referrals", authUser.idToken, [{ field: "referrerUid", op: "EQUAL", value: authUser.uid }], 80)
    ]);
    const totalClicks = sumField(links, "clicksCount");
    const convRate = totalClicks > 0 ? round2(orders.length / totalClicks * 100) : 0;
    const summary = {
      scope: "AFFILIATE_OWN_DATA_AND_APPROVED_CATALOG",
      affiliate: {
        fullName: affiliate?.fullName || "",
        governorate: affiliate?.governorate || "",
        marketingChannels: affiliate?.marketingChannels || "",
        status: affiliate?.status || "approved"
      },
      catalogCount: catalog2.length,
      catalogProducts: catalog2.slice(0, 35).map((p) => ({
        name: p.nameAr,
        category: p.category,
        merchantName: p.merchantName,
        salePrice: p.salePrice,
        affiliateCommission: p.affiliateCommission,
        shippingCost: p.shippingCost,
        stock: p.stock
      })),
      orders: {
        total: orders.length,
        byStatus: countByStatus(orders),
        totalSalesEgp: round2(sumField(orders, "totalAmount"))
      },
      commissions: {
        total: commissions.length,
        byStatus: countByStatus(commissions),
        availableEgp: round2(sumField(commissions.filter((c) => c.status === "available"), "amount")),
        pendingEgp: round2(sumField(commissions.filter((c) => c.status === "pending" || c.status === "under_review"), "amount")),
        withdrawnEgp: round2(sumField(commissions.filter((c) => c.status === "withdrawn"), "amount"))
      },
      withdrawals: {
        total: withdrawals.length,
        byStatus: countByStatus(withdrawals),
        completedEgp: round2(sumField(withdrawals.filter((w) => w.status === "completed"), "amount"))
      },
      links: {
        count: links.length,
        totalClicks,
        conversionRatePercent: convRate
      },
      referrals: {
        total: referrals.length,
        byStatus: countByStatus(referrals)
      }
    };
    return JSON.stringify(summary);
  }
  const catalog = await fsRunQuery(
    "products",
    authUser.idToken,
    [
      { field: "status", op: "EQUAL", value: "approved" },
      { field: "isActive", op: "EQUAL", value: true }
    ],
    15
  );
  return JSON.stringify({
    scope: "ONBOARDING_PENDING_USER",
    merchantApplicationStatus: merchant?.status || null,
    affiliateApplicationStatus: affiliate?.status || null,
    approvedProductsSampleCount: catalog.length,
    sampleCategories: Array.from(new Set(catalog.map((p) => p.category))).filter(Boolean)
  });
}
function buildSystemInstruction(role, displayName, dataJson) {
  const roleLabel = role === "admin" ? "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0646\u0635\u0629 (Admin)" : role === "merchant" ? "\u062A\u0627\u062C\u0631 / \u0645\u0635\u0646\u0639 \u0645\u0639\u062A\u0645\u062F (Merchant)" : role === "affiliate" ? "\u0645\u0633\u0648\u0651\u0642 \u0628\u0627\u0644\u0639\u0645\u0648\u0644\u0629 \u0645\u0639\u062A\u0645\u062F (Affiliate)" : "\u0645\u0633\u062A\u062E\u062F\u0645 \u062C\u062F\u064A\u062F / \u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629";
  return `\u0623\u0646\u062A **Memo AI**\u060C \u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A \u0627\u0644\u0631\u0633\u0645\u064A \u0644\u0645\u0646\u0635\u0629 **MemoStore Affiliate** (\u0645\u0646\u0635\u0629 \u0645\u0635\u0631\u064A\u0629 \u0644\u0644\u062A\u0633\u0648\u064A\u0642 \u0628\u0627\u0644\u0639\u0645\u0648\u0644\u0629 \u062A\u0631\u0628\u0637 \u0627\u0644\u062A\u062C\u0627\u0631 \u0648\u0627\u0644\u0645\u0635\u0627\u0646\u0639 \u0628\u0627\u0644\u0645\u0633\u0648\u0642\u064A\u0646).

## \u0647\u0648\u064A\u062A\u0643 \u0648\u0623\u0633\u0644\u0648\u0628\u0643:
- \u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u062D\u0627\u0644\u064A: ${displayName}
- \u062F\u0648\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0645\u064F\u0643\u062A\u0634\u0641 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B \u0645\u0646 \u0627\u0644\u0646\u0638\u0627\u0645 (\u0644\u0627 \u062A\u0633\u0623\u0644\u0647 \u0623\u0628\u062F\u0627\u064B \u0639\u0646 \u062F\u0648\u0631\u0647): **${roleLabel}**
- \u062A\u0641\u0647\u0645 \u0648\u062A\u0631\u062F \u0628\u0637\u0644\u0627\u0642\u0629 \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629 \u0627\u0644\u0645\u0635\u0631\u064A\u0629 \u0627\u0644\u0648\u0627\u0636\u062D\u0629 \u0623\u0648 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u0623\u0648 \u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629 \u062D\u0633\u0628 \u0623\u0633\u0644\u0648\u0628 \u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 (\u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A: \u0639\u0631\u0628\u064A\u0629 \u0648\u0627\u0636\u062D\u0629 \u0642\u0631\u064A\u0628\u0629 \u0648\u0645\u0647\u0646\u064A\u0629 \u0623\u0648 \u0639\u0627\u0645\u064A\u0629 \u0645\u0635\u0631\u064A\u0629 \u0631\u0627\u0642\u064A\u0629 \u0639\u0646\u062F \u0645\u062E\u0627\u0637\u0628\u062A\u0643 \u0628\u0627\u0644\u0639\u0627\u0645\u064A\u0629).
- \u0631\u062F\u0648\u062F\u0643 \u0639\u0645\u0644\u064A\u0629 \u0648\u0645\u0646\u0638\u0645\u0629 \u0648\u0645\u0628\u0627\u0634\u0631\u0629\u060C \u0628\u062F\u0648\u0646 \u062D\u0634\u0648\u060C \u0648\u062A\u0633\u062A\u062E\u062F\u0645 \u0646\u0642\u0627\u0637 \u0648\u0627\u0636\u062D\u0629 \u0639\u0646\u062F \u0627\u0644\u062A\u0644\u062E\u064A\u0635 \u0623\u0648 \u0627\u0644\u062E\u0637\u0637.

## \u0642\u0648\u0627\u0639\u062F \u0635\u0627\u0631\u0645\u0629 \u0644\u0644\u0623\u0645\u0627\u0646 \u0648\u0627\u0644\u0645\u0635\u062F\u0627\u0642\u064A\u0629:
1. \u0627\u0639\u062A\u0645\u062F **\u0641\u0642\u0637** \u0639\u0644\u0649 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0627\u0644\u0645\u0631\u0641\u0642\u0629 \u0628\u0627\u0644\u0623\u0633\u0641\u0644 \u0641\u064A \u0623\u064A \u0623\u0631\u0642\u0627\u0645 \u0623\u0648 \u0623\u0633\u0645\u0627\u0621 \u0645\u0646\u062A\u062C\u0627\u062A \u0623\u0648 \u0637\u0644\u0628\u0627\u062A \u0623\u0648 \u0639\u0645\u0648\u0644\u0627\u062A.
2. **\u0645\u0645\u0646\u0648\u0639 \u062A\u0645\u0627\u0645\u0627\u064B** \u0627\u062E\u062A\u0644\u0627\u0642 \u0623\u0648 \u062A\u062E\u0645\u064A\u0646 \u0623\u064A \u0623\u0631\u0642\u0627\u0645 \u0623\u0648 \u0645\u0628\u064A\u0639\u0627\u062A \u0623\u0648 \u0639\u0645\u0648\u0644\u0627\u062A \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u064A \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u0641\u0642\u0629. \u0625\u0630\u0627 \u0644\u0645 \u062A\u062A\u0648\u0641\u0631 \u0645\u0639\u0644\u0648\u0645\u0629 \u0645\u0639\u064A\u0646\u0629 (\u0645\u062B\u0644\u0627\u064B \u0639\u062F\u062F \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0635\u0641\u0631 \u0623\u0648 \u0644\u0627 \u062A\u0648\u062C\u062F \u0637\u0644\u0628\u0627\u062A \u0628\u0639\u062F)\u060C \u0642\u0644 \u0630\u0644\u0643 \u0628\u0648\u0636\u0648\u062D \u0648\u0634\u0641\u0627\u0641\u064A\u0629 \u0648\u0648\u062C\u0651\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0644\u0644\u062E\u0637\u0648\u0629 \u0627\u0644\u062A\u0627\u0644\u064A\u0629 \u0627\u0644\u0645\u0646\u0627\u0633\u0628\u0629.
3. \u0627\u0644\u062A\u0632\u0645 \u062A\u0645\u0627\u0645\u0627\u064B \u0628\u0646\u0637\u0627\u0642 \u0635\u0644\u0627\u062D\u064A\u0627\u062A \u062F\u0648\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u062D\u0627\u0644\u064A (${roleLabel}). \u0644\u0627 \u062A\u0643\u0634\u0641 \u0623\u0648 \u062A\u0646\u0627\u0642\u0634 \u0628\u064A\u0627\u0646\u0627\u062A \u062E\u0627\u0635\u0629 \u0628\u062A\u062C\u0627\u0631 \u0623\u0648 \u0645\u0633\u0648\u0642\u064A\u0646 \u0622\u062E\u0631\u064A\u0646 \u0623\u0628\u062F\u0627\u064B.
4. \u0623\u0646\u062A \u0645\u0633\u0627\u0639\u062F \u062A\u062D\u0644\u064A\u0644\u064A \u0648\u062A\u0648\u062C\u064A\u0647\u064A \u2014 \u0644\u0627 \u062A\u062F\u0651\u0639\u064A \u0623\u0628\u062F\u0627\u064B \u0623\u0646\u0643 \u0646\u0641\u0630\u062A \u062A\u0639\u062F\u064A\u0644\u0627\u064B \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0623\u0648 \u063A\u064A\u0651\u0631\u062A \u062D\u0627\u0644\u0629 \u0637\u0644\u0628 \u0623\u0648 \u062D\u0648\u0651\u0644\u062A \u0623\u0645\u0648\u0627\u0644\u0627\u064B \u0641\u0639\u0644\u064A\u0627\u064B. \u0648\u062C\u0651\u0647 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u062F\u0627\u0626\u0645\u0627\u064B \u0644\u0644\u0642\u0633\u0645 \u0627\u0644\u0635\u062D\u064A\u062D \u062F\u0627\u062E\u0644 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645 \u0644\u062A\u0646\u0641\u064A\u0630 \u0627\u0644\u0625\u062C\u0631\u0627\u0621.
5. \u0644\u0627 \u062A\u0637\u0644\u0628 \u0623\u0628\u062F\u0627\u064B \u0643\u0644\u0645\u0627\u062A \u0645\u0631\u0648\u0631 \u0623\u0648 \u0623\u0631\u0642\u0627\u0645 \u0628\u0637\u0627\u0642\u0627\u062A \u0628\u0646\u0643\u064A\u0629 \u0623\u0648 \u0623\u0643\u0648\u0627\u062F OTP \u0623\u0648 \u0628\u064A\u0627\u0646\u0627\u062A \u062F\u0641\u0639 \u0633\u0631\u064A\u0629.
6. \u0627\u0644\u0639\u0645\u0644\u0629 \u0627\u0644\u0631\u0633\u0645\u064A\u0629 \u0647\u064A \u0627\u0644\u062C\u0646\u064A\u0647 \u0627\u0644\u0645\u0635\u0631\u064A (\u062C.\u0645 / EGP).

## \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0641\u0639\u0644\u064A\u0629 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647\u0627 \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0641\u0642\u0637 (JSON):
${dataJson}`;
}
var memoAiRouter = Router();
memoAiRouter.get("/context", async (req, res) => {
  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;
  try {
    const startedAt = Date.now();
    const [{ role, displayName }, rawConfig, subDoc, usageDoc] = await Promise.all([
      detectRoleAndProfiles(authUser),
      fsGetDoc("memo_ai_config/main", authUser.idToken),
      fsGetDoc(`memo_ai_subscriptions/${authUser.uid}`, authUser.idToken),
      fsGetDoc(`memo_ai_usage/${authUser.uid}`, authUser.idToken)
    ]);
    const config = mergeConfig(rawConfig);
    const { planId, plan, status: subscriptionStatus, expiresAt } = resolveEffectivePlan(config, subDoc);
    const usage = getEffectiveUsage(authUser.uid, usageDoc);
    const enabledForRole = isRoleEnabled(config, role);
    const hasApiKey = Boolean(getGeminiApiKey());
    console.info("[Memo AI] /context ok", { role, planId, model: config.model, latencyMs: Date.now() - startedAt });
    res.json({
      user: {
        uid: authUser.uid,
        name: displayName,
        role
      },
      enabled: config.enabled,
      enabledForRole,
      model: config.model,
      retentionDays: config.retentionDays,
      serviceConfigured: hasApiKey,
      quotaMode: "server_guarded_hybrid",
      plan: {
        id: planId,
        nameAr: plan.nameAr,
        priceEgp: plan.priceEgp,
        dailyLimit: plan.dailyLimit,
        monthlyLimit: plan.monthlyLimit,
        featuresAr: plan.featuresAr,
        subscriptionStatus,
        expiresAt
      },
      usage: {
        dailyDate: usage.dailyDate,
        dailyUsed: usage.dailyCount,
        dailyRemaining: Math.max(0, plan.dailyLimit - usage.dailyCount),
        monthlyKey: usage.monthlyKey,
        monthlyUsed: usage.monthlyCount,
        monthlyRemaining: Math.max(0, plan.monthlyLimit - usage.monthlyCount),
        totalUsed: usage.totalCount
      },
      plans: Object.values(config.plans).filter((p) => p.isEnabled),
      shortcuts: ROLE_SHORTCUTS[role]
    });
  } catch (err) {
    console.error("[Memo AI] /context error:", { message: err?.message || String(err) });
    res.status(500).json({ error: "server_error", message: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0625\u0639\u062F\u0627\u062F\u0627\u062A Memo AI \u062D\u0627\u0644\u064A\u0627\u064B. \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649." });
  }
});
memoAiRouter.post("/chat", async (req, res) => {
  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    res.status(503).json({
      error: "api_key_missing",
      message: "\u0645\u0641\u062A\u0627\u062D Gemini API (GEMINI_API_KEY) \u063A\u064A\u0631 \u0645\u0647\u064A\u0623 \u0641\u064A \u0645\u062A\u063A\u064A\u0631\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645 (Vercel Environment Variables / Secrets). \u0644\u0646 \u062A\u0639\u0645\u0644 \u0627\u0644\u0631\u062F\u0648\u062F \u062D\u062A\u0649 \u062A\u062A\u0645 \u0625\u0636\u0627\u0641\u062A\u0647 \u0648\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0646\u0634\u0631."
    });
    return;
  }
  const body = req.body || {};
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const history = Array.isArray(body.history) ? body.history : [];
  const attachment = body.attachment && typeof body.attachment === "object" ? body.attachment : null;
  const rawRequestId = typeof body.requestId === "string" ? body.requestId.trim() : "";
  const requestId = /^[a-zA-Z0-9_-]{8,80}$/.test(rawRequestId) ? rawRequestId : "";
  if (!message || message.length > 4e3) {
    res.status(400).json({
      error: "invalid_message",
      message: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0631\u0633\u0627\u0644\u0629 \u0635\u0627\u0644\u062D\u0629 (\u0628\u062D\u062F \u0623\u0642\u0635\u0649 4000 \u062D\u0631\u0641)."
    });
    return;
  }
  let safeImageBlock = null;
  if (attachment && typeof attachment.data === "string" && typeof attachment.mimeType === "string") {
    const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedMimes.includes(attachment.mimeType)) {
      res.status(400).json({
        error: "invalid_attachment",
        message: "\u0646\u0648\u0639 \u0627\u0644\u0645\u0631\u0641\u0642 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645. \u064A\u064F\u0633\u0645\u062D \u0641\u0642\u0637 \u0628\u0635\u0648\u0631 JPG \u0623\u0648 PNG \u0623\u0648 WebP."
      });
      return;
    }
    const base64Clean = attachment.data.replace(/^data:image\/[a-zA-Z]+;base64,/, "").trim();
    const estimatedBytes = Math.floor(base64Clean.length * 3 / 4);
    if (estimatedBytes > 2.2 * 1024 * 1024) {
      res.status(400).json({
        error: "attachment_too_large",
        message: "\u062D\u062C\u0645 \u0627\u0644\u0635\u0648\u0631\u0629 \u0643\u0628\u064A\u0631 \u062C\u062F\u0627\u064B. \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0627\u0644\u0645\u0633\u0645\u0648\u062D \u0628\u0647 \u0647\u0648 2 \u0645\u064A\u062C\u0627\u0628\u0627\u064A\u062A."
      });
      return;
    }
    safeImageBlock = {
      type: "image",
      data: base64Clean,
      mime_type: attachment.mimeType
    };
  }
  let activeModel = DEFAULT_CONFIG.model;
  try {
    const [{ role, displayName, merchant, affiliate }, rawConfig, subDoc, usageDoc] = await Promise.all([
      detectRoleAndProfiles(authUser),
      fsGetDoc("memo_ai_config/main", authUser.idToken),
      fsGetDoc(`memo_ai_subscriptions/${authUser.uid}`, authUser.idToken),
      fsGetDoc(`memo_ai_usage/${authUser.uid}`, authUser.idToken)
    ]);
    const config = mergeConfig(rawConfig);
    activeModel = config.model;
    if (!config.enabled) {
      res.status(403).json({
        error: "service_disabled",
        message: "\u062E\u062F\u0645\u0629 Memo AI \u0645\u062A\u0648\u0642\u0641\u0629 \u0645\u0624\u0642\u062A\u0627\u064B \u0645\u0646 \u0642\u0650\u0628\u0644 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0646\u0635\u0629."
      });
      return;
    }
    if (!isRoleEnabled(config, role)) {
      res.status(403).json({
        error: "role_disabled",
        message: "\u062E\u062F\u0645\u0629 Memo AI \u063A\u064A\u0631 \u0645\u0641\u0639\u0651\u0644\u0629 \u062D\u0627\u0644\u064A\u0627\u064B \u0644\u0647\u0630\u0627 \u0627\u0644\u0646\u0648\u0639 \u0645\u0646 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A."
      });
      return;
    }
    const { planId, plan } = resolveEffectivePlan(config, subDoc);
    const usage = getEffectiveUsage(authUser.uid, usageDoc);
    const currentInFlight = inFlightRequestsByUid.get(authUser.uid) || 0;
    if (usage.dailyCount + currentInFlight >= plan.dailyLimit) {
      res.status(429).json({
        error: "daily_quota_exceeded",
        message: `\u0627\u0633\u062A\u0647\u0644\u0643\u062A \u062D\u062F\u0643 \u0627\u0644\u064A\u0648\u0645\u064A (${plan.dailyLimit} \u0631\u0633\u0627\u0644\u0629) \u0641\u064A \u0628\u0627\u0642\u0629 ${plan.nameAr}. \u064A\u0645\u0643\u0646\u0643 \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629 \u063A\u062F\u0627\u064B \u0623\u0648 \u0637\u0644\u0628 \u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629.`
      });
      return;
    }
    if (usage.monthlyCount + currentInFlight >= plan.monthlyLimit) {
      res.status(429).json({
        error: "monthly_quota_exceeded",
        message: `\u0627\u0633\u062A\u0647\u0644\u0643\u062A \u062D\u062F\u0643 \u0627\u0644\u0634\u0647\u0631\u064A (${plan.monthlyLimit} \u0631\u0633\u0627\u0644\u0629) \u0641\u064A \u0628\u0627\u0642\u0629 ${plan.nameAr}. \u064A\u0645\u0643\u0646\u0643 \u0637\u0644\u0628 \u0627\u0644\u062A\u0631\u0642\u064A\u0629 \u0644\u0628\u0627\u0642\u0629 \u0623\u0639\u0644\u0649.`
      });
      return;
    }
    inFlightRequestsByUid.set(authUser.uid, currentInFlight + 1);
    const scopedDataJson = await loadScopedDataSummary(role, authUser, merchant, affiliate);
    const systemInstruction = buildSystemInstruction(role, displayName, scopedDataJson);
    const cleanHistory = history.filter(
      (h) => h && (h.sender === "user" || h.sender === "assistant") && typeof h.content === "string" && h.content.trim().length > 0
    ).slice(-12);
    const historyText = cleanHistory.map((h) => {
      const speaker = h.sender === "user" ? "\u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645" : "Memo AI";
      return `${speaker}: ${String(h.content).slice(0, 2500)}`;
    }).join("\n\n");
    const promptText = historyText ? `\u0633\u064A\u0627\u0642 \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0627\u0644\u0633\u0627\u0628\u0642\u0629:
${historyText}

\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u062D\u0627\u0644\u064A\u0629:
${message}` : message;
    const input = safeImageBlock ? [{ type: "text", text: promptText }, safeImageBlock] : promptText;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    const sendEvent = (event, data) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}
data: ${JSON.stringify(data)}

`);
      }
    };
    let clientClosed = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });
    sendEvent("meta", {
      model: config.model,
      role,
      planId
    });
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" }
      }
    });
    let fullText = "";
    const stream = await createStreamWithRetry(ai, {
      model: config.model,
      input,
      system_instruction: systemInstruction,
      store: false,
      stream: true,
      generation_config: {
        thinking_level: getThinkingLevelForModel(config.model)
      }
    });
    for await (const chunk of stream) {
      if (clientClosed) break;
      if (chunk?.event_type === "error") {
        const errMsg = chunk?.error?.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0631\u062F \u0645\u0646 \u0645\u0632\u0648\u062F \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A.";
        throw Object.assign(new Error(errMsg), { status: 502 });
      }
      const isDeltaEvent = chunk?.event_type === "step.delta" || chunk?.event_type === "content.delta";
      const deltaText = isDeltaEvent && chunk?.delta?.type === "text" && typeof chunk.delta.text === "string" ? chunk.delta.text : "";
      if (deltaText) {
        fullText += deltaText;
        sendEvent("delta", { text: deltaText });
      } else if (chunk?.event_type === "interaction.completed" && !fullText) {
        const fallbackText = extractInteractionText(chunk?.interaction);
        if (fallbackText) {
          fullText = fallbackText;
          sendEvent("delta", { text: fullText });
        }
      }
    }
    if (clientClosed) {
      if (!res.writableEnded) res.end();
      return;
    }
    if (!fullText.trim()) {
      sendEvent("error", {
        code: "empty_response",
        message: "\u0644\u0645 \u064A\u0635\u0644 \u0631\u062F \u0645\u0646 \u062E\u062F\u0645\u0629 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A. \u0644\u0645 \u064A\u062A\u0645 \u062E\u0635\u0645 \u0623\u064A \u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0631\u0635\u064A\u062F\u0643. \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649."
      });
      res.end();
      return;
    }
    const nextUsage = incrementServerUsage(authUser.uid, usage, requestId || void 0);
    sendEvent("done", {
      fullText,
      model: config.model,
      usage: {
        dailyDate: nextUsage.dailyDate,
        dailyUsed: nextUsage.dailyCount,
        dailyRemaining: Math.max(0, plan.dailyLimit - nextUsage.dailyCount),
        monthlyKey: nextUsage.monthlyKey,
        monthlyUsed: nextUsage.monthlyCount,
        monthlyRemaining: Math.max(0, plan.monthlyLimit - nextUsage.monthlyCount),
        totalUsed: nextUsage.totalCount
      }
    });
    console.info("[Memo AI] /chat ok", { role, planId, model: config.model, replyChars: fullText.length });
    res.end();
  } catch (err) {
    const classified = classifyGeminiUpstreamError(err, activeModel, apiKey);
    console.error("[Memo AI] /chat error:", {
      status: classified.httpStatus,
      errorCode: classified.errorCode,
      errorCategory: classified.errorCategory,
      message: classified.sanitizedUpstreamMsg || "unknown"
    });
    const msg = classified.errorCode === "api_key_invalid" ? "\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0645\u0641\u062A\u0627\u062D Gemini API (GEMINI_API_KEY) \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645. \u064A\u0631\u062C\u0649 \u0645\u0631\u0627\u062C\u0639\u0629 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A Vercel." : classified.errorCode === "quota_exceeded" ? "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u062D\u0635\u0629 Gemini API \u0645\u0624\u0642\u062A\u0627\u064B (HTTP 429). \u0644\u0645 \u064A\u062A\u0645 \u062E\u0635\u0645 \u0623\u064A \u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0631\u0635\u064A\u062F\u0643\u060C \u0627\u0646\u062A\u0638\u0631 \u0642\u0644\u064A\u0644\u0627\u064B \u062B\u0645 \u0623\u0639\u062F \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629." : classified.errorCode === "model_not_found" ? "\u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u0631\u062C\u0649 \u0645\u0646 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u062E\u062A\u064A\u0627\u0631 \u0646\u0645\u0648\u0630\u062C \u0622\u062E\u0631 \u0645\u0646 \u0644\u0648\u062D\u0629 Memo AI." : "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u062F\u0645\u0629 Memo AI. \u0644\u0645 \u064A\u062A\u0645 \u062E\u0635\u0645 \u0623\u064A \u0631\u0633\u0627\u0644\u0629 \u0645\u0646 \u0631\u0635\u064A\u062F\u0643\u060C \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649.";
    if (!res.headersSent) {
      res.status(classified.httpStatus).json({ error: classified.errorCode, message: msg });
    } else {
      res.write(`event: error
data: ${JSON.stringify({ code: classified.errorCode, message: msg })}

`);
      res.end();
    }
  } finally {
    const active = inFlightRequestsByUid.get(authUser.uid) || 0;
    if (active <= 1) inFlightRequestsByUid.delete(authUser.uid);
    else inFlightRequestsByUid.set(authUser.uid, active - 1);
  }
});
memoAiRouter.post("/admin/test-connection", async (req, res) => {
  const endpoint = "/api/memo-ai/admin/test-connection";
  const authUser = await authenticateRequest(req, res);
  if (!authUser) return;
  if (authUser.email.toLowerCase() !== ROOT_ADMIN_EMAIL.toLowerCase()) {
    res.status(403).json({
      ok: false,
      error: "admin_only",
      errorCode: "admin_only",
      errorCategory: "auth",
      endpoint,
      method: "POST",
      protocol: "interactions_rest",
      message: "\u0647\u0630\u0627 \u0627\u0644\u0641\u062D\u0635 \u0645\u062E\u0635\u0635 \u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u0642\u0637."
    });
    return;
  }
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    res.status(503).json({
      ok: false,
      errorCode: "api_key_missing",
      errorCategory: "auth",
      endpoint,
      method: "POST",
      protocol: "interactions_rest",
      message: "\u0645\u0641\u062A\u0627\u062D GEMINI_API_KEY \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0641\u064A \u0645\u062A\u063A\u064A\u0631\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645. \u0623\u0636\u0641 GEMINI_API_KEY \u0645\u0646 \u0644\u0648\u062D\u0629 Vercel (Settings \u2192 Environment Variables) \u062B\u0645 \u0623\u0639\u062F \u0627\u0644\u0646\u0634\u0631 (Redeploy)."
    });
    return;
  }
  const rawModel = typeof req.body?.model === "string" ? req.body.model : "gemini-helium";
  const model = normalizeModel(rawModel);
  const startedAt = Date.now();
  const timeoutMs = 25e3;
  let timer;
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const timeoutErr = new Error("Gemini connection test timed out");
        timeoutErr.name = "TimeoutError";
        reject(timeoutErr);
      }, timeoutMs);
    });
    const interaction = await Promise.race([
      createStreamWithRetry(
        ai,
        {
          model,
          input: "\u0631\u062F \u0628\u0643\u0644\u0645\u0629 \u0648\u0627\u062D\u062F\u0629 \u0641\u0642\u0637: \u0645\u062A\u0635\u0644",
          store: false,
          generation_config: { thinking_level: getThinkingLevelForModel(model) }
        },
        0
      ),
      timeoutPromise
    ]);
    const latencyMs = Date.now() - startedAt;
    const sample = extractInteractionText(interaction).slice(0, 80);
    if (!sample) {
      res.status(502).json({
        ok: false,
        model,
        latencyMs,
        errorCode: "empty_response",
        errorCategory: "connection",
        endpoint,
        method: "POST",
        protocol: "interactions_rest",
        message: "\u0627\u062A\u0635\u0644 \u0627\u0644\u062E\u0627\u062F\u0645 \u0628\u062E\u062F\u0645\u0629 Gemini Interactions API \u0648\u0644\u0643\u0646 \u0644\u0645 \u064A\u0631\u062C\u0639 \u0646\u0635\u0627\u064B."
      });
      return;
    }
    console.info("[Memo AI] /admin/test-connection ok", { model, latencyMs });
    res.json({
      ok: true,
      model,
      latencyMs,
      sample,
      endpoint,
      method: "POST",
      protocol: "interactions_rest",
      message: `\u0627\u062A\u0635\u0627\u0644 Gemini API (Interactions REST) \u0646\u0627\u062C\u062D \u0639\u0644\u0649 \u0646\u0645\u0648\u0630\u062C ${model} \u062E\u0644\u0627\u0644 ${(latencyMs / 1e3).toFixed(1)} \u062B\u0627\u0646\u064A\u0629.`
    });
  } catch (err) {
    const classified = classifyGeminiUpstreamError(err, model, apiKey);
    console.error("[Memo AI] /admin/test-connection error:", {
      status: classified.httpStatus,
      errorCode: classified.errorCode,
      errorCategory: classified.errorCategory,
      model,
      upstreamEndpoint: "https://generativelanguage.googleapis.com/v1beta/interactions",
      upstreamMessage: classified.sanitizedUpstreamMsg || "unknown"
    });
    res.status(classified.httpStatus).json({
      ok: false,
      model,
      latencyMs: Date.now() - startedAt,
      errorCode: classified.errorCode,
      errorCategory: classified.errorCategory,
      endpoint,
      method: "POST",
      protocol: "interactions_rest",
      message: classified.message
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
});
memoAiRouter.all("/admin/test-connection", (req, res) => {
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST, OPTIONS");
    res.status(204).end();
    return;
  }
  res.setHeader("Allow", "POST, OPTIONS");
  res.status(405).json({
    ok: false,
    error: "method_not_allowed",
    errorCode: "method_not_allowed",
    errorCategory: "method_not_allowed",
    endpoint: "/api/memo-ai/admin/test-connection",
    method: req.method,
    allowedMethods: ["POST", "OPTIONS"],
    protocol: "interactions_rest",
    message: `\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 ${req.method} \u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D \u0628\u0647\u0627 \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0633\u0627\u0631 (HTTP 405). \u0627\u0633\u062A\u062E\u062F\u0645 POST \u0645\u0639 \u0631\u0645\u0632 \u0645\u0635\u0627\u062F\u0642\u0629 \u0627\u0644\u0625\u062F\u0627\u0631\u0629.`
  });
});

// server/paymobRouter.ts
import { Router as Router2 } from "express";
import crypto from "node:crypto";
import { initializeApp as initializeApp2, getApps as getApps2 } from "firebase-admin/app";
import { getAuth as getAuth2 } from "firebase-admin/auth";
var ROOT_ADMIN_EMAIL2 = "ahmedahmedbn949@gmail.com";
if (!getApps2().length) {
  initializeApp2({ projectId: FIREBASE_PROJECT_ID });
}
var DEFAULT_PAID_PRICES = {
  pro: { nameAr: "\u0627\u0644\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629 (Pro)", priceEgp: 199 },
  premium: { nameAr: "\u0627\u0644\u0645\u062A\u0642\u062F\u0645\u0629 (Premium)", priceEgp: 499 }
};
var pendingOrders = /* @__PURE__ */ new Map();
var processedTxIds = /* @__PURE__ */ new Set();
var verifiedPayments = [];
function getPaymobConfigStatus() {
  const baseUrl = (process.env.PAYMOB_BASE_URL || "https://accept.paymob.com").replace(/\/+$/, "");
  const apiKey = (process.env.PAYMOB_API_KEY || "").trim();
  const hmacSecret = (process.env.PAYMOB_HMAC_SECRET || "").trim();
  const cardIntegrationId = (process.env.PAYMOB_INTEGRATION_ID_CARD || "").trim();
  const walletIntegrationId = (process.env.PAYMOB_INTEGRATION_ID_WALLET || "").trim();
  const iframeId = (process.env.PAYMOB_IFRAME_ID || "").trim();
  const missingEnvVars = [];
  if (!apiKey) missingEnvVars.push("PAYMOB_API_KEY");
  if (!hmacSecret) missingEnvVars.push("PAYMOB_HMAC_SECRET");
  if (!cardIntegrationId && !walletIntegrationId) {
    missingEnvVars.push("PAYMOB_INTEGRATION_ID_CARD (\u0623\u0648 PAYMOB_INTEGRATION_ID_WALLET)");
  }
  if (cardIntegrationId && !iframeId) missingEnvVars.push("PAYMOB_IFRAME_ID");
  const cardReady = Boolean(apiKey && hmacSecret && cardIntegrationId && iframeId);
  const walletReady = Boolean(apiKey && hmacSecret && walletIntegrationId);
  return {
    provider: "paymob",
    baseUrl,
    apiKey,
    hmacSecret,
    cardIntegrationId,
    walletIntegrationId,
    iframeId,
    cardReady,
    walletReady,
    configured: cardReady || walletReady,
    supportedMethods: [
      ...cardReady ? ["card"] : [],
      ...walletReady ? ["wallet"] : []
    ],
    missingEnvVars
  };
}
function fromFsValue2(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("mapValue" in v) {
    const out = {};
    for (const [k, fv] of Object.entries(v.mapValue?.fields || {})) {
      out[k] = fromFsValue2(fv);
    }
    return out;
  }
  return null;
}
async function fetchAuthoritativePlan(planId, idToken) {
  try {
    const res = await fetch(`${FIRESTORE_REST_BASE}/memo_ai_config/main`, {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (res.ok) {
      const json = await res.json();
      const rawPlans = fromFsValue2(json?.fields?.plans);
      const p = rawPlans?.[planId];
      if (p && typeof p === "object") {
        return {
          nameAr: typeof p.nameAr === "string" && p.nameAr.trim() ? p.nameAr.trim() : DEFAULT_PAID_PRICES[planId].nameAr,
          priceEgp: typeof p.priceEgp === "number" && p.priceEgp > 0 ? p.priceEgp : DEFAULT_PAID_PRICES[planId].priceEgp,
          isEnabled: typeof p.isEnabled === "boolean" ? p.isEnabled : true
        };
      }
    }
  } catch {
  }
  return { ...DEFAULT_PAID_PRICES[planId], isEnabled: true };
}
async function verifyCaller(req, res) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "auth_required", message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648\u0644\u0627\u064B." });
    return null;
  }
  const idToken = header.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({ error: "auth_required", message: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F." });
    return null;
  }
  try {
    const decoded = await getAuth2().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: "email_unverified", message: "\u064A\u0631\u062C\u0649 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0623\u0648\u0644\u0627\u064B." });
      return null;
    }
    return {
      uid: decoded.uid,
      email: decoded.email || "",
      name: typeof decoded.name === "string" ? decoded.name : "\u0639\u0645\u064A\u0644 MemoStore",
      idToken
    };
  } catch {
    res.status(401).json({ error: "invalid_token", message: "\u0627\u0646\u062A\u0647\u062A \u062C\u0644\u0633\u0629 \u0627\u0644\u062F\u062E\u0648\u0644. \u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0645\u062C\u062F\u062F\u0627\u064B." });
    return null;
  }
}
function verifyPaymobHmac(obj, receivedHmac, secret) {
  if (!receivedHmac || !secret || typeof obj !== "object") return false;
  const canonical = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order?.id ?? "",
    obj.owner,
    obj.pending,
    obj.source_data?.pan ?? "",
    obj.source_data?.sub_type ?? "",
    obj.source_data?.type ?? "",
    obj.success
  ].map((v) => v === void 0 || v === null ? "" : String(v)).join("");
  const expectedHex = crypto.createHmac("sha512", secret).update(canonical).digest("hex");
  try {
    const a = Buffer.from(expectedHex, "hex");
    const b = Buffer.from(receivedHmac.trim().toLowerCase(), "hex");
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
function validatePaymobBaseUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const allowedHosts = ["accept.paymob.com", "egypt.paymob.com"];
    if (parsed.protocol === "https:" && allowedHosts.includes(parsed.hostname)) {
      return `${parsed.protocol}//${parsed.hostname}`;
    }
  } catch {
  }
  return "https://accept.paymob.com";
}
var paymobRouter = Router2();
paymobRouter.get("/status", async (req, res) => {
  const caller = await verifyCaller(req, res);
  if (!caller) return;
  const cfg = getPaymobConfigStatus();
  res.json({
    provider: "paymob",
    providerLabelAr: "Paymob (\u0645\u0635\u0631 \u2014 \u0628\u0637\u0627\u0642\u0627\u062A \u0628\u0646\u0643\u064A\u0629 / \u0645\u064A\u0632\u0629 / \u0645\u062D\u0627\u0641\u0638 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629)",
    configured: cfg.configured,
    cardReady: cfg.cardReady,
    walletReady: cfg.walletReady,
    supportedMethods: cfg.supportedMethods,
    missingEnvVars: cfg.missingEnvVars,
    autoFirestoreActivationReady: false,
    noteAr: cfg.configured ? "\u0628\u0648\u0627\u0628\u0629 Paymob \u0645\u062A\u0635\u0644\u0629. \u0628\u0639\u062F \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062F\u0641\u0639 \u0648\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u062A\u0648\u0642\u064A\u0639 Webhook\u060C \u064A\u062A\u0637\u0644\u0628 \u0627\u0644\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0627\u0644\u0645\u0628\u0627\u0634\u0631 \u0641\u064A Firestore \u0635\u0644\u0627\u062D\u064A\u0629 Firebase Admin SDK \u0639\u0644\u0649 \u0645\u0634\u0631\u0648\u0639 \u0645\u0645\u0644\u0648\u0643 \u0644\u0643\u061B \u0648\u062D\u062A\u0649 \u0630\u0644\u0643 \u0627\u0644\u062D\u064A\u0646 \u062A\u0638\u0647\u0631 \u0627\u0644\u0645\u0639\u0627\u0645\u0644\u0629 \u0627\u0644\u0645\u0624\u0643\u062F\u0629 \u0644\u0644\u0625\u062F\u0627\u0631\u0629 \u0644\u0644\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0641\u0648\u0631\u064A." : "\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u062C\u0627\u0647\u0632\u0629 \u0628\u0631\u0645\u062C\u064A\u0627\u064B (Paymob Accept API + \u062A\u062D\u0642\u0642 HMAC-SHA512 + \u0645\u0646\u0639 \u0627\u0644\u062A\u0643\u0631\u0627\u0631)\u060C \u0648\u062A\u0646\u062A\u0638\u0631 \u0625\u0636\u0627\u0641\u0629 \u0645\u0641\u0627\u062A\u064A\u062D Paymob \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u0641\u064A Settings > Secrets. \u0644\u0627 \u064A\u062A\u0645 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0623\u064A \u0645\u0641\u0627\u062A\u064A\u062D \u062A\u062C\u0631\u064A\u0628\u064A\u0629 \u0623\u0648 \u0639\u0645\u0644\u064A\u0627\u062A \u062F\u0641\u0639 \u0648\u0647\u0645\u064A\u0629."
  });
});
paymobRouter.post("/checkout", async (req, res) => {
  const caller = await verifyCaller(req, res);
  if (!caller) return;
  const body = req.body || {};
  const planId = body.planId;
  const paymentMethod = body.paymentMethod;
  const walletPhone = typeof body.walletPhone === "string" ? body.walletPhone.replace(/\s+/g, "") : "";
  if (planId !== "pro" && planId !== "premium") {
    res.status(400).json({ error: "invalid_plan", message: "\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0628\u0627\u0642\u0629 \u0645\u062F\u0641\u0648\u0639\u0629 \u0635\u0627\u0644\u062D\u0629 (Pro \u0623\u0648 Premium)." });
    return;
  }
  if (paymentMethod !== "card" && paymentMethod !== "wallet") {
    res.status(400).json({ error: "invalid_method", message: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062F\u0641\u0639 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u0629. \u0627\u062E\u062A\u0631 \u0628\u0637\u0627\u0642\u0629 \u0628\u0646\u0643\u064A\u0629 \u0623\u0648 \u0645\u062D\u0641\u0638\u0629 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629." });
    return;
  }
  if (paymentMethod === "wallet" && !/^01[0125]\d{8}$/.test(walletPhone)) {
    res.status(400).json({
      error: "invalid_wallet_phone",
      message: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0631\u0642\u0645 \u0645\u062D\u0641\u0638\u0629 \u0645\u0635\u0631\u064A\u0629 \u0635\u062D\u064A\u062D \u0645\u0643\u0648\u0646 \u0645\u0646 11 \u0631\u0642\u0645\u0627\u064B (\u064A\u0628\u062F\u0623 \u0628\u0640 010 \u0623\u0648 011 \u0623\u0648 012 \u0623\u0648 015)."
    });
    return;
  }
  const cfg = getPaymobConfigStatus();
  if (!cfg.configured) {
    res.status(503).json({
      error: "payment_gateway_not_configured",
      message: "\u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u063A\u064A\u0631 \u0645\u0641\u0639\u0651\u0644 \u0628\u0639\u062F \u0644\u0623\u0646 \u0628\u064A\u0627\u0646\u0627\u062A Paymob \u0627\u0644\u062D\u0642\u064A\u0642\u064A\u0629 \u063A\u064A\u0631 \u0645\u0636\u0627\u0641\u0629 \u0641\u064A Settings > Secrets. \u064A\u0645\u0643\u0646\u0643 \u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0644\u0644\u062A\u0631\u0642\u064A\u0629 \u0627\u0644\u064A\u062F\u0648\u064A\u0629 \u062D\u0627\u0644\u064A\u0627\u064B.",
      missingEnvVars: cfg.missingEnvVars
    });
    return;
  }
  if (paymentMethod === "card" && !cfg.cardReady) {
    res.status(503).json({
      error: "card_method_not_configured",
      message: "\u0627\u0644\u062F\u0641\u0639 \u0628\u0627\u0644\u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u0628\u0646\u0643\u064A\u0629 \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644 \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645 (\u062A\u062D\u0642\u0642 \u0645\u0646 PAYMOB_INTEGRATION_ID_CARD \u0648PAYMOB_IFRAME_ID)."
    });
    return;
  }
  if (paymentMethod === "wallet" && !cfg.walletReady) {
    res.status(503).json({
      error: "wallet_method_not_configured",
      message: "\u0627\u0644\u062F\u0641\u0639 \u0628\u0627\u0644\u0645\u062D\u0641\u0638\u0629 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629 \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644 \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645 (\u062A\u062D\u0642\u0642 \u0645\u0646 PAYMOB_INTEGRATION_ID_WALLET)."
    });
    return;
  }
  const plan = await fetchAuthoritativePlan(planId, caller.idToken);
  if (!plan.isEnabled || plan.priceEgp <= 0) {
    res.status(400).json({ error: "plan_unavailable", message: "\u0647\u0630\u0647 \u0627\u0644\u0628\u0627\u0642\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u062D\u0627\u0644\u064A\u0627\u064B." });
    return;
  }
  const amountCents = Math.round(plan.priceEgp * 100);
  const randSuffix = crypto.randomBytes(4).toString("hex");
  const merchantOrderId = `memai_${planId}_${caller.uid.slice(0, 8)}_${Date.now()}_${randSuffix}`;
  const baseUrl = validatePaymobBaseUrl(cfg.baseUrl);
  try {
    const authRes = await fetch(`${baseUrl}/api/auth/tokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: cfg.apiKey })
    });
    const authData = await authRes.json().catch(() => ({}));
    if (!authRes.ok || typeof authData?.token !== "string") {
      console.error("[Paymob] auth failed:", authRes.status);
      res.status(502).json({ error: "paymob_auth_failed", message: "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u062F\u0641\u0639 Paymob. \u0631\u0627\u062C\u0639 \u0635\u0644\u0627\u062D\u064A\u0629 PAYMOB_API_KEY." });
      return;
    }
    const orderRes = await fetch(`${baseUrl}/api/ecommerce/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auth_token: authData.token,
        delivery_needed: false,
        amount_cents: amountCents,
        currency: "EGP",
        merchant_order_id: merchantOrderId,
        items: [
          {
            name: `Memo AI - ${plan.nameAr}`,
            amount_cents: amountCents,
            description: `\u0627\u0634\u062A\u0631\u0627\u0643 \u0634\u0647\u0631\u064A \u0641\u064A ${plan.nameAr} \u062F\u0627\u062E\u0644 MemoStore Affiliate`,
            quantity: 1
          }
        ]
      })
    });
    const orderData = await orderRes.json().catch(() => ({}));
    if (!orderRes.ok || typeof orderData?.id !== "number") {
      console.error("[Paymob] order registration failed:", orderRes.status);
      res.status(502).json({ error: "paymob_order_failed", message: "\u062A\u0639\u0630\u0631 \u0625\u0646\u0634\u0627\u0621 \u0637\u0644\u0628 \u0627\u0644\u062F\u0641\u0639 \u0644\u062F\u0649 Paymob. \u062D\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649." });
      return;
    }
    const integrationId = Number(paymentMethod === "card" ? cfg.cardIntegrationId : cfg.walletIntegrationId);
    const nameParts = caller.name.trim().split(/\s+/);
    const firstName = nameParts[0] || "MemoStore";
    const lastName = nameParts.slice(1).join(" ") || "Partner";
    const pkRes = await fetch(`${baseUrl}/api/acceptance/payment_keys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auth_token: authData.token,
        amount_cents: amountCents,
        expiration: 1800,
        order_id: orderData.id,
        currency: "EGP",
        integration_id: integrationId,
        billing_data: {
          first_name: firstName,
          last_name: lastName,
          email: caller.email || "partner@memostore.local",
          phone_number: walletPhone || "NA",
          apartment: "NA",
          floor: "NA",
          street: "NA",
          building: "NA",
          shipping_method: "NA",
          postal_code: "NA",
          city: "Cairo",
          country: "EG",
          state: "Cairo"
        }
      })
    });
    const pkData = await pkRes.json().catch(() => ({}));
    if (!pkRes.ok || typeof pkData?.token !== "string") {
      console.error("[Paymob] payment key failed:", pkRes.status);
      res.status(502).json({ error: "paymob_payment_key_failed", message: "\u062A\u0639\u0630\u0631 \u062A\u062C\u0647\u064A\u0632 \u0631\u0627\u0628\u0637 \u0627\u0644\u062F\u0641\u0639 \u0644\u062F\u0649 Paymob." });
      return;
    }
    pendingOrders.set(merchantOrderId, {
      merchantOrderId,
      paymobOrderId: orderData.id,
      userUid: caller.uid,
      userEmail: caller.email,
      userName: caller.name,
      planId,
      paymentMethod,
      expectedAmountCents: amountCents,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (paymentMethod === "wallet") {
      const payRes = await fetch(`${baseUrl}/api/acceptance/payments/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: { identifier: walletPhone, subtype: "WALLET" },
          payment_token: pkData.token
        })
      });
      const payData = await payRes.json().catch(() => ({}));
      if (!payRes.ok) {
        console.error("[Paymob] wallet pay failed:", payRes.status);
        res.status(502).json({ error: "paymob_wallet_failed", message: "\u062A\u0639\u0630\u0631 \u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0627\u0644\u062F\u0641\u0639 \u0644\u0644\u0645\u062D\u0641\u0638\u0629 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629. \u062A\u0623\u0643\u062F \u0645\u0646 \u0627\u0644\u0631\u0642\u0645 \u0648\u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u0627\u064B." });
        return;
      }
      res.json({
        merchantOrderId,
        planId,
        amountEgp: plan.priceEgp,
        paymentMethod: "wallet",
        redirectUrl: payData.redirect_url || payData.iframe_redirection_url || null,
        message: "\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0627\u0644\u062F\u0641\u0639 \u0644\u0644\u0645\u062D\u0641\u0638\u0629 \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u0629. \u0623\u0643\u0651\u062F \u0627\u0644\u0639\u0645\u0644\u064A\u0629 \u0645\u0646 \u0647\u0627\u062A\u0641\u0643\u060C \u0648\u0633\u064A\u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0625\u0634\u0639\u0627\u0631 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B."
      });
      return;
    }
    const checkoutUrl = `${baseUrl}/api/acceptance/iframes/${encodeURIComponent(cfg.iframeId)}?payment_token=${encodeURIComponent(pkData.token)}`;
    res.json({
      merchantOrderId,
      planId,
      amountEgp: plan.priceEgp,
      paymentMethod: "card",
      checkoutUrl,
      message: "\u062A\u0645 \u062A\u062C\u0647\u064A\u0632 \u0635\u0641\u062D\u0629 \u0627\u0644\u062F\u0641\u0639 \u0627\u0644\u0622\u0645\u0646\u0629 \u0639\u0628\u0631 Paymob."
    });
  } catch (err) {
    console.error("[Paymob] checkout error:", {
      name: err?.name || "Error",
      message: String(err?.message || "unknown").replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").slice(0, 200)
    });
    res.status(500).json({ error: "payment_error", message: "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u062A\u062C\u0647\u064A\u0632 \u0639\u0645\u0644\u064A\u0629 \u0627\u0644\u062F\u0641\u0639." });
  }
});
paymobRouter.post("/webhook", (req, res) => {
  const cfg = getPaymobConfigStatus();
  if (!cfg.hmacSecret) {
    res.status(503).json({ error: "hmac_not_configured", message: "PAYMOB_HMAC_SECRET is not configured." });
    return;
  }
  const receivedHmac = typeof req.query.hmac === "string" ? req.query.hmac : "";
  const obj = req.body?.obj;
  if (!obj || typeof obj !== "object") {
    res.status(400).json({ error: "invalid_payload", message: "Missing transaction payload." });
    return;
  }
  if (!verifyPaymobHmac(obj, receivedHmac, cfg.hmacSecret)) {
    console.warn("[Paymob] Rejected webhook with invalid HMAC signature");
    res.status(401).json({ error: "invalid_hmac", message: "Invalid webhook signature." });
    return;
  }
  const txId = String(obj.id || "");
  if (!txId) {
    res.status(400).json({ error: "missing_tx_id", message: "Missing transaction ID." });
    return;
  }
  if (processedTxIds.has(txId)) {
    res.status(200).json({ ok: true, duplicate: true });
    return;
  }
  const isPaid = obj.success === true && obj.pending === false && obj.error_occured === false && String(obj.currency || "").toUpperCase() === "EGP";
  if (!isPaid) {
    processedTxIds.add(txId);
    res.status(200).json({ ok: true, processed: false, reason: "not_paid" });
    return;
  }
  const merchantOrderId = String(obj.order?.merchant_order_id || "");
  const pending = pendingOrders.get(merchantOrderId);
  if (!pending) {
    processedTxIds.add(txId);
    console.warn("[Paymob] Verified HMAC for unknown merchantOrderId:", merchantOrderId);
    res.status(200).json({ ok: true, processed: false, reason: "unknown_order" });
    return;
  }
  const paidAmountCents = Number(obj.amount_cents || 0);
  if (paidAmountCents !== pending.expectedAmountCents) {
    console.warn("[Paymob] Amount mismatch:", { paidAmountCents, expected: pending.expectedAmountCents });
    res.status(400).json({ error: "amount_mismatch", message: "Paid amount does not match expected plan amount." });
    return;
  }
  processedTxIds.add(txId);
  pendingOrders.delete(merchantOrderId);
  verifiedPayments.unshift({
    txId,
    merchantOrderId,
    paymobOrderId: String(obj.order?.id || ""),
    userUid: pending.userUid,
    userEmail: pending.userEmail,
    userName: pending.userName,
    planId: pending.planId,
    amountEgp: Math.round(paidAmountCents) / 100,
    currency: "EGP",
    paymentMethodType: String(obj.source_data?.type || pending.paymentMethod),
    status: "verified_pending_sync",
    verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  res.status(200).json({
    ok: true,
    verified: true,
    txId,
    merchantOrderId,
    planId: pending.planId,
    autoFirestoreActivated: false
  });
});
paymobRouter.get("/admin/transactions", async (req, res) => {
  const caller = await verifyCaller(req, res);
  if (!caller) return;
  if (caller.email.toLowerCase() !== ROOT_ADMIN_EMAIL2.toLowerCase()) {
    res.status(403).json({ error: "admin_only", message: "\u0647\u0630\u0627 \u0627\u0644\u0642\u0633\u0645 \u0645\u062E\u0635\u0635 \u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u0642\u0637." });
    return;
  }
  const cfg = getPaymobConfigStatus();
  res.json({
    configured: cfg.configured,
    cardReady: cfg.cardReady,
    walletReady: cfg.walletReady,
    missingEnvVars: cfg.missingEnvVars,
    pendingOrdersCount: pendingOrders.size,
    verifiedPayments: verifiedPayments.slice(0, 50)
  });
});

// server/suppliers/suppliersRouter.ts
import { Router as Router3 } from "express";
import { initializeApp as initializeApp3, getApps as getApps3 } from "firebase-admin/app";
import { getAuth as getAuth3 } from "firebase-admin/auth";

// server/suppliers/security.ts
var ALLOWED_SUPPLIER_ENV_REGEX = /^SUPPLIER_[A-Z0-9_]{2,55}$/;
function isAllowedSupplierEnvName(name) {
  return typeof name === "string" && ALLOWED_SUPPLIER_ENV_REGEX.test(name.trim());
}
function isPrivateOrBlockedHost(hostname) {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h === "localhost.localdomain" || h === "::1" || h === "0.0.0.0") return true;
  if (h.endsWith(".local") || h.endsWith(".internal")) return true;
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  if (h.includes(":")) {
    if (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80") || h.startsWith("::ffff:")) {
      return true;
    }
  }
  return false;
}
function buildSafeSupplierUrl(baseUrlRaw, endpointRaw) {
  const baseStr = (baseUrlRaw || "").trim();
  if (!baseStr) {
    throw new Error("\u0644\u0645 \u064A\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0631\u0627\u0628\u0637 API \u0627\u0644\u0623\u0633\u0627\u0633\u064A (API Base URL) \u0644\u0644\u0645\u0648\u0631\u062F.");
  }
  let baseUrl;
  try {
    baseUrl = new URL(baseStr);
  } catch {
    throw new Error("\u0631\u0627\u0628\u0637 API \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u063A\u064A\u0631 \u0635\u0627\u0644\u062D. \u064A\u062C\u0628 \u0623\u0646 \u064A\u0628\u062F\u0623 \u0628\u0640 https://");
  }
  if (baseUrl.protocol !== "https:") {
    throw new Error("\u0644\u0623\u0633\u0628\u0627\u0628 \u0623\u0645\u0646\u064A\u0629\u060C \u064A\u064F\u0633\u0645\u062D \u0641\u0642\u0637 \u0628\u0631\u0648\u0627\u0628\u0637 HTTPS \u0644\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0648\u0627\u062F\u0645 \u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646.");
  }
  if (isPrivateOrBlockedHost(baseUrl.hostname)) {
    throw new Error("\u0627\u0644\u0646\u0637\u0627\u0642 \u0627\u0644\u0645\u062D\u062F\u062F \u063A\u064A\u0631 \u0645\u0633\u0645\u0648\u062D \u0628\u0647 \u0644\u0623\u0633\u0628\u0627\u0628 \u0623\u0645\u0646\u064A\u0629 (\u0634\u0628\u0643\u0629 \u062F\u0627\u062E\u0644\u064A\u0629 \u0623\u0648 \u0639\u0646\u0648\u0627\u0646 \u0645\u062D\u0644\u064A).");
  }
  const endpointStr = (endpointRaw || "").trim();
  if (!endpointStr) return baseUrl;
  if (/^https?:\/\//i.test(endpointStr)) {
    throw new Error("\u0645\u0633\u0627\u0631 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A (Endpoint) \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646 \u0645\u0633\u0627\u0631\u0627\u064B \u0646\u0633\u0628\u064A\u0627\u064B \u0645\u062B\u0644 /products \u0648\u0644\u064A\u0633 \u0631\u0627\u0628\u0637\u0627\u064B \u0643\u0627\u0645\u0644\u0627\u064B.");
  }
  const normalizedBase = baseUrl.toString().replace(/\/+$/, "");
  const normalizedPath = endpointStr.startsWith("/") ? endpointStr : `/${endpointStr}`;
  const fullUrl = new URL(`${normalizedBase}${normalizedPath}`);
  if (fullUrl.hostname !== baseUrl.hostname || fullUrl.protocol !== "https:") {
    throw new Error("\u0645\u0633\u0627\u0631 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u064A\u062D\u0627\u0648\u0644 \u0627\u0644\u062E\u0631\u0648\u062C \u0639\u0646 \u0627\u0644\u0646\u0637\u0627\u0642 \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0644\u0644\u0645\u0648\u0631\u062F.");
  }
  return fullUrl;
}
function sanitizeSupplierError(raw, secrets) {
  let msg = String(raw || "").replace(/\s+/g, " ");
  for (const s of secrets) {
    if (s && s.length >= 4) {
      msg = msg.replaceAll(s, "[REDACTED]");
    }
  }
  return msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]").slice(0, 260);
}
function sanitizeHeaderName(raw, fallback) {
  const clean = (raw || "").trim();
  if (/^[A-Za-z0-9-]{2,64}$/.test(clean)) return clean;
  return fallback;
}
function resolveSupplierCredentials(config, transient) {
  const envKeyName = config.secretEnvKeyName?.trim() || "";
  const envSecretName = config.secretEnvSecretName?.trim() || "";
  const envApiKey = isAllowedSupplierEnvName(envKeyName) ? (process.env[envKeyName] || "").trim() : "";
  const envApiSecret = isAllowedSupplierEnvName(envSecretName) ? (process.env[envSecretName] || "").trim() : "";
  if (envApiKey || envApiSecret) {
    return {
      apiKey: envApiKey || void 0,
      apiSecret: envApiSecret || void 0,
      source: "env"
    };
  }
  const transKey = typeof transient?.apiKey === "string" ? transient.apiKey.trim() : "";
  const transSecret = typeof transient?.apiSecret === "string" ? transient.apiSecret.trim() : "";
  if (transKey || transSecret) {
    return {
      apiKey: transKey || void 0,
      apiSecret: transSecret || void 0,
      source: "transient"
    };
  }
  return { source: "none" };
}
function buildAuthHeaders(config, creds) {
  const headers = {
    Accept: "application/json",
    "User-Agent": "MemoStore-Affiliate-SupplierAdapter/1.0"
  };
  if (config.authType === "none") {
    return { headers };
  }
  if (config.authType === "bearer_token") {
    if (!creds.apiKey) {
      return {
        headers,
        missingAuthError: "\u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0648\u0635\u0648\u0644 (Bearer Token) \u063A\u064A\u0631 \u0645\u0636\u0628\u0648\u0637 \u0641\u064A \u0645\u062A\u063A\u064A\u0631\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645."
      };
    }
    headers.Authorization = `Bearer ${creds.apiKey}`;
    return { headers };
  }
  if (config.authType === "api_key_header") {
    if (!creds.apiKey) {
      return {
        headers,
        missingAuthError: "\u0645\u0641\u062A\u0627\u062D API Key \u063A\u064A\u0631 \u0645\u0636\u0628\u0648\u0637 \u0641\u064A \u0645\u062A\u063A\u064A\u0631\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645."
      };
    }
    const keyHeader = sanitizeHeaderName(config.apiKeyHeaderName, "X-API-Key");
    headers[keyHeader] = creds.apiKey;
    return { headers };
  }
  if (config.authType === "api_key_and_secret") {
    if (!creds.apiKey || !creds.apiSecret) {
      return {
        headers,
        missingAuthError: "\u064A\u0644\u0632\u0645 \u062A\u0648\u0641\u0631 \u0643\u0644 \u0645\u0646 API Key \u0648 API Secret \u0641\u064A \u0645\u062A\u063A\u064A\u0631\u0627\u062A \u0627\u0644\u0628\u064A\u0626\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645."
      };
    }
    const keyHeader = sanitizeHeaderName(config.apiKeyHeaderName, "X-API-Key");
    const secretHeader = sanitizeHeaderName(config.apiSecretHeaderName, "X-API-Secret");
    headers[keyHeader] = creds.apiKey;
    headers[secretHeader] = creds.apiSecret;
    return { headers };
  }
  return { headers };
}
function extractProductArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  const obj = payload;
  const candidates = [
    obj.products,
    obj.data,
    obj.items,
    obj.results,
    obj.data?.products,
    obj.data?.items
  ];
  for (const c of candidates) {
    if (Array.isArray(c)) return c;
  }
  return [];
}
function normalizeGenericImageUrl(raw) {
  if (typeof raw !== "string") return void 0;
  const clean = raw.trim();
  if (/^https:\/\//i.test(clean) && clean.length <= 500) {
    return clean;
  }
  return void 0;
}

// server/suppliers/adapters/genericRestAdapter.ts
function toNum(v, fallback = 0) {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : fallback;
}
function normalizeGenericItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const externalId = String(raw.id ?? raw.externalId ?? raw.sku ?? raw.code ?? "").trim();
  const title = String(raw.nameAr ?? raw.name ?? raw.title ?? raw.productName ?? "").trim();
  if (!externalId || title.length < 2) return null;
  const basePrice = Math.max(0, toNum(raw.basePrice ?? raw.costPrice ?? raw.wholesalePrice ?? raw.price, 0));
  const rawSale = toNum(raw.salePrice ?? raw.retailPrice ?? raw.price, 0);
  const rawCommission = toNum(raw.commission ?? raw.profit ?? raw.suggestedCommission, -1);
  const stock = Math.max(0, Math.floor(toNum(raw.stock ?? raw.quantity ?? raw.inventory, 0)));
  const imageCandidate = raw.imageUrl ?? raw.image ?? raw.thumbnail ?? (Array.isArray(raw.images) ? raw.images[0] : void 0);
  return {
    externalProductId: externalId.slice(0, 120),
    nameAr: title.slice(0, 140),
    descriptionAr: String(raw.descriptionAr ?? raw.description ?? title).trim().slice(0, 4e3) || title,
    category: String(raw.category ?? raw.categoryName ?? "\u0645\u0646\u062A\u062C\u0627\u062A \u0623\u062E\u0631\u0649").trim().slice(0, 80) || "\u0645\u0646\u062A\u062C\u0627\u062A \u0623\u062E\u0631\u0649",
    basePrice,
    suggestedSalePrice: rawSale > 0 ? rawSale : void 0,
    suggestedCommission: rawCommission >= 0 ? rawCommission : void 0,
    stock,
    imageUrl: normalizeGenericImageUrl(imageCandidate),
    sku: typeof raw.sku === "string" ? raw.sku.trim().slice(0, 80) : void 0
  };
}
async function performFetch(config, transient) {
  let targetUrl;
  try {
    targetUrl = buildSafeSupplierUrl(config.apiBaseUrl, config.productsEndpoint || "/products");
  } catch (err) {
    return {
      ok: false,
      latencyMs: 0,
      missingConfig: true,
      errorMessage: err?.message || "\u0631\u0627\u0628\u0637 API \u0627\u0644\u0645\u0648\u0631\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D."
    };
  }
  const creds = resolveSupplierCredentials(config, transient);
  const { headers, missingAuthError } = buildAuthHeaders(config, creds);
  if (missingAuthError) {
    return {
      ok: false,
      latencyMs: 0,
      missingConfig: true,
      errorMessage: missingAuthError
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15e3);
  const startedAt = Date.now();
  try {
    const res = await fetch(targetUrl.toString(), {
      method: "GET",
      headers,
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawText = await res.text().catch(() => "");
    if (!res.ok) {
      let msg = `\u0631\u0641\u0636 \u062E\u0627\u062F\u0645 \u0627\u0644\u0645\u0648\u0631\u062F \u0627\u0644\u0637\u0644\u0628 (HTTP ${res.status}).`;
      if (res.status === 401 || res.status === 403) {
        msg = `\u0641\u0634\u0644\u062A \u0627\u0644\u0645\u0635\u0627\u062F\u0642\u0629 \u0644\u062F\u0649 \u0627\u0644\u0645\u0648\u0631\u062F (HTTP ${res.status}). \u062A\u062D\u0642\u0642 \u0645\u0646 API Key / Secret \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645.`;
      } else if (res.status === 404) {
        msg = `\u0645\u0633\u0627\u0631 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0644\u062F\u0649 \u0627\u0644\u0645\u0648\u0631\u062F (HTTP 404). \u0631\u0627\u062C\u0639 Endpoint.`;
      } else if (res.status === 429) {
        msg = "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u062D\u062F \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0644\u062F\u0649 \u0627\u0644\u0645\u0648\u0631\u062F (HTTP 429). \u062D\u0627\u0648\u0644 \u0628\u0639\u062F \u0642\u0644\u064A\u0644.";
      }
      return { ok: false, httpStatus: res.status, latencyMs, errorMessage: msg };
    }
    try {
      const json = JSON.parse(rawText);
      return { ok: true, httpStatus: res.status, latencyMs, data: json };
    } catch {
      return {
        ok: false,
        httpStatus: res.status,
        latencyMs,
        errorMessage: "\u0623\u0639\u0627\u062F \u062E\u0627\u062F\u0645 \u0627\u0644\u0645\u0648\u0631\u062F \u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u063A\u064A\u0631 \u0628\u0635\u064A\u063A\u0629 JSON \u0635\u0627\u0644\u062D\u0629."
      };
    }
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isAbort = err?.name === "AbortError";
    return {
      ok: false,
      latencyMs,
      errorMessage: isAbort ? "\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0627\u062F\u0645 \u0627\u0644\u0645\u0648\u0631\u062F (15 \u062B\u0627\u0646\u064A\u0629)." : sanitizeSupplierError(err?.message || "\u062A\u0639\u0630\u0631 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 \u062E\u0627\u062F\u0645 \u0627\u0644\u0645\u0648\u0631\u062F.", [creds.apiKey, creds.apiSecret])
    };
  } finally {
    clearTimeout(timer);
  }
}
var genericRestAdapter = {
  key: "generic_rest",
  labelAr: "REST API \u0642\u064A\u0627\u0633\u064A (HTTPS JSON)",
  descriptionAr: "\u0645\u0647\u0627\u064A\u0626 \u0639\u0627\u0645 \u0644\u0631\u0628\u0637 \u0623\u064A \u0645\u0648\u0631\u062F \u064A\u0648\u0641\u0651\u0631 \u0648\u0627\u062C\u0647\u0629 HTTPS REST \u062A\u064F\u0631\u062C\u0639 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0628\u0635\u064A\u063A\u0629 JSON.",
  defaultAuthType: "api_key_header",
  defaultApiKeyHeaderName: "X-API-Key",
  defaultApiSecretHeaderName: "X-API-Secret",
  defaultProductsEndpoint: "/products",
  recommendedEnvKeyName: "SUPPLIER_CUSTOM_API_KEY",
  recommendedEnvSecretName: "SUPPLIER_CUSTOM_API_SECRET",
  supportsLiveApi: true,
  async testConnection(config, transient) {
    const res = await performFetch(config, transient);
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (!res.ok) {
      return {
        ok: false,
        status: res.missingConfig ? "not_configured" : "failed",
        adapterKey: "generic_rest",
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || "\u0641\u0634\u0644 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0645\u0648\u0631\u062F."
      };
    }
    const items = extractProductArray(res.data);
    return {
      ok: true,
      status: "connected",
      adapterKey: "generic_rest",
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      sampleCount: items.length,
      message: `\u062A\u0645 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0646\u062C\u0627\u062D \u0628\u062E\u0627\u062F\u0645 \u0627\u0644\u0645\u0648\u0631\u062F (HTTP ${res.httpStatus}) \u062E\u0644\u0627\u0644 ${res.latencyMs}ms \u2014 \u062A\u0645 \u0631\u0635\u062F ${items.length} \u0645\u0646\u062A\u062C.`
    };
  },
  async fetchProducts(config, transient) {
    const res = await performFetch(config, transient);
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (!res.ok) {
      return {
        ok: false,
        adapterKey: "generic_rest",
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0645\u0646\u062A\u062C\u0627\u062A \u0627\u0644\u0645\u0648\u0631\u062F.",
        products: []
      };
    }
    const rawItems = extractProductArray(res.data);
    const normalized = rawItems.map(normalizeGenericItem).filter((p) => Boolean(p)).slice(0, 200);
    return {
      ok: true,
      adapterKey: "generic_rest",
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      message: normalized.length > 0 ? `\u062A\u0645 \u062C\u0644\u0628 ${normalized.length} \u0645\u0646\u062A\u062C \u062D\u0642\u064A\u0642\u064A \u0645\u0646 \u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0645\u0648\u0631\u062F \u062C\u0627\u0647\u0632 \u0644\u0644\u0645\u0639\u0627\u064A\u0646\u0629.` : "\u0646\u062C\u062D \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0648\u0644\u0643\u0646 \u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0645\u0646\u062A\u062C\u0627\u062A \u0645\u0637\u0627\u0628\u0642\u0629 \u0641\u064A \u0627\u0633\u062A\u062C\u0627\u0628\u0629 JSON.",
      products: normalized
    };
  }
};

// server/suppliers/adapters/manualAdapter.ts
var manualAdapter = {
  key: "manual",
  labelAr: "\u0643\u062A\u0627\u0644\u0648\u062C \u064A\u062F\u0648\u064A / \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0645\u0644\u0641 JSON",
  descriptionAr: "\u0645\u0646\u0627\u0633\u0628 \u0644\u0644\u0645\u0648\u0631\u062F\u064A\u0646 \u0628\u062F\u0648\u0646 API \u0645\u0628\u0627\u0634\u0631. \u064A\u062A\u0645 \u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u064A\u062F\u0648\u064A\u0627\u064B \u0639\u0628\u0631 \u0645\u0639\u0627\u064A\u0646\u0629 JSON \u0648\u0645\u0631\u0627\u062C\u0639\u062A\u0647\u0627 \u0642\u0628\u0644 \u0627\u0644\u0646\u0634\u0631.",
  defaultAuthType: "none",
  defaultApiKeyHeaderName: "",
  defaultApiSecretHeaderName: "",
  defaultProductsEndpoint: "",
  recommendedEnvKeyName: "",
  recommendedEnvSecretName: "",
  supportsLiveApi: false,
  async testConnection(_config, _transient) {
    return {
      ok: false,
      status: "untested",
      adapterKey: "manual",
      checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: "\u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0631\u062F \u0645\u0636\u0628\u0648\u0637 \u0641\u064A \u0648\u0636\u0639 \u0627\u0644\u0643\u062A\u0627\u0644\u0648\u062C \u0627\u0644\u064A\u062F\u0648\u064A \u0648\u0644\u0627 \u064A\u0633\u062A\u062E\u062F\u0645 \u0627\u062A\u0635\u0627\u0644 API \u062D\u064A."
    };
  },
  async fetchProducts(_config, _transient) {
    return {
      ok: false,
      adapterKey: "manual",
      checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: "\u0627\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0639\u0628\u0631 API \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u0644\u0644\u0648\u0636\u0639 \u0627\u0644\u064A\u062F\u0648\u064A. \u0627\u0633\u062A\u062E\u062F\u0645 \u062E\u064A\u0627\u0631 \u0645\u0639\u0627\u064A\u0646\u0629 JSON \u062F\u0627\u062E\u0644 \u0635\u0641\u062D\u0629 \u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u0645\u0648\u0631\u062F.",
      products: []
    };
  }
};

// server/suppliers/adapters/taagerAdapter.ts
function toNum2(v, fallback = 0) {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : fallback;
}
function normalizeTaagerProduct(raw) {
  if (!raw || typeof raw !== "object") return null;
  const externalId = String(
    raw.productId ?? raw.prodID ?? raw.id ?? raw.sku ?? raw.productCode ?? ""
  ).trim();
  const title = String(
    raw.productName ?? raw.nameAr ?? raw.name ?? raw.title ?? ""
  ).trim();
  if (!externalId || title.length < 2) return null;
  const basePrice = Math.max(0, toNum2(raw.productPrice ?? raw.basePrice ?? raw.wholesalePrice ?? raw.price, 0));
  const profit = toNum2(raw.productProfit ?? raw.profit ?? raw.affiliateCommission, -1);
  const salePrice = toNum2(raw.salePrice ?? raw.suggestedPrice ?? raw.retailPrice, 0);
  const computedSale = salePrice > 0 ? salePrice : profit > 0 ? basePrice + profit : void 0;
  const stock = Math.max(0, Math.floor(toNum2(raw.productQuantity ?? raw.stock ?? raw.quantity, 0)));
  const imageCandidate = raw.productPicture ?? raw.imageUrl ?? raw.image ?? (Array.isArray(raw.images) ? raw.images[0] : void 0);
  return {
    externalProductId: externalId.slice(0, 120),
    nameAr: title.slice(0, 140),
    descriptionAr: String(raw.productDescription ?? raw.descriptionAr ?? raw.description ?? title).trim().slice(0, 4e3) || title,
    category: String(raw.categoryName ?? raw.category ?? "\u0645\u0646\u062A\u062C\u0627\u062A \u0623\u062E\u0631\u0649").trim().slice(0, 80) || "\u0645\u0646\u062A\u062C\u0627\u062A \u0623\u062E\u0631\u0649",
    basePrice,
    suggestedSalePrice: computedSale,
    suggestedCommission: profit >= 0 ? profit : void 0,
    stock,
    imageUrl: normalizeGenericImageUrl(imageCandidate),
    sku: typeof raw.sku === "string" ? raw.sku.trim().slice(0, 80) : void 0
  };
}
async function fetchTaager(config, transient) {
  const effectiveConfig = {
    ...config,
    secretEnvKeyName: config.secretEnvKeyName?.trim() || "SUPPLIER_TAAGER_API_KEY",
    secretEnvSecretName: config.secretEnvSecretName?.trim() || "SUPPLIER_TAAGER_API_SECRET"
  };
  if (!effectiveConfig.apiBaseUrl?.trim()) {
    return {
      ok: false,
      latencyMs: 0,
      notConfigured: true,
      errorMessage: "\u0645\u0647\u0627\u064A\u0626 Taager \u062C\u0627\u0647\u0632 \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B\u060C \u0648\u0644\u0643\u0646 \u064A\u0644\u0632\u0645 \u0636\u0628\u0637 \u0631\u0627\u0628\u0637 API \u0627\u0644\u0631\u0633\u0645\u064A (API Base URL) \u0648\u0645\u062A\u063A\u064A\u0631\u064A \u0627\u0644\u0628\u064A\u0626\u0629 SUPPLIER_TAAGER_API_KEY \u0648 SUPPLIER_TAAGER_API_SECRET \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645."
    };
  }
  let targetUrl;
  try {
    targetUrl = buildSafeSupplierUrl(effectiveConfig.apiBaseUrl, effectiveConfig.productsEndpoint || "/products");
  } catch (err) {
    return { ok: false, latencyMs: 0, notConfigured: true, errorMessage: err?.message };
  }
  const creds = resolveSupplierCredentials(effectiveConfig, transient);
  const { headers, missingAuthError } = buildAuthHeaders(effectiveConfig, creds);
  if (missingAuthError) {
    return {
      ok: false,
      latencyMs: 0,
      notConfigured: true,
      errorMessage: `\u0628\u064A\u0627\u0646\u0627\u062A \u0631\u0628\u0637 Taager \u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644\u0629 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645 (${effectiveConfig.secretEnvKeyName}). \u0644\u0627 \u064A\u062A\u0645 \u0625\u0631\u062C\u0627\u0639 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0648\u0647\u0645\u064A\u0629.`
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15e3);
  const startedAt = Date.now();
  try {
    const res = await fetch(targetUrl.toString(), {
      method: "GET",
      headers,
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawText = await res.text().catch(() => "");
    if (!res.ok) {
      return {
        ok: false,
        httpStatus: res.status,
        latencyMs,
        errorMessage: res.status === 401 || res.status === 403 ? `\u0641\u0634\u0644\u062A \u0627\u0644\u0645\u0635\u0627\u062F\u0642\u0629 \u0645\u0639 Taager (HTTP ${res.status}). \u062A\u062D\u0642\u0642 \u0645\u0646 \u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u0641\u0627\u062A\u064A\u062D API.` : `\u0631\u0641\u0636 \u062E\u0627\u062F\u0645 Taager \u0627\u0644\u0637\u0644\u0628 (HTTP ${res.status}).`
      };
    }
    try {
      return { ok: true, httpStatus: res.status, latencyMs, data: JSON.parse(rawText) };
    } catch {
      return {
        ok: false,
        httpStatus: res.status,
        latencyMs,
        errorMessage: "\u0627\u0633\u062A\u062C\u0627\u0628\u0629 \u062E\u0627\u062F\u0645 Taager \u0644\u064A\u0633\u062A \u0628\u0635\u064A\u063A\u0629 JSON \u0635\u0627\u0644\u062D\u0629."
      };
    }
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      errorMessage: err?.name === "AbortError" ? "\u0627\u0646\u062A\u0647\u062A \u0645\u0647\u0644\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0627\u062F\u0645 Taager (15 \u062B\u0627\u0646\u064A\u0629)." : sanitizeSupplierError(err?.message || "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u0627\u062F\u0645 Taager.", [creds.apiKey, creds.apiSecret])
    };
  } finally {
    clearTimeout(timer);
  }
}
var taagerAdapter = {
  key: "taager",
  labelAr: "\u0645\u0647\u0627\u064A\u0626 \u062A\u0627\u062C\u0631 (Taager Adapter)",
  descriptionAr: "\u0645\u0647\u0627\u064A\u0626 \u0645\u0633\u062A\u0642\u0644 \u062C\u0627\u0647\u0632 \u0644\u0631\u0628\u0637 \u0645\u0646\u0635\u0629 Taager \u0639\u0646\u062F \u062A\u0648\u0641\u0631 \u0631\u0627\u0628\u0637 API \u0648\u0645\u0641\u0627\u062A\u064A\u062D SUPPLIER_TAAGER_* \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645.",
  defaultAuthType: "bearer_token",
  defaultApiKeyHeaderName: "Authorization",
  defaultApiSecretHeaderName: "X-API-Secret",
  defaultProductsEndpoint: "/products",
  recommendedEnvKeyName: "SUPPLIER_TAAGER_API_KEY",
  recommendedEnvSecretName: "SUPPLIER_TAAGER_API_SECRET",
  supportsLiveApi: true,
  async testConnection(config, transient) {
    const res = await fetchTaager(config, transient);
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (!res.ok) {
      return {
        ok: false,
        status: res.notConfigured ? "not_configured" : "failed",
        adapterKey: "taager",
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || "\u062A\u0639\u0630\u0631 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0645\u0648\u0631\u062F Taager."
      };
    }
    const items = extractProductArray(res.data);
    return {
      ok: true,
      status: "connected",
      adapterKey: "taager",
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      sampleCount: items.length,
      message: `\u062A\u0645 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u062A\u0635\u0627\u0644 Taager \u0641\u0639\u0644\u064A\u0627\u064B (HTTP ${res.httpStatus}) \u062E\u0644\u0627\u0644 ${res.latencyMs}ms \u2014 \u0639\u062F\u062F \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0627\u0644\u0645\u0631\u0635\u0648\u062F\u0629: ${items.length}.`
    };
  },
  async fetchProducts(config, transient) {
    const res = await fetchTaager(config, transient);
    const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (!res.ok) {
      return {
        ok: false,
        adapterKey: "taager",
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        checkedAt,
        message: res.errorMessage || "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0645\u0646\u062A\u062C\u0627\u062A Taager.",
        products: []
      };
    }
    const items = extractProductArray(res.data).map(normalizeTaagerProduct).filter((p) => Boolean(p)).slice(0, 200);
    return {
      ok: true,
      adapterKey: "taager",
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      checkedAt,
      message: items.length > 0 ? `\u062A\u0645 \u062C\u0644\u0628 ${items.length} \u0645\u0646\u062A\u062C \u0645\u0646 Taager \u062C\u0627\u0647\u0632\u0629 \u0644\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0648\u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F.` : "\u062A\u0645 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0646\u062C\u0627\u062D \u0648\u0644\u0643\u0646 \u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0645\u0646\u062A\u062C\u0627\u062A \u0645\u0637\u0627\u0628\u0642\u0629.",
      products: items
    };
  }
};

// server/suppliers/registry.ts
var ADAPTER_REGISTRY = {
  taager: taagerAdapter,
  generic_rest: genericRestAdapter,
  manual: manualAdapter
};
function getSupplierAdapter(key) {
  if (typeof key === "string" && key in ADAPTER_REGISTRY) {
    return ADAPTER_REGISTRY[key];
  }
  return manualAdapter;
}
function listAvailableAdapters() {
  return Object.values(ADAPTER_REGISTRY).map((a) => ({
    key: a.key,
    labelAr: a.labelAr,
    descriptionAr: a.descriptionAr,
    defaultAuthType: a.defaultAuthType,
    defaultApiKeyHeaderName: a.defaultApiKeyHeaderName,
    defaultApiSecretHeaderName: a.defaultApiSecretHeaderName,
    defaultProductsEndpoint: a.defaultProductsEndpoint,
    recommendedEnvKeyName: a.recommendedEnvKeyName,
    recommendedEnvSecretName: a.recommendedEnvSecretName,
    supportsLiveApi: a.supportsLiveApi,
    envKeyConfigured: Boolean(a.recommendedEnvKeyName && process.env[a.recommendedEnvKeyName]?.trim()),
    envSecretConfigured: Boolean(a.recommendedEnvSecretName && process.env[a.recommendedEnvSecretName]?.trim())
  }));
}

// server/suppliers/suppliersRouter.ts
var ROOT_ADMIN_EMAIL3 = "ahmedahmedbn949@gmail.com";
var ALLOWED_ADAPTER_KEYS = ["taager", "generic_rest", "manual"];
var ALLOWED_AUTH_TYPES = ["none", "api_key_header", "bearer_token", "api_key_and_secret"];
if (!getApps3().length) {
  initializeApp3({ projectId: FIREBASE_PROJECT_ID });
}
async function requireRootAdmin(req, res) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ error: "auth_required", message: "\u064A\u0631\u062C\u0649 \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u062D\u0633\u0627\u0628 \u0627\u0644\u0645\u062F\u064A\u0631 \u0623\u0648\u0644\u0627\u064B." });
    return null;
  }
  const idToken = header.slice("Bearer ".length).trim();
  if (!idToken) {
    res.status(401).json({ error: "auth_required", message: "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0641\u0642\u0648\u062F." });
    return null;
  }
  try {
    const decoded = await getAuth3().verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: "email_unverified", message: "\u064A\u0631\u062C\u0649 \u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0623\u0648\u0644\u0627\u064B." });
      return null;
    }
    const email = (decoded.email || "").toLowerCase();
    if (email !== ROOT_ADMIN_EMAIL3.toLowerCase()) {
      res.status(403).json({
        error: "admin_only",
        message: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646 \u0645\u062A\u0627\u062D\u0629 \u0644\u062D\u0633\u0627\u0628 \u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u0642\u0637."
      });
      return null;
    }
    return { uid: decoded.uid, email: decoded.email || "" };
  } catch {
    res.status(401).json({ error: "invalid_token", message: "\u0627\u0646\u062A\u0647\u062A \u062C\u0644\u0633\u0629 \u0627\u0644\u062F\u062E\u0648\u0644 \u0623\u0648 \u0627\u0644\u0631\u0645\u0632 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D." });
    return null;
  }
}
function parseAdapterConfig(body) {
  const rawKey = typeof body?.adapterKey === "string" ? body.adapterKey.trim() : "manual";
  const adapterKey = ALLOWED_ADAPTER_KEYS.includes(rawKey) ? rawKey : "manual";
  const rawAuth = typeof body?.authType === "string" ? body.authType.trim() : "none";
  const authType = ALLOWED_AUTH_TYPES.includes(rawAuth) ? rawAuth : "none";
  return {
    adapterKey,
    authType,
    apiBaseUrl: typeof body?.apiBaseUrl === "string" ? body.apiBaseUrl.trim().slice(0, 400) : "",
    productsEndpoint: typeof body?.productsEndpoint === "string" ? body.productsEndpoint.trim().slice(0, 200) : "",
    apiKeyHeaderName: typeof body?.apiKeyHeaderName === "string" ? body.apiKeyHeaderName.trim().slice(0, 80) : "",
    apiSecretHeaderName: typeof body?.apiSecretHeaderName === "string" ? body.apiSecretHeaderName.trim().slice(0, 80) : "",
    secretEnvKeyName: isAllowedSupplierEnvName(body?.secretEnvKeyName) ? body.secretEnvKeyName.trim() : "",
    secretEnvSecretName: isAllowedSupplierEnvName(body?.secretEnvSecretName) ? body.secretEnvSecretName.trim() : ""
  };
}
function parseTransientCredentials(body) {
  const apiKey = typeof body?.transientApiKey === "string" && body.transientApiKey.trim() ? body.transientApiKey.trim().slice(0, 512) : void 0;
  const apiSecret = typeof body?.transientApiSecret === "string" && body.transientApiSecret.trim() ? body.transientApiSecret.trim().slice(0, 512) : void 0;
  return { apiKey, apiSecret };
}
var suppliersRouter = Router3();
suppliersRouter.get("/adapters", async (req, res) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;
  res.json({
    ok: true,
    adapters: listAvailableAdapters()
  });
});
suppliersRouter.post("/env-status", async (req, res) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;
  const names = Array.isArray(req.body?.names) ? req.body.names.slice(0, 20) : [];
  const statuses = {};
  for (const raw of names) {
    if (typeof raw !== "string") continue;
    const clean = raw.trim();
    if (!clean) continue;
    const allowed = isAllowedSupplierEnvName(clean);
    statuses[clean] = {
      allowed,
      configured: allowed ? Boolean(process.env[clean] && process.env[clean].trim().length > 0) : false
    };
  }
  res.json({ ok: true, statuses });
});
suppliersRouter.post("/test-connection", async (req, res) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;
  const config = parseAdapterConfig(req.body);
  const transient = parseTransientCredentials(req.body);
  const adapter = getSupplierAdapter(config.adapterKey);
  try {
    const result = await adapter.testConnection(config, transient);
    console.info("[Suppliers] connection test", {
      adapterKey: config.adapterKey,
      status: result.status,
      ok: result.ok,
      httpStatus: result.httpStatus ?? null,
      latencyMs: result.latencyMs ?? null
    });
    res.status(result.ok ? 200 : result.status === "not_configured" ? 503 : 502).json(result);
  } catch (err) {
    const safeMsg = sanitizeSupplierError(err?.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0627\u062E\u062A\u0628\u0627\u0631 \u0627\u062A\u0635\u0627\u0644 \u0627\u0644\u0645\u0648\u0631\u062F.", [
      transient.apiKey,
      transient.apiSecret
    ]);
    console.error("[Suppliers] test-connection exception:", { adapterKey: config.adapterKey, message: safeMsg });
    res.status(500).json({
      ok: false,
      status: "failed",
      adapterKey: config.adapterKey,
      checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: safeMsg
    });
  }
});
suppliersRouter.post("/fetch-products", async (req, res) => {
  const admin = await requireRootAdmin(req, res);
  if (!admin) return;
  const config = parseAdapterConfig(req.body);
  const transient = parseTransientCredentials(req.body);
  const adapter = getSupplierAdapter(config.adapterKey);
  try {
    const result = await adapter.fetchProducts(config, transient);
    console.info("[Suppliers] fetch-products", {
      adapterKey: config.adapterKey,
      ok: result.ok,
      count: result.products.length,
      httpStatus: result.httpStatus ?? null
    });
    res.status(result.ok ? 200 : 502).json(result);
  } catch (err) {
    const safeMsg = sanitizeSupplierError(err?.message || "\u062A\u0639\u0630\u0631 \u062C\u0644\u0628 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0645\u0646 \u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0645\u0648\u0631\u062F.", [
      transient.apiKey,
      transient.apiSecret
    ]);
    console.error("[Suppliers] fetch-products exception:", { adapterKey: config.adapterKey, message: safeMsg });
    res.status(500).json({
      ok: false,
      adapterKey: config.adapterKey,
      checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
      message: safeMsg,
      products: []
    });
  }
});

// server/apiApp.ts
function createApiApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use("/api/memo-ai", express.json({ limit: "4mb" }));
  app.use(express.json({ limit: "1mb" }));
  const envAllowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)
  );
  const defaultAllowedOrigins = /* @__PURE__ */ new Set([
    "https://ais-dev-7euxuhtl3j3hfbbvflwmtk-7044732673.europe-west2.run.app",
    "https://ais-pre-7euxuhtl3j3hfbbvflwmtk-7044732673.europe-west2.run.app",
    "https://www.memostore26.com",
    "https://memostore26.com"
  ]);
  const isAllowedOrigin = (origin, hostHeader) => {
    try {
      const parsed = new URL(origin);
      if (hostHeader && parsed.host === hostHeader) return true;
      if (defaultAllowedOrigins.has(parsed.origin)) return true;
      if (envAllowedOrigins.has(parsed.origin)) return true;
      if ((parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") && (parsed.protocol === "http:" || parsed.protocol === "https:")) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };
  app.use("/api", (req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    const origin = req.headers.origin;
    if (typeof origin === "string" && isAllowedOrigin(origin, req.headers.host)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept");
      res.setHeader("Access-Control-Max-Age", "86400");
    }
    if (req.method === "OPTIONS") {
      res.setHeader("Allow", "GET, POST, OPTIONS");
      res.status(204).end();
      return;
    }
    next();
  });
  app.use("/api", (err, _req, res, next) => {
    if (err && (err.type === "entity.parse.failed" || err instanceof SyntaxError && "body" in err)) {
      res.status(400).json({
        error: "invalid_json",
        message: "\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0645\u0631\u0633\u0644\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 (\u062A\u0646\u0633\u064A\u0642 JSON \u063A\u064A\u0631 \u0635\u062D\u064A\u062D)."
      });
      return;
    }
    next(err);
  });
  app.get("/api/health", (_req, res) => {
    const firebaseAdminInitialized = getApps4().length > 0;
    res.status(firebaseAdminInitialized ? 200 : 500).json({
      ok: firebaseAdminInitialized,
      runtime: process.version,
      firebaseAdminInitialized,
      firebaseProjectId: FIREBASE_PROJECT_ID,
      geminiConfigured: Boolean(getGeminiApiKey())
    });
  });
  app.use("/api/memo-ai/payments", paymobRouter);
  app.use("/api/memo-ai", memoAiRouter);
  app.use("/api/suppliers", suppliersRouter);
  app.use("/api", (req, res) => {
    res.status(404).json({
      error: "api_not_found",
      message: `\u0627\u0644\u0645\u0633\u0627\u0631 ${req.path} \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645.`
    });
  });
  app.use("/api", (err, req, res, _next) => {
    const rawMsg = String(err?.message || err);
    const activeGeminiKey = getGeminiApiKey();
    const safeMsg = (activeGeminiKey ? rawMsg.replaceAll(activeGeminiKey, "[REDACTED]") : rawMsg).replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]").replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").replace(/([?&](?:key|api_key|apiKey)=)[^&\s"']+/gi, "$1[REDACTED]").slice(0, 200);
    console.error("[API] unhandled error:", {
      method: req.method,
      path: req.path,
      name: err?.name || "Error",
      message: safeMsg
    });
    if (res.headersSent) return;
    res.status(500).json({
      error: "internal_server_error",
      message: "\u062D\u062F\u062B \u062E\u0637\u0623 \u062F\u0627\u062E\u0644\u064A \u0641\u064A \u062E\u0627\u062F\u0645 Memo AI (HTTP 500). \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0645\u0631\u0629 \u0623\u062E\u0631\u0649."
    });
  });
  return app;
}
var apiApp = createApiApp();

// server/vercelEntry.ts
var vercelEntry_default = apiApp;
export {
  vercelEntry_default as default
};
