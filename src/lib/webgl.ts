let supported: boolean | undefined;

/** Whether this browser can show 3D at all. Checked once, in the browser only. */
export function hasWebGl(): boolean {
  if (supported === undefined) {
    try {
      supported = document.createElement('canvas').getContext('webgl2') !== null;
    } catch {
      supported = false;
    }
  }
  return supported;
}
