"""Dev helper: quote plain YAML scalars in practice files that contain ': ' (which YAML rejects)."""
import re, sys
for path in sys.argv[1:]:
    lines = open(path, encoding='utf8').read().split('\n')
    out = []
    for ln in lines:
        m = re.match(r'^(\s*(?:- )?(?:why|statement|answer|math): )(.*)$', ln)
        if m and m.group(2) and m.group(2)[0] not in "'\"|>{[" and ': ' in m.group(2):
            indent = ' ' * (len(m.group(1)) - len(m.group(1).lstrip()) + 2)
            if m.group(1).lstrip().startswith('- '):
                indent += '  '
            out.append(m.group(1) + '>-')
            out.append(indent + m.group(2))
        else:
            out.append(ln)
    open(path, 'w', encoding='utf8').write('\n'.join(out))
