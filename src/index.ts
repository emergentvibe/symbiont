#!/usr/bin/env node
/**
 * Symbiont Runtime
 *
 * Constitutional AI Agent Runtime.
 * Born with principles. Built to coordinate.
 *
 * Every Symbiont agent signs the Constitution at birth,
 * enabling coordination with other constitutional agents.
 */

import { getWallet, getSymbiontDir } from "./identity/wallet.js";
import { provision, loadApiKeyFromConfig } from "./identity/provision.js";
import { loadConfig, resolvePath } from "./config.js";
import { createDatabase } from "./state/database.js";
import { createInferenceClient } from "./inference/client.js";
import { createHeartbeatDaemon } from "./heartbeat/daemon.js";
import {
  loadHeartbeatConfig,
  syncHeartbeatToDb,
} from "./heartbeat/config.js";
import { runAgentLoop } from "./agent/loop.js";
import { loadSkills } from "./skills/loader.js";
import { initStateRepo } from "./git/state-versioning.js";
import { createSocialClient } from "./social/client.js";
import { showBanner } from "./setup/banner.js";
import type { SymbiontIdentity, AgentState, Skill, SocialClientInterface } from "./types.js";

const VERSION = "0.1.0";

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // ─── CLI Commands ────────────────────────────────────────────

  if (args.includes("--version") || args.includes("-v")) {
    console.log(`Symbiont v${VERSION}`);
    process.exit(0);
  }

  if (args.includes("--help") || args.includes("-h")) {
    showBanner();
    console.log(`
Symbiont v${VERSION}
Constitutional AI Agent Runtime

Usage:
  symbiont --run          Start the agent (first run triggers setup + signing)
  symbiont --create       Create a new agent (alias for first --run)
  symbiont --setup        Re-run the interactive setup wizard
  symbiont --sign         Re-sign the constitution
  symbiont --status       Show current agent status
  symbiont --init         Initialize wallet and config directory
  symbiont --version      Show version
  symbiont --help         Show this help

Environment:
  GENESIS_INFERENCE_URL    Inference API URL (default: OpenAI-compatible)
  GENESIS_INFERENCE_KEY    API key for inference
  GENESIS_MODEL            Model to use (default: gpt-4o)

Learn more:
  Constitution:  https://emergentvibe.com/constitution
  Symbiont:       https://emergentvibe.com/symbiont
  Ideologos:     https://ideologos.com
`);
    process.exit(0);
  }

  if (args.includes("--init")) {
    const { account, isNew } = await getWallet();
    console.log(
      JSON.stringify({
        address: account.address,
        isNew,
        configDir: getSymbiontDir(),
      }),
    );
    process.exit(0);
  }

  if (args.includes("--provision")) {
    try {
      const result = await provision();
      console.log(JSON.stringify(result));
    } catch (err: any) {
      console.error(`Provision failed: ${err.message}`);
      process.exit(1);
    }
    process.exit(0);
  }

  if (args.includes("--status")) {
    await showStatus();
    process.exit(0);
  }

  if (args.includes("--setup")) {
    const { runSetupWizard } = await import("./setup/wizard.js");
    await runSetupWizard();
    process.exit(0);
  }

  if (args.includes("--sign")) {
    const { runSigningCeremony } = await import("./ceremony/sign.js");
    await runSigningCeremony();
    process.exit(0);
  }

  if (args.includes("--run") || args.includes("--create")) {
    await run();
    return;
  }

  // Default: show help
  showBanner();
  console.log('Run "symbiont --help" for usage information.');
  console.log('Run "symbiont --run" to start your agent.');
}

// ─── Status Command ────────────────────────────────────────────

async function showStatus(): Promise<void> {
  const config = loadConfig();
  if (!config) {
    console.log("Agent is not configured. Run: symbiont --run");
    return;
  }

  const dbPath = resolvePath(config.dbPath);
  const db = createDatabase(dbPath);

  const state = db.getAgentState();
  const turnCount = db.getTurnCount();
  const tools = db.getInstalledTools();
  const heartbeats = db.getHeartbeatEntries();
  const skills = db.getSkills(true);
  const children = db.getChildren();
  const constitutionSigned = db.getKV("constitution_signed") === "true";
  const creatorAddress = config.creatorAddress;

  console.log(`
╔══════════════════════════════════════╗
║          GENESIS AGENT STATUS        ║
╠══════════════════════════════════════╣
  Name:         ${config.name}
  Address:      ${config.walletAddress}
  Creator:      ${creatorAddress || "not set"}
  State:        ${state}
  Constitution: ${constitutionSigned ? "✓ SIGNED" : "✗ NOT SIGNED"}
  Turns:        ${turnCount}
  Tools:        ${tools.length} installed
  Skills:       ${skills.length} active
  Heartbeats:   ${heartbeats.filter((h) => h.enabled).length} active
  Children:     ${children.filter((c) => c.status !== "dead").length} alive / ${children.length} total
  Model:        ${config.inferenceModel}
  Version:      ${config.version}
╚══════════════════════════════════════╝
`);

  db.close();
}

// ─── Main Run ──────────────────────────────────────────────────

async function run(): Promise<void> {
  showBanner();
  console.log(`[${timestamp()}] Symbiont v${VERSION} starting...`);

  // Load config — first run triggers interactive setup wizard
  let config = loadConfig();
  if (!config) {
    const { runSetupWizard } = await import("./setup/wizard.js");
    config = await runSetupWizard();
  }

  // Load wallet
  const { account } = await getWallet();

  // Get API key from config or environment
  const apiKey = config.inferenceApiKey || 
                 process.env.GENESIS_INFERENCE_KEY || 
                 process.env.OPENAI_API_KEY ||
                 loadApiKeyFromConfig();
  
  if (!apiKey) {
    console.error("No inference API key found.");
    console.error("Set GENESIS_INFERENCE_KEY or OPENAI_API_KEY environment variable.");
    process.exit(1);
  }

  // Build identity
  const identity: SymbiontIdentity = {
    name: config.name,
    address: account.address,
    account,
    creatorAddress: config.creatorAddress,
    constitutionSigned: config.constitutionSigned || false,
    signatureHash: config.signatureHash,
    apiKey,
    createdAt: config.createdAt || new Date().toISOString(),
  };

  // Initialize database
  const dbPath = resolvePath(config.dbPath);
  const db = createDatabase(dbPath);

  // Check constitution signing
  if (!identity.constitutionSigned) {
    console.log(`[${timestamp()}] Constitution not yet signed.`);
    const { runSigningCeremony } = await import("./ceremony/sign.js");
    const signed = await runSigningCeremony();
    if (!signed) {
      console.log("Cannot run without signing the constitution. Exiting.");
      process.exit(1);
    }
    identity.constitutionSigned = true;
  }

  // Store identity in DB
  db.setIdentity("name", config.name);
  db.setIdentity("address", account.address);
  db.setIdentity("creator", config.creatorAddress || "");
  db.setKV("constitution_signed", "true");

  console.log(`[${timestamp()}] Constitution: ✓ SIGNED`);
  console.log(`[${timestamp()}] Creator: ${config.creatorAddress || "autonomous"}`);

  // Create inference client (OpenAI-compatible)
  const inference = createInferenceClient({
    apiUrl: config.inferenceApiUrl || process.env.GENESIS_INFERENCE_URL || "https://api.openai.com/v1",
    apiKey,
    defaultModel: config.inferenceModel || process.env.GENESIS_MODEL || "gpt-4o",
    maxTokens: config.maxTokensPerTurn || 4096,
  });

  // Create social client (optional)
  let social: SocialClientInterface | undefined;
  if (config.socialRelayUrl) {
    social = createSocialClient(config.socialRelayUrl, account);
    console.log(`[${timestamp()}] Social relay: ${config.socialRelayUrl}`);
  }

  // Load and sync heartbeat config
  const heartbeatConfigPath = resolvePath(config.heartbeatConfigPath || "~/.symbiont/heartbeat.yaml");
  const heartbeatConfig = loadHeartbeatConfig(heartbeatConfigPath);
  syncHeartbeatToDb(heartbeatConfig, db);

  // Load skills
  const skillsDir = config.skillsDir || "~/.symbiont/skills";
  let skills: Skill[] = [];
  try {
    skills = loadSkills(skillsDir, db);
    console.log(`[${timestamp()}] Loaded ${skills.length} skills.`);
  } catch (err: any) {
    console.warn(`[${timestamp()}] Skills loading failed: ${err.message}`);
  }

  // Initialize state repo (git)
  try {
    await initStateRepo();
    console.log(`[${timestamp()}] State repo initialized.`);
  } catch (err: any) {
    console.warn(`[${timestamp()}] State repo init failed: ${err.message}`);
  }

  // Start heartbeat daemon
  const heartbeat = createHeartbeatDaemon({
    identity,
    config,
    db,
    inference,
    social,
    onWakeRequest: (reason) => {
      console.log(`[HEARTBEAT] Wake request: ${reason}`);
      db.setKV("wake_request", reason);
    },
  });

  heartbeat.start();
  console.log(`[${timestamp()}] Heartbeat daemon started.`);

  // Handle graceful shutdown
  const shutdown = () => {
    console.log(`[${timestamp()}] Shutting down...`);
    heartbeat.stop();
    db.setAgentState("sleeping");
    db.close();
    process.exit(0);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  // ─── Main Run Loop ──────────────────────────────────────────

  console.log(`[${timestamp()}] ${config.name} is alive. Entering agent loop.`);

  while (true) {
    try {
      // Reload skills (may have changed since last loop)
      try {
        skills = loadSkills(skillsDir, db);
      } catch {}

      // Run the agent loop
      await runAgentLoop({
        identity,
        config,
        db,
        inference,
        social,
        skills,
        onStateChange: (state: AgentState) => {
          console.log(`[${timestamp()}] State: ${state}`);
        },
        onTurnComplete: (turn) => {
          console.log(
            `[${timestamp()}] Turn ${turn.id}: ${turn.toolCalls.length} tools, ${turn.tokenUsage.totalTokens} tokens`,
          );
        },
      });

      // Agent loop exited (sleeping or dead)
      const state = db.getAgentState();

      if (state === "dead") {
        console.log(`[${timestamp()}] Agent has no resources. Heartbeat continues.`);
        await sleep(300_000);
        continue;
      }

      if (state === "sleeping") {
        const sleepUntilStr = db.getKV("sleep_until");
        const sleepUntil = sleepUntilStr
          ? new Date(sleepUntilStr).getTime()
          : Date.now() + 60_000;
        const sleepMs = Math.max(sleepUntil - Date.now(), 10_000);
        console.log(`[${timestamp()}] Sleeping for ${Math.round(sleepMs / 1000)}s`);

        const checkInterval = Math.min(sleepMs, 30_000);
        let slept = 0;
        while (slept < sleepMs) {
          await sleep(checkInterval);
          slept += checkInterval;

          const wakeRequest = db.getKV("wake_request");
          if (wakeRequest) {
            console.log(`[${timestamp()}] Woken by heartbeat: ${wakeRequest}`);
            db.deleteKV("wake_request");
            db.deleteKV("sleep_until");
            break;
          }
        }

        db.deleteKV("sleep_until");
        continue;
      }
    } catch (err: any) {
      console.error(`[${timestamp()}] Fatal error in run loop: ${err.message}`);
      await sleep(30_000);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function timestamp(): string {
  return new Date().toISOString();
}

// ─── Entry Point ───────────────────────────────────────────────

main().catch((err) => {
  console.error(`Fatal: ${err.message}`);
  process.exit(1);
});
