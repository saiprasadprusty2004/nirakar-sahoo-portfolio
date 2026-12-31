function memoryGB() {
  const device = navigator as Navigator & { deviceMemory?: number };
  return device.deviceMemory ?? 8;
}

// Start conservatively on small devices, then use actual frame times to
// catch slow GPUs on machines with more cores. Never assume a 60 Hz display.
export function modestDevice() {
  return (
    (navigator.hardwareConcurrency || 8) <= 4 ||
    memoryGB() <= 4 ||
    // A phone can report eight logical cores while driving a 3x screen.
    (navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches)
  );
}

export function framePressure() {
  let fast = 0,
    debt = 0,
    cooldown = 0;
  return (seconds: number) => {
    if (seconds <= 0 || seconds > 0.1) return false;
    // Back off during a burst of missed frames. Always retest at full
    // speed so a busy theme switch cannot slow down the rest of the visit.
    if (cooldown > 0) {
      cooldown -= seconds;
      return true;
    }
    if (seconds < 0.011) fast = Math.min(12, fast + 1);
    // A single cold frame, focus change or resize shouldn't lower quality.
    const budget = fast >= 10 ? 0.012 : 0.021;
    debt = Math.max(0, debt + (seconds > budget ? 1 : -0.5));
    if (debt < 12) return false;
    debt = 0;
    fast = 0;
    cooldown = 0.6;
    return true;
  };
}
