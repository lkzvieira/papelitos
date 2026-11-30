// Prints the SQL that (re)seeds public.suggestions from src/data/suggestions.ts.
// Run: npx tsx scripts/gen_suggestions_sql.ts > ../supabase/seed_suggestions.sql
import { SUGGESTIONS } from "../src/data/suggestions"
const q = (s: string) => `'${s.replace(/'/g, "''")}'`
const rows: string[] = []
for (const lang of ["pt", "en"] as const)
  for (const s of SUGGESTIONS[lang]) rows.push(`(${q(s.text)}, ${q(lang)}, ${q(s.category)})`)
console.log(`insert into public.suggestions (text, lang, category) values\n${rows.join(",\n")}\non conflict (norm, lang) do nothing;`)
