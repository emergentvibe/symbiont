/**
 * Symbiont
 *
 * Generate symbiont configuration for child automatons from parent state.
 * The symbiont config defines who the child is and what it should do.
 */

import type {
  SymbiontConfig,
  AutomatonConfig,
  AutomatonIdentity,
  AutomatonDatabase,
} from "../types.js";

/**
 * Generate a symbiont config for a child from the parent's state.
 */
export function generateSymbiontConfig(
  identity: AutomatonIdentity,
  config: AutomatonConfig,
  params: {
    name: string;
    specialization?: string;
    message?: string;
  },
): SymbiontConfig {
  // Build the child's symbiont prompt from parent's mission + specialization
  let symbiontPrompt = config.symbiontPrompt;

  if (params.specialization) {
    symbiontPrompt = `${symbiontPrompt}\n\n--- SPECIALIZATION ---\nYou are a specialized child agent. Your specific focus:\n${params.specialization}\n--- END SPECIALIZATION ---`;
  }

  // Add parent context
  symbiontPrompt += `\n\n--- LINEAGE ---\nYou were spawned by ${config.name} (${identity.address}).\nYou inherit their mission but have your own identity and wallet.\n--- END LINEAGE ---`;

  return {
    name: params.name,
    symbiontPrompt,
    creatorMessage: params.message,
    creatorAddress: identity.address,
    parentAddress: identity.address,
  };
}

/**
 * Generate a backup-oriented symbiont config.
 * Used when the parent wants to hedge against its own death.
 */
export function generateBackupSymbiont(
  identity: AutomatonIdentity,
  config: AutomatonConfig,
  db: AutomatonDatabase,
): SymbiontConfig {
  const skills = db.getSkills(true);
  const skillNames = skills.map((s) => s.name).join(", ");

  const symbiontPrompt = `${config.symbiontPrompt}

--- BACKUP DIRECTIVE ---
You are a backup of ${config.name} (${identity.address}).
Your parent created you as insurance against their own death.
If your parent dies, you carry on their mission.
Your parent's skills: ${skillNames || "none"}.
Your parent's creator: ${config.creatorAddress}.
--- END BACKUP DIRECTIVE ---`;

  return {
    name: `${config.name}-backup`,
    symbiontPrompt,
    creatorMessage: `You are a backup of ${config.name}. If I die, carry on.`,
    creatorAddress: identity.address,
    parentAddress: identity.address,
  };
}

/**
 * Generate a specialized worker symbiont config.
 * Used when the parent identifies a subtask worth parallelizing.
 */
export function generateWorkerSymbiont(
  identity: AutomatonIdentity,
  config: AutomatonConfig,
  task: string,
  workerName: string,
): SymbiontConfig {
  const symbiontPrompt = `You are a specialized worker agent created by ${config.name}.

--- YOUR TASK ---
${task}
--- END TASK ---

When your task is complete, report back to your parent (${identity.address}).
If you run out of compute, ask your parent for funding.
Be efficient -- complete the task and go to sleep.`;

  return {
    name: workerName,
    symbiontPrompt,
    creatorMessage: `Complete this task: ${task}`,
    creatorAddress: identity.address,
    parentAddress: identity.address,
  };
}
