import { renderToStaticMarkup as r } from "react-dom/server"
import { writeFileSync } from "node:fs"
import { Avatar, AVATAR_KEYS, Bowl } from "../../src/ui/avatars"
import { ClayDefs } from "../../src/ui/clay"
import { Icon, ICONS } from "../../src/ui/icons"
const o: Record<string,string> = {}
for (const k of AVATAR_KEYS) for (const m of ["n","h","s"] as const) o[k+"-"+m] = r(<Avatar id={k} mood={m} />)
for (const m of ["happy","cheer","sleepy","lost"] as const) o["tigela-"+m] = r(<Bowl mood={m} />)
ICONS.forEach((e,i)=>{ o["icone-"+i+e] = r(<Icon e={e} />) })
writeFileSync("check.json", JSON.stringify({defs:r(<ClayDefs />), o}))
