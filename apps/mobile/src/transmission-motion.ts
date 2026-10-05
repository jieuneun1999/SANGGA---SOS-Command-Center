export function shouldPulseTransmission(
  reduceMotion: boolean | null,
  appIsActive: boolean,
): boolean {
  return reduceMotion === false && appIsActive;
}
