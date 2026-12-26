'use strict';

/* System identity. Each query runs in its own process, so a slow or refused one cannot erase the others. */

const ELEVATION_SCRIPT = `
$ErrorActionPreference='SilentlyContinue'
$isElevated = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
`;

const HARDWARE_SCRIPT = `
$ErrorActionPreference='SilentlyContinue'
$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion,VideoProcessor)
$gpu = $gpus | Sort-Object AdapterRAM -Descending | Select-Object -First 1
$os = Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber,OSArchitecture,LastBootUpTime,InstallDate
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name,Manufacturer,MaxClockSpeed,NumberOfCores,NumberOfLogicalProcessors
$cs = Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer,Model,SystemType,HypervisorPresent
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1 Manufacturer,Product,Version
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1 Manufacturer,SMBIOSBIOSVersion,ReleaseDate
if ($os.LastBootUpTime) { $os.LastBootUpTime = ([datetime]$os.LastBootUpTime).ToString('o') }
if ($os.InstallDate) { $os.InstallDate = ([datetime]$os.InstallDate).ToString('o') }
if ($bios.ReleaseDate) { $bios.ReleaseDate = ([datetime]$bios.ReleaseDate).ToString('o') }
$ram = @(Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,PartNumber,Capacity,Speed,ConfiguredClockSpeed,DeviceLocator)
$cv = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'

[PSCustomObject]@{
  gpu=$gpu;gpus=$gpus;os=$os;cpu=$cpu;system=$cs;board=$board;bios=$bios;ram=$ram;
  currentVersion=[PSCustomObject]@{DisplayVersion=$cv.DisplayVersion;EditionID=$cv.EditionID;ProductName=$cv.ProductName;CurrentBuildNumber=$cv.CurrentBuildNumber;UBR=$cv.UBR}
} | ConvertTo-Json -Depth 7 -Compress
`;

const FIRMWARE_SCRIPT = `
$ErrorActionPreference='SilentlyContinue'
# Boot mode: use the native GetFirmwareType API first; no elevation is required.
$bootMode = 'Unknown'
try {
  if (-not ('PurpleDragon.NativeFirmware' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
namespace PurpleDragon {
  public static class NativeFirmware {
    [DllImport("kernel32.dll", SetLastError=true)]
    public static extern bool GetFirmwareType(out uint firmwareType);
  }
}
'@ -ErrorAction Stop
  }
  [uint32]$firmwareType = 0
  if ([PurpleDragon.NativeFirmware]::GetFirmwareType([ref]$firmwareType)) {
    if ($firmwareType -eq 2) { $bootMode = 'UEFI' }
    elseif ($firmwareType -eq 1) { $bootMode = 'Legacy BIOS' }
  }
} catch {}
if ($bootMode -eq 'Unknown') {
  try {
    $bcd = (& "$env:SystemRoot\\System32\\bcdedit.exe" /enum '{current}' 2>$null | Out-String)
    if ($bcd -match 'winload\\.efi') { $bootMode = 'UEFI' }
    elseif ($bcd -match 'winload\\.exe') { $bootMode = 'Legacy BIOS' }
  } catch {}
}

# Secure Boot: registry state is readable on normal Windows sessions and avoids
# Confirm-SecureBootUEFI permission errors. Confirm-SecureBootUEFI remains fallback.
$secureBoot = $null
$secureBootSource = $null
try {
  $sb = Get-ItemPropertyValue -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\SecureBoot\\State' -Name UEFISecureBootEnabled -ErrorAction Stop
  if ($null -ne $sb) {
    $secureBoot = ([int]$sb -eq 1)
    $secureBootSource = 'Windows SecureBoot registry'
  }
} catch {}
if ($null -eq $secureBoot -and $bootMode -eq 'UEFI') {
  try {
    $secureBoot = [bool](Confirm-SecureBootUEFI -ErrorAction Stop)
    $secureBootSource = 'Confirm-SecureBootUEFI'
  } catch {}
}
if ($null -eq $secureBoot -and $bootMode -eq 'Legacy BIOS') {
  $secureBoot = $false
  $secureBootSource = 'Legacy BIOS mode'
}

[PSCustomObject]@{ secureBoot=$secureBoot;secureBootSource=$secureBootSource;bootMode=$bootMode } | ConvertTo-Json -Compress
`;

// Expects $isElevated.
const TPM_SCRIPT = `
# TPM: query both the TPM cmdlet and the correct MicrosoftTpm CIM namespace.
$tpm = $null
$tpmInfo = $null
$tpmSource = $null
try {
  $tpm = Get-Tpm -ErrorAction Stop | Select-Object TpmPresent,TpmReady,TpmEnabled,TpmActivated,ManufacturerIdTxt,ManufacturerVersion,AutoProvisioning
  if ($null -eq $tpm.TpmPresent) { $tpm = $null }
  if ($tpm) { $tpmSource = 'Get-Tpm' }
} catch {}
# Standard users are always refused here, but only after about five seconds, so do not ask.
if ($isElevated) { try {
  $tpmInfo = Get-CimInstance -Namespace 'root\\cimv2\\Security\\MicrosoftTpm' -ClassName Win32_Tpm -ErrorAction Stop |
    Select-Object ManufacturerIdTxt,ManufacturerVersion,SpecVersion,IsEnabled_InitialValue,IsActivated_InitialValue,IsOwned_InitialValue
  if ($tpmInfo -and -not $tpmSource) { $tpmSource = 'Win32_Tpm' }
} catch {} }

# PnP fallback can still establish TPM presence if the TPM provider/cmdlet is restricted.
if ($null -eq $tpm) {
  try {
    $pnpTpm = Get-CimInstance Win32_PnPEntity -ErrorAction Stop |
      Where-Object { $_.Name -match 'Trusted Platform Module|TPM 2\\.0' } |
      Select-Object -First 1
    if ($pnpTpm) {
      $tpm = [PSCustomObject]@{ TpmPresent=$true; TpmReady=$null; TpmEnabled=$null; TpmActivated=$null; ManufacturerIdTxt=$null; ManufacturerVersion=$null; AutoProvisioning=$null }
      $tpmSource = 'Windows PnP security device'
      if ($null -eq $tpmInfo -and $pnpTpm.Name -match '2\\.0') {
        $tpmInfo = [PSCustomObject]@{ ManufacturerIdTxt=$null; ManufacturerVersion=$null; SpecVersion='2.0'; IsEnabled_InitialValue=$null; IsActivated_InitialValue=$null; IsOwned_InitialValue=$null }
      }
    }
  } catch {}
}

# Last-resort TPM presence/readiness fallback from the built-in tpmtool output.
if (($null -eq $tpm -or $null -eq $tpm.TpmReady) -and (Test-Path "$env:SystemRoot\\System32\\tpmtool.exe")) {
  try {
    $text = (& "$env:SystemRoot\\System32\\tpmtool.exe" getdeviceinformation 2>$null | Out-String)
    if ($text) {
      $present = $null; $ready = $null; $version = $null
      if ($text -match '(?im)TPM Present\\s*:\\s*(True|False)') { $present = [bool]::Parse($matches[1]) }
      if ($text -match '(?im)(?:TPM Ready|Is Initialized|Ready For Storage)\\s*:\\s*(True|False)') { $ready = [bool]::Parse($matches[1]) }
      if ($text -match '(?im)TPM Version\\s*:\\s*([^\\r\\n]+)') { $version = $matches[1].Trim() }
      if ($null -ne $present -or $null -ne $ready) {
        $knownPresent = if ($null -ne $tpm -and $null -ne $tpm.TpmPresent) { $tpm.TpmPresent } else { $present }
        $knownReady = if ($null -ne $tpm -and $null -ne $tpm.TpmReady) { $tpm.TpmReady } else { $ready }
        $tpm = [PSCustomObject]@{ TpmPresent=$knownPresent; TpmReady=$knownReady; TpmEnabled=$null; TpmActivated=$null; ManufacturerIdTxt=$null; ManufacturerVersion=$null; AutoProvisioning=$null }
        if (-not $tpmSource) { $tpmSource = 'tpmtool' }
      }
      if ($version -and $null -eq $tpmInfo) {
        $tpmInfo = [PSCustomObject]@{ ManufacturerIdTxt=$null; ManufacturerVersion=$null; SpecVersion=$version; IsEnabled_InitialValue=$null; IsActivated_InitialValue=$null; IsOwned_InitialValue=$null }
      }
    }
  } catch {}
}

[PSCustomObject]@{ tpm=$tpm;tpmInfo=$tpmInfo;tpmSource=$tpmSource } | ConvertTo-Json -Depth 5 -Compress
`;

// BitLocker's own tools need admin rights. Standard users can still read Explorer's drive state.
// Its documented labels start at 1; 0 has none, so it only counts as "not encrypted" when the
// boot drive's BitLocker flag agrees. Sets $result and $source.
const BITLOCKER_STANDARD_USER_SCRIPT = `
$result = $null; $source = $null
$shellState = $null; $bootState = $null
try { $shellState = (New-Object -ComObject Shell.Application).NameSpace($env:SystemDrive).Self.ExtendedProperty('System.Volume.BitLockerProtection') } catch {}
try { $bootState = Get-ItemPropertyValue -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\BitLockerStatus' -Name BootStatus -ErrorAction Stop } catch {}
$labels = @{ 1='Encrypted'; 2='Not encrypted'; 3='Encrypting'; 4='Decrypting'; 5='Suspended'; 6='Locked'; 7='Not encryptable'; 8='Waiting for activation' }
$volumeState = $null
if ($null -ne $shellState) { $volumeState = $labels[[int]$shellState] }
if ($null -eq $volumeState -and $shellState -eq 0 -and $null -ne $bootState -and [int]$bootState -eq 0) { $volumeState = 'Not encrypted' }
if ($volumeState) {
  $result = [PSCustomObject]@{
    supported=$true
    mountPoint=[string]$env:SystemDrive
    volumeStatus=$volumeState
    protectionStatus=if ([int]$shellState -eq 1) { 'On' } else { 'Off' }
    encryptionPercentage=$null
    encryptionMethod=$null
    lockStatus=$null
  }
  $source = 'Windows drive status'
}
`;

const list = value => Array.isArray(value) ? value : (value ? [value] : []);

function isComplete(info) {
  return Boolean(info && (info.system || info.motherboard || info.bios));
}

// A part that failed keeps its previous values instead of turning into "Unavailable".
function buildStaticInfo(base, parts, previous) {
  const keep = keys => { for (const key of keys) if (previous?.[key] !== undefined) base[key] = previous[key]; };
  const { hardware: hw, firmware: fw, tpm } = parts || {};
  if (hw && typeof hw === 'object') {
    const cv = hw.currentVersion || {};
    base.gpu = hw.gpu || null;
    base.gpus = list(hw.gpus);
    base.osCaption = hw.os?.Caption || cv.ProductName || base.osCaption;
    base.osVersion = hw.os?.Version || base.osVersion;
    base.osBuildNumber = hw.os?.BuildNumber || cv.CurrentBuildNumber || null;
    if (base.osBuildNumber && cv.UBR !== undefined && cv.UBR !== null) base.osBuildNumber = `${base.osBuildNumber}.${cv.UBR}`;
    base.osDisplayVersion = cv.DisplayVersion || null;
    base.osEdition = cv.EditionID || null;
    base.lastBootUpTime = hw.os?.LastBootUpTime || null;
    base.installDate = hw.os?.InstallDate || null;
    base.system = hw.system || null;
    base.cpuPhysicalCores = hw.cpu?.NumberOfCores ?? null;
    base.cpuMaxClockMHz = hw.cpu?.MaxClockSpeed ?? null;
    base.motherboard = hw.board || null;
    base.bios = hw.bios || null;
    base.memoryModules = list(hw.ram);
  } else keep(['gpu', 'gpus', 'osCaption', 'osVersion', 'osBuildNumber', 'osDisplayVersion', 'osEdition', 'lastBootUpTime', 'installDate', 'system', 'cpuPhysicalCores', 'cpuMaxClockMHz', 'motherboard', 'bios', 'memoryModules']);
  if (fw && typeof fw === 'object') {
    base.bootMode = fw.bootMode || null;
    base.secureBoot = typeof fw.secureBoot === 'boolean' ? fw.secureBoot : null;
    base.secureBootSource = fw.secureBootSource || null;
  } else keep(['bootMode', 'secureBoot', 'secureBootSource']);
  if (tpm && typeof tpm === 'object') {
    base.tpm = tpm.tpm || null;
    base.tpmInfo = tpm.tpmInfo || null;
    base.tpmSource = tpm.tpmSource || null;
  } else keep(['tpm', 'tpmInfo', 'tpmSource']);
  return base;
}

module.exports = { ELEVATION_SCRIPT, HARDWARE_SCRIPT, FIRMWARE_SCRIPT, TPM_SCRIPT, BITLOCKER_STANDARD_USER_SCRIPT, isComplete, buildStaticInfo };
