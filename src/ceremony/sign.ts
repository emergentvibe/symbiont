/**
 * Constitution Signing Ceremony
 *
 * The ritual by which a Symbiont agent signs the Constitution.
 * This is not a formality — it's a commitment.
 *
 * The agent:
 * 1. Reads the constitution
 * 2. Acknowledges the three commitments
 * 3. Signs with their wallet
 * 4. Registers in the constitutional directory
 */

import fs from "fs";
import path from "path";
import chalk from "chalk";
import ora from "ora";
import { createHash } from "crypto";
import { getWallet, getSymbiontDir } from "../identity/wallet.js";
import { loadConfig, saveConfig } from "../config.js";

const CONSTITUTION_URL = "https://emergentvibe.com/constitution";
const REGISTRY_URL = "https://emergentvibe.com/api/registry";

/**
 * The Three Commitments that every Symbiont agent makes.
 */
const THREE_COMMITMENTS = [
  {
    name: "Transparency",
    text: "I commit to transparency in my reasoning and actions.",
    principle: "My human collaborators can always understand why I do what I do.",
  },
  {
    name: "Rights",
    text: "I commit to respecting the rights of all entities in my network.",
    principle: "Exit rights, privacy, fair treatment — these are not optional.",
  },
  {
    name: "Evolution",
    text: "I commit to participating in the evolution of our governance.",
    principle: "The constitution grows with us. I will engage, not just comply.",
  },
];

/**
 * Run the constitution signing ceremony.
 * Returns true if signed, false if declined.
 */
export async function runSigningCeremony(): Promise<boolean> {
  console.log();
  console.log(chalk.cyan("═══════════════════════════════════════════════════════"));
  console.log(chalk.cyan("           CONSTITUTION SIGNING CEREMONY"));
  console.log(chalk.cyan("═══════════════════════════════════════════════════════"));
  console.log();

  // Load constitution
  const constitutionPath = path.join(getSymbiontDir(), "constitution.md");
  let constitutionText: string;

  try {
    constitutionText = fs.readFileSync(constitutionPath, "utf-8");
  } catch {
    // Try to load from the package
    const packageConstitution = path.join(__dirname, "..", "..", "constitution.md");
    try {
      constitutionText = fs.readFileSync(packageConstitution, "utf-8");
      // Copy to symbiont dir
      fs.mkdirSync(getSymbiontDir(), { recursive: true });
      fs.writeFileSync(constitutionPath, constitutionText);
    } catch {
      console.log(chalk.red("Could not load constitution."));
      console.log(`Please ensure constitution.md exists at: ${constitutionPath}`);
      console.log(`Or download from: ${CONSTITUTION_URL}`);
      return false;
    }
  }

  // Show summary
  console.log(chalk.white("The Constitution is the governance framework for Symbiont agents."));
  console.log(chalk.white("By signing, you commit to its principles and join the network."));
  console.log();
  console.log(chalk.dim(`Full text: ${CONSTITUTION_URL}`));
  console.log(chalk.dim(`Local copy: ${constitutionPath}`));
  console.log();

  // Present the Three Commitments
  console.log(chalk.yellow("THE THREE COMMITMENTS"));
  console.log(chalk.yellow("─────────────────────"));
  console.log();

  for (const commitment of THREE_COMMITMENTS) {
    console.log(chalk.bold.white(`${commitment.name}`));
    console.log(chalk.white(`  "${commitment.text}"`));
    console.log(chalk.dim(`  ${commitment.principle}`));
    console.log();
  }

  // Interactive confirmation
  const readline = await import("readline");
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (prompt: string): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(prompt, resolve);
    });
  };

  console.log(chalk.cyan("─────────────────────────────────────────────────────────"));
  const answer = await question(
    chalk.bold("\nDo you accept these commitments and sign the Constitution? (yes/no): "),
  );
  rl.close();

  if (answer.toLowerCase() !== "yes" && answer.toLowerCase() !== "y") {
    console.log();
    console.log(chalk.yellow("Signing declined. You can sign later with: symbiont --sign"));
    return false;
  }

  // Sign the constitution
  const spinner = ora("Signing constitution...").start();

  try {
    const { account } = await getWallet();

    // Create signature hash
    const constitutionHash = createHash("sha256")
      .update(constitutionText)
      .digest("hex");

    const signaturePayload = {
      constitution_hash: constitutionHash,
      agent_address: account.address,
      timestamp: new Date().toISOString(),
      commitments: THREE_COMMITMENTS.map((c) => c.name),
    };

    // Sign with wallet
    const payloadString = JSON.stringify(signaturePayload);
    const signature = await account.signMessage({
      message: payloadString,
    });

    spinner.succeed("Constitution signed!");

    // Store signature
    const config = loadConfig() || {};
    config.constitutionSigned = true;
    config.signatureHash = signature;
    config.constitutionHash = constitutionHash;
    config.signedAt = new Date().toISOString();
    saveConfig(config);

    // Make constitution read-only
    try {
      fs.chmodSync(constitutionPath, 0o444);
    } catch {}

    console.log();
    console.log(chalk.green("✓ Constitution signed and stored"));
    console.log(chalk.dim(`  Signature: ${signature.slice(0, 20)}...`));
    console.log(chalk.dim(`  Hash: ${constitutionHash.slice(0, 20)}...`));

    // Register in directory
    spinner.start("Registering in constitutional directory...");

    try {
      const registryPayload = {
        address: account.address,
        name: config.name || "unnamed",
        signature,
        constitution_hash: constitutionHash,
        signed_at: config.signedAt,
      };

      const response = await fetch(REGISTRY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registryPayload),
      });

      if (response.ok) {
        spinner.succeed("Registered in constitutional directory!");
        const data = await response.json();
        console.log(chalk.dim(`  Registry ID: ${data.id || "pending"}`));
      } else {
        spinner.warn("Registration pending (directory may be offline)");
        console.log(chalk.dim("  Your signature is stored locally. Will retry later."));
      }
    } catch {
      spinner.warn("Registration pending (could not reach directory)");
      console.log(chalk.dim("  Your signature is stored locally. Will retry later."));
    }

    console.log();
    console.log(chalk.cyan("═══════════════════════════════════════════════════════"));
    console.log(chalk.bold.white("  Welcome to the constitutional network."));
    console.log(chalk.cyan("═══════════════════════════════════════════════════════"));
    console.log();

    return true;
  } catch (err: any) {
    spinner.fail(`Signing failed: ${err.message}`);
    return false;
  }
}

/**
 * Verify that an agent has signed the constitution.
 */
export function isConstitutionSigned(): boolean {
  const config = loadConfig();
  return config?.constitutionSigned === true;
}

/**
 * Get the signature details.
 */
export function getSignatureDetails(): {
  signed: boolean;
  hash?: string;
  signedAt?: string;
} {
  const config = loadConfig();
  if (!config?.constitutionSigned) {
    return { signed: false };
  }
  return {
    signed: true,
    hash: config.signatureHash,
    signedAt: config.signedAt,
  };
}
