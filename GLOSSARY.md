# TokenTrim (Meterline Cost Optimizer)

Domain vocabulary for **TokenTrim**, a deterministic LLM cost optimization calculator and lead-generation tool built by **Meterline**.

## Language

**TokenTrim**:
The free web application that analyzes an engineering team's **Workload** and calculates deterministic savings across pricing and model **Levers**.
_Avoid_: Cost calculator, estimator, Meterline app

**Meterline**:
The commercial platform behind **TokenTrim** that offers a 20% committed-capacity API discount and a cross-provider routing gateway.
_Avoid_: The app, the calculator

**Workload**:
A collection of one or more **Workload Lines** representing an organization's monthly LLM usage.
_Avoid_: Project, stack, configuration

**Workload Line**:
A single LLM use case within a **Workload**, defined by its current model, monthly request volume, average input/output tokens, **Task Type**, **Quality Requirement**, repeated-prefix share, and 24-hour deferrable traffic share.
_Avoid_: Row, item, job, prompt line

**Task Type**:
One of the six canonical use-case categories for a **Workload Line**: `chat`, `classification/extraction`, `summarisation`, `code generation`, `RAG/Q&A`, or `agentic/multi-step`.
_Avoid_: Category, use case, workload kind

**Quality Requirement**:
The minimum capability bar for a **Workload Line**: `must stay frontier`, `good enough is fine`, or `cheapest that works`.
_Avoid_: Tier preference, accuracy level

**Model Tier**:
A provider model's capability classification (`Flagship`, `Mid-tier`, or `Smallest`) grounded in public benchmarks and provider documentation.
_Avoid_: Size, class, bracket

**Baseline Spend**:
The current monthly LLM cost calculated from the **Workload's** reported models, token volumes, and published list prices before any **Lever** is applied.
_Avoid_: Current bill, starting price, raw cost

**Optimised Spend**:
The projected monthly LLM cost remaining after applying all eligible **Levers** in the sequential waterfall.
_Avoid_: Final bill, discounted price

**Lever**:
One of the five deterministic cost-reduction mechanisms applied sequentially to a **Workload Line**: Model Downgrade, Routing, Prompt Caching, Batch Pricing, and Committed Capacity.
_Avoid_: Discount, optimization rule, savings toggle

**Report**:
A saved, privacy-stripped snapshot of a **Workload's** **Baseline Spend**, **Optimised Spend**, and per-**Lever** breakdown published at a shareable public URL.
_Avoid_: Result page, export, summary

**Lead**:
A visitor contact record (email and optional company, role, and spend band) linked to a **Report** and never exposed on public routes.
_Avoid_: User, customer, signup
