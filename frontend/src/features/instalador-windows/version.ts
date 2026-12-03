const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;

export function versionInstalada(agente: string) {
  return /(?:^|\s)ValesWindows\/(\d{1,5}\.\d{1,5}\.\d{1,5})(?:\s|$)/.exec(
    agente,
  )?.[1];
}

export function esVersionMasReciente(disponible: string, instalada: string) {
  if (!VERSION.test(disponible) || !VERSION.test(instalada)) return false;

  const nueva = disponible.split(".").map(Number);
  const actual = instalada.split(".").map(Number);
  const diferencia = nueva.findIndex(
    (parte, indice) => parte !== actual[indice],
  );
  return diferencia !== -1 && nueva[diferencia] > actual[diferencia];
}
