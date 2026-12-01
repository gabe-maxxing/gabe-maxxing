"""Compress every message with LLMLingua-2 (Pan et al., 2024) so the benchmark can compare against it.
Model: microsoft/llmlingua-2-bert-base-multilingual-cased-meetingbank, CPU, rates 0.5 and 0.33."""
import csv, os, sys
from llmlingua import PromptCompressor
HERE = os.path.dirname(os.path.abspath(__file__))
rows = list(csv.DictReader(open(os.path.join(HERE, "..", "data", "messages.csv"))))
pc = PromptCompressor(model_name="microsoft/llmlingua-2-bert-base-multilingual-cased-meetingbank",
                      use_llmlingua2=True, device_map="cpu")
out = os.path.join(HERE, "..", "data", "llmlingua2.csv")
with open(out, "w", newline="") as f:
    w = csv.writer(f); w.writerow(["id", "rate", "text"])
    for r in rows:
        for rate in (0.5, 0.33):
            c = pc.compress_prompt(r["text"], rate=rate, force_tokens=["\n", "?", "→"])["compressed_prompt"]
            w.writerow([r["id"], rate, c])
print("wrote", out, file=sys.stderr)
