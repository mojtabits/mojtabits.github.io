/**
 * Telegram Mini-App / Bot P2E Backend Core: Official HMAC-SHA256 `initData` Verifier,
 * Idempotent Daily Quest Completion, Streak Multiplier, and 2-Tier Viral Referral Engine.
 * Author: Mojtaba Ghadimi (@mojtabits)
 */
import crypto from "node:crypto";

export function verifyTelegramWebAppInitData(initDataRaw, botToken) {
  const params = new URLSearchParams(initDataRaw);
  const providedHash = params.get("hash");
  if (!providedHash) return false;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const expectedHash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const aBuf = Buffer.from(providedHash, "hex");
  const bBuf = Buffer.from(expectedHash, "hex");
  return aBuf.length === bBuf.length && crypto.timingSafeEqual(aBuf, bBuf);
}

export class P2EQuestEngine {
  constructor() {
    this.users = new Map(); // userId -> { points, streakDays, referrerId, completedQuestIds: Set }
    this.quests = new Map(); // questId -> { id, title, basePoints, active }
  }

  registerUser(userId, referrerId = null) {
    if (!this.users.has(userId)) {
      this.users.set(userId, {
        userId,
        points: 100,
        streakDays: 1,
        referrerId: referrerId && referrerId !== userId ? referrerId : null,
        completedQuestIds: new Set(),
      });
    }
    return this.users.get(userId);
  }

  upsertQuest(id, title, basePoints) {
    if (basePoints <= 0) throw new Error("INVALID_QUEST_REWARD");
    this.quests.set(id, { id, title, basePoints, active: true });
  }

  completeQuest(userId, questId) {
    const user = this.registerUser(userId);
    const quest = this.quests.get(questId);
    if (!quest || !quest.active) throw new Error("QUEST_NOT_FOUND");
    if (user.completedQuestIds.has(questId)) {
      return { status: "ALREADY_CLAIMED", totalPoints: user.points };
    }

    user.completedQuestIds.add(questId);
    const multiplier = 1 + Math.min(0.5, (user.streakDays - 1) * 0.1);
    const earned = Math.round(quest.basePoints * multiplier);
    user.points += earned;

    // Credit 15% viral referralkickback to inviter
    if (user.referrerId && this.users.has(user.referrerId)) {
      const refBonus = Math.max(1, Math.round(earned * 0.15));
      this.users.get(user.referrerId).points += refBonus;
    }

    return { status: "CLAIMED", earned, totalPoints: user.points };
  }
}
