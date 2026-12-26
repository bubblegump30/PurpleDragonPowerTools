'use strict';

// Sets $rebootPending. PendingFileRenameOperations is left out on purpose: uninstallers
// and app updaters queue leftover files there, so it does not mean Windows needs a restart.
const REBOOT_PENDING_SCRIPT = String.raw`
$rebootPending = (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or
                 (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired')
$rebootPending = [bool]$rebootPending
`;

// Sets $profiles. Enabled is an enum that serializes as 1/0, so convert it to a real boolean.
// ActiveStore is the state in effect, including any group policy.
const FIREWALL_PROFILES_SCRIPT = String.raw`
$profiles = @(Get-NetFirewallProfile -PolicyStore ActiveStore -ErrorAction Stop | Select-Object Name,@{N='Enabled';E={[int]$_.Enabled -eq 1}},DefaultInboundAction,DefaultOutboundAction)
`;

module.exports = { REBOOT_PENDING_SCRIPT, FIREWALL_PROFILES_SCRIPT };
