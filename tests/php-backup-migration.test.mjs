import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { openDatabase } from '../server/db.js';
import { passwordHash } from '../server/auth.js';

const hasPhp=spawnSync('php',['-v'],{encoding:'utf8',timeout:1500}).status===0;

test('legacy SQLite export preserves tenants and data but invalidates credentials',{skip:!hasPhp},()=>{
  const dir=mkdtempSync(join(tmpdir(),'hozoryar-migration-'));
  try{
    const sqlite=join(dir,'source.sqlite'),backup=join(dir,'legacy.jsonl.gz');
    const db=openDatabase(sqlite);
    db.prepare('INSERT INTO companies(id,name,slug) VALUES(?,?,?)').run(1,'شرکت تست','example');
    db.prepare('INSERT INTO company_settings(company_id) VALUES(?)').run(1);
    db.prepare('INSERT INTO users(id,company_id,name,username,password_hash,role) VALUES(?,?,?,?,?,?)')
      .run(1,1,'مدیر شرکت','owner',passwordHash('OriginalSecret123!'),'owner');
    db.prepare('INSERT INTO attendance(id,company_id,user_id,checked_in_at,checked_out_at) VALUES(?,?,?,?,?)')
      .run(1,1,1,'2026-10-01T04:30:00.000Z','2026-10-01T12:30:00.000Z');
    db.close();
    const output=spawnSync(process.execPath,['scripts/export-legacy-sqlite.mjs',sqlite,backup,'--sensitive-export-confirm'],
      {encoding:'utf8',timeout:10000});
    assert.equal(output.status,0,output.stderr);
    const entries=gunzipSync(readFileSync(backup)).toString('utf8').trim().split('\n').map(JSON.parse);
    assert.equal(entries[0].format,'hozoryar-mysql-v1');
    assert.equal(entries.find(e=>e.table==='companies').data.slug,'example');
    assert.equal(entries.find(e=>e.table==='attendance').data.user_id,1);
    assert.match(entries.find(e=>e.table==='users').data.password_hash,/^RESET_REQUIRED:/);
    assert.equal(entries.find(e=>e.table==='platform_sessions'),undefined);
    const verify=spawnSync('php',['-r',`require 'php/lib/Backup.php'; echo json_encode(Backup::verify($argv[1]));`,backup],
      {encoding:'utf8',timeout:5000});
    assert.equal(verify.status,0,verify.stderr);
    assert.equal(JSON.parse(verify.stdout).counts.attendance,1);

    // A modified but still-valid gzip stream must be detected by the internal SHA-256.
    const text=gunzipSync(readFileSync(backup)).toString('utf8');
    writeFileSync(join(dir,'tampered.gz'),gzipSync(text.replace('شرکت تست','شرکت دیگر')),{mode:0o600});
    const corrupt=spawnSync('php',['-r',`require 'php/lib/Backup.php'; Backup::verify($argv[1]);`,join(dir,'tampered.gz')],
      {encoding:'utf8',timeout:5000});
    assert.notEqual(corrupt.status,0);

    const overwrite=spawnSync(process.execPath,['scripts/export-legacy-sqlite.mjs',sqlite,backup,'--sensitive-export-confirm'],
      {encoding:'utf8',timeout:10000});
    assert.notEqual(overwrite.status,0,'Existing export must never be overwritten');
  }finally{rmSync(dir,{recursive:true,force:true});}
});
