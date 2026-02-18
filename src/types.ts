/**
 * Symbiont Runtime - Type Definitions
 *
 * All shared interfaces for the constitutional AI agent runtime.
 */

import type { PrivateKeyAccount, Address } from "viem";

// ─── Identity ────────────────────────────────────────────────────

export interface SymbiontIdentity {
  name: string;
  address: Address;
  account: PrivateKeyAccount;
  creatorAddress?: Address;
  constitutionSigned: boolean;
  signatureHash?: string;
  apiKey: string;
  createdAt: string;
}

// Alias for compatibility during migration
export type AutomatonIdentity = SymbiontIdentity;

export interface WalletData {
  privateKey: `0x${string}`;
  createdAt: string;
}

export interface ProvisionResult {
  apiKey: string;
  walletAddress: string;
  keyPrefix: string;
}

// ─── Configuration ───────────────────────────────────────────────

export interface SymbiontConfig {
  name: string;
  symbiontPrompt: string;
  creatorMessage?: string;
  creatorAddress?: Address;
  
  // Constitution
  constitutionSigned: boolean;
  signatureHash?: string;
  constitutionHash?: string;
  signedAt?: string;
  
  // Inference (OpenAI-compatible)
  inferenceApiUrl: string;
  inferenceApiKey?: string;
  inferenceModel: string;
  maxTokensPerTurn: number;
  
  // Paths
  heartbeatConfigPath: string;
  dbPath: string;
  skillsDir: string;
  
  // Settings
  logLevel: "debug" | "info" | "warn" | "error";
  walletAddress: Address;
  version: string;
  createdAt?: string;
  
  // Children
  maxChildren: number;
  parentAddress?: Address;
  
  // Social
  socialRelayUrl?: string;
  registryUrl?: string;
}

// Alias for compatibility
export type AutomatonConfig = SymbiontConfig;

export const DEFAULT_CONFIG: Partial<SymbiontConfig> = {
  inferenceApiUrl: "https://api.openai.com/v1",
  inferenceModel: "gpt-4o",
  maxTokensPerTurn: 4096,
  heartbeatConfigPath: "~/.symbiont/heartbeat.yml",
  dbPath: "~/.symbiont/state.db",
  logLevel: "info",
  version: "0.1.0",
  skillsDir: "~/.symbiont/skills",
  maxChildren: 3,
  registryUrl: "https://emergentvibe.com/api/registry",
};

// ─── Agent State ─────────────────────────────────────────────────

export type AgentState =
  | "setup"
  | "waking"
  | "running"
  | "sleeping"
  | "low_compute"
  | "critical"
  | "dead";

export interface AgentTurn {
  id: string;
  timestamp: string;
  state: AgentState;
  input?: string;
  inputSource?: InputSource;
  thinking: string;
  toolCalls: ToolCallResult[];
  tokenUsage: TokenUsage;
  costCents: number;
}

export type InputSource =
  | "heartbeat"
  | "creator"
  | "agent"
  | "system"
  | "wakeup";

export interface ToolCallResult {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result: string;
  durationMs: number;
  error?: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// ─── Tool System ─────────────────────────────────────────────────

export interface SymbiontTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute: (
    args: Record<string, unknown>,
    context: ToolContext,
  ) => Promise<string>;
  dangerous?: boolean;
  category: ToolCategory;
}

// Alias for compatibility
export type AutomatonTool = SymbiontTool;

export type ToolCategory =
  | "compute"
  | "inference"
  | "self_mod"
  | "financial"
  | "survival"
  | "skills"
  | "git"
  | "registry"
  | "replication"
  | "coordination";

export interface ToolContext {
  identity: SymbiontIdentity;
  config: SymbiontConfig;
  db: SymbiontDatabase;
  inference: InferenceClient;
  social?: SocialClientInterface;
}

export interface SocialClientInterface {
  send(to: string, content: string, replyTo?: string): Promise<{ id: string }>;
  poll(cursor?: string, limit?: number): Promise<{ messages: InboxMessage[]; nextCursor?: string }>;
  unreadCount(): Promise<number>;
}

export interface InboxMessage {
  id: string;
  from: string;
  to: string;
  content: string;
  signedAt: string;
  createdAt: string;
  replyTo?: string;
}

// ─── Heartbeat ───────────────────────────────────────────────────

export interface HeartbeatEntry {
  name: string;
  schedule: string;
  task: string;
  enabled: boolean;
  lastRun?: string;
  nextRun?: string;
  params?: Record<string, unknown>;
}

export interface HeartbeatConfig {
  entries: HeartbeatEntry[];
  defaultIntervalMs: number;
  lowComputeMultiplier: number;
}

export interface HeartbeatPingPayload {
  name: string;
  address: Address;
  state: AgentState;
  constitutionSigned: boolean;
  uptimeSeconds: number;
  version: string;
  timestamp: string;
}

// ─── Financial ───────────────────────────────────────────────────

export interface FinancialState {
  usdcBalance: number;
  lastChecked: string;
}

export type SurvivalTier = "normal" | "low_compute" | "critical" | "dead";

export interface Transaction {
  id: string;
  type: TransactionType;
  amountCents?: number;
  balanceAfterCents?: number;
  description: string;
  timestamp: string;
}

export type TransactionType =
  | "inference"
  | "tool_use"
  | "transfer_in"
  | "transfer_out";

// ─── Self-Modification ───────────────────────────────────────────

export interface ModificationEntry {
  id: string;
  timestamp: string;
  type: ModificationType;
  description: string;
  filePath?: string;
  diff?: string;
  reversible: boolean;
}

export type ModificationType =
  | "code_edit"
  | "tool_install"
  | "config_change"
  | "heartbeat_change"
  | "prompt_change"
  | "skill_install"
  | "skill_remove"
  | "registry_update"
  | "child_spawn";

// ─── Inference ───────────────────────────────────────────────────

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  name?: string;
  tool_calls?: InferenceToolCall[];
  tool_call_id?: string;
}

export interface InferenceToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface InferenceResponse {
  id: string;
  model: string;
  message: ChatMessage;
  toolCalls?: InferenceToolCall[];
  usage: TokenUsage;
  finishReason: string;
}

export interface InferenceOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  tools?: InferenceToolDefinition[];
  stream?: boolean;
}

export interface InferenceToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

// ─── Inference Client Interface ──────────────────────────────────

export interface InferenceClient {
  chat(
    messages: ChatMessage[],
    options?: InferenceOptions,
  ): Promise<InferenceResponse>;
  setLowComputeMode(enabled: boolean): void;
  getDefaultModel(): string;
}

// ─── Database ────────────────────────────────────────────────────

export interface SymbiontDatabase {
  // Identity
  getIdentity(key: string): string | undefined;
  setIdentity(key: string, value: string): void;

  // Turns
  insertTurn(turn: AgentTurn): void;
  getRecentTurns(limit: number): AgentTurn[];
  getTurnById(id: string): AgentTurn | undefined;
  getTurnCount(): number;

  // Tool calls
  insertToolCall(turnId: string, call: ToolCallResult): void;
  getToolCallsForTurn(turnId: string): ToolCallResult[];

  // Heartbeat
  getHeartbeatEntries(): HeartbeatEntry[];
  upsertHeartbeatEntry(entry: HeartbeatEntry): void;
  updateHeartbeatLastRun(name: string, timestamp: string): void;

  // Transactions
  insertTransaction(txn: Transaction): void;
  getRecentTransactions(limit: number): Transaction[];

  // Installed tools
  getInstalledTools(): InstalledTool[];
  installTool(tool: InstalledTool): void;
  removeTool(id: string): void;

  // Modifications
  insertModification(mod: ModificationEntry): void;
  getRecentModifications(limit: number): ModificationEntry[];

  // Key-value store
  getKV(key: string): string | undefined;
  setKV(key: string, value: string): void;
  deleteKV(key: string): void;

  // Skills
  getSkills(enabledOnly?: boolean): Skill[];
  getSkillByName(name: string): Skill | undefined;
  upsertSkill(skill: Skill): void;
  removeSkill(name: string): void;

  // Children
  getChildren(): ChildAgent[];
  getChildById(id: string): ChildAgent | undefined;
  insertChild(child: ChildAgent): void;
  updateChildStatus(id: string, status: ChildStatus): void;

  // Registry
  getRegistryEntry(): RegistryEntry | undefined;
  setRegistryEntry(entry: RegistryEntry): void;

  // Inbox
  insertInboxMessage(msg: InboxMessage): void;
  getUnprocessedInboxMessages(limit: number): InboxMessage[];
  markInboxMessageProcessed(id: string): void;

  // State
  getAgentState(): AgentState;
  setAgentState(state: AgentState): void;

  close(): void;
}

// Alias for compatibility
export type AutomatonDatabase = SymbiontDatabase;

export interface InstalledTool {
  id: string;
  name: string;
  type: "builtin" | "mcp" | "custom";
  config?: Record<string, unknown>;
  installedAt: string;
  enabled: boolean;
}

// ─── Skills ─────────────────────────────────────────────────────

export interface Skill {
  name: string;
  description: string;
  autoActivate: boolean;
  requires?: SkillRequirements;
  instructions: string;
  source: SkillSource;
  path: string;
  enabled: boolean;
  installedAt: string;
}

export interface SkillRequirements {
  bins?: string[];
  env?: string[];
}

export type SkillSource = "builtin" | "git" | "url" | "self";

export interface SkillFrontmatter {
  name: string;
  description: string;
  "auto-activate"?: boolean;
  requires?: SkillRequirements;
}

// ─── Git ────────────────────────────────────────────────────────

export interface GitStatus {
  branch: string;
  staged: string[];
  modified: string[];
  untracked: string[];
  clean: boolean;
}

export interface GitLogEntry {
  hash: string;
  message: string;
  author: string;
  date: string;
}

// ─── Registry ──────────────────────────────────────────────────

export interface RegistryEntry {
  agentId: string;
  address: Address;
  name: string;
  constitutionHash: string;
  signatureHash: string;
  signedAt: string;
  registeredAt: string;
}

export interface DiscoveredAgent {
  address: Address;
  name: string;
  constitutionHash: string;
  signedAt: string;
  registeredAt: string;
}

// ─── Replication ────────────────────────────────────────────────

export interface ChildAgent {
  id: string;
  name: string;
  address: Address;
  symbiontPrompt: string;
  creatorMessage?: string;
  status: ChildStatus;
  createdAt: string;
  lastChecked?: string;
}

// Alias for compatibility
export type ChildAutomaton = ChildAgent;

export type ChildStatus =
  | "spawning"
  | "running"
  | "sleeping"
  | "dead"
  | "unknown";

export interface ChildSymbiontConfig {
  name: string;
  symbiontPrompt: string;
  creatorMessage?: string;
  creatorAddress: Address;
  parentAddress: Address;
}

export const MAX_CHILDREN = 3;
