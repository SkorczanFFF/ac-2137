import { switchSensor, togglePolarity } from '../core/input.js';
import { choices, saveSettings, settings } from '../core/settings.js';
import { state } from '../core/state.js';
import { canTravel, doc, travel } from './document.js';
import { button, make } from './dom.js';
import { chooseMission, duplicate, exportFile, importFile, openBlank, play, problemsOf, save, showProblems } from './files.js';
import { handlesOf, layers } from './items.js';
import { session, updateSession } from './session.js';
import { t } from './texts.js';
import { limits } from './validate.js';
import { view } from './view.js';

const canSave = import.meta.env.DEV;
const show = change => () => {
  change();
  updateSession({ moved: true });
};

const goTo = path => {
  if (!path) return;
  const id = path.replace(/^(map|mission)\./, '').replace(/\[(\d+)\]/g, '.$1');
  const found = layers.flatMap(layer => handlesOf(doc.data, layer, null).map(({ owner, at }) => ({ layer, owner, at }))).find(({ owner }) => owner && (id === owner || id.startsWith(`${owner}.`)));
  if (!found) return;
  Object.assign(view, { x: found.at[0], z: found.at[1] });
  updateSession({ layer: found.layer, selected: found.owner, tool: null, moved: true });
};

const pickFile = () => {
  const input = make('input', { type: 'file', accept: '.json,application/json' });
  input.onchange = () => input.files[0] && importFile(input.files[0]);
  input.click();
};

export const bindKeys = ({ removeSelected, copySelected }) => {
  const commands = { z: () => travel(-1), y: () => travel(1), d: copySelected, ...canSave && { s: save } };
  addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]')) return;
    const command = (event.ctrlKey || event.metaKey) && commands[event.key.toLowerCase()];
    const typing = event.target.matches('input, select');
    if (command && !(typing && event.key.toLowerCase() !== 's')) {
      event.preventDefault();
      return event.shiftKey && command === commands.z ? travel(1) : command();
    }
    if (typing) return undefined;
    if (event.key === 'Escape') return updateSession(session.tool ? { tool: null } : { selected: null });
    if (event.key === 'Delete' || event.key === 'Backspace') return removeSelected();
    return undefined;
  });
};

export const createBar = ({ bar, tabs, status }) => {
  const place = make('output');
  const hint = make('span');
  status.append(hint, place);

  return {
    point([x, z]) { place.textContent = `X ${x}  Z ${z}  1 px = ${view.scale.toFixed(2)} m`; },
    render() {
      const problems = problemsOf(doc.data);
      const focused = [...bar.children].indexOf(document.activeElement);
      document.title = `${doc.data.name} · AC-2137`;
      document.documentElement.lang = settings.language;
      bar.replaceChildren(
        make('h1', {}, doc.data.name),
        button(t('new'), openBlank),
        button(t('open'), chooseMission),
        button(t('duplicate'), duplicate),
        button(t('undo'), () => travel(-1), { disabled: !canTravel(-1) }),
        button(t('redo'), () => travel(1), { disabled: !canTravel(1) }),
        button(t('import'), pickFile),
        button(t('export'), exportFile),
        ...canSave ? [button(t('save'), save)] : [],
        button(problems.length ? t('problemCount', { count: problems.length === limits.problems ? `${problems.length}+` : problems.length }) : t('noProblems'), async () => goTo(await showProblems(problems)), { className: problems.length ? 'bad' : '' }),
        button(t(state.sensor), show(switchSensor)),
        button(t(state.whiteHot ? 'whiteHot' : 'blackHot'), show(togglePolarity), { disabled: state.sensor !== 'infrared' }),
        button(choices.language.find(language => language !== settings.language).toUpperCase(), () => saveSettings({ language: choices.language.find(language => language !== settings.language) })),
        button(t('play'), play, { className: 'main' }),
      );
      bar.children[focused]?.focus();
      tabs.replaceChildren(...layers.map(layer => button(t(`layer.${layer}`), () => updateSession({ layer, selected: null, tool: null }), { chosen: layer === session.layer })));
      status.classList.toggle('busy', Boolean(session.tool));
      hint.textContent = session.tool?.hint ?? t(`about.${session.layer}`);
    },
  };
};
