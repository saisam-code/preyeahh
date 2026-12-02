const FACT_FIELDS = [
  ["startingIncome", "Starting income", (reality) => reality.salaryRange?.starting],
  ["midIncome", "Mid-career income", (reality) => reality.salaryRange?.mid],
  ["experiencedIncome", "Experienced income", (reality) => reality.salaryRange?.experienced],
  ["demand", "Demand", (reality) => reality.demandLevel],
  ["competition", "Competition", (reality) => reality.competitionLevel],
];

export function getCareerRoleFacts(reality = {}) {
  return FACT_FIELDS.flatMap(([key, label, read]) => {
    const fact = read(reality);
    if (!fact || typeof fact.value !== "string" || !fact.value.trim()) return [];
    const kind = fact.kind || "UNVERIFIED";
    if (kind === "UNVERIFIED" || kind === "AI_GENERATED") return [];
    return [{
      key,
      label,
      value: fact.value.trim(),
      kind,
      source: typeof fact.source === "string" ? fact.source : "",
    }];
  });
}
