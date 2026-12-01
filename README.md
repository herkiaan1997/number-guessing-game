# Numbrid

Numbrid is an English-language terminal game. Guess a secret number before your attempts run out, then try to beat your personal best.

## Requirements

- [Bun](https://bun.sh/) and a compatible terminal, such as Windows Command Prompt (CMD).
- Git and GitHub CLI (`gh`) for the development workflow. Playing requires only Bun and the terminal.

## Play

Open Windows CMD in the project directory. If you are in its parent directory, use `cd numbrid`. Then run:

```cmd
bun mang.js
```

Enter a player name and choose a difficulty. Pressing Enter on an empty name uses `Player`.

| Difficulty | Secret number | Starting attempts and points |
| --- | --- | --- |
| Normal | 1–100 | 10 |
| Hard | 1–200 | 20 |

Each distinct, valid wrong guess costs one attempt and one point. Use **Higher!** and **Lower!** to narrow the range. Invalid or repeated guesses are free. A correct guess ends the round with your remaining points. If you reach zero, the game reveals the secret number and ends the round with zero points.

After each round, the game shows both top 10 leaderboards. Choose **Play again** to enter a name and choose a difficulty for a new round, or **Quit** to return to CMD. Ctrl+C cancels the current input and keeps results already saved.

## Local scores

Each difficulty keeps a separate personal best for each exact, case-sensitive player name. Before your first guess, the game shows your record for the selected difficulty or `Personal best: No record yet.` Only wins can set or improve a record. The leaderboards use `edetabel.json` beside `mang.js`, and Git ignores that file. A fresh copy starts with empty leaderboards and creates the file when it saves the first winning score. The project directory must be writable to save scores.

The game uses color in compatible interactive terminals. Set `NO_COLOR` to use plain text.

## Report a bug or suggest a feature

Search open and closed Issues before submitting a report or feature request. Use the relevant Issue template after the repository is available on GitHub. See [AGENTS.md](AGENTS.md) for the development and approval workflow.
