// Retired: the dashboard uses the owner-authorized server action.
export async function POST() {
  return new Response(null, { status: 410, headers: { "Cache-Control": "no-store" } });
}
