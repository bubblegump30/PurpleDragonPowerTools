'use strict';
const assert=require('node:assert/strict');
const bg=require('../src/background-mode');
const {isUpdateCheckDue}=require('../src/update-release');

// Preferences: unknown or corrupt input falls back to asking.
assert.deepEqual(bg.normalize(null),{closeAction:'ask',startHidden:true});
assert.deepEqual(bg.normalize({closeAction:'explode',startHidden:'no'}),{closeAction:'ask',startHidden:true});
assert.deepEqual(bg.normalize({closeAction:'tray',startHidden:false,extra:1}),{closeAction:'tray',startHidden:false});

// Closing: the app must always remain quittable.
assert.equal(bg.closeDecision({closeAction:'ask',quitting:false,trayReady:true}),'ask');
assert.equal(bg.closeDecision({closeAction:'tray',quitting:false,trayReady:true}),'hide');
assert.equal(bg.closeDecision({closeAction:'quit',quitting:false,trayReady:true}),'close');
for(const closeAction of ['ask','tray','quit']){
  assert.equal(bg.closeDecision({closeAction,quitting:true,trayReady:true}),'close');
  assert.equal(bg.closeDecision({closeAction,quitting:false,trayReady:false}),'close');
}

// Start with Windows: installed Windows builds only.
assert.equal(bg.startupSupport({platform:'win32',packaged:true,portable:false}).supported,true);
assert.match(bg.startupSupport({platform:'win32',packaged:true,portable:true}).reason,/portable/i);
assert.equal(bg.startupSupport({platform:'win32',packaged:false,portable:false}).supported,false);
assert.equal(bg.startupSupport({platform:'linux',packaged:true,portable:false}).supported,false);
assert.deepEqual(bg.loginArgs(true),['--hidden']);assert.deepEqual(bg.loginArgs(false),[]);
assert(bg.startsHidden(['app.exe','--hidden']));assert(!bg.startsHidden(['app.exe']));

// Tray menu reflects state and routes to the right action.
const calls=[];const actions=Object.fromEntries(['open','toggleAutomation','toggleQuiet','checkUpdates','quit'].map(n=>[n,()=>calls.push(n)]));
const running=bg.menuTemplate({automationReady:true,automationEnabled:true,quiet:false},actions);
assert.deepEqual(running.filter(i=>i.label).map(i=>i.label),['Open PowerTools','Pause Automation','Quiet Mode','Check for Updates','Quit PowerTools']);
running.filter(i=>i.click).forEach(i=>i.click());assert.deepEqual(calls,['open','toggleAutomation','toggleQuiet','checkUpdates','quit']);
const paused=bg.menuTemplate({automationReady:false,automationEnabled:false,quiet:true},actions);
assert.equal(paused.find(i=>i.label==='Resume Automation').enabled,false);assert.equal(paused.find(i=>i.label==='Quiet Mode').checked,true);

// Update schedule: recurring checks honour the policy; "startup" is launch-only.
const now=Date.parse('2026-12-25T12:00:00Z'),ago=h=>new Date(now-h*3600000).toISOString();
assert(isUpdateCheckDue({checkPolicy:'startup',lastCheckAt:ago(1)},now,false));
assert(!isUpdateCheckDue({checkPolicy:'startup',lastCheckAt:ago(99)},now,true));
assert(!isUpdateCheckDue({checkPolicy:'manual'},now,true));
assert(!isUpdateCheckDue({checkPolicy:'6h',lastCheckAt:ago(5)},now,true));
assert(isUpdateCheckDue({checkPolicy:'6h',lastCheckAt:ago(6)},now,true));
assert(isUpdateCheckDue({checkPolicy:'daily',lastCheckAt:null},now,true));
console.log('Background mode tests passed: preferences, close decisions, startup support, tray menu, recurring update schedule.');
