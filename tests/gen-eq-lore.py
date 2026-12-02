import re, json, sys
src = open('/home/claude/rr-vault/docs/EQUIPMENT_CAMP_MARKET_LORE_TH.md', encoding='utf-8').read()
items = {}
for m in re.finditer(r'^- `(eq_[A-Za-z0-9_]+)` \*\*(.+?)\*\* — (.+)$', src, re.M):
    items[m.group(1)] = m.group(3).strip()
def bold(label):
    m = re.search(r'^\*\*' + re.escape(label) + r':\*\* (.+)$', src, re.M); return m.group(1).strip()
museum = {'hall': bold('พิพิธภัณฑ์'), 'motto': bold('คำจารึก'), 'rite': bold('พิธีอมตะ')}
buyers = {m.group(1).strip(): m.group(2).strip() for m in re.finditer(r'^- \*\*(.+?):\*\* (.+)$', src, re.M)}
merchant = bold('พ่อค้าอุปกรณ์วันอาทิตย์')
places = {'โรงตีเหล็ก':'smith','ไร่นา':'farm','สวนผลไม้':'garden','ปากเหมือง':'mine','ครัวในแคมป์':'cook','ลานฝึก':'train','ศาลาบนเขา':'pray','ห้องสมุดพ่อมด':'study'}
camp = {}
for m in re.finditer(r'^\| (.+?) \| (.+?) \| (.+?) \|$', src, re.M):
    p = m.group(1).strip()
    if p in places:
        who, _, line = m.group(3).partition(':')
        camp[places[p]] = {'place': p, 'story': m.group(2).strip(), 'who': who.strip(), 'line': line.strip()}
print(len(items), len(buyers), len(camp), file=sys.stderr)
assert len(items)==96 and len(buyers)==8 and len(camp)==8
J = lambda o: json.dumps(o, ensure_ascii=False, indent=1)
out = f"""/* Generated from docs/EQUIPMENT_CAMP_MARKET_LORE_TH.md (python3 tests/gen-eq-lore.py). Edit the doc, then regenerate. */
/** one story per equipment id */
export const ITEM_LORE = {J(items)}
/** the museum hall, its inscription and the Immortal rite */
export const MUSEUM_LORE = {J(museum)}
/** market buyers by the name used in BUYERS (equip.js) */
export const BUYER_LORE = {J(buyers)}
/** the Sunday equipment merchant */
export const MERCHANT_LORE = {J(merchant)}
/** camp work places by routine id (camp.js ROUTINES): place name, story, and a short line */
export const CAMP_LORE = {J(camp)}
"""
open('/home/claude/rr-vault/src/lib/eqLore.js','w',encoding='utf-8').write(out)
