'use strict';
// Runs the real PowerShell fragments with Windows' answers replaced by stubs.
const assert = require('assert');
const { spawnSync } = require('child_process');
const { REBOOT_PENDING_SCRIPT, FIREWALL_PROFILES_SCRIPT } = require('../src/security-status');

if (process.platform !== 'win32') { console.log('Security status tests skipped: Windows only.'); process.exit(0); }

function ps(script) {
  const out = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 30000, windowsHide: true });
  assert.strictEqual(out.status, 0, out.stderr);
  return JSON.parse(out.stdout.trim());
}

// Leftover temp files queued for deletion must never count as an update restart.
const reboot = ps(`
$script:present=''
function Test-Path { param($Path) $script:present -and ([string]$Path).EndsWith($script:present) }
function Get-ItemProperty { [PSCustomObject]@{ PendingFileRenameOperations=@('*1\\??\\C:\\temp\\~nsu1.tmp','') } }
$r=[ordered]@{}
foreach($c in @(@('leftovers',''),@('servicing','Component Based Servicing\\RebootPending'),@('update','Auto Update\\RebootRequired'))) {
  $script:present=$c[1]
  ${REBOOT_PENDING_SCRIPT}
  $r[$c[0]]=$rebootPending
}
[PSCustomObject]$r | ConvertTo-Json -Compress`);
assert.deepStrictEqual(reboot, { leftovers: false, servicing: true, update: true });

// Windows returns Enabled as a number-backed enum; the UI needs real booleans.
const firewall = ps(`
Add-Type 'public enum FakeGpo : ushort { False=0, True=1, NotConfigured=2 }'
function Get-NetFirewallProfile { foreach($p in @(@('Domain',1),@('Private',0),@('Public',1))) {
  [PSCustomObject]@{ Name=$p[0]; Enabled=[FakeGpo]$p[1]; DefaultInboundAction=$null; DefaultOutboundAction=$null } } }
${FIREWALL_PROFILES_SCRIPT}
ConvertTo-Json -InputObject @($profiles) -Compress`);
assert.deepStrictEqual(firewall.map(p => [p.Name, p.Enabled]), [['Domain', true], ['Private', false], ['Public', true]]);

console.log('Security status tests passed.');
