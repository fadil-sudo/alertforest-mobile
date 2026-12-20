"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.levelFromScore = levelFromScore;
/** Ambang level mengikuti contoh desain: 25 Low, 52 Moderate, 95 Critical. */
function levelFromScore(score) {
    if (score >= 75)
        return 'critical';
    if (score >= 40)
        return 'moderate';
    return 'low';
}
