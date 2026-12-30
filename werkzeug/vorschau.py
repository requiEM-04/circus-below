# Baut zwei Ordner für private Vorschauen, in denen alle Dateien der Szene als Text in daten.js stecken:
# python werkzeug/vorschau.py /tmp/vorschau   -> /tmp/vorschau/spiel und /tmp/vorschau/ansicht
import sys, os, json, base64, shutil
AUS = sys.argv[1]
for name, seite, dateien in (('spiel', 'index.html', sorted(os.listdir('assets'))), ('ansicht', 'ansicht.html', ['litze.form'])):
    z = f'{AUS}/{name}'; shutil.rmtree(z, ignore_errors=True); os.makedirs(z); shutil.copytree('src', z + '/src'); shutil.copytree('vendor', z + '/vendor', ignore=shutil.ignore_patterns('*.txt')); shutil.copy('stil.css', z)
    s = open(seite, encoding='utf-8').read().replace('<link rel="manifest" href="app.webmanifest">\n', '').replace('<script type="importmap">', '<script src="daten.js"></script>\n<script type="importmap">')
    open(z + '/index.html', 'w', encoding='utf-8').write(s)
    open(z + '/daten.js', 'w').write('window.__DATEIEN = {\n' + ',\n'.join(json.dumps(d) + ': ' + json.dumps(base64.b64encode(open('assets/' + d, 'rb').read()).decode()) for d in dateien) + '\n};\n')
