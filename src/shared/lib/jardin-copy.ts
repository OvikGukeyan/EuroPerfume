type VoucherClipboard = Pick<Clipboard, "writeText">;

export async function copyJardinVoucherCode(
  value: string,
  clipboard: VoucherClipboard | undefined,
  selectForManualCopy: () => void,
): Promise<"copied" | "manual"> {
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(value);
      return "copied";
    } catch {
      // For example, some embedded browsers deny clipboard permissions.
    }
  }
  selectForManualCopy();
  return "manual";
}
