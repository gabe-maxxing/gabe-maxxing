# T26 · arXiv-ready paper + reproducible artifact
Owner: Claude Code (writing) · Codex (artifact) · Repo: gabe-maxxing/gabe-maxxing paper/

1. Rewrite paper-short.md into an 8-page workshop paper (ACL/NeurIPS style): one clear claim, related work done properly (LLMLingua 1/2, gist tokens, AutoCompressors, agent protocols A2A/MCP/ACP, KQML), the T24/T25 numbers, limitations up front.
2. Theory paragraph: frame the min–max codebook as robust optimization over a tokenizer family, and state the guarantee it gives (worst-case cost ≤ cost under any single tokenizer in the family).
3. Artifact: `make reproduce` (Docker) regenerates every table and figure from raw data in < 30 min on CPU. Publish the dataset (with licenses) on Hugging Face.
4. arXiv category cs.MA (cross-list cs.CL). A first-time submitter needs an endorsement → BLOCKED with the exact ask for Gabe (who to ask, a one-paragraph request).
