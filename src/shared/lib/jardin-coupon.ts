export const isJardinCode = (code?: string) => /^JARDIN-/i.test(code?.trim() ?? "");
