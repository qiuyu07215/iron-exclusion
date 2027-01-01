// Run GPU suites sequentially. Each gets a new, offline Playwright context.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {platform,release,arch} from 'node:os'

const output=process.env.ARTIFACTS||'artifacts/verification'
mkdirSync(output,{recursive:true})
const digest=()=>createHash('sha256').update(readFileSync('dist/index.html')).digest('hex')
const start=Date.now()
const target=readFileSync('dist/index.html')
const report={node:process.version,os:[platform(),release(),arch()].join(' '),startedAt:new Date().toISOString(),bytes:target.byteLength,sha256:digest(),runs:[],passed:false}
const persist=()=>writeFileSync(join(output,'verification.json'),JSON.stringify(report,null,2))
const typed=['--import','tsx']
const cases=[
  ['unit',[...typed,'--test',...readdirSync('src/tests').filter(s=>s.endsWith('.test.ts')).map(s=>'src/tests/'+s)]],
  ['world-audit',[...typed,'scripts/world-audit.mjs']],
  ['career',[...typed,'scripts/career.mjs']],
  ['acceptance',['scripts/acceptance.mjs']],
  ['backups',['scripts/backups.mjs']],
  ['assembly',['scripts/assembly.mjs']],
  ['interactions',['scripts/interactions.mjs']],
  ['handling',[...typed,'scripts/handling.mjs']],
  ['combat',['scripts/combat-browser.mjs']],
  ['airlift',['scripts/airlift.mjs']],
  ['scenarios',[...typed,'scripts/scenarios.mjs']],
  ['landmarks',[...typed,'scripts/landmarks.mjs']],
  ['south',[...typed,'scripts/south.mjs']],
  ['layouts',['scripts/layouts.mjs']],
  ['soak',['scripts/soak.mjs']],
  ['resources',['scripts/resources.mjs']]
]
persist()
for(const [name,args] of cases){
  const t=Date.now()
  if(report.sha256!==digest())throw Error('Build changed during tests')
  console.log('Running',name)
  const result=spawnSync(process.execPath,args,{env:{...process.env,ARTIFACTS:output},encoding:'utf-8',windowsHide:true,timeout:600000,maxBuffer:1024*1024*16})
  const log=result.stdout+result.stderr+(result.error?.message||'')
  writeFileSync(join(output,name+'.log'),log)
  const run={name,status:result.status,ms:Date.now()-t,passed:result.status===0}
  if(name!=='unit'){
    try{
      const details=JSON.parse(readFileSync(join(output,name+'.json'),'utf8'))
      run.passed&&=details.passed===true
      run.errors=details.errors?.length
      run.warnings=details.warnings?.length
    }catch{run.passed=false}
  }
  report.runs.push(run)
  if(!run.passed)console.error(log.slice(-1850))
  console.log(name,run.passed?'passed':'failed',run.ms+' ms')
  persist()
}
report.passed=report.runs.every(r=>r.passed)&&report.sha256===digest()
report.durationMs=Date.now()-start
persist()
if(!report.passed)process.exitCode=1
