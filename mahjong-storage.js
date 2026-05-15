/**
 * 广东麻将数据存储管理 (localStorage)
 * 管理历史记录和AI学习模型数据
 */
(function() {
  'use strict';

  const HISTORY_KEY = 'mj_history';
  const MODEL_KEY = 'mj_model';

  // ==================== 历史记录管理 ====================

  function saveGameRecord(record) {
    const history = loadHistory();
    record.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    record.date = new Date().toISOString();
    history.push(record);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    return record;
  }

  function loadHistory() {
    try {
      const data = localStorage.getItem(HISTORY_KEY);
      return data ? JSON.parse(data) : [];
    } catch(e) {
      console.error('Failed to load history:', e);
      return [];
    }
  }

  function deleteRecord(id) {
    let history = loadHistory();
    history = history.filter(r => r.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }

  function clearHistory() {
    localStorage.removeItem(HISTORY_KEY);
  }

  // ==================== 统计数据 ====================

  function getStats() {
    const history = loadHistory();

    if (history.length === 0) {
      return {
        total: 0,
        wins: 0,
        loses: 0,
        draws: 0,
        winRate: 0,
        avgFan: 0,
        maxFan: 0,
        trend: [],
        topTypes: []
      };
    }

    const wins = history.filter(r => r.result === 'win').length;
    const loses = history.filter(r => r.result === 'lose').length;
    const draws = history.filter(r => r.result === 'draw').length;
    const totalFan = history.filter(r => r.fan).reduce((sum, r) => sum + (r.fan || 0), 0);
    const winGames = history.filter(r => r.result === 'win' && r.fan);

    const maxFan = winGames.length > 0 ? Math.max(...winGames.map(r => r.fan || 0)) : 0;
    const avgFan = wins > 0 ? (totalFan / wins).toFixed(1) : 0;

    // 趋势数据（最近10场）
    const trend = history.slice(-10).map(r => ({
      date: r.date,
      fan: r.fan || 0,
      result: r.result
    }));

    // 番型统计
    const typeCounts = {};
    history.forEach(r => {
      if (r.fanTypes && Array.isArray(r.fanTypes)) {
        r.fanTypes.forEach(t => {
          typeCounts[t] = (typeCounts[t] || 0) + 1;
        });
      }
    });

    const topTypes = Object.entries(typeCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));

    return {
      total: history.length,
      wins,
      loses,
      draws,
      winRate: ((wins / history.length) * 100).toFixed(1),
      avgFan,
      maxFan,
      trend,
      topTypes
    };
  }

  // ==================== AI 学习模型 ====================

  function loadModel() {
    try {
      const data = localStorage.getItem(MODEL_KEY);
      if (data) return JSON.parse(data);
    } catch(e) {
      console.error('Failed to load model:', e);
    }

    // 默认模型
    return {
      version: 1,
      gamesLearned: 0,
      tiles: {},
      lastUpdated: null
    };
  }

  function updateModel(record) {
    const model = loadModel();

    model.gamesLearned++;
    model.lastUpdated = new Date().toISOString();

    // 更新每张牌的权重
    if (record.tiles && Array.isArray(record.tiles)) {
      record.tiles.forEach(tile => {
        if (!model.tiles[tile]) {
          model.tiles[tile] = { win: 0, lose: 0, draw: 0, score: 50 };
        }

        if (record.result === 'win') {
          model.tiles[tile].win++;
          model.tiles[tile].score = Math.min(100, model.tiles[tile].score + 2);
        } else if (record.result === 'lose') {
          model.tiles[tile].lose++;
          model.tiles[tile].score = Math.max(0, model.tiles[tile].score - 1);
        } else {
          model.tiles[tile].draw++;
        }
      });
    }

    localStorage.setItem(MODEL_KEY, JSON.stringify(model));
    return model;
  }

  function getModelScore(tile, model) {
    if (!model || !model.tiles[tile]) return 50;
    return model.tiles[tile].score;
  }

  function resetModel() {
    localStorage.removeItem(MODEL_KEY);
  }

  function exportModelData() {
    const history = loadHistory();
    const model = loadModel();

    return JSON.stringify({
      exportDate: new Date().toISOString(),
      history,
      model
    }, null, 2);
  }

  function importModelData(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      if (data.history) {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(data.history));
      }
      if (data.model) {
        localStorage.setItem(MODEL_KEY, JSON.stringify(data.model));
      }
      return true;
    } catch(e) {
      console.error('Failed to import data:', e);
      return false;
    }
  }

  // ==================== 导出API ====================

  window.MahjongStorage = {
    saveGameRecord,
    loadHistory,
    deleteRecord,
    clearHistory,
    getStats,
    loadModel,
    updateModel,
    getModelScore,
    resetModel,
    exportModelData,
    importModelData
  };

})();
