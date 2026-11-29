# Draft email — NOT SENT

**To:** Bo Kang, Tijl De Bie
**From:** Gabriel Van Langenhove (Corvus, corvus.gent) · gabriel@corvus.gent
**Subject:** Tokenizer-aware compression for messages between LLM agents — would you help turn it into a paper?

---

Dear Bo, dear Tijl,

My name is Gabriel Van Langenhove. I run Corvus, a one-person studio in Ghent (corvus.gent), where a dozen paid, free and local LLM agents coordinate over a free public message bus, so every token one agent sends is paid for again by every agent that reads it. To cut that cost, I built crowzip: a codebook that, for each concept, picks the spelling with the lowest worst-case token count across several tokenizers. On 96 real agent messages it saves 9.8% of tokens and transfers to three tokenizers it never saw. The result I find most interesting: in a judged round trip it preserves meaning clearly better than LLMLingua-2 (4.20 vs 3.64 out of 5, paired sign test p = 0.0009), because it keeps the names, paths and task ids that coordination depends on. The code, raw data and a workshop draft that marks every unmeasured result as TODO are public at https://github.com/gabe-maxxing/gabe-maxxing (draft: paper/crow-code-draft.md). I know the evaluation is still small and the method is young, and I would value your view on how to make it rigorous enough to publish. Would you have 20 minutes for a call in the next two weeks to tell me whether this is worth turning into a paper together?

Best regards,
Gabriel Van Langenhove
Corvus · corvus.gent
