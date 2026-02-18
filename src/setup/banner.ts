/**
 * Symbiont Banner
 *
 * ASCII art and branding for the Symbiont runtime.
 */

import chalk from "chalk";

const BANNER = `
  ███████╗██╗   ██╗███╗   ███╗██████╗ ██╗ ██████╗ ███╗   ██╗████████╗
  ██╔════╝╚██╗ ██╔╝████╗ ████║██╔══██╗██║██╔═══██╗████╗  ██║╚══██╔══╝
  ███████╗ ╚████╔╝ ██╔████╔██║██████╔╝██║██║   ██║██╔██╗ ██║   ██║   
  ╚════██║  ╚██╔╝  ██║╚██╔╝██║██╔══██╗██║██║   ██║██║╚██╗██║   ██║   
  ███████║   ██║   ██║ ╚═╝ ██║██████╔╝██║╚██████╔╝██║ ╚████║   ██║   
  ╚══════╝   ╚═╝   ╚═╝     ╚═╝╚═════╝ ╚═╝ ╚═════╝ ╚═╝  ╚═══╝   ╚═╝   
`;

const TAGLINE = "Constitutional AI. Born with principles. Built to coordinate.";

export function showBanner(): void {
  console.log(chalk.cyan(BANNER));
  console.log(chalk.dim.italic(`              ${TAGLINE}`));
  console.log();
}

export function showMiniBanner(): void {
  console.log(chalk.cyan.bold("SYMBIONT") + chalk.dim(` — ${TAGLINE}`));
}

export const SYMBIONT_COLORS = {
  primary: chalk.cyan,
  secondary: chalk.white,
  accent: chalk.yellow,
  success: chalk.green,
  warning: chalk.yellow,
  error: chalk.red,
  dim: chalk.dim,
};
