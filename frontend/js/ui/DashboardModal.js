import { fetchLeaderboard, upsertPlayer } from '../services/api.js';
import {
  getLocalProgress,
  getPlayerUsername,
  loadProgressWithFallback,
  setPlayerUsername,
} from '../services/progressStore.js';

const ACHIEVEMENTS = [
  {
    id: 'first_light',
    name: 'First Light',
    desc: 'Complete your first level',
    check: (stats) => stats.completedGames >= 1,
  },
  {
    id: 'high_score',
    name: 'Precision Optical',
    desc: 'Reach a score of 600+',
    check: (stats) => stats.bestScore >= 600,
  },
  {
    id: 'dual_sector',
    name: 'Master Surveyor',
    desc: 'Clear both coastal sectors',
    check: (stats) => stats.levelsCleared >= 2,
  },
  {
    id: 'sharp_bonus',
    name: 'Sharpshooter',
    desc: 'Earn a precision alignment bonus',
    check: (stats) => stats.hasPrecisionBonus,
  },
];

export class DashboardModal {
  constructor({ sound }) {
    this.sound = sound;
    this.overlay = document.getElementById('dashboard-overlay');
    this.closeBtn = document.getElementById('dashboard-close-btn');
    this.sourceEl = document.getElementById('dashboard-source');
    this.playerInput = document.getElementById('dashboard-player-input');
    this.savePlayerBtn = document.getElementById('dashboard-save-player-btn');

    this.statRank = document.getElementById('dash-rank');
    this.statBest = document.getElementById('dash-best');
    this.statCleared = document.getElementById('dash-cleared');
    this.statTime = document.getElementById('dash-time');
    this.achievementsEl = document.getElementById('dashboard-achievements');
    this.leaderboardBody = document.getElementById('dashboard-leaderboard-body');

    this.activeFilter = 'all';
    this._bindEvents();
  }

  _bindEvents() {
    this.closeBtn.addEventListener('click', () => {
      this.sound?.playClick();
      this.close();
    });

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) {
        this.sound?.playClick();
        this.close();
      }
    });

    this.savePlayerBtn.addEventListener('click', async () => {
      this.sound?.playClick();
      const name = setPlayerUsername(this.playerInput.value);
      this.playerInput.value = name;
      try {
        await upsertPlayer(name);
      } catch {
        // Offline / localStorage fallback is already saved
      }
      this.refresh();
    });

    this.overlay.querySelectorAll('[data-lb-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sound?.playClick();
        this.activeFilter = btn.dataset.lbFilter;
        this.overlay.querySelectorAll('[data-lb-filter]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.refresh();
      });
    });
  }

  open() {
    this.playerInput.value = getPlayerUsername();
    this.overlay.classList.remove('is-hidden');
    this.refresh();
  }

  close() {
    this.overlay.classList.add('is-hidden');
  }

  async refresh() {
    const username = getPlayerUsername();
    const levelFilter = this.activeFilter === 'all' ? null : Number(this.activeFilter);

    // 1. Load player progress (MySQL with localStorage fallback)
    const progResult = await loadProgressWithFallback(username);
    const localState = getLocalProgress();
    const progressRows =
      progResult.source === 'mysql'
        ? progResult.data.progress || []
        : Object.values(localState.levels || {});
    const recentScores =
      progResult.source === 'mysql'
        ? progResult.data.recentScores || []
        : localState.scores || [];

    // 2. Load leaderboard (MySQL with localStorage fallback)
    let leaderboard = [];
    let lbSource = progResult.source;
    try {
      const lbRes = await fetchLeaderboard(levelFilter, 12);
      leaderboard = (lbRes.data || []).map((r) => ({
        username: r.username,
        levelId: r.level_id,
        levelName: r.level_name,
        score: Number(r.score || 0),
        completed: Boolean(r.completed),
        durationSeconds: r.duration_seconds,
      }));
      lbSource = 'mysql';
    } catch {
      lbSource = 'localStorage';
      leaderboard = (localState.scores || [])
        .filter((s) => !levelFilter || Number(s.levelId) === levelFilter)
        .map((s) => ({
          username: s.username || username,
          levelId: s.levelId,
          levelName: s.levelName,
          score: Number(s.score || 0),
          completed: Boolean(s.completed),
          durationSeconds: s.durationSeconds,
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);
    }

    this.sourceEl.textContent =
      lbSource === 'mysql' ? 'Source: MySQL (fresenal_theodolite)' : 'Source: Offline (localStorage)';

    // Compute stats
    const bestScore = progressRows.reduce(
      (max, r) => Math.max(max, Number(r.best_score ?? r.bestScore ?? 0)),
      0
    );
    const levelsCleared = progressRows.filter((r) => Boolean(r.completed)).length;
    const completedGames = progressRows.reduce((sum, r) => sum + Number(r.completions || 0), 0);
    const durations = recentScores
      .filter((s) => Boolean(s.completed) && (s.duration_seconds ?? s.durationSeconds) > 0)
      .map((s) => Number(s.duration_seconds ?? s.durationSeconds));
    const bestTime = durations.length ? Math.min(...durations) : null;
    const rankIndex = leaderboard.findIndex((r) => r.username === username);

    const hasPrecisionBonus = recentScores.some(
      (s) => Number(s.precision_bonus ?? s.precisionBonus ?? 0) > 0
    );

    this.statRank.textContent = rankIndex >= 0 ? `#${rankIndex + 1}` : '--';
    this.statBest.textContent = String(bestScore);
    this.statCleared.textContent = `${levelsCleared} / 2`;
    this.statTime.textContent =
      bestTime !== null
        ? `${Math.floor(bestTime / 60)}:${String(bestTime % 60).padStart(2, '0')}`
        : '--:--';

    // Render achievements
    const stats = { bestScore, levelsCleared, completedGames, hasPrecisionBonus };
    this.achievementsEl.innerHTML = ACHIEVEMENTS.map((ach) => {
      const unlocked = ach.check(stats);
      return `
        <div class="achievement-badge ${unlocked ? 'unlocked' : ''}">
          <div class="achievement-name">${unlocked ? '★ ' : '☆ '}${ach.name}</div>
          <div class="achievement-desc">${ach.desc}</div>
        </div>
      `;
    }).join('');

    // Render leaderboard rows
    if (!leaderboard.length) {
      this.leaderboardBody.innerHTML =
        '<tr><td colspan="5" class="leaderboard-empty">No scores recorded yet. Complete a sector to appear here!</td></tr>';
      return;
    }

    this.leaderboardBody.innerHTML = leaderboard
      .map((row, i) => {
        const timeStr =
          row.durationSeconds > 0
            ? `${Math.floor(row.durationSeconds / 60)}:${String(row.durationSeconds % 60).padStart(2, '0')}`
            : '--:--';
        return `
          <tr>
            <td>#${i + 1}</td>
            <td>${this._escapeHtml(row.username)}</td>
            <td>${this._escapeHtml(row.levelName || `Level ${row.levelId}`)}</td>
            <td><strong>${row.score}</strong></td>
            <td>${row.completed ? timeStr : 'DNF'}</td>
          </tr>
        `;
      })
      .join('');
  }

  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
