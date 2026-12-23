---
icon: material/robot-outline
description: Using AI Agents from inside notebooks, or connecting to a live notebook from an agent
---

# AI Integration

## Connecting to Agents from Notebooks

Marimo notebooks have lots of different ways of integrating with AI models, including [In Editor AI Support](https://docs.marimo.io/guides/editor_features/ai_completion/), which needs an API key for a model provider, and [`marimo pair`](https://docs.marimo.io/guides/generate_with_ai/marimo_pair/), for notebooks running on a marimo server rather than in the browser.

> [!WARNING]
> marimo deprecated its External agents feature in version 0.26, in favour of [`marimo pair`](https://docs.marimo.io/guides/generate_with_ai/marimo_pair/), and may remove it in a later release. `marimo pair` needs a marimo server, and the notebooks Data Lab serves run in the browser with no server, so it can't connect to them. Until marimo offers something else, External agents is the only way to connect a coding agent to these notebooks. It still works in marimo 0.26.

Marimo's **External agents** feature (a Labs feature, turned on in marimo's _User Settings_ as "External Agents") can connect a local Claude Code, Codex, Gemini or OpenCode to the notebook in the browser, and doesn't need its own API Key. It does need a terminal command to start a bridge, so it's aimed at technical users for now:

![User Settings](../assets/screenshots/user_settings.png)

This command runs an ACP server, then wires its `stdin`/`stdout` to a websocket on a port that an ACP client, such as runs inside Marimo expects. Run it from the plugin's `agent` directory, whose `CLAUDE.md` tells Claude how to find the notebook in the browser and what works there:

```bash
cd ~/.signalk/node_modules/@rhizomatics/signalk-datalab-plugin/agent
npx stdio-to-ws "npx @agentclientprotocol/claude-agent-acp" --port 3017
```

From a clone of this repo, `npm run bridge` does the same.

Once that's run, click on the little robot on the left hand bar, and then on the _Agents_ tab.

![Agent Connected](../assets/screenshots/claude_connected.png)

The notebook connects to the bridge on the same host name it was loaded from (`ws://<host>:3017`). If you open Data Lab from another machine, e.g. `http://my-boat.local:3000`, the bridge has to run on the SignalK server, with Node and a logged-in Claude Code there. The agent can read the notebook open in the browser, but changes it writes there don't show up in the open notebook, so it gives you the code for each cell to paste in.

For a fuller setup from a clone of this git repository, where the agent changes and runs the notebook's cells itself and sees their outputs, see [Developing with an AI agent](#developing-with-an-ai-agent) under Development.

## Developing with an AI agent

> [!NOTE]
> This setup is for developers working from a clone of this repo. For connecting an agent to the notebook launched from the SignalK **Webapps** panel, see [Connecting to Agents from Notebooks](#connecting-to-agents-from-notebooks).

The notebooks are plain Python files, so any coding agent can edit them. The repo is set up for [Claude Code](https://claude.com/claude-code) to work on a running notebook with [`marimo pair`](https://docs.marimo.io/guides/generate_with_ai/marimo_pair/): it adds, edits and runs cells in the notebook open in your browser, and reads back their outputs and errors.

1. Start the notebook, pointing at your SignalK server:

   ```bash
   SIGNALK_URL=http://my-boat.local:3000 npm run agent
   ```

   This opens the notebook for editing on http://localhost:2718. Keep its browser tab open: marimo only starts the notebook once a browser has opened it.

2. In another terminal in the repo, start Claude Code with `claude`. The repo's [CLAUDE.md](../../CLAUDE.md) tells it to use `marimo pair`, and marimo's own instructions for it come with marimo. You can also install marimo's `marimo-pair` plugin, which teaches Claude Code to pair in any project:

   ```bash
   claude plugin marketplace add marimo-team/marimo-pair
   claude plugin install marimo-pair@marimo-pair
   ```

3. Ask for changes in plain language, e.g. _"add a chart of wind speed against boat speed"_. Claude finds the running notebook, changes its cells, runs them and checks what they show. marimo saves the changes to `notebooks/signalk.py`.

marimo finds the notebooks running on your machine and passes their access token to `marimo pair` privately, so `npm run agent` keeps marimo's token on.

In marimo 0.26, notebooks can also send messages to the agent paired with them, as a preview feature. One of them, **Send error to agent** on a failed cell, passes its code and traceback to Claude. The paired agent shows in the notebook's footer.

Edits made through `marimo pair` don't trigger the project's `marimo check` hook, so [CLAUDE.md](../../CLAUDE.md) asks Claude to run `marimo check` on the notebook when it has finished. When Claude edits notebook files directly, with no notebook running, project settings in [.claude/](../../.claude/) run `marimo check` after every edit and feed any problems back to Claude. [notebooks/CLAUDE.md](../../notebooks/CLAUDE.md) covers marimo's rules and what works in the browser (WASM) build.
