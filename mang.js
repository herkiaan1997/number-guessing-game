import { open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

const MIN_NUMBER = 1;
const LEADERBOARD_LIMIT = 10;
const LEADERBOARD_FILE = join(import.meta.dir, "edetabel.json");
const LOCK_FILE = `${LEADERBOARD_FILE}.lock`;
const LOCK_ATTEMPTS = 20;
const HEADING_BORDER = "=".repeat(40);
const DIVIDER = "-".repeat(HEADING_BORDER.length);

const terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY);
const colorDepth = terminalColorDepth(process.stdout);
const errorColorDepth = terminalColorDepth(process.stderr);
const COLORS = {
  primary: { rgb: [103, 201, 219], ansi: "96" },
  success: { rgb: [103, 213, 181], ansi: "92" },
  accent: { rgb: [232, 179, 107], ansi: "93" },
  danger: { rgb: [240, 128, 128], ansi: "91" },
  text: { rgb: [220, 228, 235], ansi: null },
  muted: { rgb: [132, 147, 159], ansi: "90" },
};
const MODES = [
  { id: "normal", label: "Normal", maxNumber: 100, attempts: 10 },
  { id: "hard", label: "Hard", maxNumber: 200, attempts: 20 },
];

// Keep native console line editing so Bun does not switch Windows stdin to raw mode.
const reader = createInterface({ input: process.stdin, terminal: false, crlfDelay: Infinity });
const lines = reader[Symbol.asyncIterator]();
let interrupted = false;
process.on("SIGINT", interruptGame);

try {
  while (true) {
    const result = await playGame();
    if (result === null || interrupted) {
      console.log("\nGame cancelled. Your score was not saved.");
      break;
    }

    const leaderboard = result.won
      ? await saveWinningScore(result.mode, result.playerName, result.score)
      : await readLeaderboard();
    showLeaderboards(leaderboard);

    if (await chooseNextAction() !== "1") {
      console.log("\nThanks for playing! See you next time!");
      break;
    }
    console.log();
  }
} catch (error) {
  console.error(colorize(error.message, COLORS.danger, errorColorDepth));
  process.exitCode = 1;
} finally {
  reader.close();
  process.off("SIGINT", interruptGame);
}

function interruptGame() {
  interrupted = true;
  reader.close();
}

async function ask(question) {
  if (interrupted) return null;

  process.stdout.write(question);
  const { done, value } = await lines.next();
  if (!terminal) console.log();
  return interrupted || done ? null : value;
}

async function playGame() {
  showHeading("NUMBER GUESSING GAME");
  console.log();

  const nameInput = await ask("Enter your name: ");
  if (nameInput === null) return null;
  const playerName = stripNameControls(nameInput).trim() || "Player";

  const mode = await chooseMode();
  if (mode === null) return null;

  const { maxNumber, attempts } = mode;
  const secretNumber = Math.floor(Math.random() * maxNumber) + MIN_NUMBER;
  const guesses = new Set();
  // The score and remaining attempts decrease together on each wrong guess.
  let attemptsRemaining = attempts;

  console.log(`\nWelcome, ${playerName}! Guess a number between ${MIN_NUMBER} and ${maxNumber}.`);
  await showPersonalBest(mode, playerName);
  console.log(`Attempts available: ${colorize(attempts, COLORS.success)}`);
  console.log(`Starting score: ${formatPoints(attempts, COLORS.success)}`);

  while (attemptsRemaining > 0) {
    showDivider();
    const answer = await ask("Enter your guess: ");
    if (answer === null) return null;

    const guess = parseIntegerInRange(answer, MIN_NUMBER, maxNumber);
    if (guess === null) {
      console.log(colorize(`Enter a whole number between ${MIN_NUMBER} and ${maxNumber}.`, COLORS.danger));
      continue;
    }

    if (guesses.has(guess)) {
      console.log(colorize("You already guessed that number. Try a different one.", COLORS.danger));
      continue;
    }
    guesses.add(guess);

    if (guess === secretNumber) {
      console.log(`\n${colorize("Correct! You won!", COLORS.success)}`);
      console.log(`Your final score: ${formatPoints(attemptsRemaining, COLORS.success)}.`);
      return { mode, playerName, score: attemptsRemaining, won: true };
    }

    attemptsRemaining -= 1;
    const color = remainingColor(attemptsRemaining, attempts);
    console.log(colorize(guess < secretNumber ? "Higher!" : "Lower!", COLORS.accent));
    console.log(`Attempts remaining: ${colorize(attemptsRemaining, color)}`);
    console.log(`Current score: ${formatPoints(attemptsRemaining, color)}`);
  }

  console.log(`\n${colorize("GAME OVER!", COLORS.danger)} You have no attempts left.`);
  console.log(`The correct number was ${secretNumber}.`);
  console.log(`Your final score: ${formatPoints(0, COLORS.danger)}.`);
  return { won: false };
}

async function chooseMode() {
  showDivider();
  MODES.forEach((mode, index) => {
    console.log(`${colorize(index + 1, COLORS.primary)}. ${mode.label} (${MIN_NUMBER}-${mode.maxNumber}) - ${mode.attempts} attempts`);
  });

  const choice = await readMenuChoice();
  return choice === null ? null : MODES[Number(choice) - 1];
}

async function chooseNextAction() {
  showDivider();
  console.log("\nWhat would you like to do next?\n");
  console.log(`1. ${colorize("Play again", COLORS.primary)}`);
  console.log("2. Quit\n");
  return readMenuChoice();
}

async function readMenuChoice() {
  while (true) {
    const answer = await ask("Enter your choice (1 or 2): ");
    if (answer === null) return null;
    const choice = answer.trim();
    if (choice === "1" || choice === "2") return choice;
    console.log(colorize("Invalid choice. Please enter 1 or 2.", COLORS.danger));
  }
}

function parseIntegerInRange(input, minimum, maximum) {
  const text = input.trim();
  const number = Number(text);
  if (!/^\d+$/.test(text) || !Number.isInteger(number) || number < minimum || number > maximum) {
    return null;
  }
  return number;
}

function stripNameControls(name) {
  return stripVTControlCharacters(name).replace(/[\x00-\x1f\x7f-\x9f]/g, "");
}

function terminalColorDepth(output) {
  if (!terminal || !output.isTTY || process.env.NO_COLOR !== undefined || process.env.TERM === "dumb") {
    return 1;
  }
  return output.getColorDepth?.() ?? (Bun.enableANSIColors ? 4 : 1);
}

function colorize(text, role = COLORS.text, depth = colorDepth) {
  // Use the terminal's default foreground for ordinary text.
  if (depth < 4 || role.ansi === null) return String(text);
  const foreground = depth >= 24 ? `38;2;${role.rgb.join(";")}` : role.ansi;
  return `\x1b[${foreground}m${text}\x1b[0m`;
}

function remainingColor(remaining, total) {
  if (remaining > total / 2) return COLORS.success;
  if (remaining > total / 5) return COLORS.accent;
  return COLORS.danger;
}

function formatPoints(score, role) {
  return `${colorize(score, role)} ${score === 1 ? "point" : "points"}`;
}

function showHeading(title) {
  console.log(colorize(HEADING_BORDER, COLORS.primary));
  console.log(colorize(title.padStart(Math.floor((HEADING_BORDER.length + title.length) / 2)), COLORS.primary));
  console.log(colorize(HEADING_BORDER, COLORS.primary));
}

function showDivider() {
  console.log(`\n${colorize(DIVIDER, COLORS.muted)}`);
}

async function showPersonalBest(mode, playerName) {
  const leaderboard = await readLeaderboard().catch(() => null);
  if (leaderboard === null) {
    console.log("Personal best: Unavailable.");
    return;
  }

  const entries = leaderboard.filter((entry) => entry.mode === mode.id);
  const record = collectBestScores(entries).get(playerName);
  const best = record ? formatPoints(record.punktid, COLORS.accent) : "No record yet.";
  console.log(`Personal best: ${best}`);
}

function showLeaderboards(leaderboard) {
  for (const mode of MODES) {
    const entries = leaderboard.filter((entry) => entry.mode === mode.id);
    const ranked = sortRecords(collectBestScores(entries));

    console.log();
    showHeading(`LEADERBOARD: ${mode.label.toUpperCase()} (${MIN_NUMBER}-${mode.maxNumber})`);
    if (ranked.length === 0) {
      console.log("No scores yet.");
      continue;
    }

    ranked.slice(0, LEADERBOARD_LIMIT).forEach((entry, index) => {
      const rank = colorize(`${index + 1}.`, index === 0 ? COLORS.accent : COLORS.text);
      console.log(`${rank} ${stripNameControls(entry.nimi)} - ${formatPoints(entry.punktid)}`);
    });
  }
}

async function readLeaderboard() {
  try {
    const contents = await readFile(LEADERBOARD_FILE, "utf8");
    const leaderboard = JSON.parse(contents.replace(/^\uFEFF/, ""));
    if (!Array.isArray(leaderboard) || leaderboard.some((entry) =>
      entry === null || typeof entry.nimi !== "string" || !Number.isInteger(entry.punktid)
    )) {
      throw new Error("Expected a list of player names and integer scores.");
    }
    return leaderboard;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw new Error(`Could not read the leaderboard (${LEADERBOARD_FILE}). ${error.message}`);
  }
}

function collectBestScores(leaderboard) {
  const records = new Map();
  for (const entry of leaderboard) {
    const previous = records.get(entry.nimi);
    if (!previous || entry.punktid > previous.punktid) {
      records.set(entry.nimi, entry);
    }
  }
  return records;
}

function sortRecords(records) {
  return [...records.values()].sort((a, b) => b.punktid - a.punktid);
}

async function lockLeaderboard() {
  for (let attempt = 1; ; attempt++) {
    try {
      return await open(LOCK_FILE, "wx");
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (attempt === LOCK_ATTEMPTS) throw new Error("The leaderboard is locked.");
      await Bun.sleep(50);
    }
  }
}

async function writeLeaderboard(leaderboard) {
  const temporaryFile = `${LEADERBOARD_FILE}.${crypto.randomUUID()}.tmp`;
  try {
    await writeFile(temporaryFile, JSON.stringify(leaderboard, null, 2), { flag: "wx" });
    await rename(temporaryFile, LEADERBOARD_FILE);
  } finally {
    await rm(temporaryFile, { force: true });
  }
}

async function saveWinningScore(mode, playerName, score) {
  let lock;
  try {
    lock = await lockLeaderboard();
  } catch (error) {
    throw new Error(`Could not write the leaderboard (${LEADERBOARD_FILE}). ${error.message}`);
  }

  try {
    const savedLeaderboard = await readLeaderboard();
    const modeEntries = savedLeaderboard.filter((entry) => entry.mode === mode.id);
    const records = collectBestScores(modeEntries);
    const hadDuplicates = records.size < modeEntries.length;
    const previous = records.get(playerName);
    const isNewBest = !previous || score > previous.punktid;
    if (isNewBest) records.set(playerName, { ...previous, nimi: playerName, punktid: score, mode: mode.id });

    // Keep entries without a known mode as recorded, alongside the two ranked modes.
    const otherEntries = savedLeaderboard.filter((entry) => entry.mode !== mode.id);
    const leaderboard = [...otherEntries, ...sortRecords(records)];
    if (isNewBest || hadDuplicates) {
      try {
        await writeLeaderboard(leaderboard);
      } catch (error) {
        throw new Error(`Could not write the leaderboard (${LEADERBOARD_FILE}). ${error.message}`);
      }
    }

    if (isNewBest) {
      const best = colorize("New personal best!", COLORS.success);
      const previousScore = previous ? ` Previous best: ${formatPoints(previous.punktid)}.` : "";
      console.log(`${best} Saved ${formatPoints(score)} in ${mode.label}.${previousScore}`);
    } else if (score === previous.punktid) {
      console.log(`You matched your personal best of ${formatPoints(score)}!`);
    } else {
      console.log(`You scored ${formatPoints(score)}. Your personal best remains ${formatPoints(previous.punktid)}.`);
    }
    return leaderboard;
  } finally {
    try {
      await lock.close();
      await rm(LOCK_FILE);
    } catch (error) {
      console.error(colorize(`Could not release the leaderboard lock (${LOCK_FILE}). ${error.message}`, COLORS.danger, errorColorDepth));
    }
  }
}
