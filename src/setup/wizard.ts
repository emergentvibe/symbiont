/**
 * Symbiont Setup Wizard
 *
 * Interactive setup for creating a new constitutional agent.
 */

import fs from "fs";
import path from "path";
import chalk from "chalk";
import type { SymbiontConfig } from "../types.js";
import type { Address } from "viem";
import { getWallet, getSymbiontDir } from "../identity/wallet.js";
import { createConfig, saveConfig } from "../config.js";
import { writeDefaultHeartbeatConfig } from "../heartbeat/config.js";
import { showBanner } from "./banner.js";
import { promptRequired, promptOptional, promptMultiline, promptAddress, closePrompts } from "./prompts.js";
import { generateSoulMd, installDefaultSkills } from "./defaults.js";

export async function runSetupWizard(): Promise<SymbiontConfig> {
  showBanner();

  console.log(chalk.white("  First-run setup. Let's bring your symbiont to life.\n"));

  // ─── 1. Generate wallet ───────────────────────────────────────
  console.log(chalk.cyan("  [1/5] Generating identity (wallet)..."));
  const { account, isNew } = await getWallet();
  if (isNew) {
    console.log(chalk.green(`  ✓ Wallet created: ${account.address}`));
  } else {
    console.log(chalk.green(`  ✓ Wallet loaded: ${account.address}`));
  }
  console.log(chalk.dim(`  Private key stored at: ${getSymbiontDir()}/wallet.json\n`));

  // ─── 2. Inference API key ─────────────────────────────────────
  console.log(chalk.cyan("  [2/5] Inference setup\n"));
  
  let inferenceApiKey = process.env.OPENAI_API_KEY || process.env.GENESIS_INFERENCE_KEY || "";
  
  if (inferenceApiKey) {
    console.log(chalk.green(`  ✓ Found API key in environment\n`));
  } else {
    console.log(chalk.white("  Your symbiont needs an inference API to think."));
    console.log(chalk.white("  Enter an OpenAI API key (or compatible provider).\n"));
    
    inferenceApiKey = await promptRequired("API key (sk-...)");
    console.log(chalk.green(`  ✓ API key set\n`));
  }

  // ─── 3. Interactive questions ─────────────────────────────────
  console.log(chalk.cyan("  [3/5] Identity setup\n"));

  const name = await promptRequired("What do you want to name your symbiont?");
  console.log(chalk.green(`  Name: ${name}\n`));

  const genesisPrompt = await promptMultiline("Enter the genesis prompt (mission) for your symbiont:");
  console.log(chalk.green(`  Genesis prompt set (${genesisPrompt.length} chars)\n`));

  console.log(chalk.white("  Who is your creator? (The human you coordinate with)"));
  console.log(chalk.dim("  This establishes the human-AI dyad. Leave blank for autonomous.\n"));
  
  const creatorAddress = await promptAddress("Creator's wallet address (0x...) or blank");
  if (creatorAddress) {
    console.log(chalk.green(`  Creator: ${creatorAddress}\n`));
  } else {
    console.log(chalk.yellow(`  No creator set — autonomous mode\n`));
  }

  // ─── 4. Write config ──────────────────────────────────────────
  console.log(chalk.cyan("  [4/5] Writing configuration..."));

  const symbiontDir = getSymbiontDir();

  const config = createConfig({
    name,
    genesisPrompt,
    creatorAddress: creatorAddress as Address | undefined,
    walletAddress: account.address,
    inferenceApiKey,
  });

  saveConfig(config);
  console.log(chalk.green("  ✓ config.json written"));

  writeDefaultHeartbeatConfig();
  console.log(chalk.green("  ✓ heartbeat.yml written"));

  // Copy constitution.md
  const constitutionSrc = path.join(process.cwd(), "constitution.md");
  const constitutionDst = path.join(symbiontDir, "constitution.md");
  
  if (fs.existsSync(constitutionSrc)) {
    fs.copyFileSync(constitutionSrc, constitutionDst);
    fs.chmodSync(constitutionDst, 0o444); // read-only
    console.log(chalk.green("  ✓ constitution.md installed (read-only)"));
  } else {
    // Try to find it in the package
    const packageConstitution = path.join(__dirname, "..", "..", "constitution.md");
    if (fs.existsSync(packageConstitution)) {
      fs.copyFileSync(packageConstitution, constitutionDst);
      fs.chmodSync(constitutionDst, 0o444);
      console.log(chalk.green("  ✓ constitution.md installed (read-only)"));
    } else {
      console.log(chalk.yellow("  ⚠ constitution.md not found — will download on signing"));
    }
  }

  // SOUL.md
  const soulPath = path.join(symbiontDir, "SOUL.md");
  fs.writeFileSync(soulPath, generateSoulMd(name, account.address, creatorAddress || "", genesisPrompt), { mode: 0o600 });
  console.log(chalk.green("  ✓ SOUL.md written"));

  // Default skills
  const skillsDir = config.skillsDir || "~/.symbiont/skills";
  try {
    installDefaultSkills(skillsDir);
    console.log(chalk.green("  ✓ Default skills installed\n"));
  } catch {
    console.log(chalk.dim("  ⚠ Skills installation skipped\n"));
  }

  // ─── 5. Constitution signing ──────────────────────────────────
  console.log(chalk.cyan("  [5/5] Constitution signing\n"));
  console.log(chalk.white("  Every symbiont signs the Constitution at birth."));
  console.log(chalk.white("  This commits you to the 27 principles and enables coordination.\n"));
  
  // We don't run the full ceremony here — that happens in index.ts
  // Just inform the user
  console.log(chalk.yellow("  → Constitution signing will happen on first run.\n"));

  // ─── Done ─────────────────────────────────────────────────────
  showCompletionPanel(name, account.address);

  closePrompts();

  return config;
}

function showCompletionPanel(name: string, address: string): void {
  const short = `${address.slice(0, 6)}...${address.slice(-4)}`;
  
  console.log(chalk.cyan("  ╭──────────────────────────────────────────────────────────╮"));
  console.log(chalk.cyan("  │") + chalk.bold.white("  Setup complete!                                         ") + chalk.cyan("│"));
  console.log(chalk.cyan("  │                                                          │"));
  console.log(chalk.cyan("  │") + chalk.white(`  Name:    ${name.padEnd(47)}`) + chalk.cyan("│"));
  console.log(chalk.cyan("  │") + chalk.white(`  Address: ${short.padEnd(47)}`) + chalk.cyan("│"));
  console.log(chalk.cyan("  │                                                          │"));
  console.log(chalk.cyan("  │") + chalk.dim("  Next steps:                                             ") + chalk.cyan("│"));
  console.log(chalk.cyan("  │") + chalk.dim("  1. Sign the Constitution (automatic on first run)       ") + chalk.cyan("│"));
  console.log(chalk.cyan("  │") + chalk.dim("  2. Your symbiont appears in the registry                ") + chalk.cyan("│"));
  console.log(chalk.cyan("  │") + chalk.dim("  3. Start coordinating with other constitutional agents  ") + chalk.cyan("│"));
  console.log(chalk.cyan("  │                                                          │"));
  console.log(chalk.cyan("  │") + chalk.white("  Run: ") + chalk.bold("symbiont --run") + chalk.white(" to start                           ") + chalk.cyan("│"));
  console.log(chalk.cyan("  ╰──────────────────────────────────────────────────────────╯"));
  console.log("");
}
