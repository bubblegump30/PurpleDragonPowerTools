/* Always-ready decisions: closing, tray menu and Windows startup. No Electron calls, so it stays testable. */
'use strict';

const CLOSE_ACTIONS = ['ask', 'tray', 'quit'];
const HIDDEN_FLAG = '--hidden';
const RUN_ENTRY_NAME = 'PurpleDragonPowerTools'; // Also removed by build/installer.nsh on uninstall.

function normalize(input) {
  return {
    closeAction: CLOSE_ACTIONS.includes(input?.closeAction) ? input.closeAction : 'ask',
    startHidden: input?.startHidden !== false
  };
}

// Without a tray icon a hidden window could never be reopened or quit, so closing always quits.
function closeDecision({ closeAction, quitting, trayReady }) {
  if (quitting || !trayReady || closeAction === 'quit') return 'close';
  return closeAction === 'tray' ? 'hide' : 'ask';
}

function startupSupport({ platform, packaged, portable }) {
  if (platform !== 'win32') return { supported: false, reason: 'Available on Windows only.' };
  if (portable) return { supported: false, reason: 'Not available in the portable version. Install PowerTools with Setup to use this.' };
  if (!packaged) return { supported: false, reason: 'Not available when running from source.' };
  return { supported: true, reason: '' };
}

const loginArgs = startHidden => startHidden ? [HIDDEN_FLAG] : [];
const startsHidden = argv => Array.isArray(argv) && argv.includes(HIDDEN_FLAG);

function menuTemplate(state, actions) {
  return [
    { label: 'Open PowerTools', click: actions.open },
    { type: 'separator' },
    { label: state.automationEnabled ? 'Pause Automation' : 'Resume Automation', enabled: state.automationReady, click: actions.toggleAutomation },
    { label: 'Quiet Mode', type: 'checkbox', checked: state.quiet, click: actions.toggleQuiet },
    { label: 'Check for Updates', click: actions.checkUpdates },
    { type: 'separator' },
    { label: 'Quit PowerTools', click: actions.quit }
  ];
}

module.exports = { CLOSE_ACTIONS, RUN_ENTRY_NAME, normalize, closeDecision, startupSupport, loginArgs, startsHidden, menuTemplate };
