#!/usr/bin/env node
// Read-only, offline SQLite -> vetted MySQL logical-backup format.
// Credentials are deliberately invalidated: use PHP CLI to reset each account.
import { DatabaseSync } from 'node:sqlite';
import { createWriteStream, statSync, realpathSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { createGzip } from 'node:zlib';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { dirname, resolve, sep } from 'node:path';

const tables={
  companies:'id name slug active subscription_end max_personnel created_at',
  platform_admins:'id username name password_hash active',
  zones:'id company_id name requires_substitute',
  users:'id company_id name username password_hash role active zone_id can_be_substitute',
  company_settings:'company_id map_provider neshan_api_key sms_provider sms_api_key require_location enforce_shift_window geofence_lat geofence_lng geofence_radius_m approval_steps annual_leave_minutes features_json',
  shifts:'id company_id name start_time end_time duty_minutes daily_ot_cap schedule_kind schedule_json',
  assignments:'company_id user_id shift_id',
  attendance:'id company_id user_id checked_in_at checked_out_at lat lng accuracy',
  attendance_events:'company_id user_id event_id action attendance_id recorded_at',
  attendance_corrections:'id company_id attendance_id actor_user_id old_in old_out new_in new_out reason created_at',
  locations:'company_id user_id lat lng accuracy recorded_at',
  location_history:'id company_id user_id lat lng accuracy recorded_at',
  monitoring_events:'id company_id user_id attendance_id kind recorded_at',
  audit_logs:'id company_id actor_user_id action target_type target_id created_at',
  personnel_requests:'id company_id user_id type work_date end_date unit minutes description status substitute_user_id decided_by decided_at created_at',
  request_decisions:'id company_id request_id stage actor_user_id outcome created_at',
  substitute_assignments:'id company_id request_id substitute_user_id absent_user_id from_date to_date',
  company_holidays:'company_id work_date title',
  official_calendar_years:'jalali_year payload_json fetched_at',
  work_month_archives:'company_id month snapshot_json created_by created_at',
  work_month_reviews:'company_id month status reviewer_user_id reviewed_at approver_user_id approved_at',
  work_month_finance:'company_id month snapshot_sha256 include_surplus payroll_json confirmed_by confirmed_at',
};
const [source,destination,flag]=process.argv.slice(2);
if(!source||!destination||flag!=='--sensitive-export-confirm'||!source.startsWith('/')||!destination.startsWith('/')){
  process.stderr.write('Usage: node scripts/export-legacy-sqlite.mjs /absolute/source.sqlite /absolute/private/backup.jsonl.gz --sensitive-export-confirm\n');
  process.exit(2);
}
const parent=realpathSync(dirname(destination));
if(parent===resolve('php/app')||parent.startsWith(resolve('php/app')+sep))throw Error('Refusing public web directory');
const original=realpathSync(source);
if(!statSync(original).isFile()||original===resolve(destination))throw Error('Invalid source or destination');
const db=new DatabaseSync(original,{readOnly:true});
const digest=createHash('sha256');
let output,compressor,created=false;
try{
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('SQLite integrity check failed');
  const present=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name));
  for(const required of ['companies','users','attendance','company_settings'])if(!present.has(required))throw Error('Required SQLite table missing: '+required);
  output=createWriteStream(destination,{flags:'wx',mode:0o600});
  await once(output,'open');created=true;compressor=createGzip({level:6});compressor.pipe(output);
  const write=async (data,hashed=true)=>{
    const line=JSON.stringify(data)+'\n';if(hashed)digest.update(line);
    if(!compressor.write(line))await once(compressor,'drain');
  };
  await write({format:'hozoryar-mysql-v1',created_at:new Date().toISOString(),tables:Object.keys(tables)});
  const counts={};
  for(const [table,columns] of Object.entries(tables)){
    let n=0;
    if(present.has(table)){
      const allowed=columns.split(' ');
      const available=db.prepare(`PRAGMA table_info("${table}")`).all().map(c=>c.name);
      const selected=allowed.filter(c=>available.includes(c));
      const query=db.prepare(`SELECT ${selected.map(c=>'"'+c+'"').join(',')} FROM "${table}"`);
      for(const raw of query.iterate()){
        const data={...raw};
        if(table==='users')data.password_hash='RESET_REQUIRED:'+randomBytes(32).toString('hex');
        if(table==='platform_admins'){
          data.password_hash='RESET_REQUIRED:'+randomBytes(32).toString('hex');data.active=0;
        }
        if(table==='personnel_requests'){
          data.end_date??=data.work_date;data.unit??='hourly';
        }
        if(table==='official_calendar_years'&&typeof data.fetched_at==='string'){
          const timestamp=new Date(data.fetched_at);
          if(Number.isNaN(timestamp.getTime()))throw Error('Malformed official calendar timestamp');
          data.fetched_at=timestamp.toISOString().slice(0,19).replace('T',' ');
        }
        for(const field of ['created_at','confirmed_at'])if(typeof data[field]==='string'&&data[field].includes('T')){
          const value=new Date(data[field]);if(Number.isNaN(value.getTime()))throw Error('Malformed timestamp');
          data[field]=value.toISOString().slice(0,19).replace('T',' ');
        }
        await write({table,data});n++;
      }
    }
    counts[table]=n;
  }
  await write({end:true,counts,sha256:digest.digest('hex')},false);
  compressor.end();await once(output,'finish');
  process.stdout.write(JSON.stringify({ok:true,counts,warning:'All migrated passwords require explicit CLI reset; sessions excluded.'})+'\n');
}catch(error){
  if(compressor)compressor.destroy();if(output)output.destroy();
  if(created)try{await unlink(destination);}catch{}
  process.stderr.write('Export failed: '+error.message+'\n');process.exitCode=1;
}finally{db.close();}
