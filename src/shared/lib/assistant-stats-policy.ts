/** undefined means role resolution failed; null means anonymous visitor. */
export function shouldRecordAssistantStats(environment: string | undefined, role: string | null | undefined, adminRole: string): boolean {
  return environment === 'production' && role !== undefined && role !== adminRole;
}
