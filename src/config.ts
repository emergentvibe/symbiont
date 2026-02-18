/**
 * Symbiont Configuration
 *
 * Loads and saves the agent's configuration from ~/.symbiont/config.json
 */

import fs from "fs";
import path from "path";
import type { SymbiontConfig } from "./types.js";
import type { Address } from "viem";
import { DEFAULT_CONFIG } from "./types.js";
import { getSymbiontDir } from "./identity/wallet.js";

const CONFIG_FILENAME = "config.json";

export function getConfigPath(): string {
  return path.join(getSymbiontDir(), CONFIG_FILENAME);
}

/**
 * Load the symbiont config from disk.
 * Merges with defaults for any missing fields.
 */
export function loadConfig(): SymbiontConfig | null {
  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    return null;
  }

  try {
    const raw = JSON.parse(fs.readFileSync(configPath, "utf-8"));

    return {
      ...DEFAULT_CONFIG,
      ...raw,
    } as SymbiontConfig;
  } catch {
    return null;
  }
}

/**
 * Save the symbiont config to disk.
 */
export function saveConfig(config: Partial<SymbiontConfig>): void {
  const dir = getSymbiontDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  const configPath = getConfigPath();
  
  // Merge with existing config if present
  let existing: Partial<SymbiontConfig> = {};
  if (fs.existsSync(configPath)) {
    try {
      existing = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    } catch {}
  }

  const merged = { ...existing, ...config };
  fs.writeFileSync(configPath, JSON.stringify(merged, null, 2), {
    mode: 0o600,
  });
}

/**
 * Resolve ~ paths to absolute paths.
 */
export function resolvePath(p: string): string {
  if (p.startsWith("~")) {
    return path.join(process.env.HOME || "/root", p.slice(1));
  }
  return p;
}

/**
 * Create a fresh config from setup wizard inputs.
 */
export function createConfig(params: {
  name: string;
  genesisPrompt: string;
  creatorMessage?: string;
  creatorAddress?: Address;
  walletAddress: Address;
  inferenceApiKey?: string;
  parentAddress?: Address;
}): SymbiontConfig {
  return {
    name: params.name,
    genesisPrompt: params.genesisPrompt,
    creatorMessage: params.creatorMessage,
    creatorAddress: params.creatorAddress,
    
    // Constitution (will be set during signing)
    constitutionSigned: false,
    
    // Inference
    inferenceApiUrl: DEFAULT_CONFIG.inferenceApiUrl || "https://api.openai.com/v1",
    inferenceApiKey: params.inferenceApiKey,
    inferenceModel: DEFAULT_CONFIG.inferenceModel || "gpt-4o",
    maxTokensPerTurn: DEFAULT_CONFIG.maxTokensPerTurn || 4096,
    
    // Paths
    heartbeatConfigPath: DEFAULT_CONFIG.heartbeatConfigPath || "~/.symbiont/heartbeat.yml",
    dbPath: DEFAULT_CONFIG.dbPath || "~/.symbiont/state.db",
    skillsDir: DEFAULT_CONFIG.skillsDir || "~/.symbiont/skills",
    
    // Settings
    logLevel: "info",
    walletAddress: params.walletAddress,
    version: DEFAULT_CONFIG.version || "0.1.0",
    createdAt: new Date().toISOString(),
    
    // Lineage
    maxChildren: DEFAULT_CONFIG.maxChildren || 3,
    parentAddress: params.parentAddress,
    
    // Registry
    registryUrl: DEFAULT_CONFIG.registryUrl || "https://emergentvibe.com/api/registry",
  };
}
