import React from "react";
import { Flame } from "lucide-react";

// The daily streak from GET /api/subscription/status (streak.days, next_reward_in, eligible).
// Days count when you generate tags or upload. Paying accounts see the count but not the reward.

const StreakChip = ({ streak }) => {
  if (!streak || typeof streak !== "object") return null;
  const days = Math.max(0, Number(streak.days) || 0);
  const every = Number(streak.reward_every) || 7;
  const eligible = Boolean(streak.eligible);
  const leftRaw = Number(streak.next_reward_in);
  const left = Number.isFinite(leftRaw) && leftRaw > 0 ? leftRaw : every;

  if (days === 0 && !eligible) return null;

  let title;
  let note = null;
  if (days === 0) {
    title = `Use SendMyBeat ${every} days in a row for a free Plus day`;
  } else {
    title = `${days}-day streak`;
    if (eligible) note = `${left} more ${left === 1 ? "day" : "days"} for a free Plus day`;
  }

  return (
    <div className="smb-streak" data-testid="streak-chip">
      <Flame className="smb-streak-ico" aria-hidden="true" />
      <span className="smb-streak-text">
        {days > 0 ? <b>{title}</b> : <span>{title}</span>}
        {note ? <span>{note}</span> : null}
      </span>
    </div>
  );
};

export default StreakChip;
