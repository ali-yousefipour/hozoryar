import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url);
const buildConfig=require('../mobile/app.config.js');
const pkg=require('../mobile/package.json');
const lock=require('../mobile/package-lock.json');
const original={...process.env};

test('Hozoryar version, package and lockfile agree',()=>{
  const config=buildConfig();
  assert.equal(config.version,pkg.version);
  assert.equal(lock.packages[''].version,pkg.version);
  assert.equal(config.android.package,'ir.hozoryar.app');
  assert.ok(config.android.versionCode>0);
});

test('release rejects demo endpoint and requires independently configured HTTPS domain',()=>{
  try{
    process.env.GITHUB_ACTIONS='true';
    process.env.HOZORYAR_MYKET_BUILD='true';
    delete process.env.HOZORYAR_API_BASE_URL;
    assert.throws(()=>buildConfig(),/real HTTPS domain root/);
    for(const url of ['http://example.org','https://your-hozoryar-domain.example','https://example.org/api','https://user:pass@example.org']){
      process.env.HOZORYAR_API_BASE_URL=url;
      assert.throws(()=>buildConfig(),/real HTTPS domain root/,url);
    }
    process.env.HOZORYAR_API_BASE_URL='https://attendance.sample.org';
    assert.equal(buildConfig().extra.apiBaseUrl,'https://attendance.sample.org');
  }finally{
    for(const name of ['GITHUB_ACTIONS','HOZORYAR_MYKET_BUILD','HOZORYAR_API_BASE_URL']){
      if(original[name]===undefined)delete process.env[name];else process.env[name]=original[name];
    }
  }
});

test('release uses independent keystore signing and hardens Android backup',()=>{
  const config=buildConfig();
  assert.ok(config.plugins.includes('./plugins/withReleaseSigning'));
  assert.ok(config.plugins.includes('./plugins/withReleaseHardening'));
  const signing=readFileSync(new URL('../mobile/plugins/withReleaseSigning.js',import.meta.url),'utf8');
  assert.match(signing,/HOZORYAR_MYKET_STORE_FILE/);
  assert.match(signing,/signingConfig signingConfigs\.hozoryarRelease/);
  assert.doesNotMatch(signing,/^\s*signingConfig signingConfigs\.debug\s*$/m); // never add a debug signing assignment
  const hardening=readFileSync(new URL('../mobile/plugins/withReleaseHardening.js',import.meta.url),'utf8');
  assert.match(hardening,/allowBackup/);
  assert.match(hardening,/cleartextTrafficPermitted="false"/);
});
