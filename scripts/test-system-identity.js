'use strict';
const assert = require('assert');
const { spawnSync } = require('child_process');
const id = require('../src/system-identity');

// One failed query must not erase the others, and a failed read must not replace good data.
const hw = { gpus: { Name: 'GPU' }, gpu: { Name: 'GPU' }, os: { Caption: 'Windows 11', BuildNumber: '26300' }, cpu: { NumberOfCores: 8 }, system: { Model: 'M' }, board: { Product: 'B' }, bios: { SMBIOSBIOSVersion: '1' }, ram: [{}, {}], currentVersion: { UBR: 5, DisplayVersion: '25H2' } };
const base = () => ({ hostname: 'pc', osCaption: 'Windows', osVersion: '10', tpm: null, bios: null });
let r = id.buildStaticInfo(base(), { hardware: hw, firmware: { bootMode: 'UEFI', secureBoot: true }, tpm: null }, null);
assert.deepStrictEqual([r.motherboard.Product, r.osBuildNumber, r.gpus.length, r.memoryModules.length, r.secureBoot, r.tpm], ['B', '26300.5', 1, 2, true, null]);
assert.ok(id.isComplete(r));
const later = id.buildStaticInfo(base(), { hardware: null, firmware: null, tpm: { tpm: { TpmPresent: true } } }, r);
assert.deepStrictEqual([later.bios.SMBIOSBIOSVersion, later.secureBoot, later.tpm.TpmPresent], ['1', true, true]);
assert.ok(!id.isComplete(id.buildStaticInfo(base(), {}, null)));
assert.ok(!id.isComplete(null));

if (process.platform !== 'win32') { console.log('System identity tests passed (PowerShell part is Windows only).'); process.exit(0); }
function ps(script) {
  const out = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 30000, windowsHide: true });
  assert.strictEqual(out.status, 0, out.stderr);
  return JSON.parse(out.stdout.trim());
}
// Without admin rights the slow, always-refused queries are never sent, and presence still resolves.
const tpm = ps(`$isElevated=$false
function Get-Tpm { [PSCustomObject]@{ TpmPresent=$null; TpmReady=$null } }
function Get-CimInstance { param($ClassName,$Namespace) if($Namespace) { $script:asked=$true; throw 'denied' }; [PSCustomObject]@{ Name='Trusted Platform Module 2.0' } }
function Test-Path { $false }
${id.TPM_SCRIPT.replace(/\| ConvertTo-Json[^\n]*\n$/, '| Select-Object *,@{N="asked";E={[bool]$script:asked}} | ConvertTo-Json -Depth 5 -Compress\n')}`);
assert.deepStrictEqual([tpm.tpm.TpmPresent, tpm.tpmInfo.SpecVersion, tpm.asked], [true, '2.0', false]);

const bit = (shell, boot) => `
$shellValue=${shell}; $bootValue=${boot}
${id.BITLOCKER_STANDARD_USER_SCRIPT}
$out += [PSCustomObject]@{ p=$result.protectionStatus; v=$result.volumeStatus }`;
const rows = ps(`$out=@()
function New-Object { [PSCustomObject]@{} | Add-Member -PassThru ScriptMethod NameSpace { [PSCustomObject]@{ Self=([PSCustomObject]@{} | Add-Member -PassThru ScriptMethod ExtendedProperty { $shellValue }) } } }
function Get-ItemPropertyValue { $bootValue }
${[[1, 1], [2, 0], [3, 0], [0, 0], [0, '$null'], [0, 1], [7, 0]].map(x => bit(...x)).join('\n')}
ConvertTo-Json -InputObject $out -Compress`);
assert.deepStrictEqual(rows.map(x => [x.p, x.v]), [['On', 'Encrypted'], ['Off', 'Not encrypted'], ['Off', 'Encrypting'], ['Off', 'Not encrypted'], [null, null], [null, null], ['Off', 'Not encryptable']]);
console.log('System identity tests passed.');
