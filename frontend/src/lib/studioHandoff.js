// The quick upload card can hand its details to Upload Studio before both files are in.
// The full screen Studio only opens when a beat and artwork are both ready (from the card or
// already picked in the Studio); otherwise the producer stays on the page to pick what's missing.
export function handoffCanOpenStudio(handoff, current = {}) {
  if (!handoff) return false;
  const haveAudio = Boolean((handoff.audioFile && handoff.audioFileId) || current.audioFileId);
  const haveImage = Boolean((handoff.imageFile && handoff.imageFileId) || current.imageFileId);
  return haveAudio && haveImage;
}
