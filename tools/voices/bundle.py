# The First Dead · Copyright (c) 2026 b24m12o. All rights reserved. See LICENSE.
# The voice bundle: every clip, in two files. assets/vox.<hash>.bin has what a run's first nights need (you, and Reyes on
# Channel 9), and Start waits for it; assets/vox2.<hash>.bin the rest (your people, Dr. Hale, and Hawk, who has the
# channel only on nights 11 and 12), which comes in behind it (src/core/assets.js). The tools that record lines read
# both as one and write both.
import os, json, hashlib

AS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
h8 = lambda b: hashlib.sha256(b).hexdigest()[:8]
later = lambda who: 2 if who == 'H' else 1 if who == 'L' or str(who).startswith('b') else 0


def load():
    """the pack, every clip's bytes in one blob, and its rows [id, text, seconds, offset, length, speaker]"""
    pk = json.load(open(os.path.join(AS, 'pack.json')))
    blob, rows = bytearray(), []
    for k in ('vox', 'vox2'):
        if k not in pk:
            continue
        b = open(os.path.join(AS, pk[k]['file']), 'rb').read()
        for cid, txt, dur, o, n, who in pk[k]['list']:
            rows.append([cid, txt, dur, len(blob), n, who])
            blob += b[o:o + n]
    return pk, bytes(blob), rows


def save(pk, blob, rows):
    for k, want in (('vox', lambda w: later(w) == 0), ('vox2', lambda w: later(w) > 0)):
        out, lst = bytearray(), []
        for cid, txt, dur, o, n, who in sorted((r for r in rows if want(r[5])), key=lambda r: later(r[5])):
            lst.append([cid, txt, dur, len(out), n, who])
            out += blob[o:o + n]
        fn = f'{k}.{h8(bytes(out))}.bin'
        if k in pk and pk[k]['file'] != fn and os.path.exists(os.path.join(AS, pk[k]['file'])):
            os.remove(os.path.join(AS, pk[k]['file']))
        open(os.path.join(AS, fn), 'wb').write(bytes(out))
        pk[k] = {'file': fn, 'list': lst}
        print(fn, len(lst), 'clips', len(out), 'bytes')
    pk['v'] = h8((pk['bake']['a'] + pk['bake']['h'] + pk['vox']['file'] + pk['vox2']['file'] + pk['gun']['file'] + pk['mus']['file']).encode())
    open(os.path.join(AS, 'pack.json'), 'w').write(json.dumps(pk, separators=(',', ':')))
    return pk['v']
