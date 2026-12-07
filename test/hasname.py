p = 'src/audio.js'
s = open(p).read()
if 'hasName:' not in s:
    s = s.replace("    say: say,", "    say: say,\n    hasName: (slug) => !!(pack['name_' + slug] && pack['name_' + slug].length),")
open(p, 'w').write(s)

p = 'src/main.js'
s = open(p).read()
old = "carrier: b.owner ? { name: b.owner.name, slug: (b.owner.fullName || b.owner.name) ? slugOf(b.owner.fullName || b.owner.name) : null } : null"
new = ("carrier: b.owner ? (function () { const sl = slugOf(b.owner.fullName || b.owner.name); "
       "return { name: b.owner.name, slug: (g.WE_AUDIO.hasName && g.WE_AUDIO.hasName(sl)) ? sl : null }; })() : null")
if old in s:
    s = s.replace(old, new)
open(p, 'w').write(s)
print('patched', 'hasName' in open('src/audio.js').read(), new[:40] in open('src/main.js').read())
