# Sequential Five-Lever Waterfall for Cost Optimization

Optimization savings are calculated per workload line in a strict sequential order: **Model Downgrade → Routing → Prompt Caching → Batch Pricing → Meterline Committed Capacity (20% off)**, ensuring that `Baseline Spend - Σ(Lever Savings) = Optimised Spend` holds with zero double-counting.

Routing follows explicit quality-tier guardrails:
- **`must stay frontier`**: Downgrades only to the cheapest qualifying flagship model (never upgrading cost); Routing is `0%` (`$0` savings) to honor the frontier constraint.
- **`good enough is fine`**: Downgrades to the cheapest qualifying mid-tier model (never upgrading cost); Routing applies a deterministic `ROUTING_SPLIT_BY_TASK` heuristic (`classification/extraction: 0.50`, `chat: 0.40`, `summarisation: 0.35`, `RAG/Q&A: 0.30`, `code generation: 0.20`, `agentic/multi-step: 0.15`), preferring the same provider's cheapest qualifying smallest model and falling back cross-provider only when necessary (flagged in UI). If the Step-1 target model is already smallest-tier, Routing is `0%`.
- **`cheapest that works`**: Downgrades 100% of traffic to the cheapest qualifying smallest-tier model; Routing is `0%` (`$0` savings) to prevent double-counting.

## Considered Options

- **Apply Prompt Caching & Batch before Routing**: Simpler to compute on a single model, but miscalculates cache and batch discounts when routed requests move to a smaller model with different cache/batch support or rates.
- **Flat 40% routing split across all tasks under `good enough is fine`**: Overstates safe routing potential for `code generation` and `agentic/multi-step` workflows while understating routine `classification/extraction`.

## Consequences

- Prompt Caching and Batch Pricing are always evaluated against the post-downgrade and post-routing target model(s) and their real published rates (`0%` where unsupported).
- Routing savings are clamped to `>= 0` and assume lightweight rule/metadata-based triage (e.g., endpoint, length, heuristics), excluding separate classifier-model cost or latency overhead (disclosed in UI and `ARCHITECTURE.md`).
- Meterline's 20% committed-capacity discount applies last to remaining list-price spend and is displayed distinctly from self-serve API optimizations.
