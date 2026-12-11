"""Extrait les données SRD 5.2 (CC-BY-4.0) du dépôt foundryvtt/dnd5e vers un JSON compact.

Usage : python3 build_srd.py <packs/_source> <fr.json> <sortie.json> [--pack dossier] [--dump textes.txt]

--pack écrit aussi un fichier par famille de données dans le dossier donné
(packages/packs/5e-srd/donnees), une entrée par ligne pour des diffs lisibles.
"""
import glob, html, json, os, re, sys
import yaml

SRC, FR_PATH, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
DUMP = sys.argv[sys.argv.index('--dump') + 1] if '--dump' in sys.argv else None
PACK = sys.argv[sys.argv.index('--pack') + 1] if '--pack' in sys.argv else None

def load(p):
    with open(p, encoding='utf-8') as f:
        return yaml.safe_load(f)

def adv(d):
    a = d['system'].get('advancement', []) or []
    return list(a.values()) if isinstance(a, dict) else a

def tid(uuid):
    return uuid.split('.')[-1]

# ---------- index de tous les éléments (id -> nom, document) ----------
INDEX = {}
for p in glob.glob(os.path.join(SRC, '**', '*.yml'), recursive=True):
    if p.endswith('_folder.yml'):
        continue
    try:
        d = load(p)
    except Exception:
        continue
    if isinstance(d, dict) and d.get('_id') and d.get('name'):
        INDEX.setdefault(d['_id'], d)

ABIL = {'str': 'Strength', 'dex': 'Dexterity', 'con': 'Constitution', 'int': 'Intelligence', 'wis': 'Wisdom', 'cha': 'Charisma'}
SKILL_EN = {'acr': 'Acrobatics', 'ani': 'Animal Handling', 'arc': 'Arcana', 'ath': 'Athletics', 'dec': 'Deception', 'his': 'History',
            'ins': 'Insight', 'itm': 'Intimidation', 'inv': 'Investigation', 'med': 'Medicine', 'nat': 'Nature', 'prc': 'Perception',
            'prf': 'Performance', 'per': 'Persuasion', 'rel': 'Religion', 'slt': 'Sleight of Hand', 'ste': 'Stealth', 'sur': 'Survival'}

ALLOWED = {'p', 'strong', 'em', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'caption', 'h3', 'h4', 'br'}

def clean(h, item=None):
    if not h:
        return ''
    h = re.sub(r'<section[^>]*class="secret"[^>]*>.*?</section>', '', h, flags=re.S)
    def embed(m):
        ref = m.group(1)
        if '.Activity.' in ref and item:
            aid = ref.split('.Activity.')[1].split(' ')[0]
            act = (item['system'].get('activities') or {}).get(aid)
            if act:
                return '<strong>%s.</strong> %s' % (act.get('name') or '', clean(act.get('description', {}).get('value', ''), item))
        target = INDEX.get(ref.split(' ')[0].split('.')[-1])
        if target and target.get('type') in ('feat',):
            return '<strong>%s.</strong> %s' % (target['name'], clean(target['system']['description']['value'], target))
        return ''
    h = re.sub(r'@Embed\[([^\]]*)\](\{[^}]*\})?', embed, h)
    h = re.sub(r'@UUID\[[^\]]*\]\{([^}]*)\}', r'\1', h)
    h = re.sub(r'@UUID\[([^\]]*)\]', lambda m: (INDEX.get(m.group(1).split('.')[-1]) or {}).get('name', ''), h)
    def ref(m):
        if m.group(3):
            return m.group(3)
        words = [w for w in m.group(1).split() if '=' not in w]
        return ' '.join(words).replace('-', ' ').title()
    h = re.sub(r'&(?:amp;)?Reference\[([^\]]+)\](\{([^}]*)\})?', ref, h)
    def roll(m):
        inner, label = m.group(1).strip(), m.group(3)
        if label:
            return label
        if inner.startswith('/damage'):
            parts = inner.split()
            dice = next((x for x in parts[1:] if re.match(r'^\d*d\d+', x)), '')
            typ = next((x.split('=')[1] for x in parts if x.startswith('type=')), next((x for x in parts[2:] if '=' not in x), ''))
            if not dice and item:
                for a in (item['system'].get('activities') or {}).values():
                    for dp in (a.get('damage', {}) or {}).get('parts', []):
                        dice = '%sd%s' % (dp.get('number') or 1, dp.get('denomination'))
                        typ = (dp.get('types') or [''])[0]
                        break
            return ('%s %s' % (dice, typ.title())).strip()
        if inner.startswith('/save'):
            ab = re.search(r'ability=(\w+)', inner)
            return '%s saving throw' % ABIL.get(ab.group(1), '') if ab else 'saving throw'
        if inner.startswith('/check'):
            ab = re.search(r'ability=(\w+)', inner); sk = re.search(r'skill=(\w+)', inner)
            s = ABIL.get(ab.group(1), '') if ab else ''
            return '%s (%s)' % (s, SKILL_EN.get(sk.group(1), '')) if sk else s
        if inner.startswith('lookup'):
            return ''
        if '@item.level' in inner:
            return inner.replace('@item.level', 'the spell’s level')
        return inner
    h = re.sub(r'\[\[(.*?)\]\](\{([^}]*)\})?', roll, h)
    h = re.sub(r'@\w+\[[^\]]*\](\{([^}]*)\})?', lambda m: m.group(2) or '', h)
    # liste blanche de balises, sans attributs
    def tag(m):
        close, name = m.group(1), m.group(2).lower()
        return '<%s%s>' % (close, name) if name in ALLOWED else ''
    h = re.sub(r'<(/?)([a-zA-Z0-9]+)[^>]*>', tag, h)
    h = re.sub(r'<p>\s*</p>', '', h)
    h = h.replace(', currently )', ')').replace(', currently)', ')')
    return h.strip()

def uses_of(s):
    u = s.get('uses') or {}
    if not u.get('max'):
        return None
    rec = [{'p': r.get('period'), 't': r.get('type'), 'f': r.get('formula')} for r in (u.get('recovery') or [])]
    return {'max': str(u['max']), 'rec': rec}

FEATURES, FEATS, SPELLS, ITEMS = {}, {}, {}, {}

# ---------- effets actifs (normalisés) ----------
MOVE_KEYS = {'fly', 'swim', 'climb'}
def norm_key(k, v):
    m = re.match(r'system\.bonuses\.(mwak|rwak|msak|rsak)\.(attack|damage)$', k)
    if m: return ('atk.' if m.group(2) == 'attack' else 'dmg.') + m.group(1)[:2]
    m = re.match(r'system\.rolls\.damage\.(mwak|rwak|msak|rsak)\.bonus$', k)
    if m: return 'dmg.' + m.group(1)[:2]
    m = re.match(r'system\.abilities\.(\w+)\.(check|save)\.roll\.mode$', k)
    if m: return 'mode.%s.%s' % (m.group(2), m.group(1))
    m = re.match(r'system\.abilities\.(\w+)\.bonuses\.(save|check)$', k)
    if m: return '%s.%s' % (m.group(2), m.group(1))
    m = re.match(r'system\.skills\.(\w+)\.(bonuses\.check|roll\.bonus)$', k)
    if m: return 'skill.' + m.group(1)
    m = re.match(r'system\.attributes\.movement\.(?:speeds\.)?(fly|swim|climb)$', k)
    if m: return 'move.' + m.group(1)
    m = re.match(r'system\.attributes\.senses\.(darkvision|truesight)$', k)
    if m: return 'sense.' + m.group(1)
    return {'system.attributes.ac.bonus': 'ac', 'system.attributes.ac.min': 'acMin', 'system.bonuses.abilities.save': 'save',
            'system.bonuses.abilities.check': 'check', 'attack': 'mode.atk', 'system.attributes.death.roll.mode': 'mode.death',
            'system.attributes.hp.tempmax': 'hpMax', 'system.attributes.init.bonus': 'init', 'system.attributes.movement.bonus': 'speed',
            'system.attributes.movement.multiplier': 'speedMult', 'system.traits.dr.value': 'dr', 'system.traits.di.value': 'di',
            'system.traits.ci.value': 'ci', 'system.magicalBonus': 'wpn', 'activities[attack].attack.bonus': 'wpnAtk',
            'flags.dnd5e.weaponCriticalThreshold': 'crit'}.get(k)

def effects_of(d, ident_map=None):
    s = d['system']
    linked, cons = {}, {}
    for a in (s.get('activities') or {}).values():
        for e in a.get('effects') or []:
            linked[e.get('_id')] = True
            for t in ((a.get('consumption') or {}).get('targets') or []):
                if t.get('type') == 'itemUses' and str(t.get('value')) == '1':
                    tg = t.get('target') or ''
                    cons[e.get('_id')] = 'self' if not tg else ('ident:' + tg.split(':')[-1])
    out = []
    for e in d.get('effects') or []:
        chs = (e.get('system') or {}).get('changes') or e.get('changes') or []
        ch = []
        for c in chs:
            k = norm_key(c['key'], c.get('value'))
            if not k:
                continue
            ch.append([k, c.get('type', c.get('mode')), c.get('value')])
        dur = (e.get('duration') or {})
        sec = dur.get('value')
        if sec is not None:
            sec = sec * {'seconds': 1, 'rounds': 6, 'turns': 6, 'minutes': 60, 'hours': 3600, 'days': 86400}.get(dur.get('units') or 'seconds', 1)
        st = e.get('statuses') or []
        out.append({'n': e.get('name'), 'd': sec, 'tr': bool(e.get('transfer')), 'dis': bool(e.get('disabled')),
                    'lk': bool(linked.get(e.get('_id'))), 'st': st, 'ch': ch, 'c': cons.get(e.get('_id'), '')})
    return out

def rolls_of(d):
    out = []
    for a in (d['system'].get('activities') or {}).values():
        if a.get('type') == 'heal' and a.get('healing') and a['healing'].get('denomination'):
            h = a['healing']
            out.append({'k': 'heal', 'nm': a.get('name') or '', 'n': h.get('number') or 1, 'f': int(h.get('denomination')), 'b': h.get('bonus') or '',
                        'sc': (h.get('scaling') or {}).get('number') or 0, 't': (h.get('types') or [''])[0]})
        if a.get('type') in ('damage', 'save', 'attack') and a.get('damage'):
            for p in (a['damage'].get('parts') or [])[:1]:
                if not p.get('denomination'):
                    continue
                out.append({'k': 'dmg', 'nm': a.get('name') or '', 'n': p.get('number') or 1, 'f': int(p.get('denomination')), 'b': p.get('bonus') or '',
                            'sc': (p.get('scaling') or {}).get('number') or 0, 'cm': (p.get('scaling') or {}).get('mode') or '', 't': (p.get('types') or [''])[0],
                            'sv': ((a.get('save') or {}).get('ability') or [''])[0] if isinstance((a.get('save') or {}).get('ability'), list) else ((a.get('save') or {}).get('ability') or ''),
                            'at': (a.get('attack') or {}).get('type', {}).get('value', '') if a.get('type') == 'attack' else ''})
    return out


def scale_id(a):
    """Identifiant d'une valeur par niveau. Vide dans Foundry : il le déduit du nom (« Rages » → rages)."""
    ident = (a.get('configuration') or {}).get('identifier')
    return ident or re.sub(r'[^a-z0-9]+', '-', (a.get('name') or a.get('title') or '').lower()).strip('-')

def scale_values(cf):
    """Valeurs par niveau d'un ScaleValue : nombre, dé (« d8 ») ou, pour une recharge, la période."""
    sv, faces = {}, None
    for lv, v in sorted((cf.get('scale') or {}).items(), key=lambda x: int(x[0])):
        if cf.get('type') == 'dice':
            # Foundry ne répète pas les faces d'un palier à l'autre : « 1d6 » puis « number: 2 » = 2d6.
            faces = v.get('faces') or faces
            sv[int(lv)] = '%sd%s' % (v.get('number') or '', faces)
        elif 'value' in v:
            sv[int(lv)] = v['value']
        elif v.get('period'):
            sv[int(lv)] = v['period']
    return sv

def add_feature(uuid):
    i = tid(uuid)
    d = INDEX.get(i)
    if not d:
        return None
    if i not in FEATURES:
        s = d['system']
        f = {'en': d['name'], 'desc': clean(s['description']['value'], d), 'ident': s.get('identifier') or ''}
        ef = effects_of(d)
        if ef: f['eff'] = ef
        u = uses_of(s)
        if u:
            f['uses'] = u
        grants, choices = [], []
        for a in adv(d):
            c = a.get('configuration', {}) or {}
            if a['type'] == 'ItemGrant' and c.get('spell'):
                sp = c['spell']
                grants.append({'lvl': a.get('level') or 0, 'spells': [tid(x['uuid']) for x in c.get('items', [])],
                               'free': (sp.get('uses') or {}).get('max') or '', 'per': (sp.get('uses') or {}).get('per') or ''})
            if a['type'] == 'ItemChoice':
                pool = [tid(x['uuid']) for x in c.get('pool', [])]
                sub = (c.get('restriction') or {}).get('subtype')
                for lv, ch in (c.get('choices') or {}).items():
                    if not ch.get('count'):
                        continue
                    choices.append({'lvl': int(lv), 'n': ch.get('count', 1), 'pool': pool, 'sub': sub or ''})
                for p in pool:
                    add_feature('x.' + p)
        if grants:
            f['grants'] = grants
        if choices:
            f['choices'] = choices
        # Valeurs par niveau portées par l'aptitude elle-même (@scale.action-surge.uses…).
        scales = {scale_id(a): scale_values(a.get('configuration') or {}) for a in adv(d) if a['type'] == 'ScaleValue'}
        if scales and s.get('identifier'):
            f['scale'] = {'id': s['identifier'], 'values': scales}
        FEATURES[i] = f
    return i

def add_feat(d):
    s = d['system']
    FEATS[d['_id']] = {'en': d['name'], 'cat': (s.get('type') or {}).get('subtype') or 'general', 'desc': clean(s['description']['value'], d)}
    ef = effects_of(d)
    if ef: FEATS[d['_id']]['eff'] = ef
    u = uses_of(s)
    if u:
        FEATS[d['_id']]['uses'] = u

for p in glob.glob(os.path.join(SRC, 'feats24', '**', '*.yml'), recursive=True):
    if not p.endswith('_folder.yml'):
        add_feat(load(p))


# ---------- sorts ----------
SPELL_CLASSES = {}
journal = load(os.path.join(SRC, 'content24', 'chapter-7', 'spells.yml'))
for page in journal['pages']:
    if page.get('type') == 'spells' and (page.get('system') or {}).get('type') == 'class':
        cid = page['system']['identifier']
        for ref in page['system']['spells']:
            SPELL_CLASSES.setdefault(tid(ref), []).append(cid)

TIME = {'action': 'action', 'bonus': 'bonus', 'reaction': 'reaction', 'minute': 'minute', 'hour': 'hour', 'special': 'special'}
for p in glob.glob(os.path.join(SRC, 'spells24', '**', '*.yml'), recursive=True):
    if p.endswith('_folder.yml') or 'supplemental' in p:
        continue
    d = load(p); s = d['system']
    if d.get('type') != 'spell':
        continue
    desc = clean(s['description']['value'], d)
    higher = ''
    m = re.search(r'<p>(?:<em>)?<strong>(Using a Higher-Level Spell Slot|Cantrip Upgrade)\.\s*</strong>(?:</em>)?\s*(.*?)</p>', desc, re.S)
    if m:
        higher = m.group(2).strip()
        desc = desc.replace(m.group(0), '').strip()
    act, dur, rng = s.get('activation') or {}, s.get('duration') or {}, s.get('range') or {}
    props = s.get('properties') or []
    SPELLS[d['_id']] = {
        'en': d['name'], 'lvl': s.get('level', 0), 'school': s.get('school'),
        'time': [act.get('type'), act.get('value'), act.get('condition') or ''],
        'range': [rng.get('units'), rng.get('value'), rng.get('special') or ''],
        'dur': [dur.get('units'), dur.get('value')],
        'v': 'vocal' in props, 's': 'somatic' in props, 'm': ((s.get('materials') or {}).get('value') or '') if 'material' in props else '',
        'conc': 'concentration' in props, 'rit': 'ritual' in props,
        'desc': desc, 'higher': higher, 'cls': sorted(set(SPELL_CLASSES.get(d['_id'], []))),
    }
    ef = effects_of(d)
    if ef: SPELLS[d['_id']]['eff'] = ef
    ro = rolls_of(d)
    if ro: SPELLS[d['_id']]['rolls'] = ro

# ---------- équipement ----------
for p in glob.glob(os.path.join(SRC, 'equipment24', '**', '*.yml'), recursive=True):
    if p.endswith('_folder.yml'):
        continue
    d = load(p); s = d['system']
    if s.get('rarity'):
        continue
    it = {'en': d['name'], 'k': d.get('type')}
    t = (s.get('type') or {}).get('value')
    if d.get('type') == 'equipment' and s.get('armor') and t in ('light', 'medium', 'heavy', 'shield'):
        it.update({'k': 'armor', 'cat': t, 'ac': (s['armor'] or {}).get('value'), 'dex': (s['armor'] or {}).get('dex')})
    if d.get('type') == 'weapon':
        b = (s.get('damage') or {}).get('base') or {}
        it.update({'k': 'weapon', 'cat': t, 'dmg': '%sd%s' % (b.get('number') or 1, b.get('denomination')) if b.get('denomination') else '',
                   'dt': (b.get('types') or [''])[0], 'props': s.get('properties') or []})
    ITEMS[d['_id']] = it

def equipment(se):
    if not se:
        return []
    by_group = {}
    for e in se:
        by_group.setdefault(e.get('group') or '', []).append(e)
    def flat(e):
        if e['type'] in ('AND', 'OR'):
            kids = sorted(by_group.get(e['_id'], []), key=lambda x: x.get('sort', 0))
            return {'t': e['type'], 'kids': [flat(k) for k in kids]}
        if e['type'] == 'currency':
            return {'gold': e.get('count') or 0}
        if e['type'] == 'linked':
            i = e['key'].split('.')[-1]
            return {'id': i, 'n': e.get('count') or 1}
        if e['type'] == 'focus':
            return {'focus': e.get('key'), 'n': 1}
        return {'other': e['type'], 'key': e.get('key'), 'n': e.get('count') or 1}
    roots = sorted(by_group.get('', []), key=lambda x: x.get('sort', 0))
    tree = [flat(r) for r in roots]
    # options = OR à la racine, sinon un seul lot
    if len(tree) == 1 and tree[0].get('t') == 'OR':
        opts = tree[0]['kids']
    else:
        opts = tree
    out = []
    for o in opts:
        items, gold = [], 0
        def walk(x):
            nonlocal gold
            if 'kids' in x:
                for k in x['kids']:
                    walk(k)
            elif 'gold' in x:
                gold += x['gold']
            else:
                items.append(x)
        walk(o)
        out.append({'items': items, 'gold': gold})
    return out

# ---------- classes ----------
CLASSES = []
for cdir in sorted(glob.glob(os.path.join(SRC, 'classes24', '*'))):
    if not os.path.isdir(cdir):
        continue
    cid = os.path.basename(cdir)
    d = load(os.path.join(cdir, cid + '.yml')); s = d['system']
    c = {'id': cid, 'en': d['name'], 'hd': int(str(s['hd']['denomination']).lstrip('d')),
         'primary': (s.get('primaryAbility') or {}).get('value', []), 'primaryAll': (s.get('primaryAbility') or {}).get('all', False),
         'saves': [], 'skills': {'n': 0, 'pool': []}, 'weapons': [], 'armor': [], 'tools': [],
         'caster': None, 'scales': {}, 'features': [], 'asi': [], 'subLvl': None, 'choices': [],
         'equip': equipment(s.get('startingEquipment')), 'wealth': s.get('wealth'), 'subclasses': []}
    sc = s.get('spellcasting') or {}
    if sc.get('progression') and sc.get('progression') != 'none':
        c['caster'] = {'prog': sc['progression'], 'ab': sc.get('ability')}
    first_traits = True
    for a in adv(d):
        cf = a.get('configuration', {}) or {}
        t = a['type']
        if t == 'ItemGrant':
            for it in cf.get('items', []):
                fid = add_feature(it['uuid'])
                if fid:
                    c['features'].append({'lvl': a.get('level'), 'id': fid})
        elif t == 'ItemChoice':
            pool = [tid(x['uuid']) for x in cf.get('pool', [])]
            for p in pool:
                add_feature('x.' + p)
            for lv, ch in (cf.get('choices') or {}).items():
                c['choices'].append({'lvl': int(lv), 'n': ch.get('count', 1), 'pool': pool, 'title': a.get('title') or '',
                                     'sub': (cf.get('restriction') or {}).get('subtype') or ''})
        elif t == 'ScaleValue':
            c['scales'][scale_id(a)] = scale_values(cf)
        elif t == 'AbilityScoreImprovement':
            c['asi'].append(a.get('level'))
        elif t == 'Subclass':
            c['subLvl'] = a.get('level')
        # Les traits « secondary » ne valent que pour un multiclassage : on garde ceux du niveau 1.
        elif t == 'Trait' and (a.get('level') in (1, None)) and first_traits and a.get('classRestriction') != 'secondary':
            for g in cf.get('grants', []):
                k, v = g.split(':', 1)
                if k == 'saves': c['saves'].append(v)
                elif k == 'weapon': c['weapons'].append(v)
                elif k == 'armor': c['armor'].append(v)
                elif k == 'tool': c['tools'].append(v)
            for ch in cf.get('choices', []):
                pool = ch.get('pool', [])
                if pool and pool[0].startswith('skills:'):
                    c['skills'] = {'n': ch.get('count', 1), 'pool': [x.split(':')[1] for x in pool]}
                elif pool and pool[0].startswith('tool:'):
                    c['tools'].append('choice:%s:%s' % (ch.get('count', 1), ','.join(pool)))
    # dédoublonner les traits multiclasse (2e lot de maîtrises)
    for k in ('saves', 'weapons', 'armor'):
        c[k] = list(dict.fromkeys(c[k]))
    # sous-classes
    for sp in sorted(glob.glob(os.path.join(cdir, '*.yml'))):
        if sp.endswith(cid + '.yml') or sp.endswith('_folder.yml'):
            continue
        sd = load(sp)
        if sd.get('type') != 'subclass':
            continue
        sub = {'id': sd['_id'], 'en': sd['name'], 'desc': clean(sd['system']['description']['value'], sd), 'features': []}
        for a in adv(sd):
            cf = a.get('configuration', {}) or {}
            if a['type'] == 'ItemGrant':
                for it in cf.get('items', []):
                    fid = add_feature(it['uuid'])
                    if fid:
                        sub['features'].append({'lvl': a.get('level'), 'id': fid})
        c['subclasses'].append(sub)
    # texte de la caractéristique d'incantation : paragraphe sur le changement de sorts préparés
    CLASSES.append(c)

# ---------- espèces ----------
SPECIES = []
for p in sorted(glob.glob(os.path.join(SRC, 'origins24', 'species', '*.yml'))):
    if p.endswith('_folder.yml'):
        continue
    d = load(p); s = d['system']
    if d.get('type') != 'race':
        continue
    sp = {'id': d['_id'], 'en': d['name'], 'desc': clean(s['description']['value'], d), 'size': [], 'speed': int((s.get('movement') or {}).get('speeds', {}).get('walk') or (s.get('movement') or {}).get('walk') or 30),
          'dark': ((s.get('senses') or {}).get('ranges') or {}).get('darkvision') or (s.get('senses') or {}).get('darkvision') or 0, 'traits': [], 'choices': []}
    for a in adv(d):
        cf = a.get('configuration', {}) or {}
        if a['type'] == 'Size':
            sp['size'] = cf.get('sizes', [])
        if a['type'] == 'ItemGrant':
            for it in cf.get('items', []):
                fid = add_feature(it['uuid'])
                if fid:
                    sp['traits'].append(fid)
                    td = INDEX.get(fid)
                    for ta in adv(td):
                        tc = ta.get('configuration', {}) or {}
                        if ta['type'] == 'ItemChoice':
                            pool = [tid(x['uuid']) for x in tc.get('pool', [])]
                            for x in pool:
                                add_feature('x.' + x)
                            n = sum((v or {}).get('count', 1) for v in (tc.get('choices') or {}).values()) or 1
                            sp['choices'].append({'from': fid, 'type': 'item', 'n': n, 'pool': pool, 'sub': (tc.get('restriction') or {}).get('subtype') or ''})
                        if ta['type'] == 'Trait':
                            for ch in tc.get('choices', []):
                                pool = ch.get('pool', [])
                                if pool and pool[0].startswith('skills:'):
                                    sp['choices'].append({'from': fid, 'type': 'skill', 'n': ch.get('count', 1), 'pool': [x.split(':')[1] for x in pool]})
    SPECIES.append(sp)

# ---------- historiques ----------
BACKGROUNDS = []
for p in sorted(glob.glob(os.path.join(SRC, 'origins24', 'backgrounds', '*.yml'))):
    if p.endswith('_folder.yml'):
        continue
    d = load(p); s = d['system']
    b = {'id': d['_id'], 'en': d['name'], 'desc': clean(s['description']['value'], d), 'abilities': [], 'skills': [], 'tool': '', 'feat': '',
         'equip': equipment(s.get('startingEquipment')), 'wealth': s.get('wealth')}
    for a in adv(d):
        cf = a.get('configuration', {}) or {}
        if a['type'] == 'AbilityScoreImprovement':
            b['abilities'] = [k for k in ABIL if k not in (cf.get('locked') or [])]
        if a['type'] == 'Trait':
            for g in cf.get('grants', []):
                k, v = g.split(':', 1)
                if k == 'skills': b['skills'].append(v)
                if k == 'tool': b['tool'] = v
            for ch in cf.get('choices', []):
                pool = ch.get('pool', [])
                if pool and pool[0].startswith('tool:'):
                    b['tool'] = 'choice:' + ','.join(pool)
        if a['type'] == 'ItemGrant':
            for it in cf.get('items', []):
                b['feat'] = tid(it['uuid'])
    BACKGROUNDS.append(b)

# ---------- traductions françaises ----------
FR = json.load(open(FR_PATH, encoding='utf-8')) if os.path.exists(FR_PATH) else {}
def apply(coll, key):
    tr = FR.get(key, {})
    items = coll.items() if isinstance(coll, dict) else [(x['id'], x) for x in coll]
    for i, x in items:
        t = tr.get(i)
        x['name'] = (t or {}).get('name') if isinstance(t, dict) else (t if isinstance(t, str) else None)
        if not x['name']:
            x['name'] = FR.get(key + '_by_en', {}).get(x['en'], x['en'])
        x['fr'] = bool(isinstance(t, dict) and t.get('desc'))
        if isinstance(t, dict):
            for k in ('desc', 'higher', 'm', 'sum', 'role', 'tc'):
                if t.get(k) is not None:
                    x[k] = t[k]
apply(FEATURES, 'features'); apply(FEATS, 'feats'); apply(SPELLS, 'spells'); apply(ITEMS, 'items')
apply(CLASSES, 'classes'); apply(SPECIES, 'species'); apply(BACKGROUNDS, 'backgrounds')
for c in CLASSES:
    apply(c['subclasses'], 'subclasses')

# résoudre les consommations 'ident:xxx' vers l'id de l'aptitude
IDENT = {f.get('ident'): k for k, f in FEATURES.items() if f.get('ident')}
for coll in (FEATURES, FEATS):
    for k, f in coll.items():
        for e in f.get('eff', []):
            if e['c'] == 'self':
                e['c'] = k
            elif e['c'].startswith('ident:'):
                e['c'] = IDENT.get(e['c'][6:], '')
        f.pop('ident', None)

# ne garder que les objets utiles (départ + armes/armures)
used = set()
for c in CLASSES + BACKGROUNDS:
    for o in c.get('equip', []):
        for it in o['items']:
            if 'id' in it: used.add(it['id'])
ITEMS = {k: v for k, v in ITEMS.items() if k in used or v['k'] in ('armor', 'weapon')}

# ---------- écarts avec le PDF du SRD 5.2.1 ----------
# Les données de Foundry suivent le SRD 5.2. Vérification faite le 10 décembre 2026 contre
# le PDF officiel du SRD 5.2.1 (armes, armures, classes, espèces, historiques, dons, sorts).
HORS_SRD_521 = ['phbsplArcaneVigo']  # Arcane Vigor : absent du SRD 5.2.1, ne doit pas être livré
for i in HORS_SRD_521:
    SPELLS.pop(i, None)
SPELLS['phbsplFreedomofM']['cls'] = sorted(set(SPELLS['phbsplFreedomofM']['cls']) | {'bard'})  # SRD 5.2.1 : aussi barde

out = {'meta': {'source': 'SRD 5.2 (CC-BY-4.0), données structurées issues de foundryvtt/dnd5e', 'built': True},
       'classes': CLASSES, 'species': SPECIES, 'backgrounds': BACKGROUNDS,
       'features': FEATURES, 'feats': FEATS, 'spells': SPELLS, 'items': ITEMS}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('classes', len(CLASSES), 'species', len(SPECIES), 'backgrounds', len(BACKGROUNDS), 'features', len(FEATURES),
      'feats', len(FEATS), 'spells', len(SPELLS), 'items', len(ITEMS), 'bytes', os.path.getsize(OUT))

def ecrire_famille(chemin, donnees):
    """Écrit une liste ou un dictionnaire avec une entrée par ligne."""
    un = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    if isinstance(donnees, list):
        lignes = [un(x) for x in donnees]
        texte = '[\n' + ',\n'.join(lignes) + '\n]\n'
    else:
        lignes = [un(k) + ':' + un(v) for k, v in donnees.items()]
        texte = '{\n' + ',\n'.join(lignes) + '\n}\n'
    with open(chemin, 'w', encoding='utf-8') as f:
        f.write(texte)

if PACK:
    # Noms de fichiers en français : ce sont ceux que le pack 5e importe.
    os.makedirs(PACK, exist_ok=True)
    for nom, donnees in (('classes', CLASSES), ('especes', SPECIES), ('historiques', BACKGROUNDS),
                         ('aptitudes', FEATURES), ('dons', FEATS), ('sorts', SPELLS), ('objets', ITEMS)):
        ecrire_famille(os.path.join(PACK, nom + '.json'), donnees)
    print('pack écrit dans', PACK)

if DUMP:
    pal = next(c for c in CLASSES if c['id'] == 'paladin')
    ids = [f['id'] for f in pal['features']] + [f['id'] for s in pal['subclasses'] for f in s['features']]
    with open(DUMP, 'w', encoding='utf-8') as f:
        f.write('#### PALADIN FEATURES\n')
        for i in dict.fromkeys(ids):
            f.write('\n[%s] %s\n%s\n' % (i, FEATURES[i]['en'], FEATURES[i]['desc']))
            for ch in FEATURES[i].get('choices', []):
                for p in ch['pool']:
                    f.write('  [choice %s] %s\n%s\n' % (p, FEATURES[p]['en'], FEATURES[p]['desc']))
        f.write('\n#### SUBCLASS DESC\n')
        for s in pal['subclasses']:
            f.write('[%s] %s\n%s\n' % (s['id'], s['en'], s['desc']))
        f.write('\n#### PALADIN SPELLS 1-2\n')
        for i, sp in sorted(SPELLS.items(), key=lambda x: (x[1]['lvl'], x[1]['en'])):
            if 'paladin' in sp['cls'] and sp['lvl'] in (1, 2):
                f.write('\n[%s] %s (lvl %s, %s) time=%s range=%s dur=%s V%s S%s M=%s conc=%s rit=%s\n%s\nHIGHER: %s\n' % (
                    i, sp['en'], sp['lvl'], sp['school'], sp['time'], sp['range'], sp['dur'], sp['v'], sp['s'], sp['m'], sp['conc'], sp['rit'], sp['desc'], sp['higher']))
        f.write('\n#### FEATS (origin, fighting style, general)\n')
        for i, ft in FEATS.items():
            if ft['cat'] in ('origin', 'fightingStyle', 'general'):
                f.write('\n[%s] %s (%s)\n%s\n' % (i, ft['en'], ft['cat'], ft['desc']))
        f.write('\n#### BACKGROUNDS\n')
        for b in BACKGROUNDS:
            f.write('\n[%s] %s abilities=%s skills=%s tool=%s feat=%s\n%s\nEQUIP %s\n' % (b['id'], b['en'], b['abilities'], b['skills'], b['tool'], b['feat'], b['desc'], b['equip']))
        f.write('\n#### SPECIES\n')
        for sp in SPECIES:
            f.write('\n[%s] %s size=%s speed=%s dark=%s choices=%s\n' % (sp['id'], sp['en'], sp['size'], sp['speed'], sp['dark'], json.dumps(sp['choices'])))
            for t in sp['traits']:
                f.write('  [%s] %s: %s\n' % (t, FEATURES[t]['en'], re.sub('<[^>]+>', ' ', FEATURES[t]['desc'])[:600]))
        f.write('\n#### CLASSES\n')
        for c in CLASSES:
            f.write('\n%s hd=%s primary=%s saves=%s skills=%s armor=%s weapons=%s tools=%s caster=%s sub=%s asi=%s scales=%s\nchoices=%s\nequip=%s\n' % (
                c['id'], c['hd'], c['primary'], c['saves'], c['skills'], c['armor'], c['weapons'], c['tools'], c['caster'], c['subLvl'], c['asi'], list(c['scales']), c['choices'], c['equip']))
            f.write('features: %s\n' % ', '.join('%s:%s' % (x['lvl'], FEATURES[x['id']]['en']) for x in c['features']))
            for s in c['subclasses']:
                f.write('  sub %s [%s]: %s\n' % (s['en'], s['id'], ', '.join('%s:%s' % (x['lvl'], FEATURES[x['id']]['en']) for x in s['features'])))
