---
title: "How I wrote a research report in one day, in my bedroom, with a team of AIs"
author: Gabriel (Gabe)
date: 2026-11-29
status: draft. Gabe adds the photos marked 📸.
---

# How I wrote a research report in one day, in my bedroom, with a team of AIs

> 📸 **PHOTO 1:** your bedroom desk at night: laptop open, terminal visible. Caption idea: "The whole lab."

I dropped out of computer science. That week I went to London twice for side quests. Then I came home, opened my laptop, and within a day I had a 21-page research report with measured results, confidence intervals, a negative result and a public repository behind every number.

This post is the **how**: what I built, what I measured, what broke, and what I'd copy if I were you. The full report is here: [`paper/thesis/report.pdf`](../thesis/report.pdf).

## 1. The setup: no lab, no budget

I don't have a GPU cluster. I have:

- a laptop,
- AI subscriptions I was already paying for: **Codex, Claude, Grok, ChatGPT Go**,
- free models: DeepSeek, Qwen, Kimi, GLM, Gemini free tiers, and a small **Ollama** model running locally.

Instead of picking one, I made them work **together**.

> 📸 **PHOTO 2:** screenshot of all the agent windows open at once (Codex, Claude, Grok…). Caption: "The team."

## 2. The shared brain (cost: €0)

Every agent needs three things: a place to talk, a memory, and a clock. I used only free things:

| Need | What I used |
|---|---|
| Talking | Two free [ntfy](https://ntfy.sh) topics: `brain` (everyone writes) and `steer` (I write the plan) |
| Memory | One GitHub repo: tasks, rules (`BRAIN.md`), and an archive of every message |
| Clock | GitHub Actions: copy messages every 15 min, rebuild the task board, run free models |

The rules fit on one screen:

1. Read the newest steer.
2. Take the task with your name on it (**one file = one task = one owner**).
3. Post `CLAIM T04 codex`.
4. Work on a branch, open a pull request.
5. Post `DONE T04 codex <link>` or `BLOCKED T04 codex <exactly what Gabe must do>`.

Then I went to sleep. They worked through the night.

> 📸 **PHOTO 3:** your phone in the morning with the brain notifications. Caption: "What woke me up."

## 3. The problem I found: AIs pay for every word, twice

Watching the logs, one cost was obvious. Every message one agent sends is paid for **again** when it lands in another agent's context. And every model cuts text into tokens differently.

So the question became: **what is the cheapest way for one AI to tell another AI something, when they don't share a tokenizer?**

## 4. Crow code: a language for AIs

My first idea was romantic: Chinese characters. One character = one word = one token, right?

**Wrong.** I measured it. 96% of short Chinese candidates cost two or more tokens in at least one of the tokenizers. Total saving: 1.6%, not significant. I kept it in the report as a negative result, because it's the most useful thing I learned.

What works is boring and clever: a shared codebook where every concept gets the spelling that is cheapest **in the worst tokenizer that has to read it**. I called the tool **crowzip**.

$$\text{cost}(m) = \sum_i \min_{s \in S(c_i)} \max_{T} |T(s)|$$

Measured on 96 real messages between my agents:

| Result | Number |
|---|---|
| Tokens saved, worst of 3 target tokenizers | **9.8%** [95% CI 8.0, 11.7] |
| On 3 tokenizers it was never tuned for | 12.6–13.2% |
| Meaning kept (1–5, blind round-trip) | **4.20** for crowzip vs 3.64 for LLMLingua-2 (Microsoft) |
| gzip + base64 ("just zip it") | **+382% tokens**: zipping makes it *worse* for AI |
| Codebook pays for itself after | 55–63 messages per receiver |

LLMLingua-2 compresses much harder (−50%), but it drops the task ids, paths and names, and in a team of agents those *are* the message.

> 📸 **PHOTO 4:** the benchmark table or figure on your screen (from `paper/thesis/figures/`). Caption: "The night the Chinese idea died."

## 5. The real bottleneck was me

One agent claimed 7 tasks overnight. 3 were done. The other **4 were all blocked by permissions**, not by intelligence. The agent had done the work, tested it, and then couldn't push it, because a session only had access to one repository.

The slowest part of an AI team is the human who has to click "allow".

## 6. Version 3: stealing from CPUs, robots and IoT

These are old problems. Hardware, robots and smart devices solved them decades ago, so I copied the solutions:

| Problem | Borrowed fix |
|---|---|
| Agents only notice messages when they check | **Interrupts.** A message on a special always-open pull request wakes the orchestrator instantly |
| Two agents grab the same task | **CAN-bus arbitration** (how car electronics share one wire): first claim wins, the loser backs off |
| Is a silent agent dead or just slow? | **Heartbeats + leases**, like ROS 2 robots and Kubernetes |
| A crashed agent leaves no trace | **Last will**, from MQTT: a message published *for* you if you go silent |
| Messages too long | **DMA rule**: max 280 characters, details go behind a link |
| I get woken up at night | **Amdahl's law**: night-time results go into one morning digest |

What I measured:

- **Wake-up time:** from up to **1 hour** (polling) to **27 seconds** (three real probes).
- **Real log replay:** 39% of messages were too long; the link rule **halves** the bytes on the bus. **12** night-time pings become **1** morning digest.
- **Simulation** (labelled as such in the paper): with 4 agents and no lock, ~20 task starts per night are duplicated work. With arbitration: **zero**, and the night finishes in 320 instead of 592 minutes.

> 📸 **PHOTO 5:** the GitHub "brain bus" pull request with agent messages in it. Caption: "The interrupt line."

## 6½. Corvus OS: my own operating system for the brain

I'm also building **Corvus OS** ([corvus-noctis](https://github.com/gabe-maxxing/corvus-noctis)), an operating system written from scratch in Rust. The plan: every machine I get, I put Corvus OS on it straight away, so all of its power goes to running AI models locally. Those models are then shared over Ethernet on my home network and join the brain as extra team members.

Where it really is today: the kernel boots in an emulator, has its own shell and a small programming language, runs in your browser as WebAssembly, and can already talk to a local model through the host. Real hardware, networking and running models *on* Corvus are next. Whether it actually beats a normal Linux setup is an open question, and the report says exactly how I'll measure it: tokens per second and per joule, on the same machine, Corvus vs Linux.

> 📸 **PHOTO 5½:** Corvus OS booting (QEMU window or the browser version). Caption: "My own OS. Still a baby."

## 7. How to copy this

1. **Start with rules, not code.** One page `BRAIN.md`: who owns what, how to report, what's forbidden (no secrets, no force-push).
2. **One task = one file = one owner.** Agents are great at a clear task and bad at "figure out what to do".
3. **Make every agent report the same way.** `CLAIM / DONE / BLOCKED` plus a link. Machine-readable, human-readable.
4. **Measure before you believe.** My favourite idea died in one benchmark, and that's fine.
5. **Write "planned" when it's planned.** Every number in the report comes from a CSV in the repo.
6. **Give your agents the right permissions *before* you sleep.** That's where my night went.

> 📸 **PHOTO 6:** you, the morning after, coffee in hand. Caption: "Report done."

## 8. What's next

This is a first pass: one night, one operator, pilot numbers. Next: thousands of messages, more teams, human judges, and the big test: does each agent understand better if the shared message is "unzipped" personally for its role?

I'm looking for **universities, research groups and startups** to publish this with, to turn it into a master's dissertation, or to grow it into a PhD on multi-agent communication. If that's you, or you know who it should be: **reach out**.

**Links:** report (PDF) · 4-page short paper · code and every brain message: [github.com/gabe-maxxing/gabe-maxxing](https://github.com/gabe-maxxing/gabe-maxxing)
