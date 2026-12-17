---
icon: material/robot-outline
description: Using AI Agents from inside notebooks, or connecting to a live notebook from an agent
---

# AI Integration

## Connecting to Agents from Notebooks

Marimo notebooks have lots of different ways of integrating with AI models, including[In Editor AI Support](https://docs.marimo.io/guides/editor_features/ai_completion/) and a [`marimo pair`](https://docs.marimo.io/guides/generate_with_ai/marimo_pair/) mode.

Marimo's **External agents** feature (a Labs feature, turned on in marimo's _User Settings_ as "External Agents") can connect a local Claude Code, Codex, Gemini or OpenCode to the notebook in the browser, and doesn't need its own API Key. It does need a terminal command to start a bridge, so it's aimed at technical users for now:

![User Settings](../../assets/screenshots/user_settings.png)

This command runs an ACP server, then wires its `stdin`/`stdout` to a websocket on a port that an ACP client, such as runs inside Marimo expects. Run it from the plugin's `agent` directory, whose `CLAUDE.md` tells Claude how to find the notebook in the browser and what works there:

```bash
cd ~/.signalk/node_modules/@rhizomatics/signalk-datalab-plugin/agent
npx stdio-to-ws "npx @zed-industries/claude-code-acp" --port 3017
```

From a clone of this repo, `npm run bridge` does the same.

Once that's run, click on the little robot on the left hand bar, and then on the _Agents_ tab.

![Agent Connected](../../assets/screenshots/claude_connected.png)

The notebook connects to the bridge on the same host name it was loaded from (`ws://<host>:3017`). If you open Data Lab from another machine, e.g. `http://my-boat.local:3000`, the bridge has to run on the SignalK server, with Node and a logged-in Claude Code there. The agent can read the notebook open in the browser, but changes it writes there don't show up in the open notebook, so it gives you the code for each cell to paste in.

For a fuller setup, where the agent edits the notebook file and can see its live outputs using a clone of this git repository, see [Developing with an AI agent](#developing-with-an-ai-agent) under Development.

## Developing with an AI agent

> [!NOTE]
> This setup is for developers working from a clone of this repo. For connecting an agent to the notebook launched from the SignalK **Webapps** panel, see [Connecting to Agents from Notebooks](#connecting-to-agents-from-notebooks).

The notebooks are plain Python files, so any coding agent can edit them. The repo is set up for [Claude Code](https://claude.com/claude-code), which can also see the live notebook's outputs and errors.

1. Start the notebook with its agent connection enabled, pointing at your SignalK server:

   ```bash
   SIGNALK_URL=http://my-boat.local:3000 npm run agent
   ```

   This opens the notebook for editing on http://localhost:2718, reloads it whenever the file changes on disk, and serves a marimo MCP server at http://localhost:2718/mcp/server.

2. In another terminal in the repo, start Claude Code with `claude`. The MCP server is registered in [.mcp.json](../../.mcp.json), so the first time you'll be asked to approve the `marimo` server. Run `/mcp` to check it's connected.

3. Ask for changes in plain language, e.g. _"add a chart of wind speed against boat speed"_. Claude edits `notebooks/signalk.py`, the browser tab updates, and Claude can read back cell outputs and errors from the running notebook.

Project settings in [.claude/](../../.claude/) run `marimo check` after every notebook edit and feed any problems back to Claude. [notebooks/CLAUDE.md](../../notebooks/CLAUDE.md) covers marimo's rules and what works in the browser (WASM) build.

`npm run agent` turns off marimo's access token so the MCP URL stays the same between runs. It only listens on localhost, but don't run it on a shared machine.
