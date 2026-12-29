import { limits } from '../config/limits.js';
import { touch } from '../core/device.js';
import { switchSensor, togglePolarity } from '../core/input.js';
import { choices, saveSettings, settings } from '../core/settings.js';
import { state } from '../core/state.js';
import { bindRotation, fillScreen } from '../ui/fullscreen.js';
import { openMenu } from '../ui/navigation.js';
import { chooseMission, duplicate, openBlank, openContract } from './catalog.js';
import { ask } from './dialog.js';
import { canTravel, doc, readDraft, travel } from './document.js';
import { button, iconButton, make, refill } from './dom.js';
import { groundAt } from './ground.js';
import { canSaveToProject, loadFile, saveFile, saveToProject } from './files.js';
import { layersOf } from './items.js';
import { layerKey } from './names.js';
import { play } from './play.js';
import { problemsOf, showProblems } from './problems.js';
import { copySelected, removeSelected, selectPath } from './selection.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { view } from './view.js';

const fileActions = { new: openBlank, newContract: openContract, open: chooseMission, duplicate, import: loadFile, export: saveFile, ...canSaveToProject && { save: saveToProject } };
const save = canSaveToProject ? saveToProject : saveFile;

const openFiles = async () => fileActions[await ask({ title: t('file'), actions: [...Object.keys(fileActions).map(name => [name, t(name)]), ['', t('cancel')]] })]?.();

const openHelp = async () => {
  const language = choices.language.find(name => name !== settings.language);
  const answer = await ask({ title: t('helpTitle'), lines: [...t('steps'), t(touch ? 'moveTouch' : 'moveMouse')], actions: [['', t('ok')], [language, t(`settings.${language}`)]] });
  if (!answer) return;
  saveSettings({ language });
  openHelp();
};

const openLayer = layer => {
  const again = layer === session.layer && !session.selected && !session.tool;
  updateSession({ layer, selected: null, tool: null, open: !again || !session.open });
};

const toggle = change => () => {
  change();
  updateSession({ moved: true });
};

export const bindKeys = () => {
  const commands = { z: () => travel(-1), y: () => travel(1), d: copySelected, s: save };
  addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]')) return;
    const command = (event.ctrlKey || event.metaKey) && commands[event.key.toLowerCase()];
    const typing = event.target.matches('input, select, textarea');
    if (command && !(typing && event.key.toLowerCase() !== 's')) {
      event.preventDefault();
      if (typing) event.target.blur();
      return event.shiftKey && command === commands.z ? travel(1) : command();
    }
    if (typing) return undefined;
    if (event.key === 'Escape') return updateSession(session.tool ? { tool: null } : { selected: null });
    if (event.key === 'Delete' || event.key === 'Backspace') return removeSelected();
    return undefined;
  });
};

export const createBar = ({ bar, tabs, status }) => {
  const hint = make('span');
  const place = make('output');
  const group = (name, ...children) => make('div', { className: name }, ...children);
  addEventListener('click', fillScreen);
  bindRotation(document.querySelector('#rotate'));
  if (!readDraft().data.map) openHelp();

  return {
    point([x, z]) { place.textContent = `X ${x}  Z ${z}  ${t('groundHeight', { height: groundAt([x, z]) })}  1 px = ${view.scale.toFixed(2)} m`; },
    render() {
      const problems = problemsOf(doc.data);
      document.title = `${doc.data.name} · AC-2137`;
      document.documentElement.lang = settings.language;
      refill(bar,
        group('files', button(t('menu'), openMenu), button(t('file'), openFiles)),
        make('h1', {}, doc.data.name),
        group('history',
          iconButton('undo', t('undo'), () => travel(-1), { disabled: !canTravel(-1) }),
          iconButton('redo', t('redo'), () => travel(1), { disabled: !canTravel(1) })),
        group('view',
          iconButton('sensor', t(state.sensor), toggle(switchSensor)),
          iconButton('polarity', t(state.whiteHot ? 'whiteHot' : 'blackHot'), toggle(togglePolarity), { className: state.whiteHot ? '' : 'flipped', disabled: state.sensor !== 'infrared' }),
          iconButton('help', t('help'), openHelp)),
        group('go',
          button(problems.length ? t('problemCount', { count: problems.length === limits.problems ? `${problems.length}+` : problems.length }) : t('noProblems'), async () => {
            const path = await showProblems(problems, doc.data);
            if (path) selectPath(path);
          }, { className: problems.length ? 'risky' : '' }),
          button(t('play'), play, { className: 'main' })),
      );
      refill(tabs, ...layersOf(doc.data.mission).map((layer, i) => button(`${i + 1} ${t(`layer.${layerKey(doc.data, layer)}`)}`, () => openLayer(layer), { chosen: layer === session.layer })));
      status.classList.toggle('busy', Boolean(session.tool));
      hint.textContent = session.tool?.hint ?? t(`about.${session.selected ? 'selected' : layerKey(doc.data, session.layer)}`);
      refill(status, hint, session.tool && button(t('finish'), () => updateSession({ tool: null }), { data: { key: 'Esc' } }), place);
    },
  };
};
