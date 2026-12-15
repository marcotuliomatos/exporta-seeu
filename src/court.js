function normalizeCourt(value) {
  return value?.normalize('NFKC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('pt-BR') ?? '';
}

export function courtRelation(document) {
  const activeCourts = document.querySelectorAll('#areaatuacao');
  const labels = [...document.querySelectorAll('#informacoesProcessuais label')]
    .filter(label => /^ju[ií]zo\s*:?$/i.test(label.textContent.trim()));
  if (activeCourts.length !== 1 || labels.length !== 1) return 'unknown';
  const active = normalizeCourt(activeCourts[0].textContent);
  const process = normalizeCourt(labels[0].closest('td')?.nextElementSibling?.textContent);
  if (!active || !process) return 'unknown';
  return active === process ? 'same' : 'different';
}
