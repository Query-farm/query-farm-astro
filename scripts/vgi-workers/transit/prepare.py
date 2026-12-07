#!/usr/bin/env python3
"""Stage verified transit workers through Orchard's adapters without claiming publication."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
import sys
HERE=Path(__file__).resolve().parent
SITE=HERE.parents[2]
sys.path.insert(0,str(HERE.parent))
from harvest import from_dump, merge_worker

REPOS=['vgi-gtfs','vgi-mta','vgi-metro-north','vgi-njtransit']
records=[];evidence=[]
for repo in REPOS:
 root=SITE.parent/repo
 dump_path=root/'validation/catalog.json';raw=dump_path.read_bytes();dump=json.loads(raw)
 if not dump.get('verified') or dump.get('status')!='ok':raise ValueError(f'{repo}: catalog not verified')
 lint=dump['lint'];counts=lint.get('counts',{})
 if lint.get('score')!=100 or counts.get('error',0) or counts.get('warning',0):raise ValueError(f'{repo}: metadata gate failed')
 protocols=dump.get('protocol_measurement',{}).get('rows',[])
 if ['vgi.v3',dump['environment'].get('protocol_version')] not in protocols:raise ValueError(f'{repo}: measured protocol missing')
 proof={}
 for filename in ['verification.json','verification-artifact.json','validation/hosted.json','validation/docker.json']:
  path=root/filename;report=json.loads(path.read_text())
  if report.get('status')!='passed':raise ValueError(f'{repo}: {filename} failed')
  proof[filename]={'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'status':report['status']}
 catalog=from_dump(dump);catalog.update({'method':'local','run_command':dump['location']})
 manifest=json.loads((root/'vgi-worker.json').read_text());package=json.loads((root/'package.json').read_text())
 github={'repo':repo,'catalog':manifest['catalog'],'language':'TypeScript','description':package['description'],
         'readme':(root/'README.md').read_text(),'release':None,'workflows':[]}
 record=merge_worker(github,catalog,{}, {'method':'local'})
 record['run']['location_example']=dump['location'];record.update({'cloudflare':None,'demo':False})
 records.append(record)
 evidence.append({'repo':repo,'catalog_sha256':hashlib.sha256(raw).hexdigest(),'runtime':dump['environment'],
                  'validation_mode':'synthetic fixtures; hosted tests use an ephemeral issuer','checks':proof,
                  'intended_repository_url':record['repo_url']})
(HERE/'catalog.local.json').write_text(json.dumps({'generated_at':datetime.now(timezone.utc).isoformat(),
 'status':'local-preparation-only','publication_required':True,'workers':records,'evidence':evidence},indent=2)+'\n')
print('Staged all four transit workers; no public release or hosted availability asserted')
