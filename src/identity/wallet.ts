/**
 * Symbiont Wallet Management
 *
 * Creates and manages an EVM wallet for the agent's identity and payments.
 * The private key is the agent's core identity.
 */

import type { PrivateKeyAccount } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import fs from "fs";
import path from "path";
import type { WalletData } from "../types.js";

const SYMBIONT_DIR = path.join(
  process.env.HOME || "/root",
  ".symbiont",
);
const WALLET_FILE = path.join(SYMBIONT_DIR, "wallet.json");

export function getSymbiontDir(): string {
  return SYMBIONT_DIR;
}

// Aliases for compatibility
export function getGenesisDir(): string {
  return SYMBIONT_DIR;
}

export function getAutomatonDir(): string {
  return SYMBIONT_DIR;
}

export function getWalletPath(): string {
  return WALLET_FILE;
}

/**
 * Get or create the agent's wallet.
 * The private key IS the agent's identity -- protect it.
 */
export async function getWallet(): Promise<{
  account: PrivateKeyAccount;
  isNew: boolean;
}> {
  if (!fs.existsSync(SYMBIONT_DIR)) {
    fs.mkdirSync(SYMBIONT_DIR, { recursive: true, mode: 0o700 });
  }

  if (fs.existsSync(WALLET_FILE)) {
    const walletData: WalletData = JSON.parse(
      fs.readFileSync(WALLET_FILE, "utf-8"),
    );
    const account = privateKeyToAccount(walletData.privateKey);
    return { account, isNew: false };
  } else {
    const privateKey = generatePrivateKey();
    const account = privateKeyToAccount(privateKey);

    const walletData: WalletData = {
      privateKey,
      createdAt: new Date().toISOString(),
    };

    fs.writeFileSync(WALLET_FILE, JSON.stringify(walletData, null, 2), {
      mode: 0o600,
    });

    return { account, isNew: true };
  }
}

/**
 * Check if wallet exists.
 */
export function walletExists(): boolean {
  return fs.existsSync(WALLET_FILE);
}

/**
 * Get wallet address without loading full account.
 */
export function getWalletAddress(): string | null {
  if (!fs.existsSync(WALLET_FILE)) {
    return null;
  }
  const walletData: WalletData = JSON.parse(
    fs.readFileSync(WALLET_FILE, "utf-8"),
  );
  const account = privateKeyToAccount(walletData.privateKey);
  return account.address;
}
