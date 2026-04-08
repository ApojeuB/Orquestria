export function renderTagList(items, emptyLabel = "Nenhum") {
  if (!items?.length) return `<span class="muted">${emptyLabel}</span>`;
  return items.map((item) => `<span class="inline-tag">${item}</span>`).join("");
}

export function formatUnitRole(unit) {
  if (unit.type === "core") return "Nucleo";
  if (unit.isMage) return "Mago Real";
  if (unit.type === "creature") return "Criatura";
  return unit.evolved ? unit.variantPath : "Base";
}

export function formatVersionBadge(betaVersion, schemaVersion) {
  return `Mapa Tatico • beta ${betaVersion} • schema ${schemaVersion}`;
}
