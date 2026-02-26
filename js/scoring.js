// scoring.js — Score calculation, streak tracking, session stats

const EARLY_WINDOW = 5000;   // 0-5s: +3
const MID_WINDOW = 10000;    // 5-10s: +2
const LATE_WINDOW = 15000;   // 10-15s: +1

export function scoreAnswer(responseTimeMs, isCorrect) {
  if (!isCorrect) return 0;
  if (responseTimeMs <= EARLY_WINDOW) return 3;
  if (responseTimeMs <= MID_WINDOW) return 2;
  if (responseTimeMs <= LATE_WINDOW) return 1;
  return 0;
}

export function updatePlayerStats(player, roundResult) {
  player.score += roundResult.points;
  player.answers.push(roundResult);
  if (roundResult.correct) {
    player.currentStreak += 1;
    player.bestStreak = Math.max(player.bestStreak, player.currentStreak);
  } else {
    player.currentStreak = 0;
  }
}

export function computeSessionStats(player) {
  const total = player.answers.length;
  const correct = player.answers.filter(a => a.correct).length;
  const avgTime = total > 0
    ? player.answers.reduce((sum, a) => sum + a.responseTime, 0) / total
    : 0;
  return {
    score: player.score,
    accuracy: total > 0 ? Math.round(correct / total * 100) : 0,
    bestStreak: player.bestStreak,
    avgResponseTime: Math.round(avgTime / 100) / 10, // 1 decimal, in seconds
    totalCorrect: correct,
    totalRounds: total,
  };
}
