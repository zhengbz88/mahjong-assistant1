/**
 * 广东麻将核心规则引擎 v2.0 (鸡平胡规则 · 深度AI分析版)
 * 参考腾讯欢乐麻将广东麻将规则
 * 新增：对手打法流派识别、需牌预测、牌局综合推荐引擎
 */
(function() {
  'use strict';

  const TILES = {
    wan:  ['1w','2w','3w','4w','5w','6w','7w','8w','9w'],
    tong: ['1t','2t','3t','4t','5t','6t','7t','8t','9t'],
    tiao: ['1d','2d','3d','4d','5d','6d','7d','8d','9d'],
    feng: ['1f','2f','3f','4f'], // 东南西北
    jian: ['1j','2j','3j']       // 中发白
  };

  const ALL_TILES = [...TILES.wan, ...TILES.tong, ...TILES.tiao, ...TILES.feng, ...TILES.jian];

  // 每种牌共4张（136张总牌）
  const TILE_MAX = 4;

  // =====================================================================
  // 基础工具
  // =====================================================================

  function tileType(t) {
    const s = t.slice(-1);
    if (s === 'w') return 'wan';
    if (s === 't') return 'tong';
    if (s === 'd') return 'tiao';
    if (s === 'f') return 'feng';
    if (s === 'j') return 'jian';
    return 'unknown';
  }

  function tileNum(t) { return parseInt(t); }

  function buildCounts(tiles) {
    const c = {};
    ALL_TILES.forEach(t => c[t] = 0);
    tiles.forEach(t => { if (c[t] !== undefined) c[t]++; });
    return c;
  }

  // =====================================================================
  // 向听数计算
  // =====================================================================

  function calcShanten(tiles) {
    if (!tiles || tiles.length === 0) return 0;
    const counts = buildCounts(tiles);
    const n = tiles.length;
    if (n < 3) return n;
    return Math.max(0, calculateShanten(counts, n));
  }

  function calculateShanten(counts, n) {
    const maxComb = findMaxCombinations(counts);
    return 8 - 2 * maxComb.complete - maxComb.pairs;
  }

  function findMaxCombinations(counts) {
    let maxComplete = 0;
    for (let j = 0; j < ALL_TILES.length; j++) {
      const jTile = ALL_TILES[j];
      if (counts[jTile] < 2) continue;
      const tmp = {...counts};
      tmp[jTile] -= 2;
      const result = findMianzi(tmp, 0);
      if (result + 1 > maxComplete) maxComplete = result + 1;
    }
    return { complete: Math.min(5, maxComplete), pairs: countPairs(counts) };
  }

  function findMianzi(counts, startIdx) {
    if (startIdx >= ALL_TILES.length) return 0;
    let max = findMianzi(counts, startIdx + 1);
    const tile = ALL_TILES[startIdx];
    if (counts[tile] >= 3) {
      counts[tile] -= 3;
      max = Math.max(max, 1 + findMianzi(counts, startIdx));
      counts[tile] += 3;
    }
    const type = tile.slice(-1);
    if (['w','t','d'].includes(type)) {
      const num = parseInt(tile);
      if (num <= 7) {
        const t1 = num+type, t2=(num+1)+type, t3=(num+2)+type;
        if (counts[t1] > 0 && counts[t2] > 0 && counts[t3] > 0) {
          counts[t1]--; counts[t2]--; counts[t3]--;
          max = Math.max(max, 1 + findMianzi(counts, startIdx));
          counts[t1]++; counts[t2]++; counts[t3]++;
        }
      }
    }
    return max;
  }

  function countPairs(counts) {
    let p = 0;
    ALL_TILES.forEach(t => { if (counts[t] >= 2) p++; });
    return p;
  }

  // =====================================================================
  // 番型判断
  // =====================================================================

  function analyzeFan(tiles, options = {}) {
    const { isSelfDraw=false, isGangShang=false, isQiangGang=false, isHaiDi=false, isMenQing=false } = options;
    if (!isWinPattern(tiles)) return { total:0, types:[], names:[], isWin:false };

    const fanTypes = ['平胡'];
    let totalFan = 1;

    if (isQiDui(tiles))       { fanTypes.push('七对');     totalFan += 2; }
    if (isPengPengHu(tiles))  { fanTypes.push('碰碰胡');   totalFan += 2; }
    if (isHunYiSe(tiles))     { fanTypes.push('混一色');   totalFan += 2; }
    if (isQingYiSe(tiles))    { fanTypes.push('清一色');   totalFan += 4; }
    if (isXiaoSanYuan(tiles)) { fanTypes.push('小三元');   totalFan += 4; }
    if (isDaSanYuan(tiles))   { fanTypes.push('大三元');   totalFan += 8; }
    if (isZiYiSe(tiles))      { fanTypes.push('字一色');   totalFan += 8; }
    if (isShiSanYao(tiles))   { fanTypes.push('十三幺');   totalFan += 8; }

    if (isSelfDraw)  { fanTypes.push('自摸');     totalFan += 1; }
    if (isGangShang) { fanTypes.push('杠上开花'); totalFan += 1; }
    if (isQiangGang) { fanTypes.push('抢杠胡');   totalFan += 1; }
    if (isHaiDi)     { fanTypes.push('海底捞月'); totalFan += 1; }
    if (isMenQing)   { fanTypes.push('门清');     totalFan += 1; }

    return { total: Math.min(totalFan, 3), types: fanTypes, names: fanTypes, isWin: true };
  }

  function isWinPattern(tiles) {
    if (tiles.length !== 14) return false;
    return isStandardWin(tiles) || isQiDui(tiles) || isShiSanYao(tiles);
  }

  function isStandardWin(tiles) {
    const counts = buildCounts(tiles);
    for (let i = 0; i < ALL_TILES.length; i++) {
      const jTile = ALL_TILES[i];
      if (counts[jTile] < 2) continue;
      const tmp = {...counts}; tmp[jTile] -= 2;
      if (canFormMianzi(tmp)) return true;
    }
    return false;
  }

  function canFormMianzi(counts) {
    const tmp = {...counts};
    for (let i = 0; i < 4; i++) { if (!removeOneMianzi(tmp)) return false; }
    return ALL_TILES.every(t => tmp[t] === 0);
  }

  function removeOneMianzi(counts) {
    for (let i = 0; i < ALL_TILES.length; i++) {
      const t = ALL_TILES[i];
      if (counts[t] >= 3) { counts[t] -= 3; return true; }
    }
    for (let i = 0; i < ALL_TILES.length; i++) {
      const t = ALL_TILES[i];
      const type = t.slice(-1);
      if (!['w','t','d'].includes(type)) continue;
      const num = parseInt(t);
      if (num > 7) continue;
      const t1=num+type, t2=(num+1)+type, t3=(num+2)+type;
      if (counts[t1]>0 && counts[t2]>0 && counts[t3]>0) {
        counts[t1]--; counts[t2]--; counts[t3]--; return true;
      }
    }
    return false;
  }

  function isQiDui(tiles) {
    if (tiles.length !== 14) return false;
    const c = buildCounts(tiles);
    let pairs = 0;
    ALL_TILES.forEach(t => { if (c[t]===2) pairs++; else if (c[t]===4) pairs+=2; });
    return pairs === 7;
  }

  function isPengPengHu(tiles) {
    if (tiles.length !== 14) return false;
    const c = buildCounts(tiles);
    let kezi=0; let hasJiang=false;
    ALL_TILES.forEach(t => {
      if (c[t]===3) kezi++;
      if (c[t]===2 && !hasJiang) hasJiang=true;
    });
    return kezi===4 && hasJiang;
  }

  function isQingYiSe(tiles) {
    const types = new Set(tiles.map(t => t.slice(-1)));
    return types.size===1 && !types.has('f') && !types.has('j');
  }

  function isHunYiSe(tiles) {
    const hasZi = tiles.some(t => ['f','j'].includes(t.slice(-1)));
    const suits = new Set(tiles.filter(t => ['w','t','d'].includes(t.slice(-1))).map(t => t.slice(-1)));
    return hasZi && suits.size===1;
  }

  function isXiaoSanYuan(tiles) {
    const c = buildCounts(tiles);
    let kezi=0; let hasDui=false;
    TILES.jian.forEach(t => { if (c[t]===3) kezi++; if (c[t]===2) hasDui=true; });
    return kezi>=2 && (hasDui || kezi===3);
  }

  function isDaSanYuan(tiles) {
    const c = buildCounts(tiles);
    return TILES.jian.every(t => c[t]>=3);
  }

  function isZiYiSe(tiles) { return tiles.every(t => ['f','j'].includes(t.slice(-1))); }

  function isShiSanYao(tiles) {
    if (tiles.length !== 14) return false;
    const required = ['1w','9w','1t','9t','1d','9d','1f','2f','3f','1j','2j','3j'];
    const c = {};
    required.forEach(t => c[t]=0);
    tiles.forEach(t => { if (c[t]!==undefined) c[t]++; });
    let hasPair=false; let total=0;
    required.forEach(t => { if (c[t]>=1) total++; if (c[t]>=2) hasPair=true; });
    return total===13 && hasPair;
  }

  // =====================================================================
  // 听牌查询
  // =====================================================================

  function findTingTiles(tiles) {
    if (!tiles || tiles.length === 0) return [];
    const ting = [];
    ALL_TILES.forEach(t => {
      const test = [...tiles, t];
      if (test.length !== 14) return;
      if (isWinPattern(test)) {
        ting.push({ tile: t, fan: analyzeFan(test) });
      }
    });
    return ting;
  }

  // =====================================================================
  // 剩余牌堆推断（排除已知牌后的剩余可摸牌）
  // =====================================================================

  function calcRemainingTiles(myTiles, allDiscards) {
    const used = buildCounts([...myTiles, ...allDiscards]);
    const remaining = {};
    ALL_TILES.forEach(t => {
      remaining[t] = Math.max(0, TILE_MAX - (used[t] || 0));
    });
    return remaining;
  }

  // =====================================================================
  // 深度对手分析引擎 v2.0
  // =====================================================================

  /**
   * 分析单个对手
   * @param {string[]} discards - 该对手的弃牌列表（按时间顺序）
   * @param {string[]} myTiles  - 我的手牌
   * @param {object}  otherDiscards - 其他对手弃牌 { top:[], left:[], right:[] }
   * @returns {object} 详细分析结果
   */
  function analyzeOpponent(discards, myTiles, otherDiscards) {
    if (!discards || discards.length === 0) {
      return {
        danger: 0, level: 'low',
        style: 'unknown',
        neededTiles: [],
        dangerTiles: [],
        safeTiles: [],
        analysis: '暂无弃牌数据',
        shortAnalysis: '观察中...',
        readyProb: 0,
        possibleFans: []
      };
    }

    const allKnownDiscards = [
      ...discards,
      ...(otherDiscards ? [
        ...(otherDiscards.top || []),
        ...(otherDiscards.left || []),
        ...(otherDiscards.right || [])
      ] : []),
      ...(myTiles || [])
    ];

    const remaining = calcRemainingTiles(myTiles || [], allKnownDiscards);

    // ---- 1. 花色分布分析 ----
    const suitCount = { wan:0, tong:0, tiao:0, zi:0 };
    discards.forEach(t => {
      const tp = tileType(t);
      if (tp === 'feng' || tp === 'jian') suitCount.zi++;
      else suitCount[tp]++;
    });
    const total = discards.length;
    const suitRatio = {
      wan:  suitCount.wan  / total,
      tong: suitCount.tong / total,
      tiao: suitCount.tiao / total,
      zi:   suitCount.zi   / total
    };

    // ---- 2. 打牌阶段分析 ----
    const earlyDiscards = discards.slice(0, Math.min(4, discards.length));
    const lateDiscards  = discards.slice(Math.max(0, discards.length - 4));

    // 早期弃字牌多 → 可能做清一色/混一色
    const earlyZiCount  = earlyDiscards.filter(t => ['f','j'].includes(t.slice(-1))).length;
    const lateNumCount  = lateDiscards.filter(t => ['w','t','d'].includes(t.slice(-1))).length;

    // ---- 3. 牌面数字分布分析（识别断面/边张手法）----
    const numDistribution = { wan:{}, tong:{}, tiao:{} };
    discards.forEach(t => {
      const tp = t.slice(-1);
      const num = parseInt(t);
      if (tp==='w') numDistribution.wan[num] = (numDistribution.wan[num]||0)+1;
      if (tp==='t') numDistribution.tong[num] = (numDistribution.tong[num]||0)+1;
      if (tp==='d') numDistribution.tiao[num] = (numDistribution.tiao[num]||0)+1;
    });

    // ---- 4. 流派识别 ----
    let style = 'normal';
    const styleReasons = [];
    const possibleFans = [];
    let danger = 20;

    // 清/混一色检测
    const dominantSuit = Object.entries(suitCount).sort((a,b)=>b[1]-a[1])[0];
    if (total >= 3 && dominantSuit[1] >= total * 0.75 && dominantSuit[0] !== 'zi') {
      style = 'qingyise';
      const sName = dominantSuit[0]==='wan'?'万':dominantSuit[0]==='tong'?'筒':'条';
      styleReasons.push(`弃牌中非${sName}占${Math.round(dominantSuit[1]/total*100)}%，疑做${sName}子一色`);
      possibleFans.push('清一色(4番)');
      danger += 50;
    } else if (earlyZiCount >= 2 && suitCount.zi <= total * 0.3) {
      const mainSuits = Object.entries({wan:suitCount.wan,tong:suitCount.tong,tiao:suitCount.tiao})
        .filter(([,v])=>v>0);
      if (mainSuits.length === 1) {
        style = 'hunyise';
        styleReasons.push('早期弃字牌，疑做混一色');
        possibleFans.push('混一色(2番)');
        danger += 35;
      }
    }

    // 碰碰胡检测：弃顺子连张牌
    const sequenceTiles = discards.filter(t => {
      const tp = t.slice(-1);
      if (!['w','t','d'].includes(tp)) return false;
      const num = tileNum(t);
      return num >= 3 && num <= 7; // 中间牌，顺子必需
    });
    if (total >= 4 && sequenceTiles.length >= total * 0.6) {
      style = style === 'normal' ? 'pengpeng' : style;
      styleReasons.push('大量弃中间连张，疑打碰碰胡');
      possibleFans.push('碰碰胡(2番)');
      danger += 25;
    }

    // 七对检测：大量弃孤张非对子牌
    const loneDiscards = discards.filter((t, idx) => discards.indexOf(t) === idx); // 只出现一次
    if (total >= 5 && loneDiscards.length >= total * 0.8) {
      styleReasons.push('弃孤张多，可能凑七对');
      possibleFans.push('七对(2番)');
    }

    // 三元牌检测
    const jianDiscards = discards.filter(t => t.slice(-1)==='j');
    if (jianDiscards.length === 0 && total >= 3) {
      styleReasons.push('未弃三元牌，可能留中发白');
      possibleFans.push('小/大三元');
      danger += 20;
    }

    // ---- 5. 推断对手需要的牌 ----
    const neededTiles = inferNeededTiles(discards, remaining, style, suitCount);

    // ---- 6. 计算危险牌（对我的手牌而言）----
    const dangerTiles = calcDangerTiles(discards, myTiles || [], style, neededTiles, remaining);

    // ---- 7. 安全牌推荐 ----
    const safeTiles = calcSafeTiles(discards, myTiles || [], dangerTiles);

    // ---- 8. 听牌概率估算 ----
    let readyProb = 0;
    if (total >= 8)       readyProb = 0.7;
    else if (total >= 6)  readyProb = 0.45;
    else if (total >= 4)  readyProb = 0.25;
    else                  readyProb = 0.1;
    if (danger > 70)      readyProb = Math.min(0.9, readyProb + 0.2);

    // ---- 9. 综合危险等级 ----
    danger = Math.min(100, danger);
    const level = danger >= 70 ? 'high' : danger >= 40 ? 'medium' : 'low';

    const shortAnalysis = styleReasons.length > 0
      ? styleReasons[0].slice(0, 14)
      : (total < 3 ? '观察中...' : '常规打法');

    return {
      danger,
      level,
      style,
      styleReasons,
      neededTiles:  neededTiles.slice(0, 8),
      dangerTiles:  dangerTiles.slice(0, 6),
      safeTiles:    safeTiles.slice(0, 6),
      analysis: styleReasons.join('；') || '常规打法',
      shortAnalysis,
      readyProb: (readyProb * 100).toFixed(0),
      possibleFans
    };
  }

  /**
   * 推断对手需要的牌
   */
  function inferNeededTiles(discards, remaining, style, suitCount) {
    const needed = [];

    if (style === 'qingyise' || style === 'hunyise') {
      // 找出保留的花色
      const retainSuit = Object.entries(suitCount)
        .filter(([k]) => k !== 'zi')
        .sort((a,b) => a[1]-b[1])[0]; // 弃的最少 = 最可能保留

      if (retainSuit) {
        const suitChar = retainSuit[0]==='wan'?'w':retainSuit[0]==='tong'?'t':'d';
        // 弃牌中没出现的数字大概是需要的
        const discardedNums = new Set(
          discards.filter(t=>t.slice(-1)===suitChar).map(t=>parseInt(t))
        );
        for (let n=1; n<=9; n++) {
          if (!discardedNums.has(n) && (remaining[n+suitChar]||0) > 0) {
            needed.push(n+suitChar);
          }
        }
      }
    } else if (style === 'pengpeng') {
      // 碰碰胡需要端张牌（1,9）和字牌
      ['1w','9w','1t','9t','1d','9d',...TILES.feng,...TILES.jian].forEach(t => {
        if ((remaining[t]||0) > 0 && !discards.includes(t)) needed.push(t);
      });
    } else {
      // 常规打法：推断缺少的连张区域
      const discardNums = { w:new Set(), t:new Set(), d:new Set() };
      discards.forEach(t => {
        const tp = t.slice(-1);
        if (['w','t','d'].includes(tp)) discardNums[tp].add(parseInt(t));
      });

      ['w','t','d'].forEach(suit => {
        const discarded = discardNums[suit];
        // 找到弃牌中大面积空缺的区域（可能在做顺子）
        for (let n=1; n<=9; n++) {
          if (!discarded.has(n) && (remaining[n+suit]||0) > 0) {
            needed.push(n+suit);
          }
        }
      });
    }

    return needed;
  }

  /**
   * 计算对我危险的牌（对手可能胡的牌）
   */
  function calcDangerTiles(discards, myTiles, style, neededTiles, remaining) {
    const danger = [];
    const discardSet = new Set(discards);

    // 与推断需要牌重叠的我的手牌
    myTiles.forEach(t => {
      if (neededTiles.includes(t)) danger.push(t);
    });

    // 对手未弃过的数字相邻牌（胡牌候选）
    myTiles.forEach(t => {
      const tp = t.slice(-1);
      if (!['w','t','d'].includes(tp)) return;
      const num = parseInt(t);
      // 邻牌未曾被弃，危险
      const neighbors = [num-2, num-1, num+1, num+2].filter(n=>n>=1&&n<=9);
      const neighborDanger = neighbors.some(n => !discardSet.has(n+tp));
      if (neighborDanger && !danger.includes(t)) danger.push(t);
    });

    return danger;
  }

  /**
   * 计算安全牌（对手弃过的牌或其接受不了的牌）
   */
  function calcSafeTiles(discards, myTiles, dangerTiles) {
    const safe = [];
    const discardSet = new Set(discards);

    // 对手弃过的牌最安全
    myTiles.forEach(t => {
      if (discardSet.has(t) && !safe.includes(t)) safe.push(t);
    });

    // 字牌（未在危险列表中）
    myTiles.forEach(t => {
      if (['f','j'].includes(t.slice(-1)) && !dangerTiles.includes(t) && !safe.includes(t)) {
        safe.push(t);
      }
    });

    // 端张（1,9）安全性较高
    myTiles.forEach(t => {
      const tp = t.slice(-1);
      if (['w','t','d'].includes(tp)) {
        const num = parseInt(t);
        if ((num===1||num===9) && !dangerTiles.includes(t) && !safe.includes(t)) safe.push(t);
      }
    });

    return safe;
  }

  // =====================================================================
  // 全局综合推荐引擎（腾讯广东麻将模型）
  // =====================================================================

  /**
   * 综合AI推荐出牌
   * 结合：自家手牌 + 三家弃牌分析 + 剩余牌概率 + 番型规划
   * @param {string[]} myTiles - 我的手牌（13或14张）
   * @param {object}   opponentDiscards - { top:[], left:[], right:[] }
   * @returns {object} 完整推荐结果
   */
  function getComprehensiveRecommendation(myTiles, opponentDiscards) {
    if (!myTiles || myTiles.length < 3) {
      return { bestDiscard: null, reason: '手牌不足', details: [], globalRisk: 'low' };
    }

    const topDiscards    = (opponentDiscards && opponentDiscards.top)   || [];
    const leftDiscards   = (opponentDiscards && opponentDiscards.left)  || [];
    const rightDiscards  = (opponentDiscards && opponentDiscards.right) || [];
    const allDiscards    = [...topDiscards, ...leftDiscards, ...rightDiscards];

    // 分析三家
    const analysisTop   = analyzeOpponent(topDiscards,   myTiles, opponentDiscards);
    const analysisLeft  = analyzeOpponent(leftDiscards,  myTiles, opponentDiscards);
    const analysisRight = analyzeOpponent(rightDiscards, myTiles, opponentDiscards);

    // 所有对手危险牌合集
    const allDangerTiles = new Set([
      ...analysisTop.dangerTiles,
      ...analysisLeft.dangerTiles,
      ...analysisRight.dangerTiles
    ]);

    // 对手共同安全牌
    const commonSafeTiles = new Set(
      [...analysisTop.safeTiles, ...analysisLeft.safeTiles, ...analysisRight.safeTiles]
    );

    // 剩余牌堆
    const remaining = calcRemainingTiles(myTiles, allDiscards);

    // 对每张可出牌计算综合评分
    const unique = [...new Set(myTiles)];
    const candidateResults = unique.map(discardTile => {
      const rem = [...myTiles];
      const idx = rem.indexOf(discardTile);
      rem.splice(idx, 1);

      const shanten = calcShanten(rem);
      const tingList = shanten <= 0 ? findTingTiles(rem) : [];
      const maxFan   = tingList.length > 0 ? Math.max(...tingList.map(t => t.fan.total)) : 0;

      // 基础分：向听越小越好
      let score = (8 - Math.max(0, shanten)) * 20;

      // 听牌种数加分
      if (tingList.length > 0) score += tingList.length * 8;

      // 番型加分
      score += maxFan * 12;

      // 安全性加分/减分
      let safetyScore = 0;
      let riskNote = '';
      if (allDangerTiles.has(discardTile)) {
        safetyScore -= 35;
        riskNote = '危险牌';
      } else if (commonSafeTiles.has(discardTile)) {
        safetyScore += 20;
        riskNote = '安全';
      } else {
        // 通过剩余牌判断被和概率
        const tp = discardTile.slice(-1);
        if (['w','t','d'].includes(tp)) {
          const num = parseInt(discardTile);
          const neighborUsed = [num-1, num+1].filter(n=>n>=1&&n<=9)
            .reduce((sum, n) => sum + (TILE_MAX - (remaining[n+tp]||0)), 0);
          safetyScore -= neighborUsed * 3;
          if (neighborUsed >= 4) riskNote = '中危';
          else riskNote = '一般';
        }
      }
      score += safetyScore;

      // 剩余张数加分（出去后对手摸不到好牌）
      const discardRemaining = remaining[discardTile] || 0;
      if (discardRemaining === 0) {
        score += 10; // 已经没人需要的牌
        riskNote = '绝张，极安全';
      }

      // 期望收益（可能摸到的好牌）
      let expectedGain = 0;
      ALL_TILES.forEach(drawTile => {
        const cnt = remaining[drawTile] || 0;
        if (cnt <= 0) return;
        const testHand = [...rem, drawTile];
        if (testHand.length === 14) {
          const newShanten = calcShanten(testHand);
          if (newShanten < shanten) {
            expectedGain += cnt * (shanten - newShanten) * 5;
          }
        }
      });
      score += Math.min(30, expectedGain);

      return {
        tile: discardTile,
        score,
        shanten,
        tingList,
        maxFan,
        riskNote,
        safetyScore,
        expectedGain: expectedGain.toFixed(0)
      };
    });

    // 排序
    candidateResults.sort((a,b) => b.score - a.score);

    // 全局风险评估
    const maxDanger = Math.max(analysisTop.danger, analysisLeft.danger, analysisRight.danger);
    const globalRisk = maxDanger >= 70 ? 'high' : maxDanger >= 40 ? 'medium' : 'low';

    // 生成推荐原因
    const best = candidateResults[0];
    let reason = '';
    if (best) {
      if (best.shanten === 0) reason = `打出后可听牌，等张${best.tingList.length}种`;
      else if (best.shanten === 1) reason = '向听1，离听牌一步';
      else reason = `向听${best.shanten}，兼顾安全`;
      if (best.riskNote === '绝张，极安全') reason += '，且为绝张极安全';
      else if (best.riskNote === '安全') reason += '，出牌安全';
      else if (best.riskNote === '危险牌') reason += '（注意：此牌有一定危险）';
    }

    // 预估来牌（最有价值的待摸牌）
    const drawExpectations = [];
    if (best && best.shanten >= 1) {
      const remHand = [...myTiles];
      const idx = remHand.indexOf(best.tile);
      if (idx >= 0) remHand.splice(idx, 1);

      ALL_TILES.forEach(drawTile => {
        const cnt = remaining[drawTile] || 0;
        if (cnt <= 0) return;
        const testHand = [...remHand, drawTile];
        if (testHand.length === 14) {
          const newSh = calcShanten(testHand);
          if (newSh < best.shanten) {
            drawExpectations.push({ tile: drawTile, count: cnt, improvement: best.shanten - newSh });
          }
        }
      });
      drawExpectations.sort((a,b) => b.count*b.improvement - a.count*a.improvement);
    }

    return {
      bestDiscard: best ? best.tile : null,
      reason,
      topCandidates: candidateResults.slice(0, 5),
      globalRisk,
      drawExpectations: drawExpectations.slice(0, 8),
      opponentAnalysis: { top: analysisTop, left: analysisLeft, right: analysisRight },
      allDangerTiles:   [...allDangerTiles],
      commonSafeTiles:  [...commonSafeTiles]
    };
  }

  // =====================================================================
  // 旧版接口兼容
  // =====================================================================

  function getBestDiscard(allTiles, options = {}) {
    const rec = getComprehensiveRecommendation(allTiles, { top:[], left:[], right:[] });
    const best = rec.topCandidates[0];
    return {
      tile: rec.bestDiscard,
      shanten: best ? best.shanten : 8,
      score: best ? best.score : 0,
      safety: best ? best.riskNote : 'unknown',
      maxFan: best ? best.maxFan : 0
    };
  }

  // =====================================================================
  // 导出API
  // =====================================================================

  window.MahjongEngine = {
    // 核心算法
    calcShanten,
    analyzeFan,
    findTingTiles,
    getBestDiscard,
    // 新版深度分析
    analyzeOpponent,
    getComprehensiveRecommendation,
    calcRemainingTiles,
    // 工具
    ALL_TILES,
    TILES,
    buildCounts,
    tileType,
    tileNum
  };

})();
