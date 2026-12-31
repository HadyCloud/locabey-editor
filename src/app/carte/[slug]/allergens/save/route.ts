import { z } from "zod";
import { ALLERGEN_KEYS } from "@/menu/allergens";
import { listChanges } from "@/menu/changes";
import { tickAllergens } from "@/menu/edit";
import { requireSite } from "@/sites/access";
import { editDraft } from "@/sites/publish";

const ticksSchema = z
  .array(z.object({ id: z.string(), allergen: z.enum(ALLERGEN_KEYS), on: z.boolean() }))
  .min(1)
  .max(500);

/** Boxes of the table of allergens, saved in the draft. Answers how many changes wait for the publication. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { ctx } = await requireSite((await params).slug);
  const refuse = (message: string, status: number) => Response.json({ message }, { status });
  const ticks = ticksSchema.safeParse(await request.json().catch(() => null));
  if (!ticks.success) return refuse("Ces cases n'ont pas pu être lues : rechargez la page.", 400);
  let changes = 0;
  const result = await editDraft(ctx, ({ base, content }) => {
    const ticked = tickAllergens(content, ticks.data);
    if (ticked.ok) changes = listChanges(base, ticked.menu).length;
    return ticked;
  });
  return result.ok ? Response.json({ changes }) : refuse(result.message, 409);
}
