/**
 * Friends tab: the weekly crew board, friends' colonies (read-only visits) and
 * preset postcards. Sample data for now; see services/social.ts.
 */
import { sfx } from '../audio/sound';
import { keepsake } from '../config/keepsakes';
import { now } from '../core/clock';
import { award } from '../core/rules';
import { friends, leaderboard, POSTCARDS, type CrewBoard, type Friend } from '../services/social';
import { buzz, formatTime, h, icon } from './dom';
import { miniMap } from './eventsui';
import { addHubSection } from './hub';
import { openModal } from './modal';
import type { UI } from './App';

let cache: { friends: Friend[]; board: CrewBoard | null; inbox: { from: string; presetId: string; at: number }[] } = { friends: [], board: null, inbox: [] };
let loading = false;

function load(ui: UI) {
  if (loading) return;
  loading = true;
  Promise.all([friends.listFriends(), leaderboard.crewWeek(ui.store.state, now()), friends.inbox()])
    .then(([f, b, i]) => {
      cache = { friends: f, board: b, inbox: i };
    })
    .finally(() => {
      loading = false;
    });
}

function boardBlock(b: CrewBoard): Node {
  const t = now();
  const list = h('ol', { class: 'crew-board' });
  b.members.forEach((m, i) =>
    list.append(h('li', { class: m.you ? 'you' : '' }, h('span', { class: 'rank' }, String(i + 1)), h('span', { class: 'grow' }, m.you ? `${m.name} (you)` : m.name), h('b', {}, `${m.points}`))),
  );
  return h('div', { class: 'card' },
    h('div', { class: 'row' }, h('b', { class: 'grow' }, b.crewName), h('span', { class: 'muted tiny' }, 'Week ends in ', h('span', { 'data-until': b.weekEnd }, formatTime(b.weekEnd - t)))),
    list,
    h('div', { class: 'small' }, b.contract.text),
    h('div', { class: 'meter' }, h('i', { style: `transform:scaleX(${(b.contract.progress / b.contract.goal).toFixed(3)})` })),
    h('div', { class: 'muted tiny' }, `${b.contract.progress} / ${b.contract.goal}. ${b.contract.reward}`),
    h('div', { class: 'muted tiny' }, 'Points: orders 10, crates 15, rover trips 20, daily goals 15, mishaps 5.'),
  );
}

function friendsTab(ui: UI): Node {
  load(ui);
  const box = h('div', { class: 'cards' });
  box.append(h('p', { class: 'muted small' }, 'A preview with sample friends. Real friends come later. Nothing is sent anywhere yet.'));
  if (cache.board) box.append(ui.label('Weekly crew board'), boardBlock(cache.board));
  box.append(ui.label('Friends'));
  for (const f of cache.friends) {
    box.append(
      h('div', { class: 'card row friend' },
        h('span', { class: 'friend-ic' }, f.name[0]),
        h('div', { class: 'grow' }, h('b', {}, `${f.name} · ${f.colony.name}`), h('div', { class: 'muted small' }, `Level ${f.colony.level}. ${f.status}`)),
        h('button', { class: 'btn btn-small btn-primary', 'data-hint': 'visit', onclick: () => visit(ui, f) }, 'Visit'),
      ),
    );
  }
  if (cache.inbox.length) {
    box.append(ui.label('Postcards for you'));
    for (const p of cache.inbox) box.append(h('div', { class: 'card row' }, icon('postcard', 'ic sm'), h('span', { class: 'grow small' }, `${p.from}: “${POSTCARDS[p.presetId] ?? 'Hello!'}”`)));
  }
  return box;
}

function visit(ui: UI, f: Friend) {
  sfx.open();
  ui.store.act((s) => {
    s.stats.visits = (s.stats.visits ?? 0) + 1;
    return { ok: true, stamps: award(s, 'visit-first') };
  });
  const c = f.colony;
  openModal(ui, 'visit', `Visiting ${c.name}`, (close) => [
    h('p', { class: 'small' }, `${f.name}’s colony. Level ${c.level}${c.craters ? `, crater ${c.craters + 1}` : ''}, ${c.stamps} stamps. Just looking: nothing here can be changed.`),
    miniMap(c.modules),
    h('div', { class: 'section-label' }, 'On their shelf'),
    h('div', { class: 'shelf' }, ...c.keepsakes.map((id) => {
      const k = keepsake(id);
      return h('div', { class: 'keep' }, h('span', { class: 'keep-ic' }, k?.icon ?? '?'), h('span', {}, k?.name ?? id));
    })),
    h('div', { class: 'section-label' }, 'Say hello'),
    h('div', { class: 'btn-row center wrap' },
      h('button', {
        class: 'btn btn-small btn-go',
        onclick: async (e: Event) => {
          const ok = await friends.leaveAction(f.id, 'wave');
          sfx.hi();
          buzz(10);
          (e.currentTarget as HTMLButtonElement).disabled = true;
          ui.toast(ok ? `You waved at ${f.name}. They will see it next time they play.` : `You already waved at ${f.name} today.`, 'good', 'heart');
        },
      }, icon('hand', 'ic sm'), 'Wave'),
      ...Object.entries(POSTCARDS).slice(0, 3).map(([id, text]) =>
        h('button', {
          class: 'btn btn-small',
          onclick: async () => {
            await friends.sendPostcard(f.id, id);
            sfx.mail();
            ui.toast(`Postcard sent: “${text}”`, 'good', 'mail');
          },
        }, icon('mail', 'ic sm'), text),
      ),
    ),
    h('div', { class: 'btn-row center' }, h('button', { class: 'btn btn-primary btn-wide', onclick: () => close() }, 'Head home')),
  ]);
}

addHubSection({ tab: 'friends', label: 'Friends', note: () => 0, render: friendsTab });
