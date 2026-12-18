// Which upload the producer picked last ("still" = quick upload, "moving" = Upload Studio).
const KEY = "smb.uploadKind";
const KINDS = ["still", "moving"];

export function readUploadKind() {
  try {
    const value = window.localStorage.getItem(KEY);
    return KINDS.includes(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveUploadKind(kind) {
  try {
    if (KINDS.includes(kind)) window.localStorage.setItem(KEY, kind);
  } catch {
    // private mode or storage full: the choice just isn't remembered
  }
}
