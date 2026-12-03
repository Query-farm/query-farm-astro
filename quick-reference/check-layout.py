#!/usr/bin/env python3
"""Verify every reference PDF using Poppler's text geometry and page metadata."""
import json
import re
import subprocess
import tempfile
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
DIRECTORY = json.loads((ROOT / 'quick-reference/directory.json').read_text())
INSTALLATION = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import {catalog} from './quick-reference/catalog.mjs'; "
    "import {installationFor} from './quick-reference/installation.mjs'; "
    "console.log(JSON.stringify(Object.fromEntries(catalog.map(({slug}) => [slug, installationFor(slug)]))));",
], cwd=ROOT, text=True))
errors = []
with tempfile.TemporaryDirectory(prefix='qf-layout-') as tmp:
    for entry in DIRECTORY + [{'slug': 'index', 'pages': 1}]:
        slug = entry['slug']
        pdf = ROOT / 'public/quick-reference' / f'{slug}.pdf'
        info = subprocess.check_output(['pdfinfo', str(pdf)], text=True)
        actual = int(re.search(r'^Pages:\s+(\d+)', info, re.M)[1])
        if actual != entry['pages']:
            errors.append(f'{slug}: expected {entry["pages"]} pages, got {actual}')
        if '612 x 792 pts' not in info:
            errors.append(f'{slug}: unexpected paper size')
        bbox = Path(tmp) / f'{slug}.html'
        subprocess.run(['pdftotext', '-bbox', str(pdf), str(bbox)], check=True)
        tree = ET.parse(bbox)
        for i, page in enumerate(tree.findall('.//{*}page'), 1):
            for word in page.findall('.//{*}word'):
                a = {key: float(value) for key, value in word.attrib.items()}
                if a['xMin'] < 29 or a['xMax'] > 583 or a['yMax'] > 789:
                    errors.append(f'{slug} p{i}: text outside margin: {word.text}')
                # Body columns end/start at x=296/316; crossing their midpoint
                # catches long unbroken API names and overflowing code lines.
                if slug != 'index' and 208 < a['yMin'] < 754 and a['xMin'] < 305 < a['xMax']:
                    errors.append(f'{slug} p{i}: text crosses column gutter: {word.text}')
        text = subprocess.check_output(['pdftotext', str(pdf), '-'], text=True)
        for literal in ['docs(slug', 'meta.githubUrl', 'data.examples', 'example.sql']:
            if literal in text:
                errors.append(f'{slug}: unrendered Typst: {literal}')
        if slug != 'index':
            setup = INSTALLATION[slug]
            flattened = re.sub(r'\s+', ' ', text)
            if setup['label'] not in flattened:
                errors.append(f'{slug}: missing installation version/source label')
            for command in setup['sql'].splitlines():
                if re.sub(r'\s+', ' ', command) not in flattened:
                    errors.append(f'{slug}: missing current installation command: {command}')
            if re.search(r'FROM\s+query_farm|WITH\s+PREFIX|allow_extension_repositories', text):
                errors.append(f'{slug}: stale repository setup in rendered PDF')
            links = subprocess.check_output(['pdfinfo', '-url', str(pdf)], text=True)
            if f'https://query.farm/products/extensions/{slug}/' not in links:
                errors.append(f'{slug}: missing documentation link')
        fonts = subprocess.check_output(['pdffonts', str(pdf)], text=True)
        for line in fonts.splitlines()[2:]:
            if not re.search(r'\byes\s+yes\s+yes\b', line):
                errors.append(f'{slug}: font is not embedded/subset/Unicode: {line}')

combined = ROOT / 'public/quick-reference/query-farm-extensions.pdf'
info = subprocess.check_output(['pdfinfo', str(combined)], text=True)
count = int(re.search(r'^Pages:\s+(\d+)', info, re.M)[1])
expected = 1 + sum(entry['pages'] for entry in DIRECTORY)
if count != expected:
    errors.append(f'collection: expected {expected} pages, got {count}')

deck = json.loads((ROOT / 'quick-reference/linkedin.json').read_text())
slides_pdf = ROOT / 'public/media/posts/duckdb-extension-quick-references/query-farm-duckdb-extensions-linkedin.pdf'
slide_pages = subprocess.check_output(['pdftotext', str(slides_pdf), '-'], text=True).split('\f')[:-1]
if len(slide_pages) != len(deck['slides']) + 3:
    errors.append('slide deck: unexpected page count; inspect overflow')
else:
    for slide, text in zip(deck['slides'], slide_pages[2:-1]):
        flattened = re.sub(r'\s+', ' ', text)
        setup = INSTALLATION[slide['slug']]
        for expected_text in [setup['label'], *setup['sql'].splitlines()[:2]]:
            if re.sub(r'\s+', ' ', expected_text) not in flattened:
                errors.append(f"slide {slide['slug']}: missing {expected_text}")
        if re.search(r'FROM\s+(query_farm|community)|WITH\s+PREFIX|allow_extension_repositories', text):
            errors.append(f"slide {slide['slug']}: stale repository setup")
with tempfile.TemporaryDirectory(prefix='qf-slide-layout-') as tmp:
    bbox = Path(tmp) / 'slides.html'
    subprocess.run(['pdftotext', '-bbox', str(slides_pdf), str(bbox)], check=True)
    for i, page in enumerate(ET.parse(bbox).findall('.//{*}page'), 1):
        for word in page.findall('.//{*}word'):
            a = {key: float(value) for key, value in word.attrib.items()}
            # The existing footer ends at y=665 on the 675-point slides.
            if a['xMin'] < 39 or a['xMax'] > 501 or a['yMax'] > 666:
                errors.append(f'slide p{i}: text outside margin: {word.text}')
if errors:
    raise SystemExit('\n'.join(errors))
print(f'PASS: {len(DIRECTORY)} guides + directory, {count}-page collection and {len(slide_pages)} slides; installation SQL and layout checked.')
